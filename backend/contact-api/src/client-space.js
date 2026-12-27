// Réglages publics de l'espace client servi par le site (paquet @prodigital/espace-client). Aucune valeur secrète.
import { config } from "./config.js";

export const CLIENT_SPACE_PATH = "/espace-client";
/** Base des liens de souscription : l'espace client du site s'il est ouvert, sinon l'adresse d'Account. */
export const subscribeBase = (accountUrl) => (config.clientSpace.enabled ? CLIENT_SPACE_PATH : accountUrl || "");

export function clientSpaceConfig() {
  const c = config.clientSpace;
  if (!c.enabled) return null;
  return { coreUrl: c.coreUrl, oidcIssuer: c.oidcIssuer, oidcClientId: c.oidcClientId, basePath: CLIENT_SPACE_PATH, vitrineUrl: "/", supportUrl: c.supportUrl, docsUrl: c.docsUrl, contactEmail: c.contactEmail };
}

/** `<` échappé : la valeur reste sûre même recopiée dans une page. */
export const clientSpaceScript = () => `window.__CLIENT_SPACE_CONFIG__=${JSON.stringify(clientSpaceConfig()).replace(/</g, "\\u003c")};\n`;

export function handleClientSpace(req, res, url) {
  if (url.pathname !== "/api/v1/public/espace-client/config.js") return false;
  const allowed = req.method === "GET" || req.method === "HEAD";
  res.writeHead(allowed ? 200 : 405, { "Content-Type": "application/javascript; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", ...(allowed ? {} : { Allow: "GET" }) });
  res.end(req.method === "GET" ? clientSpaceScript() : undefined);
  return true;
}
