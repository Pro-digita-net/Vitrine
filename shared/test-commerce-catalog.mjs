import assert from "node:assert/strict";
import {
  assembleCommerce,
  formatPrice,
  normalizeCatalog,
  offerPriceLabel,
  productPriceLabel,
  twoMonthsFree,
  subscribeHref,
} from "./commerceCatalog.js";

const catalog = normalizeCatalog({
  data: [
    {
      application: "atlas",
      name: "Atlas",
      offers: [
        {
          code: "pro",
          name: "Pro",
          trial_days: 14,
          prices: [{ amount_cents: 1900, currency: "EUR", interval: "month", billing_model: "flat", tax_behavior: "exclusive" }],
        },
        { code: "devis", name: "Sur mesure", prices: [{ amount_cents: null, currency: "EUR", interval: "month", billing_model: "custom" }] },
        { code: "vide", name: "Sans tarif", prices: [] },
      ],
    },
    { application: "", name: "Incomplet" },
  ],
});

assert.equal(catalog.length, 1);
assert.equal(catalog[0].offers.length, 3);
assert.equal(formatPrice(catalog[0].offers[0].prices[0]).replace(/\s/g, " "), "19,00 € / mois HT");
assert.equal(offerPriceLabel(catalog[0].offers[1]), "Sur devis");
// Régime de TVA donné par Core : montants repris tels quels, aucun calcul ici.
const taxed = (tax, over = {}) => offerPriceLabel(normalizeCatalog({ data: [{ application: "x", name: "X", offers: [{ code: "o", name: "O", prices: [{ amount_cents: 4500, currency: "EUR", interval: "month", billing_model: "flat", tax_behavior: "exclusive", tax, ...over }] }] }] })[0].offers[0]).replace(/\s/g, " ");
assert.equal(taxed({ regime: "vat", rate_bp: 2000, excl_tax_cents: 4500, tax_cents: 900, incl_tax_cents: 5400 }), "45,00 € / mois HT (54,00 € TTC)");
assert.equal(taxed({ regime: "vat", rate_bp: 2000, excl_tax_cents: 4500, tax_cents: 900, incl_tax_cents: 5400 }, { amount_cents: 5400, tax_behavior: "inclusive" }), "45,00 € / mois HT (54,00 € TTC)");
assert.equal(taxed({ regime: "franchise", rate_bp: null, excl_tax_cents: 4500, tax_cents: 0, incl_tax_cents: 4500 }), "45,00 € / mois · TVA non applicable");
assert.equal(taxed(null), "45,00 € / mois HT");
assert.equal(taxed({ regime: "inconnu", excl_tax_cents: 1, incl_tax_cents: 1 }), "45,00 € / mois HT");
assert.equal(offerPriceLabel(catalog[0].offers[2]), "Tarif non publié");
// Paliers et tarifs négociés : jamais « Gratuit » ni un montant de base trompeur, comme dans Studio et Account.
const rate = (over) => ({ amount_cents: 0, currency: "EUR", interval: "month", billing_model: "per_unit", tiers: null, ...over });
const steps = [{ up_to: 10, unit_amount_cents: 500 }, { up_to: null, unit_amount_cents: 300 }];
const label = (...prices) => offerPriceLabel(normalizeCatalog({ data: [{ application: "x", name: "X", offers: [{ code: "o", name: "O", prices }] }] })[0].offers[0]);
assert.equal(label(rate({ tiers: steps })), "Tarif par paliers");
assert.equal(formatPrice(rate({ tiers: steps })), "Tarif par paliers");
assert.equal(label(rate({ billing_model: "custom" })), "Sur devis");
assert.equal(label(rate({ billing_model: "free" })), "Gratuit");
assert.match(label(rate({ tiers: steps }), rate({ amount_cents: 1900, billing_model: "flat" })), /^19,00/);
assert.match(label(rate({ billing_model: "custom" }), rate({ amount_cents: 1900, billing_model: "flat" })), /^19,00/);
assert.equal(normalizeCatalog({ data: [] }).length, 0);
assert.equal(normalizeCatalog(null).length, 0);

const local = assembleCommerce({ products: catalog, source: "core", accountUrl: "" });
assert.equal(local.account.ready, false);
assert.equal(subscribeHref({ account: local.account, application: "atlas", plan: "pro", trial: true }), "/souscrire?application=atlas&plan=pro&trial=1");

const remote = assembleCommerce({ products: catalog, source: "core", accountUrl: "https://account.example.test" });
assert.equal(remote.account.ready, true);
assert.equal(
  subscribeHref({ account: remote.account, application: "atlas", plan: "pro", interval: "month" }),
  "https://account.example.test/souscrire?application=atlas&plan=pro&interval=month",
);
assert.equal(subscribeHref({ account: { url: "javascript:alert(1)", ready: true }, application: "atlas" }), "/souscrire?application=atlas");

console.log("commerce-catalog : normalisation, tarifs publiés uniquement, passage Account.");

const embedded = assembleCommerce({ products: catalog, source: "core", subscribeBase: "/espace-client" });
assert.equal(subscribeHref({ account: embedded.account, application: "atlas", plan: "pro", trial: true }),
  "/espace-client/souscrire?application=atlas&plan=pro&trial=true");
const unsafe = assembleCommerce({ products: catalog, source: "core", subscribeBase: "//example.test" });
assert.equal(unsafe.account.ready, false);

const [configured] = normalizeCatalog({ data: [{ application: "test", name: "Test", offers: [{
  code: "config", name: "Configuration", offer_type: "custom", compatible_options: ["a"],
  prices: [{ currency: "EUR", interval: "year", starting: { licenses: 3, excl_tax_cents: 500, incl_tax_cents: 600 }, tax: { regime: "vat" } },
    { interval: "month", starting: null }],
}, { code: "a", name: "A", kind: "option", requires: ["b"], per_license: true }] }] });
assert.equal(configured.offers[0].offer_type, "custom");
assert.match(formatPrice(configured.offers[0].prices[0]), /6,00.*TTC.*an/);
assert.equal(formatPrice(configured.offers[0].prices[1]), "Sur devis");
assert.deepEqual(configured.offers[1].requires, ["b"]);
assert.equal(configured.offers[1].per_license, true);

// Prix d’appel : comparer les tarifs TTC du même mois et de la même devise.
const monthly = (cents, overrides = {}) => ({
  interval: "month", currency: "EUR", tax: { regime: "vat" },
  starting: { incl_tax_cents: cents, excl_tax_cents: 400 }, ...overrides,
});
const card = (...offers) => productPriceLabel({ offers }).replace(/\s/g, " ");
assert.equal(card(
  { prices: [monthly(2700), monthly(100, { interval: "year" })] },
  { prices: [monthly(500), monthly(80, { currency: "USD" })] },
  { kind: "option", prices: [monthly(50)] },
), "À partir de 5 € TTC/mois");
assert.equal(card({ prices: [monthly(555)] }), "À partir de 5,55 € TTC/mois");
assert.equal(card({ prices: [monthly(0)] }), "À partir de 0 € TTC/mois");
assert.equal(card({ prices: [monthly(null), monthly(-1), monthly(500, { starting: null }), monthly(500, { interval: "year" })] }), "");
assert.equal(card({ prices: [rate({ amount_cents: 50, tiers: steps, tax_behavior: "inclusive" })] }), "");
assert.equal(card({ prices: [] }), "");
assert.equal(card(), "");
assert.equal(twoMonthsFree({ month: monthly(500), year: monthly(5000, { interval: "year" }) }), true);
assert.equal(twoMonthsFree({ month: { total: { incl_tax_cents: 501 } }, year: { total: { incl_tax_cents: 5010 } } }), true);
assert.equal(twoMonthsFree({ month: { incl_tax_cents: 500 }, year: { incl_tax_cents: 5001, months_free: 2 } }), false);
assert.equal(twoMonthsFree({ year: { incl_tax_cents: 5000, months_free: 2 } }), false);
assert.equal(twoMonthsFree({ month: monthly(0), year: monthly(0) }), false);
