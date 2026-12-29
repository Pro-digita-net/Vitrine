import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, X } from "lucide-react";
import { definitionFor, readContent, safeHref, SITE_SLUG } from "../../shared/siteContent.js";
import { services as originals } from "../../shared/data.js";
import { publicCopy, imageSrc, useCatalog, useCommerce, usePage, useSite } from "./cms.jsx";
import { rich } from "./rich.jsx";
import { PresentationLink } from "./PresentationChoice.jsx";

// The published CMS overrides keep precedence over the new editorial defaults.
export function editorial(slug, key, values, replacements) {
  const defaults = readContent(definitionFor(slug)).sections[key];
  const result = { ...values };
  for (const [k, value] of Object.entries(replacements)) {
    if (values[k] === defaults[k]) result[k] = value;
  }
  return result;
}

function Action({ to, children, secondary }) {
  const href = safeHref(to) || "/contact";
  const props = { className: secondary ? "btn alt" : "btn", children };
  return href.startsWith("/") ? <Link {...props} to={href} /> : <a {...props} href={href} />;
}

export function Opening() {
  const { hero } = usePage("accueil").sections;
  const commerce = useCommerce();
  const empty = commerce.source === "core" && commerce.products.length === 0;
  const h = editorial("accueil", "hero", hero, {
    eyebrow: "Studio web & informatique", title: "Votre site web.\nVos outils.\n*Un seul studio.*",
    text: "ProDigital crée des sites web, développe ses propres logiciels et accompagne les entreprises au quotidien, du choix des outils à l’assistance informatique.",
    ctaLabel: "Parler de mon projet", italic: "", note: "", captionLeft: "", captionRight: "", mobileText: "",
  });
  const defaults = readContent(definitionFor("accueil")).sections.hero;
  const standard = h.linkTo === defaults.linkTo && h.linkLabel === defaults.linkLabel;
  if (!h.visible) return null;
  return <section className="shell intro">
    <div className="copy">
      <div className="label">{h.eyebrow}</div>
      <h1>{rich(h.title)}</h1>
      {h.italic && <p><em>{h.italic}</em></p>}
      <p>{rich(h.text)}</p>
      {h.mobileText && <p className="mobile-copy">{rich(h.mobileText)}</p>}
      <div className="actions">
        <Action to={h.ctaLink}>{h.ctaLabel} <ArrowRight /></Action>
        {standard && !empty ? <a href="#logiciels" className="btn alt">Découvrir nos logiciels <ArrowDown /></a>
          : <Action secondary to={standard ? "/logiciels" : h.linkTo}>{standard ? "Découvrir nos logiciels" : h.linkLabel} <ArrowRight /></Action>}
      </div>
    </div>
    <figure>
      <img className="office" src={imageSrc(h.image) || "/assets/brand/connexion-office-1254.webp"} alt={h.imageAlt} fetchPriority="high"
        srcSet={h.image ? undefined : "/assets/brand/connexion-office-640.webp 640w, /assets/brand/connexion-office-1254.webp 1254w"}
        sizes="(max-width:760px) 90vw, (max-width:1480px) 42vw, 620px" />
      {h.note && <p>{rich(h.note)}</p>}
      {(h.captionLeft || h.captionRight) && <figcaption>{h.captionLeft} {h.captionRight}</figcaption>}
    </figure>
  </section>;
}

export function ServiceShortcuts() {
  const { services } = useCatalog();
  const links = [["creation-web","Création web"],["conseil-it","Conseil IT & Formation"],["support-it","Support & Assistance IT"]]
    .map(([id,label]) => [services.some(s => s.id === id) ? "/expertises/"+id : "/contact?service="+encodeURIComponent(label),label]);
  return <nav className="service-shortcuts" aria-label="Accès direct aux prestations">
    <div className="shell">{links.map(([path,label]) => <Link key={path} to={path}>{label}<ArrowUpRight aria-hidden="true" /></Link>)}</div>
  </nav>;
}

export function commercialText(presentation, product) {
  const cms = publicCopy(presentation || {});
  const core = publicCopy(product);
  return cms.description || cms.tagline || core.tagline || core.description || product.features?.map(f => f.name).filter(Boolean).slice(0,3).join(" · ") || "";
}

export function ProductView({ product, presentation, detail = false, editorialOnly = false }) {
  const modal = useRef(null);
  const atlas = product.application === "atlas";
  const [slide, setSlide] = useState(0);
  const pictures = [presentation?.image, ...(presentation?.gallery || []).map(item => item.src)].filter(Boolean);
  const media = pictures[slide] || pictures[0];
  const demo = !media && atlas;
  const src = media || (demo ? "/assets/atlas-demo.png" : "");
  const caption = presentation?.gallery?.find(item => item.src === media)?.caption;
  const alt = demo ? "Démonstration Atlas CRM, ventes signées, opportunités et agenda du jour" : caption || presentation?.imageAlt || product.name;
  const offers = editorialOnly ? [] : product.offers.filter(o => o.kind !== "option");
  const trial = offers[0]?.trial_days;
  const description = commercialText(presentation,product);
  const title = product.name === "Atlas CRM" ? <>Atlas <em>CRM</em></> : product.name;
  const path = editorialOnly ? "/contact?solution=" + encodeURIComponent(product.name) : "/logiciels/" + product.application;
  return <div className={src ? "shell show" : "shell show no-picture"}>
    <div>
      {detail ? <h1>{title}</h1> : <h3>{title}</h3>}
      {description && <p>{description}</p>}
      {offers.length > 0 && <Link className="btn" to={path+"#tarifs"}>Voir les tarifs <ArrowRight /></Link>}
      {trial > 0 && offers.every(o => o.trial_days === trial) && <small>Essai de {trial} jour{trial > 1 ? "s" : ""}</small>}
      {editorialOnly ? <Link className="btn" to={path}>Parler de {product.name} <ArrowRight /></Link> :
        detail ? <a className="discover" href="#demonstration">Démonstration <ArrowDown /></a> :
        <Link className="discover" to={path}>Découvrir {product.name} <ArrowUpRight /></Link>}
    </div>
    {src && <figure>
      <button className="enlarge" aria-label={"Agrandir la capture de " + product.name} onClick={() => modal.current.showModal()}>
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      </button>
      <figcaption>{demo ? "Données de démonstration" : caption || product.name}
        {pictures.length > 1 && <button onClick={() => setSlide((slide+1)%pictures.length)}>Capture suivante <ChevronRight /></button>}
        <button onClick={() => modal.current.showModal()}>Agrandir <ArrowUpRight /></button>
      </figcaption>
      <dialog ref={modal} aria-label={alt} onClick={e => { if (e.target === modal.current) modal.current.close(); }}>
        <div><strong>{product.name}</strong><button onClick={() => modal.current.close()}>Fermer <X /></button></div>
        <section className="viewport" tabIndex={0} aria-label="Capture détaillée"><img src={src} loading="lazy" alt={alt} /></section>
      </dialog>
    </figure>}
  </div>;
}

// Both public endpoints can fail together. Retain only public presentation fields for this tab.
const cacheKey = "pd:published-software:v1";
function usePublishedSlides(catalog, commerce) {
  const [previous, setPrevious] = useState([]);
  const published = catalog.source === "cms" && !catalog.preview.active && !catalog.productsUnavailable
    ? catalog.products : null;
  useEffect(() => {
    if (catalog.preview.active) return;
    try {
      if (published && (published.length || commerce.source === "core")) {
        const items = published.map(({ id, application, name, description, tagline, image, imageAlt }) =>
          ({ id, application, name, description, tagline, image, imageAlt }));
        sessionStorage.setItem(cacheKey, JSON.stringify({ at:Date.now(), items }));
        setPrevious(items);
      } else if (commerce.source !== "core") {
        const saved = JSON.parse(sessionStorage.getItem(cacheKey));
        if (saved && Date.now() - saved.at < 3600000 && Array.isArray(saved.items)) setPrevious(saved.items);
      }
    } catch { /* Private browsing can disable session storage. */ }
  }, [published, commerce.source, catalog.preview.active]);
  return published?.length ? published : previous;
}

export function SoftwareShowcase() {
  const commerce = useCommerce();
  const catalog = useCatalog();
  const [code, setCode] = useState("");
  const touch = useRef(null);
  const cms = usePublishedSlides(catalog, commerce);
  const editorialOnly = commerce.source !== "core";
  const items = editorialOnly ? cms : commerce.products;
  if (!editorialOnly && !items.length) return null;
  if (!items.length) return <section id="logiciels" className="atlas" aria-label="Logiciels ProDigital">
    <h2 className="shell software-heading">Nos logiciels <em>ProDigital</em></h2>
    <div className="shell catalog-help"><Link to="/contact">Parler de vos besoins logiciels <ArrowRight /></Link></div>
  </section>;
  const index = Math.max(0, items.findIndex(p => (p.application || p.id) === code));
  const product = items[index];
  const multi = items.length > 1;
  const change = step => {
    const next = items[(items.length + index + step) % items.length];
    setCode(next.application || next.id);
  };
  return <section id="logiciels" tabIndex={-1} aria-label="Logiciels publiés" aria-roledescription={multi ? "carrousel" : undefined}
    className="atlas" onTouchStart={e => { touch.current = e.touches.length === 1 && !e.target.closest("dialog") ? e.touches[0] : null; }}
    onTouchEnd={e => {
      const start = touch.current;
      touch.current = null;
      if (!multi || !start || e.touches.length) return;
      const end = e.changedTouches[0], dx = end.clientX - start.clientX;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(end.clientY - start.clientY)) change(dx < 0 ? 1 : -1);
    }}>
    <h2 className="shell software-heading">Nos logiciels <em>ProDigital</em></h2>
    {multi && <div className="shell switcher">
      <button aria-label="Logiciel précédent" onClick={() => change(-1)}><ChevronLeft /></button>
      <span aria-live="polite" aria-atomic="true">{product.name} · {index + 1} / {items.length}</span>
      <button aria-label="Logiciel suivant" onClick={() => change(1)}><ChevronRight /></button>
    </div>}
    <ProductView key={product.application || product.id} editorialOnly={editorialOnly} product={product} presentation={editorialOnly ? product : catalog.products.find(p => p.application === product.application)} />
  </section>;
}

const serviceCopy = {
  "creation-web": ["Création de sites web", "Vos visiteurs trouvent ce que vous proposez, voient vos réalisations et savent comment vous contacter, même sur téléphone.", "Parler de mon site", "creation-site"],
  "conseil-it": ["Conseil et accompagnement informatique", "Vous hésitez entre plusieurs outils ? Nous comparons les options avec vous et aidons votre équipe à prendre en main la solution choisie.", "Faire le point sur mes outils", "conseil-informatique"],
  "support-it": ["Support et assistance", "Un accès bloqué, un poste en panne ? Nous cherchons la cause avec vous et vous expliquons comment reprendre le travail.", "Demander de l’aide", "assistance-informatique"],
};

export function ServiceList({ heading, index = false, domains }) {
  const { services } = useCatalog();
  const [selected, setSelected] = useState("");
  const current = services.find(s => s.id === selected) || services[0];
  const extra = domains?.visible && domains !== heading && editorial("expertises","domains",domains,{eyebrow:"",title:"",text:""});
  return <section className="work shell" id="prestations">
    <div className="label">{heading.eyebrow}</div>
    {index ? <h1>{rich(heading.title)}</h1> : <h2>{rich(heading.title)}</h2>}
    {heading.text && <div className="work-lead">{rich(heading.text)}</div>}
    {extra?.eyebrow && <div className="label">{extra.eyebrow}</div>}
    {extra?.title && <h2>{rich(extra.title)}</h2>}
    {extra?.text && <div className="work-lead">{rich(extra.text)}</div>}
    {domains?.visible !== false && <div className="spread">
      {index && !extra?.title && <h2 className="sr-only">Nos prestations</h2>}
      <div className="visuals" aria-hidden="true" />
      <div className="lines">{services.map((service, i) => {
        const original = originals.find(s => s.id === service.id);
        const [title, benefit, action, photo] = serviceCopy[service.id] || [];
        const name = service.name === original?.name && title ? title : service.name;
        const text = service.teaser === original?.teaser && benefit ? benefit : service.teaser || service.short || service.description;
        const image = service.image || (photo && service.photo === original?.photo ? "/assets/photos/" + photo + ".jpg" : service.photo);
        return <article className={service === current ? "current" : ""} key={service.id}
          onPointerEnter={e => { if (e.pointerType === "mouse") setSelected(service.id); }} onFocus={() => setSelected(service.id)}>
          {image && <img className={"photo" + (service === current ? " active" : "")} alt="" loading="lazy" decoding="async" src={image} />}
          <span className="num">{service.number || String(i + 1).padStart(2, "0")}</span>
          <div><h3><PresentationLink address={service.presentationUrl} to={"/expertises/" + service.id}>{name}</PresentationLink></h3>
            <p>{text}</p>
            <Link to={"/contact?service=" + encodeURIComponent(service.name)}>{action || "Parler de ce besoin"} <ArrowUpRight /></Link>
          </div>
        </article>;
      })}</div>
    </div>}
  </section>;
}

export function Invitation() {
  const { company, contact } = useSite().sections;
  const band = editorial(SITE_SLUG, "contact", contact, {
    title: "On en *parle ?*", text: "Un projet en tête ou une question à résoudre ? Décrivez-nous votre besoin en quelques mots.", buttonLabel: "Contacter ProDigital",
  });
  return band.visible && <section className="invitation"><div className="shell call">
    <div><h2>{rich(band.title)}</h2><p>{rich(band.text, company.email)}</p></div>
    <div className="reach"><Action to={band.buttonLink}>{band.buttonLabel} <ArrowRight /></Action>
      <a href={"mailto:" + company.email}>{company.email}</a>
    </div>
  </div></section>;
}
