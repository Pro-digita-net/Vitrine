import { useSubscription } from "./clientSession.js";
import { ProductPricing, SubscriptionAction, SubscriptionNotice } from "./Pricing.jsx";
import { commercialText, ProductView, Invitation } from "./Showcase.jsx";
import React from "react";
import { Link, Navigate, useLocation, useParams, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight, ArrowDown, Check } from "lucide-react";
import { useCatalog, useCommerce, usePage, useSite } from "./cms.jsx";
import { rich } from "./rich.jsx";
import { safeHref } from "../../shared/siteContent.js";
import {
  findOffer,
  findProduct,
  formatPrice,
  offerPriceLabel,
  productPriceLabel,
  subscribeHref,
} from "../../shared/commerceCatalog.js";

// Account ne lit actuellement que les périodicités mensuelle et annuelle.
const supported = price => ["month", "year"].includes(price?.interval) && price.billing_model !== "custom" && price.starting !== null;


function Arrow() {
  return <ArrowUpRight size={18} aria-hidden="true" />;
}
function Button({ to = "/contact", children, secondary = false }) {
  const href = safeHref(to) || "/contact";
  const className = `button ${secondary ? "secondary" : ""}`;
  if (href.startsWith("/") && !href.startsWith("/espace-client/")) return <Link className={className} to={href}>{children}<Arrow /></Link>;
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

const destinations = { tarifs:"tarifs", comparer:"comparatif", demonstration:"demonstration", essai:"tarifs" };

export function LegacyCommerce() {
  const { pathname, search } = useLocation();
  const params = new URLSearchParams(search);
  params.set("section", pathname.split("/")[1]);
  return <Navigate replace to={"/logiciels?" + params} />;
}

function ProductCard({ product, fragment }) {
  const presentation = useCatalog().products.find(p => p.application === product.application);
  const description = commercialText(presentation, product);
  const price = productPriceLabel(product);
  return (
    <Link className="commerce-card" to={`/logiciels/${product.application}${fragment}`}>
      <div className="product-meta">
        {product.category && <span className="category-label">{product.category}</span>}
        {price && <span className="availability price"><i />{price}</span>}
      </div>
      <h2>{product.name}</h2>
      {description && <p>{description}</p>}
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
  const [params] = useSearchParams();
  const section = params.get("section");
  const fragment = Object.hasOwn(destinations,section) ? "#" + destinations[section] : "";
  const requested = params.get("logiciel") || params.get("application");
  const selected = requested ? findProduct(commerce.products,requested) : commerce.products.length === 1 && commerce.products[0];
  if (fragment && selected) return <Navigate replace to={"/logiciels/" + selected.application + fragment} />;
  return (
    <>
      <Breadcrumb items={[{ label: { crumb: "logiciels" } }]} />
      <section className="container page-heading catalog-heading">
        <Eyebrow number="CATALOGUE">{heading.eyebrow}</Eyebrow>
        <h1>{rich(heading.title)}</h1>
        <p>{rich(heading.text)}</p>

      </section>
      <section className="container catalog-content">
        {commerce.source === "core" && commerce.products.length ? (
          <div className="commerce-grid">
            {commerce.products.map((product) => <ProductCard product={product} fragment={fragment} key={product.application} />)}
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
  const { hash } = useLocation();
  React.useEffect(() => {
    if (!product || !hash) return;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
  }, [hash, Boolean(product)]);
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
  const features = product.features.map(f => <li key={f.code}>
    <Check aria-hidden="true" /><div>{f.name}{(f.summary || f.description) && <small>{f.summary || f.description}</small>}</div>
  </li>);
  const contact = "/contact?solution=" + encodeURIComponent(product.name);
  return <>
    <div className="pd">
      <section className="atlas software-detail">
        <Breadcrumb items={[{ label: { crumb: "logiciels" }, to: "/logiciels" }, { label: product.name }]} />
        <ProductView detail product={product} presentation={presentation} />
      </section>
      <section className="shell software-demo" id="demonstration">
        <div>
          <h2>Découvrir <em>{product.name}</em></h2>
          <a className="btn" href={product.demo_url || contact}>{product.demo_url ? hero.demoLabel : "Demander une démonstration"} <Arrow /></a>
          {product.docs_url && <a href={product.docs_url}>Documentation <Arrow /></a>}
          {presentation && (presentation.presentationUrl || presentation.links?.length > 0 || presentation.features?.length > 0 || presentation.appUrl) &&
            <Link to={"/solutions/"+presentation.id}>Présentation et ressources <Arrow /></Link>}
          {product.offers.some(o => o.kind !== "option") && product.features.length > 0 && <a href="#comparatif">Comparer les offres <ArrowDown /></a>}
          <Link to={contact}>{hero.contactLabel} <Arrow /></Link>
        </div>
        {product.features.length > 0 && <div>
          <h3>Fonctionnalités</h3>
          <ul>{features.slice(0,4)}</ul>
          {features.length > 4 && <details>
            <summary>Toutes les fonctionnalités ({features.length})</summary>
            <ul>{features.slice(4)}</ul>
          </details>}
        </div>}
      </section>
    </div>
    <section className="container rates" id="tarifs" aria-label="Tarifs et comparaison">
      <ProductPricing key={application} product={product} account={commerce.account} />
    </section>
    <div className="pd"><Invitation /></div>
  </>;
}

export function SubscribePage() {
  const commerce = useCommerce();
  const { heading } = usePage("souscrire").sections;
  const [params] = useSearchParams();
  const application = params.get("application") || "";
  const plan = params.get("plan") || "";
  const subscription = useSubscription(application);
  const product = findProduct(commerce.products, application);
  const offer = findOffer(product, plan);
  const price = offer?.prices.find(p => supported(p) && (!params.get("interval") || p.interval === params.get("interval")) && (!params.get("currency") || p.currency === params.get("currency")));
  const href = subscribeHref({
    account: commerce.account,
    application,
    plan,
    interval: price?.interval,
    currency: price?.currency,
  });
  const external = href.startsWith("http") || href.startsWith("/espace-client/");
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
          {offer?.trial_days ? <p><strong>Essai publié :</strong> {offer.trial_days} jour{offer.trial_days > 1 ? "s" : ""}.</p> : null}
        </div>
        {!product?.subscribable || !price || !offer || offer.kind === "option" ? <Link className="quiet-link" to="/logiciels">Consulter les offres disponibles</Link> : subscription ? (
          <div className="rates subscription-recap">
            <SubscriptionNotice subscription={subscription} />
            <SubscriptionAction subscription={subscription} offer={offer} />
          </div>
        ) : commerce.account.ready ? (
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
