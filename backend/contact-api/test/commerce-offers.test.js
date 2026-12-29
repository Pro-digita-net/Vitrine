// Offres du site (Core 064) : champs ajoutés au catalogue, comparatif, configurateur, réglages de l'espace client. Core est simulé.
import assert from "node:assert/strict";
import http from "node:http";
import { after, before, test } from "node:test";

Object.assign(process.env, { CORE_API_TIMEOUT_MS: "400", CONFIGURATOR_PER_MINUTE: "12", ACCOUNT_PUBLIC_URL: "https://account.example.test", CMS_ORGANIZATION: "prodigital" });
let mode = "ok", site, server, coreServer, offers, space, catalog, config;
const seen = [];
const listen = (handler) => new Promise((r) => { const s = http.createServer(handler); s.listen(0, "127.0.0.1", () => r(s)); });
const call = async (path, body, ip = "192.0.2.1", method) => {
  const r = await fetch(site + path, { method: method ?? (body ? "POST" : "GET"), headers: { "x-ip": ip, ...(body ? { "content-type": "application/json" } : {}) }, ...(body ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) });
  return { status: r.status, headers: r.headers, text: await r.clone().text(), body: await r.json().catch(() => null) };
};
before(async () => {
  coreServer = await listen((req, res) => {
    let raw = ""; req.on("data", (c) => { raw += c; }); req.on("end", () => {
      seen.push({ url: req.url, body: raw && JSON.parse(raw), headers: req.headers });
      if (mode === "slow") return setTimeout(() => res.end("{}"), 1200);
      const status = mode === "ok" ? 200 : Number(mode); res.writeHead(status, { "content-type": "application/json" });
      res.end(JSON.stringify(status === 200 ? { data: { valid: true, total: { incl_tax_cents: 1500 } } } : { error: { code: "x", message: "détail interne de Core" } }));
    });
  });
  process.env.CORE_API_URL = `http://127.0.0.1:${coreServer.address().port}`;
  ({ config } = await import("../src/config.js")); offers = await import("../src/commerce-offers.js"); space = await import("../src/client-space.js"); catalog = await import("../src/commerce-catalog.js");
  const { HttpError, send } = await import("../src/http.js");
  server = await listen(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    try { if (space.handleClientSpace(req, res, url)) return; if (!(await offers.handleCommerceOffers(req, res, url, (r) => r.headers["x-ip"]))) send(res, 404, { error: "autre" }); }
    catch (e) { send(res, e.status ?? 500, { error: e.code, message: e instanceof HttpError ? e.message : "" }, e.headers); }
  });
  site = `http://127.0.0.1:${server.address().port}`;
  Object.assign(offers.known, { at: Date.now() + 3_600_000, codes: new Set(["atlas"]) });
});
after(() => { server.close(); coreServer.close(); });

test("comparatif et configurateur : réponse de Core rendue telle quelle, champs connus seulement, aucun jeton transmis", async () => {
  const c = await call("/api/v1/public/catalog/atlas/comparison?currency=EUR");
  assert.equal(c.status, 200); assert.equal(c.headers.get("cache-control"), "no-store"); assert.equal(seen.at(-1).url, "/api/v1/catalog/atlas/comparison?currency=EUR");
  const r = await call("/api/v1/public/catalog/configure", { application: "atlas", plan: "sur-mesure", interval: "year", quantity: 3, prix: 1, options: [{ code: "mod-api", quantity: 1, amount_cents: 1 }] });
  assert.deepEqual(r.body.data, { valid: true, total: { incl_tax_cents: 1500 } });
  assert.deepEqual(seen.at(-1).body, { application: "atlas", plan: "sur-mesure", interval: "year", quantity: 3, options: [{ code: "mod-api", quantity: 1 }] });
  assert.equal(seen.at(-1).headers.authorization, undefined);
});
test("un logiciel absent du site n'est jamais demandé à Core", async () => {
  const before = seen.length;
  for (const app of ["autre", "../me", "ATLAS"]) assert.equal((await call(`/api/v1/public/catalog/${encodeURIComponent(app)}/comparison`)).status, 404);
  assert.equal((await call("/api/v1/public/catalog/configure", { application: "autre", plan: "x" })).status, 404);
  assert.equal(seen.length, before);
});
test("Core en panne, lent ou refusant : jamais de montant, jamais son message interne", async () => {
  const ask = () => call("/api/v1/public/catalog/configure", { application: "atlas", plan: "solo" }, "192.0.2.2");
  for (const [m, status] of [["500", 503], ["429", 503], ["slow", 503], ["404", 404], ["422", 422]]) {
    mode = m; const r = await ask(); mode = "ok";
    assert.equal(r.status, status, m); assert.doesNotMatch(r.text, /interne|cents/); if (status === 503) assert.equal(r.headers.get("retry-after"), "5");
  }
});
test("demandes invalides et débit par visiteur", async () => {
  const at = "/api/v1/public/catalog/configure", ip = "192.0.2.3";
  assert.equal((await call(at, "[1]", ip)).status, 400); assert.equal((await call(at, { application: "atlas", options: Array(51).fill({ code: "x" }) }, ip)).status, 422);
  assert.equal((await call(at, undefined, ip)).status, 405); assert.equal((await call(at, { application: "atlas", x: "y".repeat(9000) }, ip)).status, 413);
  let last; for (let i = 0; i < 12; i++) last = await call(at, { application: "atlas", plan: "solo" }, ip);
  assert.equal(last.status, 429); assert.ok(Number(last.headers.get("retry-after")) > 0); assert.equal((await call(at, { application: "atlas", plan: "solo" }, "192.0.2.4")).status, 200);
});
test("catalogue : champs de Core 064 repris sans rien inventer ; ancien Core inchangé", async () => {
  const { normalizeCatalog } = await import("../../../shared/commerceCatalog.js");
  const price = { amount_cents: 1500, currency: "EUR", interval: "month", billing_model: "per_license", tiers: [] }, offer = { code: "equipe", kind: "offer", name: "Équipe", prices: [price] }, feature = { code: "atlas.crm", kind: "feature", name: "Socle CRM" };
  const old = { data: [{ application: "atlas", name: "Atlas", features: [feature], offers: [offer] }] }, plain = normalizeCatalog(old);
  assert.deepEqual(catalog.withOfferDetails(plain, old), plain);
  const now = { data: [{ application: "atlas", name: "Atlas", features: [{ ...feature, label: "Fiches clients", summary: "Tout le suivi", category: { code: "ventes", name: "Ventes" }, position: 10 }],
    offers: [{ ...offer, offer_type: "custom", highlighted: true, per_license: false, requires: [], excludes: ["x", 3], prices: [{ ...price, licenses: { included: 5, extra_amount_cents: 300 }, starting: { licenses: 5, excl_tax_cents: 1250, tax_cents: 250, incl_tax_cents: 1500 } }] }] }] };
  const [p] = catalog.withOfferDetails(normalizeCatalog(now), now);
  assert.deepEqual([p.features[0].label, p.features[0].category, p.features[0].position], ["Fiches clients", { code: "ventes", name: "Ventes" }, 10]);
  assert.deepEqual([p.offers[0].offer_type, p.offers[0].highlighted, p.offers[0].excludes, p.offers[0].prices[0].licenses], ["custom", true, ["x"], { included: 5, extra_amount_cents: 300 }]);
  assert.equal(p.offers[0].prices[0].starting.incl_tax_cents, 1500);
});
test("espace client : fermé sans identifiant de connexion, puis réglages publics et liens de souscription du site", async () => {
  assert.equal((await call("/api/v1/public/espace-client/config.js")).text, "window.__CLIENT_SPACE_CONFIG__=null;\n"); assert.equal(space.subscribeBase("https://account.example.test"), "https://account.example.test");
  Object.assign(config.clientSpace, { enabled: true, oidcClientId: "prodigital-site", oidcIssuer: "https://auth.example.test/realms/p", coreUrl: "https://core.example.test", contactEmail: "a</script>@x" });
  try {
    const r = await call("/api/v1/public/espace-client/config.js"); assert.match(r.headers.get("content-type"), /javascript/); assert.doesNotMatch(r.text, /<\/script/);
    const w = {}; new Function("window", r.text)(w); assert.equal(w.__CLIENT_SPACE_CONFIG__.basePath, "/espace-client"); assert.equal(w.__CLIENT_SPACE_CONFIG__.oidcClientId, "prodigital-site");
    assert.equal(space.subscribeBase("https://account.example.test"), "/espace-client");
  } finally { config.clientSpace.enabled = false; }
});
