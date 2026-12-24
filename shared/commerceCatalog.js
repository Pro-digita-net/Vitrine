/**
 * Catalogue commercial public (Core GET /api/v1/catalog) et passage vers ProDigital Account.
 * Aucun tarif, aucune offre et aucune durée d'essai ne sont inventés : seules les valeurs publiées sont affichées.
 * La Vitrine ne crée pas d'abonnement : la souscription, l'essai et le paiement appartiennent à Account.
 */

export const EMPTY_COMMERCE = {
  products: [],
  source: "unavailable",
  reason: "",
  account: { url: "", ready: false },
};

const INTERVALS = { month: "mois", year: "an", once: "paiement unique" };
const MODELS = {
  flat: "forfait",
  per_user: "par utilisateur",
  per_license: "par licence",
  per_technician: "par technicien",
  per_unit: "par unité",
  usage: "à l'usage",
  custom: "sur devis",
  free: "gratuit",
};

const text = (value) => (typeof value === "string" ? value.trim() : "");
const list = (value) => (Array.isArray(value) ? value : []);
const finite = (value) => (typeof value === "number" && Number.isFinite(value) ? value : null);

export function httpsUrl(value) {
  const raw = text(value);
  if (!raw) return "";
  try {
    const url = new URL(raw);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

export function accountOrigin(value) {
  const raw = text(value).replace(/\/$/, "");
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.protocol === "https:") return url.origin;
    if (url.protocol === "http:" && /^(localhost|127\.0\.0\.1)$/.test(url.hostname)) return url.origin;
    return "";
  } catch {
    return "";
  }
}

/** Normalise la réponse Core `{ data: [...] }` sans ajouter de produit ni de prix. */
export function normalizeCatalog(payload) {
  const rows = Array.isArray(payload?.data) ? payload.data : Array.isArray(payload) ? payload : [];
  return rows.map(normalizeProduct).filter(Boolean);
}

function normalizeProduct(row) {
  if (!row || typeof row !== "object") return null;
  const application = text(row.application);
  const name = text(row.name);
  if (!application || !name) return null;
  return {
    application,
    name,
    subscribable: row.subscribable === true,
    tagline: text(row.tagline),
    description: text(row.description),
    category: text(row.category),
    logo_url: httpsUrl(row.logo_url),
    app_url: httpsUrl(row.app_url),
    demo_url: httpsUrl(row.demo_url),
    docs_url: httpsUrl(row.docs_url),
    billing_modes: list(row.billing_modes).map(text).filter(Boolean),
    availability: row.availability && typeof row.availability === "object" ? row.availability : {},
    features: list(row.features).map(normalizeFeature).filter(Boolean),
    offers: list(row.offers).map(normalizeOffer).filter(Boolean),
  };
}

function normalizeFeature(row) {
  if (!row || typeof row !== "object") return null;
  const code = text(row.code);
  const name = text(row.name) || code;
  if (!code && !name) return null;
  return {
    code: code || name,
    kind: text(row.kind) || "feature",
    name,
    description: text(row.description),
    unit: text(row.unit),
    period: text(row.period),
  };
}

function normalizeOffer(row) {
  if (!row || typeof row !== "object") return null;
  const code = text(row.code);
  const name = text(row.name) || code;
  if (!code) return null;
  const trial = finite(row.trial_days);
  return {
    code,
    kind: text(row.kind) || "offer",
    name,
    description: text(row.description),
    version: finite(row.version),
    features_included: list(row.features_included).map(text).filter(Boolean),
    features_excluded: list(row.features_excluded).map(text).filter(Boolean),
    quotas: row.quotas && typeof row.quotas === "object" && !Array.isArray(row.quotas) ? row.quotas : {},
    min_licenses: finite(row.min_licenses),
    max_licenses: finite(row.max_licenses),
    trial_days: trial && trial > 0 ? trial : null,
    conditions: text(row.conditions),
    compatible_options: list(row.compatible_options).map(text).filter(Boolean),
    prices: list(row.prices).map(normalizePrice).filter(Boolean),
  };
}

function normalizePrice(row) {
  if (!row || typeof row !== "object") return null;
  const amount = row.amount_cents === null || row.amount_cents === undefined ? null : finite(Number(row.amount_cents));
  const model = text(row.billing_model);
  if (amount === null && model !== "custom" && model !== "free") return null;
  return {
    amount_cents: amount,
    currency: text(row.currency) || "EUR",
    interval: text(row.interval),
    billing_model: model,
    unit_code: text(row.unit_code),
    included_units: finite(row.included_units),
    tiers: list(row.tiers),
    tax_behavior: text(row.tax_behavior),
    tax: normalizeTax(row.tax),
  };
}

/** Taxe calculée par Core selon le régime choisi dans Studio. Rien n'est recalculé ni supposé ici. */
function normalizeTax(tax) {
  if (!tax || typeof tax !== "object" || !["franchise", "vat"].includes(tax.regime)) return null;
  const excl = finite(Number(tax.excl_tax_cents));
  const incl = finite(Number(tax.incl_tax_cents));
  return excl === null || incl === null ? null : { regime: tax.regime, excl_tax_cents: excl, incl_tax_cents: incl };
}

export function formatMoney(cents, currency = "EUR") {
  if (!Number.isFinite(cents)) return "";
  try {
    return new Intl.NumberFormat("fr-FR", { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** Paliers : le montant de base ne s'applique pas, il ne doit jamais servir de prix d'appel. */
const tiered = (price) => price.billing_model !== "free" && list(price.tiers).length > 0;
const flatPriced = (price) => price.billing_model !== "custom" && Number.isFinite(price.amount_cents) && !tiered(price);

/** Libellé d'un tarif publié. Jamais de montant de remplacement. */
export function formatPrice(price) {
  if (!price) return "Tarif non publié";
  if (price.billing_model === "custom" || price.amount_cents === null) return "Sur devis";
  if (tiered(price)) return "Tarif par paliers";
  if (price.billing_model === "free" || price.amount_cents === 0) return "Gratuit";
  const vat = price.tax?.regime === "vat";
  const money = formatMoney(vat ? price.tax.excl_tax_cents : price.amount_cents, price.currency);
  if (!money) return "Tarif non publié";
  const interval = INTERVALS[price.interval] || price.interval;
  const model = MODELS[price.billing_model];
  const tax = vat ? `HT (${formatMoney(price.tax.incl_tax_cents, price.currency)} TTC)` : price.tax ? "· TVA non applicable" : price.tax_behavior === "inclusive" ? "TTC" : price.tax_behavior === "exclusive" ? "HT" : "";
  return [money, interval ? `/ ${interval}` : "", model && price.billing_model !== "flat" ? model : "", tax].filter(Boolean).join(" ");
}

export function offerPriceLabel(offer) {
  const prices = offer?.prices ?? [];
  if (!prices.length) return "Tarif non publié";
  if (prices.every((p) => p.billing_model === "custom" || p.amount_cents === null)) return "Sur devis";
  if (prices.every((p) => !tiered(p) && (p.billing_model === "free" || p.amount_cents === 0))) return "Gratuit";
  const priced = prices.filter(flatPriced);
  if (!priced.length) return prices.some(tiered) ? "Tarif par paliers" : "Tarif non publié";
  const lowest = priced.reduce((a, b) => (a.amount_cents <= b.amount_cents ? a : b));
  const label = formatPrice(lowest);
  return priced.length > 1 ? `À partir de ${label}` : label;
}

export function productPriceLabel(product) {
  const offers = (product?.offers ?? []).filter((o) => o.kind !== "option");
  if (!offers.length) return "Aucune offre publiée";
  const labels = offers.map(offerPriceLabel);
  if (labels.every((l) => l === "Tarif non publié")) return "Tarif non publié";
  if (labels.every((l) => l === "Sur devis")) return "Sur devis";
  const priced = offers.flatMap((o) => o.prices.filter(flatPriced));
  if (!priced.length) return labels[0];
  const lowest = priced.reduce((a, b) => (a.amount_cents <= b.amount_cents ? a : b));
  return `À partir de ${formatPrice(lowest)}`;
}

export function trialOffers(products) {
  return (products ?? []).flatMap((product) =>
    (product.offers ?? [])
      .filter((offer) => offer.kind !== "option" && offer.trial_days)
      .map((offer) => ({ product, offer })),
  );
}

export function demoProducts(products) {
  return (products ?? []).filter((product) => product.demo_url);
}

export function findProduct(products, application) {
  return (products ?? []).find((product) => product.application === application) ?? null;
}

export function findOffer(product, code) {
  return (product?.offers ?? []).find((offer) => offer.code === code) ?? null;
}

/**
 * Adresse de souscription. Account est le seul système d'achat.
 * Sans URL Account configurée, le parcours reste sur la Vitrine (`/souscrire`) qui n'encaisse rien.
 */
export function subscribeHref({ account, application, plan, interval, trial, currency, quantity } = {}) {
  const params = new URLSearchParams();
  if (application) params.set("application", application);
  if (plan) params.set("plan", plan);
  if (interval) params.set("interval", interval);
  if (currency) params.set("currency", currency);
  if (quantity) params.set("quantity", String(quantity));
  if (trial) params.set("trial", "1");
  const query = params.toString();
  const origin = accountOrigin(account?.url);
  if (origin && account?.ready) return `${origin}/souscrire${query ? `?${query}` : ""}`;
  return `/souscrire${query ? `?${query}` : ""}`;
}

export function assembleCommerce({ products, source, reason, accountUrl }) {
  const url = accountOrigin(accountUrl);
  return {
    products: Array.isArray(products) ? products : [],
    source: source || "unavailable",
    reason: reason || "",
    account: { url, ready: Boolean(url) },
  };
}
