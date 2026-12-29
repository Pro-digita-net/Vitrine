"""Après npm run build, lancer avec Python Playwright et Chromium. Tout est intercepté."""
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / "dist"
base = "http://127.0.0.1:5606"
change = "/espace-client/abonnements/modifier?plan="
tax = {"regime": "vat"}


def plan(code, month, year):
    prices = [
        dict(currency="EUR", interval=period, billing_model="flat", tax=tax,
             starting=dict(licenses=1, excl_tax_cents=amount - 100, incl_tax_cents=amount))
        for period, amount in (("month", month), ("year", year))
    ]
    return dict(code=code, name=code.title(), prices=prices)


offers = [plan("pro", 1500, 15000), plan("solo", 600, 6001), plan("business", 4000, 48000)]
product = dict(application="atlas", name="Atlas", subscribable=True, offers=offers)
details = [dict(code=offer["code"], trial_days=14, prices={
    price["interval"]: dict(**price["starting"], months_free=2) for price in offer["prices"]
}) for offer in offers]
comparison = dict(application="atlas", currency="EUR", tax=tax, offers=details, categories=[])
session = """
export function createClientSession() {
  let state = {status:"authenticated", user:{firstName:"Test",lastName:"ProDigital"}, links:[]};
  const listeners = new Set();
  window.updateSubscriptions = subscriptions => {
    state = {...state, subscriptions};
    listeners.forEach(fn => fn());
  };
  return {getState:()=>state, subscribe:fn=>{listeners.add(fn);return ()=>listeners.delete(fn)}};
}
"""


def serve(route):
    path = urlsplit(route.request.url).path
    if path.startswith("/assets/session-") and path.endswith(".js"):
        route.fulfill(content_type="text/javascript", body=session)
    elif path.startswith("/assets/") and (dist / path[1:]).is_file():
        route.fulfill(path=dist / path[1:])
    elif path.endswith("/config.js"):
        route.fulfill(content_type="text/javascript", body="")
    elif path.endswith("/public/catalog"):
        route.fulfill(json=dict(source="core", data=[product], account=dict(subscribe_base="/espace-client")))
    elif path.endswith("/atlas/comparison"):
        route.fulfill(json=dict(data=comparison))
    elif route.request.resource_type == "document":
        route.fulfill(path=dist / "index.html", content_type="text/html")
    else:
        route.fulfill(status=503, json={})


def subscribe(code, href=change):
    page.evaluate("list => window.updateSubscriptions(list)",
                  [dict(application="atlas", plan=code, changeHref=href)])


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    page = browser.new_page(viewport=dict(width=390, height=844), reduced_motion="reduce")
    page.set_default_timeout(5000)
    page.route("**/*", serve)
    page.goto(base + "/logiciels")
    card = page.locator(".commerce-card .price")
    assert " ".join(card.inner_text().split()) == "À partir de 6 € TTC/mois"
    page.goto(base + "/logiciels/atlas")
    page.wait_for_function("() => !!window.updateSubscriptions")
    page.get_by_text("Essai de 14 jours").first.wait_for()
    assert not page.locator(".rate mark").count()
    page.get_by_role("button", name="Annuel").click()
    assert page.locator(".rate mark").all_inner_texts() == ["2 mois offerts"]
    assert page.locator(".rate:has(mark) h3").inner_text() == "Pro"
    assert page.get_by_text("Essai de 14 jours").count() == 3
    assert page.locator(".rate a.rate-action").count() == 3
    subscribe("solo")
    assert page.locator(".rate.featured h3").inner_text() == "Solo"
    assert page.get_by_role("button", name="Votre offre actuelle").is_disabled()
    assert page.get_by_text("Passer à Pro").get_attribute("href") == change + "pro"
    assert not page.locator('.rate a[href*="/souscrire"]').count()
    subscribe("business", None)
    page.get_by_text("Votre entreprise a déjà un abonnement.", exact=False).wait_for()
    assert not page.locator(".rate a.rate-action").count()
    page.evaluate("window.updateSubscriptions([])")
    assert page.locator(".rate a.rate-action").count() == 3
    browser.close()
    print("Tarifs, essai et changements d’offre vérifiés hors ligne.")
