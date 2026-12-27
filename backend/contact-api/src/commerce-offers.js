// Comparatif et configurateur du site : relais de Core, limités aux logiciels présentés sur le site.
// Aucun calcul ni valeur de remplacement ici : Core indisponible donne une réponse 503 sans montant.
import { config } from "./config.js";
import { HttpError, readJson, send } from "./http.js";
import { publishedSoftware } from "./commerce-catalog.js";

const CODE = /^[a-z][a-z0-9_-]{0,49}$/;
const unavailable = (message) => new HttpError(503, "unavailable", message, { "Retry-After": "5" });

// Le configurateur interroge le site à chaque clic : la liste des logiciels publiés est relue au plus toutes les dix secondes.
// Core revérifie la mise en vente à chaque demande, une offre retirée n'est donc jamais chiffrée.
export const known = { at: 0, codes: new Set() };
async function assertPublished(application) {
  if (!CODE.test(application)) throw new HttpError(404, "not_found", "Logiciel introuvable.");
  if (Date.now() - known.at > 10_000) {
    const { catalog } = await publishedSoftware();
    if (catalog.source !== "core") throw unavailable("Les offres sont momentanément indisponibles.");
    known.at = Date.now();
    known.codes = new Set(catalog.products.map((p) => p.application));
  }
  if (!known.codes.has(application)) throw new HttpError(404, "not_found", "Ce logiciel n’est pas proposé sur le site.");
}

/** Débit par visiteur : Core ne voit que l'adresse du site et ne peut pas distinguer les visiteurs entre eux. */
const visits = new Map();
function limited(ip, now = Date.now()) {
  const seen = visits.get(ip);
  const slot = seen && now - seen.start < 60_000 ? seen : { start: now, count: 0 };
  slot.count += 1;
  visits.set(ip, slot);
  if (visits.size > 5000) for (const [key, value] of visits) if (now - value.start >= 60_000) visits.delete(key);
  return slot.count > config.configuratorPerMinute ? Math.max(1, Math.ceil((slot.start + 60_000 - now) / 1000)) : 0;
}

async function core(path, init, message) {
  let response;
  try {
    response = await fetch(`${config.coreApiUrl}/api/v1/${path}`, { ...init, redirect: "error", signal: AbortSignal.timeout(config.coreApiTimeoutMs), headers: { Accept: "application/json", ...init?.headers } });
  } catch {
    throw unavailable(message);
  }
  const body = await response.json().catch(() => null);
  if (response.ok && body?.data) return body.data;
  if (response.status === 404) throw new HttpError(404, "not_found", "Cette offre n’est plus proposée.");
  if (response.status === 400 || response.status === 422) throw new HttpError(422, "validation", "Ce choix ne peut pas être calculé. Vérifiez votre sélection.");
  throw unavailable(message);
}

/** Corps transmis à Core : champs connus uniquement. Core contrôle ensuite chaque valeur. */
export function configureBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "json", "Demande invalide.");
  const { application, plan, interval, currency, quantity, options } = body;
  if (options !== undefined && (!Array.isArray(options) || options.length > 50)) throw new HttpError(422, "validation", "Trop de modules demandés.");
  const row = { application, plan, interval, currency, quantity, options: options?.map((o) => ({ code: o?.code, quantity: o?.quantity })) };
  return Object.fromEntries(Object.entries(row).filter(([, value]) => value !== undefined));
}

/** @returns {Promise<boolean>} true si la route a été traitée. */
export async function handleCommerceOffers(req, res, url, clientIp) {
  const compare = /^\/api\/v1\/public\/catalog\/([^/]+)\/comparison$/.exec(url.pathname);
  const configure = url.pathname === "/api/v1/public/catalog/configure";
  if (!compare && !configure) return false;
  const allow = compare ? "GET" : "POST";
  if (req.method !== allow) {
    send(res, 405, { error: "method", message: `Seul ${allow} est accepté ici.` }, { Allow: allow });
    return true;
  }
  if (!config.coreApiUrl) throw unavailable("Les offres sont momentanément indisponibles.");
  const wait = limited(clientIp(req));
  if (wait) throw new HttpError(429, "rate_limited", "Trop de calculs demandés. Réessayez dans un instant.", { "Retry-After": String(wait) });
  if (compare) {
    await assertPublished(compare[1]);
    const currency = url.searchParams.get("currency");
    send(res, 200, { data: await core(`catalog/${compare[1]}/comparison${currency ? `?currency=${encodeURIComponent(currency)}` : ""}`, undefined, "Le comparatif est momentanément indisponible.") });
    return true;
  }
  const body = configureBody(await readJson(req, 8 * 1024));
  await assertPublished(String(body.application ?? ""));
  send(res, 200, { data: await core("catalog/configure", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }, "Le calcul est momentanément indisponible.") });
  return true;
}
