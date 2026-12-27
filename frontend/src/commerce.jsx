import { PresentationLink } from "./PresentationChoice.jsx";
import React, { useMemo } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { useCatalog, useCommerce, usePage, useSite } from "./cms.jsx";
import { rich } from "./rich.jsx";
import { safeHref } from "../../shared/siteContent.js";
import {
  demoProducts,
  findOffer,
  findProduct,
  formatPrice,
  offerPriceLabel,
  productPriceLabel,
  subscribeHref,
  trialOffers,
} from "../../shared/commerceCatalog.js";

// Account ne lit actuellement que les périodicités mensuelle et annuelle.
const supported = price => ["month", "year"].includes(price?.interval) && price.billing_model !== "custom";
const firstPrice = offer => offer.prices.find(supported);

function Arrow() {
  return <ArrowUpRight size={18} aria-hidden="true" />;
}
function Button({ to = "/contact", children, secondary = false }) {
  const href = safeHref(to) || "/contact";
  const className = `button ${secondary ? "secondary" : ""}`;
  if (href.startsWith("/")) return <Link className={className} to={href}>{children}<Arrow /></Link>;
  return <a className={className} href={href}>{children}<Arrow /></a>;
}
function Eyebrow({ number, children }) {
  return (
    <p className="eyebrow">
      <span>{number}</span>
      <i />
      {children}
    </p>
  );
}
function Breadcrumb({ items }) {
  const labels = useSite().sections.labels;
  const text = (label) => (label && typeof label === "object" ? labels[label.crumb] : label);
  return (
    <nav className="breadcrumb container" aria-label="Fil d’Ariane">
      <Link to="/">{labels.home}</Link>
      {items.map((raw, i) => ({ ...raw, label: text(raw.label) })).map((item, i) => (
        <React.Fragment key={i}>
          <span aria-hidden="true">/</span>
          {item.to ? <Link to={item.to}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
        </React.Fragment>
      ))}
    </nav>
  );
}
function ContactBand() {
  const site = useSite();
  const band = site.sections.contact;
  if (!band.visible) return null;
  return (
    <section className="contact-band">
      <div className="container contact-inner">
        <div>
          <Eyebrow number={band.eyebrowNumber}>{band.eyebrow}</Eyebrow>
          <h2>{rich(band.title)}</h2>
        </div>
        <div className="contact-side">
          <p>{rich(band.text, site.sections.company.email)}</p>
          <Button to={safeHref(band.buttonLink) || "/contact"}>{band.buttonLabel}</Button>
        </div>
      </div>
    </section>
  );
}
function Missing() {
  const { content } = usePage("page-introuvable").sections;
  return (
    <section className="container not-found">
      <Eyebrow number="404">{content.eyebrow}</Eyebrow>
      <h1>{rich(content.title)}</h1>
      <p>{rich(content.text)}</p>
      <Button to={safeHref(content.buttonLink) || "/"}>{content.buttonLabel}</Button>
    </section>
  );
}

function CatalogState({ commerce, empty }) {
  if (commerce.source === "core" && commerce.products.length) return null;
  const unavailable = commerce.source !== "core";
  return (
    <div className="empty-state">
      <h2>{unavailable ? empty.unavailableTitle : empty.emptyTitle}</h2>
      <p>{rich(unavailable ? empty.unavailableText : empty.emptyText)}</p>
      <div className="commerce-actions">
        <Button to="/solutions" secondary>Voir les logiciels présentés</Button>
        <Button to="/contact">Nous écrire</Button>
      </div>
    </div>
  );
}

function CommerceNav() {
  return (
    <nav className="commerce-nav" aria-label="Parcours commercial">
      <Link to="/logiciels">Logiciels</Link>
      <Link to="/tarifs">Tarifs</Link>
      <Link to="/comparer">Comparer</Link>
      <Link to="/demonstration">Démonstration</Link>
      <Link to="/essai">Essai</Link>
    </nav>
  );
}

function ProductCard({ product }) {
  return (
    <Link className="commerce-card" to={`/logiciels/${product.application}`}>
      <div className="product-meta">
        {product.category && <span className="category-label">{product.category}</span>}
        <span className="availability price"><i />{productPriceLabel(product)}</span>
      </div>
      <h2>{product.name}</h2>
      {product.tagline && <p className="commerce-tagline">{product.tagline}</p>}
      {product.description && <p>{product.description}</p>}
      <span className="text-link">Voir les offres <ArrowRight size={16} /></span>
    </Link>
  );
}

function PublicPacks({ commerce }) {
  const [packs, setPacks] = React.useState([]);
  const base = (import.meta.env.VITE_PUBLIC_CORE_URL || "").trim();
  React.useEffect(() => {
    if (!base) return;
    const controller = new AbortController();
    let url;
    try {
      url = new URL("/api/v1/catalog/packs", base);
      if (url.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(url.hostname)) throw Error();
    } catch { setPacks(null); return; }
    fetch(url, { credentials: "omit", signal: controller.signal, redirect: "error" })
      .then(async res => {
        if (!res.ok) throw Error();
        const { data } = await res.json();
        if (!Array.isArray(data)) throw Error();
        setPacks(data);
      })
      .catch(() => { if (!controller.signal.aborted) setPacks(null); });
    return () => controller.abort();
  }, [base]);
  const visible = new Set(commerce.products.map(p => p.application));
  const rows = packs?.filter(p => p.software?.length && p.software.every(s => visible.has(s.application)));
  if (!base || !visible.size || rows?.length === 0) return null;
  return <section className="container catalog-content">
    <h2>Packs de logiciels</h2>
    {!rows ? <p>Les packs sont temporairement indisponibles.</p> :
      <div className="commerce-grid">{rows.map(pack => <article key={pack.code} className="commerce-card">
        <h3>{pack.name}</h3>
        <p>{pack.description}</p>
        {pack.software.map(s => <p key={s.application}>{s.name} · {s.plan_name}{!s.required && " (en option)"}</p>)}
        <p>Licences {pack.license_mode === "shared" ? "partagées" : "par logiciel"}
          {pack.included_licenses != null && ` · incluses ${pack.included_licenses}`}
          {pack.min_licenses != null && ` · minimum ${pack.min_licenses}`}
          {pack.max_licenses != null && ` · maximum ${pack.max_licenses}`}</p>
        {pack.prices.map(p => <strong key={[p.application,p.interval,p.currency].join("-")}>
          {p.application && `Option ${pack.software.find(s => s.application === p.application)?.name ?? p.application} · `}{formatPrice(p)}
        </strong>)}
        {!pack.prices.some(p => !p.application) && <p>Tarif indisponible</p>}
        {!!pack.trial_days && <p>Essai de {pack.trial_days} jours si éligible.</p>}
        {commerce.account.ready && pack.prices.some(p => !p.application) && <Button to={commerce.account.url+"/packs?pack="+encodeURIComponent(pack.code)}>Configurer dans Account</Button>}
      </article>)}</div>}
  </section>;
}

export function CommerceCatalog() {
  const commerce = useCommerce();
  const { heading, empty } = usePage("logiciels").sections;
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "logiciels" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="CATALOGUE">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <CommerceNav />
      </section>
      <section className="container catalog-content">
        {commerce.source === "core" && commerce.products.length ? (
          <div className="commerce-grid">
            {commerce.products.map((product) => <ProductCard product={product} key={product.application} />)}
          </div>
        ) : (
          <CatalogState commerce={commerce} empty={empty} />
        )}
      </section>
      <PublicPacks commerce={commerce} />
      <ContactBand />
    </>
  );
}

export function CommerceDetail() {
  const commerce = useCommerce();
  const { application } = useParams();
  const presentation = useCatalog().products.find(p => p.application === application);
  const { hero } = usePage("logiciel-detail").sections;
  const product = findProduct(commerce.products, application);
  if (!product) return commerce.source === "core" ? <Missing /> : (
    <>
      <Breadcrumb items={[{ label: { crumb: "logiciels" }, to: "/logiciels" }, { label: "Logiciel" }]} />
      <section className="container page-heading">
        <h1>Fiche indisponible</h1>
        <p>Le catalogue commercial n’est pas disponible pour le moment. Aucune offre n’est affichée à la place.</p>
        <Button to="/logiciels">Retour au catalogue</Button>
      </section>
    </>
  );
  const offers = product.offers.filter((offer) => offer.kind !== "option");
  const options = product.offers.filter((offer) => offer.kind === "option");
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "logiciels" }, to: "/logiciels" }, { label: product.name }]} />
      <section className="container product-detail-hero">
        <div>
          <div className="product-meta detail-meta">
            {product.category && <span className="category-label">{product.category}</span>}
            <span className="availability price"><i />{productPriceLabel(product)}</span>
          </div>
          <h1>{product.name}</h1>
          {product.tagline && <h2><em>{product.tagline}</em></h2>}
          {product.description && <p>{product.description}</p>}
          <div className="commerce-actions">
            {product.demo_url && <Button to={product.demo_url} secondary>{hero.demoLabel}</Button>}
            <Button to={`/contact?solution=${encodeURIComponent(product.name)}`} secondary>{hero.contactLabel}</Button>
          </div>
          {presentation && <p><PresentationLink address={presentation.presentationUrl} className="quiet-link" to={"/solutions/" + presentation.id}>Présentation et ressources <Arrow /></PresentationLink></p>}
          {product.docs_url && <p><a className="quiet-link" href={product.docs_url} target="_blank" rel="noopener noreferrer">Documentation <ArrowUpRight size={16} /></a></p>}
        </div>
        {(presentation?.logoUrl || product.logo_url) && <img className="detail-visual" src={presentation?.logoUrl || product.logo_url} alt="" />}
      </section>
      {product.features.length > 0 && (
        <section className="container section">
          <h2>Fonctionnalités déclarées</h2>
          <ul className="questions-list">
            {product.features.map((feature) => (
              <li key={feature.code}><Check aria-hidden="true" /><span>{feature.name}{feature.description ? ` — ${feature.description}` : ""}</span></li>
            ))}
          </ul>
        </section>
      )}
      <section className="container section">
        <div className="section-heading split">
          <h2>{hero.offersTitle}</h2>
          <Link className="quiet-link" to={`/comparer?logiciel=${encodeURIComponent(product.application)}`}>Comparer les offres <Arrow /></Link>
        </div>
        {offers.length ? (
          <div className="commerce-offers">
            {offers.map((offer) => (
              <article className="commerce-offer" key={offer.code}>
                <h3>{offer.name}</h3>
                {offer.description && <p>{offer.description}</p>}
                <p className="expertise-price">{offerPriceLabel(offer)}</p>
                {offer.trial_days ? <p>Essai publié : {offer.trial_days} jour{offer.trial_days > 1 ? "s" : ""}.</p> : null}
                {offer.min_licenses || offer.max_licenses ? (
                  <p>Licences : {[offer.min_licenses && `minimum ${offer.min_licenses}`, offer.max_licenses && `maximum ${offer.max_licenses}`].filter(Boolean).join(", ")}.</p>
                ) : null}
                {offer.conditions && <p>{offer.conditions}</p>}
                <ul className="commerce-price-list">
                  {offer.prices.map((price, i) => <li key={`${offer.code}-${i}`}>{formatPrice(price)}</li>)}
                </ul>
                {product.subscribable && firstPrice(offer) && <div className="commerce-actions">
                  <Button to={subscribeHref({ account: commerce.account, application: product.application, plan: offer.code, interval: firstPrice(offer)?.interval, currency: firstPrice(offer)?.currency, trial: false })}>{hero.subscribeLabel}</Button>
                  {offer.trial_days ? <Button secondary to={subscribeHref({ account: commerce.account, application: product.application, plan: offer.code, interval: firstPrice(offer)?.interval, currency: firstPrice(offer)?.currency, trial: true })}>{hero.trialLabel}</Button> : null}
                </div>}
              </article>
            ))}
          </div>
        ) : (
          <p>Aucune offre publique n’est publiée pour ce logiciel.</p>
        )}
        {options.length > 0 && (
          <div className="commerce-options">
            <h3>Options publiées</h3>
            <ul className="questions-list">
              {options.map((option) => <li key={option.code}><Check aria-hidden="true" /><span>{option.name} — {offerPriceLabel(option)}</span></li>)}
            </ul>
          </div>
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function PricingPage() {
  const commerce = useCommerce();
  const { heading } = usePage("tarifs").sections;
  const { empty } = usePage("logiciels").sections;
  const rows = commerce.products.flatMap((product) =>
    product.offers.filter((offer) => offer.kind !== "option").flatMap((offer) =>
      (offer.prices.length ? offer.prices : [null]).map((price) => ({ product, offer, price })),
    ),
  );
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "tarifs" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="TARIFS">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <CommerceNav />
      </section>
      <section className="container catalog-content">
        {commerce.source === "core" && rows.length ? (
          <div className="commerce-table-wrap">
            <table className="commerce-table">
              <caption className="sr-only">Tarifs publiés</caption>
              <thead>
                <tr><th>Logiciel</th><th>Offre</th><th>Tarif publié</th><th>Essai</th><th></th></tr>
              </thead>
              <tbody>
                {rows.map(({ product, offer, price }, i) => (
                  <tr key={`${product.application}-${offer.code}-${i}`}>
                    <td><Link to={`/logiciels/${product.application}`}>{product.name}</Link></td>
                    <td>{offer.name}</td>
                    <td>{price ? formatPrice(price) : "Tarif non publié"}</td>
                    <td>{offer.trial_days ? `${offer.trial_days} jour${offer.trial_days > 1 ? "s" : ""}` : "—"}</td>
                    <td>{product.subscribable && supported(price) ? <Link className="quiet-link" to={subscribeHref({ account: commerce.account, application: product.application, plan: offer.code, interval: price?.interval, currency: price?.currency })}>Souscrire</Link> : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <CatalogState commerce={commerce} empty={empty} />
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function ComparePage() {
  const commerce = useCommerce();
  const { heading } = usePage("comparer").sections;
  const { empty } = usePage("logiciels").sections;
  const [params, setParams] = useSearchParams();
  const selected = params.get("logiciel") || commerce.products[0]?.application || "";
  const product = findProduct(commerce.products, selected);
  const offers = (product?.offers ?? []).filter((offer) => offer.kind !== "option");
  const featureRows = useMemo(() => {
    const codes = new Map();
    for (const feature of product?.features ?? []) codes.set(feature.code, feature.name);
    for (const offer of offers) {
      for (const code of [...offer.features_included, ...offer.features_excluded]) {
        if (!codes.has(code)) codes.set(code, code);
      }
    }
    return [...codes.entries()];
  }, [product, offers]);
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "comparer" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="COMPARAISON">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <CommerceNav />
      </section>
      <section className="container catalog-content">
        {commerce.source === "core" && commerce.products.length ? (
          <>
            <label className="commerce-select">
              Logiciel
              <select value={selected} onChange={(e) => setParams({ logiciel: e.target.value })}>
                {commerce.products.map((item) => <option key={item.application} value={item.application}>{item.name}</option>)}
              </select>
            </label>
            {product && offers.length ? (
              <div className="commerce-table-wrap">
                <table className="commerce-table">
                  <caption className="sr-only">Comparaison des offres de {product.name}</caption>
                  <thead>
                    <tr>
                      <th>Élément publié</th>
                      {offers.map((offer) => <th key={offer.code}>{offer.name}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <th scope="row">Tarif</th>
                      {offers.map((offer) => <td key={offer.code}>{offerPriceLabel(offer)}</td>)}
                    </tr>
                    <tr>
                      <th scope="row">Essai</th>
                      {offers.map((offer) => <td key={offer.code}>{offer.trial_days ? `${offer.trial_days} jours` : "Non publié"}</td>)}
                    </tr>
                    {featureRows.map(([code, name]) => (
                      <tr key={code}>
                        <th scope="row">{name}</th>
                        {offers.map((offer) => (
                          <td key={offer.code}>{offer.features_included.includes(code) ? "Incluse" : offer.features_excluded.includes(code) ? "Non incluse" : "—"}</td>
                        ))}
                      </tr>
                    ))}
                    {[...new Set(offers.flatMap(o => Object.keys(o.quotas)))].map(code => (
                      <tr key={"quota-" + code}>
                        <th scope="row">{product.features.find(f => f.code === code)?.name || code}</th>
                        {offers.map(o => <td key={o.code}>{o.quotas[code] == null ? "—" : JSON.stringify(o.quotas[code])}</td>)}
                      </tr>
                    ))}
                    <tr>
                      <th scope="row">Souscription</th>
                      {offers.map((offer) => (
                        <td key={offer.code}>{product.subscribable && firstPrice(offer) ? <Link className="quiet-link" to={subscribeHref({ account: commerce.account, application: product.application, plan: offer.code, interval: firstPrice(offer)?.interval, currency: firstPrice(offer)?.currency })}>Souscrire</Link> : "—"}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p>Aucune offre publique n’est publiée pour ce logiciel.</p>
            )}
          </>
        ) : (
          <CatalogState commerce={commerce} empty={empty} />
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function DemoPage() {
  const commerce = useCommerce();
  const { heading } = usePage("demonstration").sections;
  const { empty } = usePage("logiciels").sections;
  const withDemo = demoProducts(commerce.products);
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "demonstration" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="DÉMONSTRATION">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <CommerceNav />
      </section>
      <section className="container catalog-content">
        {commerce.source !== "core" ? (
          <CatalogState commerce={commerce} empty={empty} />
        ) : (
          <div className="commerce-grid">
            {commerce.products.map((product) => (
              <article className="commerce-card" key={product.application}>
                <h2>{product.name}</h2>
                {product.description && <p>{product.description}</p>}
                {product.demo_url ? (
                  <a className="button" href={product.demo_url} target="_blank" rel="noopener noreferrer">Ouvrir la démonstration <Arrow /></a>
                ) : (
                  <Button to={`/contact?solution=${encodeURIComponent(product.name)}`} secondary>Demander une démonstration</Button>
                )}
              </article>
            ))}
            {!commerce.products.length && <CatalogState commerce={commerce} empty={empty} />}
            {commerce.products.length > 0 && !withDemo.length && <p>Aucune adresse de démonstration n’est publiée. Vous pouvez demander une démonstration via le formulaire de contact.</p>}
          </div>
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function TrialPage() {
  const commerce = useCommerce();
  const { heading } = usePage("essai").sections;
  const { empty } = usePage("logiciels").sections;
  const rows = trialOffers(commerce.products.filter(p => p.subscribable)).filter(({ offer }) => firstPrice(offer));
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "essai" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="ESSAI">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <CommerceNav />
      </section>
      <section className="container catalog-content">
        {commerce.source === "core" && rows.length ? (
          <div className="commerce-grid">
            {rows.map(({ product, offer }) => (
              <article className="commerce-card" key={`${product.application}-${offer.code}`}>
                <p className="category-label">{product.name}</p>
                <h2>{offer.name}</h2>
                <p>Durée d’essai publiée : {offer.trial_days} jour{offer.trial_days > 1 ? "s" : ""}.</p>
                <p className="expertise-price">{offerPriceLabel(offer)}</p>
                <Button to={subscribeHref({ account: commerce.account, application: product.application, plan: offer.code, interval: firstPrice(offer)?.interval, currency: firstPrice(offer)?.currency, trial: true })}>Poursuivre l’essai</Button>
              </article>
            ))}
          </div>
        ) : commerce.source === "core" ? (
          <div className="empty-state">
            <h2>Aucun essai n’est publié pour le moment.</h2>
            <p>Une offre n’apparaît ici que si une durée d’essai a été publiée dans le catalogue.</p>
            <Button to="/logiciels">Voir les logiciels</Button>
          </div>
        ) : (
          <CatalogState commerce={commerce} empty={empty} />
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function SubscribePage() {
  const commerce = useCommerce();
  const { heading } = usePage("souscrire").sections;
  const [params] = useSearchParams();
  const application = params.get("application") || "";
  const plan = params.get("plan") || "";
  const trial = params.get("trial") === "1";
  const product = findProduct(commerce.products, application);
  const offer = findOffer(product, plan);
  const price = offer?.prices.find(p => supported(p) && (!params.get("interval") || p.interval === params.get("interval")) && (!params.get("currency") || p.currency === params.get("currency")));
  const href = subscribeHref({
    account: commerce.account,
    application,
    plan,
    interval: price?.interval,
    currency: price?.currency,
    trial,
  });
  const external = href.startsWith("http");
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "souscrire" } }]} />
      <section className="container page-heading">
        <Eyebrow number="SOUSCRIPTION">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>
        <div className="commerce-recap">
          <p><strong>Logiciel :</strong> {product?.name || "Non précisé"}</p>
          <p><strong>Offre :</strong> {offer?.name || "Non précisée"}</p>
          {offer && <p><strong>Tarif publié :</strong> {offerPriceLabel(offer)}</p>}
          {trial && offer?.trial_days ? <p><strong>Essai publié :</strong> {offer.trial_days} jour{offer.trial_days > 1 ? "s" : ""}.</p> : null}
          {trial && offer && !offer.trial_days ? <p>Aucune durée d’essai n’est publiée pour cette offre.</p> : null}
        </div>
        {!product?.subscribable || !price || !offer || offer.kind === "option" || (trial && !offer.trial_days) ? <Link className="quiet-link" to="/tarifs">Consulter les offres disponibles</Link> : commerce.account.ready ? (
          <>
            <p>{rich(heading.accountReady)}</p>
            {external ? <a className="button" href={href}>{heading.continueLabel} <Arrow /></a> : <Button to={href}>{heading.continueLabel}</Button>}
          </>
        ) : (
          <>
            <p>{rich(heading.accountMissing)}</p>
            <Button to={`/contact?solution=${encodeURIComponent(product?.name || application || "Souscription")}`}>{heading.contactLabel}</Button>
          </>
        )}
      </section>
      <ContactBand />
    </>
  );
}

export function HomeCommerce() {
  const commerce = useCommerce();
  if (commerce.source !== "core" || !commerce.products.length) return null;
  return (
    <section className="section container home-commerce">
      <div className="section-heading split">
        <div>
          <Eyebrow number="OFFRE">LOGICIELS</Eyebrow>
          <h2>Les logiciels proposés à la souscription.</h2>
        </div>
        <Link className="quiet-link" to="/logiciels">Tout le catalogue <Arrow /></Link>
      </div>
      <div className="commerce-grid">
        {commerce.products.slice(0, 3).map((product) => <ProductCard product={product} key={product.application} />)}
      </div>
    </section>
  );
}
