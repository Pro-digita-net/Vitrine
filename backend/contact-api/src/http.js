// Utilitaires HTTP partagés (réponses JSON, lecture des corps bornée).

import { randomUUID } from "node:crypto";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function send(res, status, body, headers = {}) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

export class HttpError extends Error {
  /** `details` : précisions sans donnée sensible, renvoyées au client (ex. permissions manquantes). */
  constructor(status, code, message, headers = {}, details = undefined) {
    super(message);
    this.status = status;
    this.code = code;
    this.headers = headers;
    this.details = details;
  }
}

/** Corps brut, refusé au-delà de `max` octets (413). */
export function readRaw(req, max) {
  return new Promise((resolve, reject) => {
    const declared = Number(req.headers["content-length"]);
    if (Number.isFinite(declared) && declared > max) {
      reject(Object.assign(new Error("too_large"), { status: 413 }));
      req.resume();
      return;
    }
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > max) {
        reject(Object.assign(new Error("too_large"), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export async function readJson(req, max = 32 * 1024) {
  const raw = await readRaw(req, max);
  try {
    return JSON.parse(raw.toString("utf8") || "{}");
  } catch {
    throw Object.assign(new Error("invalid_json"), { status: 400 });
  }
}

/** Identifiant de corrélation : celui du client s'il est un UUID, sinon un nouveau. */
export const correlationOf = (req) => {
  const given = String(req.headers["x-request-id"] ?? "");
  return UUID_RE.test(given) ? given : randomUUID();
};

export const isUuid = (value) => typeof value === "string" && UUID_RE.test(value);

/** Paramètre entier borné ; 400 si la valeur est illisible ou hors bornes. */
export function intParam(url, name, fallback, max) {
  const raw = url.searchParams.get(name);
  if (raw === null || raw === "") return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > max) throw new HttpError(400, name, `Paramètre ${name} : entier de 0 à ${max}.`);
  return n;
}

/**
 * Liste paginée : `limit` et `offset` facultatifs, bloc `page` avec le total exact, pour qu'une liste coupée se voie.
 * `query` doit avoir un tri complet (sans égalité possible) et ne contenir ni LIMIT ni OFFSET.
 */
export async function pagedQuery(pool, url, query, params, { fallback, max }) {
  const limit = Math.max(1, intParam(url, "limit", fallback, max));
  const offset = intParam(url, "offset", 0, 1_000_000);
  const [{ rows }, count] = await Promise.all([
    pool.query(`${query} LIMIT $${params.length + 1} OFFSET $${params.length + 2}`, [...params, limit, offset]),
    pool.query(`SELECT count(*)::int AS total FROM (${query}) counted`, params),
  ]);
  const total = count.rows[0].total;
  return { rows, page: { limit, offset, has_more: offset + rows.length < total, total } };
}
