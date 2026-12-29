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
    if (url.username || url.password) return "";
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
    name: text(row.label) || name,
    label: text(row.label),
    summary: text(row.summary),
    category: row.category?.code ? { code: text(row.category.code), name: text(row.category.name) } : null,
    position: finite(row.position),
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
    offer_type: text(row.offer_type),
    highlighted: row.highlighted === true,
    per_license: row.per_license === true,
    requires: list(row.requires).map(text).filter(Boolean),
    excludes: list(row.excludes).map(text).filter(Boolean),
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
  if (!("starting" in row) && amount === null && model !== "custom" && model !== "free") return null;
  return {
    amount_cents: amount,
    ...("starting" in row ? { starting: row.starting && Number.isFinite(row.starting.excl_tax_cents) ? {
      licenses: finite(row.starting.licenses), excl_tax_cents: row.starting.excl_tax_cents,
      tax_cents: finite(row.starting.tax_cents), incl_tax_cents: finite(row.starting.incl_tax_cents),
    } : null } : {}),
    licenses: row.licenses ? { included: finite(row.licenses.included), extra_amount_cents: finite(row.licenses.extra_amount_cents) } : null,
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
  const excl = finite(tax.excl_tax_cents);
  const incl = finite(tax.incl_tax_cents);
  return { regime: tax.regime, mention: text(tax.mention), excl_tax_cents: excl, incl_tax_cents: incl };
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
  if ("starting" in price) {
    if (!price.starting) return "Sur devis";
    const vat = price.tax?.regime === "vat";
    const amount = formatMoney(vat ? price.starting.incl_tax_cents : price.starting.excl_tax_cents, price.currency);
    if (!amount) return "Tarif non publié";
    const unit = INTERVALS[price.interval] || price.interval;
    return [amount, vat ? "TTC" : "", unit && "/ " + unit, price.tax?.mention].filter(Boolean).join(" ");
  }
  if (price.billing_model === "custom" || price.amount_cents === null) return "Sur devis";
  if (tiered(price)) return "Tarif par paliers";
  if (price.billing_model === "free" || price.amount_cents === 0) return "Gratuit";
  const vat = price.tax?.regime === "vat";
  const money = formatMoney(vat ? price.tax.excl_tax_cents : price.amount_cents, price.currency);
  if (vat && price.tax.incl_tax_cents == null) return "Tarif non publié";
  if (!money) return "Tarif non publié";
  const interval = INTERVALS[price.interval] || price.interval;
  const model = MODELS[price.billing_model];
  const tax = vat ? `HT (${formatMoney(price.tax.incl_tax_cents, price.currency)} TTC)` : price.tax ? "· " + (price.tax.mention || "TVA non applicable") : price.tax_behavior === "inclusive" ? "TTC" : price.tax_behavior === "exclusive" ? "HT" : "";
  return [money, interval ? `/ ${interval}` : "", model && price.billing_model !== "flat" ? model : "", tax].filter(Boolean).join(" ");
}

export function offerPriceLabel(offer) {
  const prices = offer?.prices ?? [];
  if (!prices.length) return "Tarif non publié";
  if (prices.some(p => "starting" in p)) {
    return prices.map(p => {
      const from = p.starting && (offer.offer_type === "custom" || (p.starting.licenses != null && offer.max_licenses > p.starting.licenses));
      return (from ? "À partir de " : "") + formatPrice(p);
    }).join(" · ");
  }
  if (prices.every((p) => p.billing_model === "custom" || p.amount_cents === null)) return "Sur devis";
  if (prices.some(p => "starting" in p)) {
    return prices.map(p => {
      const from = p.starting && (offer.offer_type === "custom" || (p.starting.licenses != null && offer.max_licenses > p.starting.licenses));
      return (from ? "À partir de " : "") + formatPrice(p);
    }).join(" · ");
  }
  if (prices.every((p) => !tiered(p) && (p.billing_model === "free" || p.amount_cents === 0))) return "Gratuit";
  const priced = prices.filter(flatPriced);
  if (!priced.length) return prices.some(tiered) ? "Tarif par paliers" : "Tarif non publié";
  const lowest = priced.reduce((a, b) => (a.amount_cents <= b.amount_cents ? a : b));
  const label = formatPrice(lowest);
  return priced.length > 1 ? `À partir de ${label}` : label;
}

// Comparer les montants réellement payables, jamais un tarif HT avec un TTC.
export function publishedCents(price) {
  if (!price || price.billing_model === "custom" || price.starting === null) return null;
  const total = price.total ?? price.starting ?? price;
  const cents = total.incl_tax_cents ?? (price.tax?.regime === "franchise" ? total.excl_tax_cents : null)
    ?? (flatPriced(price) ? price.tax?.incl_tax_cents ?? (price.tax_behavior === "inclusive" ? price.amount_cents : null) : null);
  return Number.isSafeInteger(cents) && cents >= 0 ? cents : null;
}

export function publicPrice(cents, currency, interval, tax) {
  const amount = formatMoney(cents, currency).replace(/,00(?=\s)/, "");
  return amount + (tax?.regime === "franchise" ? "" : " TTC") + "/" + INTERVALS[interval];
}

export function productPriceLabel(product) {
  const monthly = (product?.offers ?? []).filter(o => o.kind !== "option")
    .flatMap(o => o.prices.filter(p => p.interval === "month"))
    .map(price => ({ price, cents: publishedCents(price) })).filter(row => row.cents !== null);
  if (!monthly.length) return "";
  // Le catalogue français privilégie l’euro sans convertir d’autres devises.
  const currency = monthly.some(row => row.price.currency === "EUR") ? "EUR" : monthly[0].price.currency;
  const { price, cents } = monthly.filter(row => row.price.currency === currency)
    .reduce((a, b) => a.cents <= b.cents ? a : b);
  return "À partir de " + publicPrice(cents, currency, "month", price.tax);
}

export function twoMonthsFree(prices) {
  const month = publishedCents(prices?.month);
  const year = publishedCents(prices?.year);
  return month > 0 && year === 10 * month;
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
  if (trial) params.set("trial", account?.subscribe_base === "/espace-client" ? "true" : "1");
  const query = params.toString();
  if (account?.subscribe_base === "/espace-client") return "/espace-client/souscrire?" + params;
  const origin = accountOrigin(account?.subscribe_base ?? account?.url);
  if (origin && account?.ready) return `${origin}/souscrire${query ? `?${query}` : ""}`;
  return `/souscrire${query ? `?${query}` : ""}`;
}

export function assembleCommerce({ products, source, reason, accountUrl, subscribeBase }) {
  const url = accountOrigin(accountUrl);
  return {
    products: Array.isArray(products) ? products : [],
    source: source || "unavailable",
    reason: reason || "",
    account: { url, ...(subscribeBase !== undefined ? { subscribe_base: subscribeBase === "/espace-client" ? subscribeBase : accountOrigin(subscribeBase) } : {}), ready: Boolean(subscribeBase === "/espace-client" || accountOrigin(subscribeBase ?? url)) },
  };
}
