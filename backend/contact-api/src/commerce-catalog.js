// Intersection des présentations publiées, du registre et du catalogue public Core.
import { config, readSecret } from "./config.js";
import { subscribeBase } from "./client-space.js";
import { getPool } from "./db.js";
import { HttpError } from "./http.js";
import { assembleCommerce, normalizeCatalog } from "../../../shared/commerceCatalog.js";

async function registry() {
  const token = readSecret("CORE_REGISTRY_TOKEN");
  const org = process.env.CORE_ORGANIZATION_ID;
  if (!token || !org || !config.coreApiUrl) throw new Error("configuration");
  const signal = AbortSignal.timeout(config.coreApiTimeoutMs);
  async function get(path) {
    const response = await fetch(config.coreApiUrl + "/api/v1/" + path, {
      signal, redirect: "error", headers: { Authorization: "Bearer " + token },
    });
    if (!response.ok) throw new Error("registry");
    return (await response.json()).data;
  }
  const me = await get("me");
  if (me.organization_id !== org || me.token_kind !== "api_key" ||
      !Array.isArray(me.permissions) || me.permissions.length !== 1 || me.permissions[0] !== "catalog.read")
    throw new Error("scope");
  // Core 038 ne renvoie ici que les logiciels, y compris sans fiche commerciale.
  const rows = await get("commerce/catalog?state=all");
  if (!Array.isArray(rows)) throw new Error("format");
  return rows.map(({ code, name, lifecycle, active, requires_subscription, state, public: visible }) => {
    if (!code || !name || !["preparation","on_sale","unpublished","archived"].includes(state))
      throw new Error("format");
    return { code, name, lifecycle, active, requires_subscription, state, public: visible === true };
  });
}

const words = (value, max = 50) => (Array.isArray(value) ? value.filter((x) => typeof x === "string" && x).slice(0, max) : []);
const string = (value) => (typeof value === "string" ? value.trim() : "");
const whole = (value) => (Number.isFinite(value) ? value : null);
/**
 * Champs ajoutés par Core 064 (offre sur mesure, modules, rubriques, licences). La mise en forme commune les ignore :
 * ils sont repris ici tels que Core les donne, jamais complétés. Un Core plus ancien ne les envoie pas : ils restent absents.
 */
export function withOfferDetails(products, payload) {
  const rows = new Map((Array.isArray(payload?.data) ? payload.data : []).map((p) => [p?.application, p]));
  return products.map((product) => {
    const raw = rows.get(product.application);
    const features = new Map((raw?.features ?? []).map((f) => [f?.code, f]));
    const offers = new Map((raw?.offers ?? []).map((o) => [o?.code, o]));
    return {
      ...product,
      features: product.features.map((f) => {
        const x = features.get(f.code);
        if (!x?.category?.code) return f;
        return { ...f, label: string(x.label) || f.name, summary: string(x.summary) || f.description, category: { code: string(x.category.code), name: string(x.category.name) }, position: whole(x.position) };
      }),
      offers: product.offers.map((o) => {
        const x = offers.get(o.code);
        if (!x?.offer_type) return o;
        const priceOf = (p) => (x.prices ?? []).find((y) => y.interval === p.interval && (y.currency || "EUR") === p.currency);
        return { ...o, offer_type: x.offer_type === "custom" ? "custom" : "fixed", highlighted: x.highlighted === true, per_license: x.per_license === true, requires: words(x.requires), excludes: words(x.excludes),
          prices: o.prices.map((p) => { const y = priceOf(p), l = y?.licenses, s = y?.starting; return { ...p,
            starting: s && Number.isFinite(s.excl_tax_cents) ? { licenses: whole(s.licenses), excl_tax_cents: s.excl_tax_cents, tax_cents: whole(s.tax_cents), incl_tax_cents: whole(s.incl_tax_cents) } : null, licenses: l && Number.isFinite(l.included) ? { included: l.included, extra_amount_cents: whole(l.extra_amount_cents) } : null }; }) };
      }),
    };
  });
}

async function fetchCoreCatalog() {
  const base = config.coreApiUrl;
  if (!base) return assembleCommerce({ products: [], source: "unconfigured", reason: "CORE_API_URL absent", accountUrl: config.accountPublicUrl });
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), config.coreApiTimeoutMs);
  try {
    const res = await fetch(`${base}/api/v1/catalog`, { signal: ac.signal, headers: { Accept: "application/json" } });
    if (!res.ok) {
      return assembleCommerce({
        products: [],
        source: "unavailable",
        reason: `core_http_${res.status}`,
        accountUrl: config.accountPublicUrl,
      });
    }
    const body = await res.json();
    return assembleCommerce({
      products: withOfferDetails(normalizeCatalog(body), body),
      source: "core",
      accountUrl: config.accountPublicUrl,
    });
  } catch (error) {
    return assembleCommerce({
      products: [],
      source: "unavailable",
      reason: error?.name === "AbortError" ? "timeout" : "network",
      accountUrl: config.accountPublicUrl,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function adminSoftware() {
  const catalog = await fetchCoreCatalog();
  try {
    const apps = await registry();
    return apps.map(app => ({ ...app, product: app.public && app.state === "on_sale" ? catalog.products.find(p => p.application === app.code) : undefined,
      catalogSource: catalog.source }));
  } catch {
    throw new HttpError(503, "registry", "Registre Core indisponible. Vérifiez la clé et l’organisation du serveur Vitrine.");
  }
}

export async function verifyCode(code) {
  if (!code) throw new HttpError(422, "application", "Choisissez un logiciel déclaré dans Studio.");
  const app = (await adminSoftware()).find(a => a.code === code);
  if (!app || app.state === "archived")
    throw new HttpError(422, "application", "Logiciel inconnu ou archivé dans Core.");
  return code;
}

export const marketing = draft => Object.fromEntries(Object.entries(draft).filter(([key]) =>
  ["tagline","description","category","audience","features","benefits","links","gallery","logo","media_id","imageAlt","featured","seoTitle","seoDescription","presentationUrl"].includes(key)));

// Mutualiser les lectures simultanées du HTML et du navigateur sans conserver une vente retirée.
let pending;
export function publishedSoftware() {
  return pending ??= readSoftware().finally(() => { pending = null; });
}

async function readSoftware() {
  const catalog = await fetchCoreCatalog();
  const entries = [];
  if (catalog.source !== "core" || !catalog.products.length) return { catalog, entries };
  try {
    const apps = await registry();
    const { rows } = await getPool().query(
      `SELECT e.id, e.slug, e.sort_order, e.core_application_code, r.content, e.published_at
       FROM cms.entries e JOIN cms.revisions r ON r.id = e.published_revision_id
       WHERE e.organization = $1 AND e.collection = 'saas' AND e.archived_at IS NULL
       ORDER BY e.sort_order, e.slug`, [config.cms.organization]);
    const products = [];
    for (const row of rows) {
      const app = apps.find(a => a.code === row.core_application_code && a.public && a.state === "on_sale");
      const product = app && catalog.products.find(p => p.application === app.code);
      if (!product) continue;
      const content = marketing(row.content);
      const { offers, subscribable } = product;
      products.push({ ...product, name: app.name, offers,
        tagline: content.tagline || "", description: content.description || "", category: content.category || "" });
      entries.push({ ...row, content: { ...content, id: row.slug, name: app.name,
        application: app.code, available: subscribable && offers.some(o => o.kind !== "option" && o.prices.length), appUrl: app.active && app.lifecycle === "operational" ? product.app_url : "" } });
    }
    return { entries, catalog: { ...catalog, products } };
  } catch {
    return { entries: [], catalog: { ...catalog, products: [], source: "unavailable", reason: "registry" } };
  }
}

export async function publicCommerceCatalog() {
  return (await publishedSoftware()).catalog;
}

/** @returns {Promise<boolean>} true si la route a été traitée. */
export async function handleCommerceCatalog(req, res, url) {
  if (url.pathname !== "/api/v1/public/catalog") return false;
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.writeHead(405, { Allow: "GET", "Cache-Control": "no-store" });
    res.end();
    return true;
  }
  const catalog = await publicCommerceCatalog();
  const body = JSON.stringify({ data: catalog.products, source: catalog.source, reason: catalog.reason, account: { ...catalog.account, subscribe_base: subscribeBase(catalog.account.url) } });
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
  return true;
}
