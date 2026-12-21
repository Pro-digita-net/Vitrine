// Catalogue commercial public : lecture seule de Core GET /api/v1/catalog.
// La Vitrine n'écrit aucun tarif, aucune offre, aucun abonnement. Cache 60 s, comme Core.

import { config } from "./config.js";
import { assembleCommerce, normalizeCatalog } from "../../../shared/commerceCatalog.js";

const TTL = 60_000;
let cache = { at: 0, value: null };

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
      products: normalizeCatalog(body),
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

export async function publicCommerceCatalog() {
  if (cache.value && Date.now() - cache.at < TTL) return cache.value;
  const value = await fetchCoreCatalog();
  cache = { at: Date.now(), value };
  return value;
}

export function resetCommerceCatalogCache() {
  cache = { at: 0, value: null };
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
  const body = JSON.stringify({ data: catalog.products, source: catalog.source, reason: catalog.reason, account: catalog.account });
  res.writeHead(200, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=60",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(req.method === "HEAD" ? undefined : body);
  return true;
}
