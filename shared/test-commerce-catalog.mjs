import assert from "node:assert/strict";
import {
  assembleCommerce,
  formatPrice,
  normalizeCatalog,
  offerPriceLabel,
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
