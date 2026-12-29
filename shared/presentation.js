/**
 * Où s'ouvre la carte d'une prestation (formations, logiciels, expertises) :
 *   - page interne du site, à l'identifiant de la fiche : cas par défaut, champ `presentationUrl` absent ;
 *   - présentation externe : `presentationUrl`, adresse HTTPS complète.
 * Jamais l'adresse de souscription : celle-ci vient toujours de Core et mène à ProDigital Account.
 */
export const PRESENTED = ["services", "formations", "saas"];

/** Adresse normalisée, ou null si elle n'est pas acceptable. `local` : HTTP de ce poste accepté, pour une recette seulement. */
export function presentationUrl(value, { local = false } = {}) {
  if (typeof value !== "string" || value.length > 2000 || !/^https?:\/\//i.test(value.trim())) return null;
  let url;
  try { url = new URL(value.trim()); } catch { return null; }
  if (url.username || url.password) return null;
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.protocol === "http:") return local && loopback ? url.href : null;
  return loopback || !url.hostname.includes(".") ? null : url.href;
}
