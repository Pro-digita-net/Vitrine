"""Run after npm run build with Python Playwright and Chromium. No live services."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json
import sys

dist = Path(__file__).resolve().parents[1] / "dist"
out = Path(sys.argv[1]) if len(sys.argv) > 1 else None
base = "http://127.0.0.1:46107"
issuer = "http://127.0.0.1:46108/realms/prodigital"
config = dict(coreUrl="http://127.0.0.1:46109", oidcIssuer=issuer,
              oidcClientId="vitrine-site", basePath="/espace-client", allowLocalHttp=True)
offer = "/souscrire?application=atlas&plan=pro&interval=year&quantity=5&option=a:2&option=b:3"


def serve(route):
    url = route.request.url
    if url.startswith(config["coreUrl"]) and route.request.method == "POST":
        route.fulfill(status=403, json={"error":{"code":"forbidden","message":"Multifacteur requis"}},
                      headers={"Access-Control-Allow-Origin":base})
    elif url.startswith(issuer + "/.well-known/"):
        discovery.append(route)
    elif url.startswith(issuer + "/"):
        opened.append(url)
        route.fulfill(status=204)
    elif url.startswith(base + "/espace-client/"):
        route.fulfill(path=dist / "espace-client.html", content_type="text/html")
    elif url.startswith(base + "/assets/"):
        route.fulfill(path=dist / url[len(base)+1:].split("?")[0])
    elif url.endswith("/espace-client/config.js"):
        route.fulfill(content_type="text/javascript", body="window.__CLIENT_SPACE_CONFIG__="+json.dumps(config))
    elif url.endswith("/public/catalog"):
        route.fulfill(json={"data":[dict(application="atlas", name="Atlas", offers=[dict(code="pro", name="Pro")])]})
    else:
        route.fulfill(json={"data":[]})


def shot(name):
    if out:
        page.screenshot(path=out / f"{name}-{width}.png", full_page=True)


with sync_playwright() as pw:
    browser = pw.chromium.launch()
    for width, height in [(1440,900), (820,1180), (390,844), (320,640)]:
        discovery, errors, opened = [], [], []
        page = browser.new_page(viewport=dict(width=width,height=height), locale="fr-FR", color_scheme="dark")
        page.set_default_timeout(5000)
        page.route("**/*", serve)
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.clock.install()
        def asked():
            for _ in range(50):
                if discovery: return
                page.wait_for_timeout(100)
            raise AssertionError("no discovery request")
        def refuse():
            """Core identity unreachable: the access screen returns with its buttons and a message."""
            asked()
            discovery.pop().fulfill(status=503, headers={"Access-Control-Allow-Origin":base})
        page.goto(base+"/espace-client/connexion")
        # Direct access: the form opens without a click, no button meanwhile.
        page.locator('main [aria-busy="true"]').wait_for(state="attached")
        assert not page.locator("main button").count()
        refuse()
        login = page.get_by_role("button", name="Se connecter avec ProDigital")
        create = page.locator('main a[href$="/inscription"]')
        login.wait_for()
        page.evaluate("document.fonts.ready")
        page.locator("pd-loading dialog").wait_for(state="detached")
        assert not page.locator("footer").count()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
        assert page.locator("aside").first.evaluate("e=>getComputedStyle(e).backgroundColor") == "rgb(252, 251, 247)"
        for prop in ["width","height"]:
            assert login.bounding_box()[prop] == create.bounding_box()[prop]
        login.focus()
        page.keyboard.press("Tab")
        assert create.evaluate("e=>e===document.activeElement")
        page.keyboard.press("Tab")
        assert page.locator("main button.underline").evaluate("e=>e===document.activeElement")
        page.keyboard.press("Shift+Tab")
        page.keyboard.press("Enter")
        page.wait_for_url("**/inscription")
        assert not page.locator("footer").count()
        refuse()
        page.get_by_role("button", name="Créer mon compte").wait_for()
        page.go_back()
        refuse()
        login.wait_for()
        page.emulate_media(reduced_motion="reduce" if width in (320,820) else "no-preference")
        login.click()
        wait = page.locator("pd-loading dialog")
        assert not wait.count()
        page.clock.fast_forward(700)
        wait.wait_for()
        assert wait.locator("path").count() == 2
        assert wait.evaluate("e=>e.getAnimations({subtree:true}).length") == (0 if width in (320,820) else 2)
        shot("chargement")
        page.clock.fast_forward(20000)
        page.get_by_role("button", name="Réessayer").wait_for()
        assert not wait.locator("svg").count()
        shot("delai")
        discovery.pop().fulfill(status=503, headers={"Access-Control-Allow-Origin":base})
        page.locator('main [role="alert"]').wait_for()
        wait.wait_for(state="detached")
        shot("erreur")
        page.goto(base+"/espace-client/connexion")
        asked()
        discovery.pop().fulfill(json=dict(issuer=issuer, authorization_endpoint=issuer+"/auth"),
            headers={"Access-Control-Allow-Origin":base})
        for _ in range(50):
            if opened: break
            page.wait_for_timeout(100)
        assert all(part in opened[-1] for part in ["code_challenge_method=S256", "state=", "nonce=", "response_type=code"])
        page.goto(base+"/espace-client"+offer)
        page.locator(".pd-choice").wait_for()
        assert "Atlas · Pro · Annuel" in page.locator(".pd-choice").inner_text()
        shot("offre")
        page.locator("main section button").click()
        page.wait_for_timeout(100)
        discovery.pop().fulfill(json=dict(issuer=issuer, authorization_endpoint=issuer+"/auth",
            prompt_values_supported=["create"]), headers={"Access-Control-Allow-Origin":base})
        page.wait_for_function("() => localStorage.getItem('pda.oidc.resume')")
        assert page.evaluate("JSON.parse(localStorage.getItem('pda.oidc.resume')).returnTo") == offer
        page.goto(base+"/espace-client/auth/callback?error=access_denied")
        page.locator('main [role="alert"]').wait_for()
        page.locator("pd-loading dialog").wait_for(state="detached")
        assert not page.locator("footer").count()
        shot("retour")
        # A stalled initial load on an OIDC callback must never offer a replay.
        page.evaluate("""() => {
            document.querySelector('#pd-account-loading').setAttribute('active', '');
        }""")
        page.clock.fast_forward(20000)
        page.locator("pd-loading dialog a").wait_for()
        assert not page.locator("pd-loading button, pd-loading svg").count()
        page.goto(base+"/espace-client/invitation")
        page.get_by_role("heading", name="Invitation", exact=True).wait_for()
        assert not page.locator("footer").count()
        page.evaluate("""sessionStorage.setItem('pda.org.choice', JSON.stringify({
            idToken:'simulation', organizations:[{slug:'test',name:'Entreprise test'}]
        }))""")
        page.goto(base+"/espace-client/choisir-organisation")
        assert not page.locator("footer").count()
        page.get_by_role("button", name="Entreprise test").click()
        page.locator('main [role="alert"] > h1').wait_for()
        page.locator("footer").wait_for(state="detached")
        assert not page.locator('input[type="password"], iframe').count()
        shot("double-authentification")
        assert not errors, errors
        print(width, "OK", flush=True)
        page.close()
    browser.close()
