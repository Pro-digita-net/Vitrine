import React, { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { ArrowUp, ArrowUpRight, Menu, X } from "lucide-react";
import { useSite } from "./cms.jsx";
import { safeHref } from "../../shared/siteContent.js";
import { rich } from "./rich.jsx";
import { ClientNavigation } from "./ClientNavigation.jsx";
import { useClientSession } from "./clientSession.js";

function Brand() {
  return (
    <a href="/" className="brand" aria-label="ProDigital, accueil">
      <img src="/assets/brand/prodigital-connexion.svg" alt="" />
      <span>
        ProDigital<span className="brand-dot">®</span>
      </span>
    </a>
  );
}

/** Lien d'un contenu éditable : indépendant du chemin de base d’Account. */
function SmartLink({ to, children, ...props }) {
  const href = safeHref(to) || "/";
  return <a href={href} {...props}>{children}</a>;
}
// Normalize the old Studio labels and aliases, retaining one CMS entry per destination.
const navigation = [
  ["/", "Le studio", "/studio"],
  ["/expertises", "Prestations"],
  ["/logiciels", "Logiciels", "/solutions"],
  ["/formations", "Formations"],
];
function mainLinks(items) {
  return navigation.map(([to, label, alias]) => {
    // Keep the published filter or anchor while migrating old section paths.
    const matches = path => items.find(link => safeHref(link.to).split(/[?#]/)[0] === path);
    const entry = matches(to) || (alias && matches(alias));
    const suffix = entry && to !== "/" ? safeHref(entry.to).match(/[?#].*$/)?.[0] : "";
    return { to: to + (suffix || ""), label };
  });
}
function ClientEntry({ embedded, client, state }) {
  const { pathname, search } = useLocation();
  const to = key => state.links.find(link => link.key === key)?.href;
  const destinations = { home: to("home"), software: to("software"), licences: to("licences"),
    consumption: to("consumption"), billing: to("subscriptions") ?? to("invoices"), profile: to("profile"), settings: to("settings") };
  // Core injoignable : le nom connu reste affiché, sans annoncer une déconnexion.
  return <ClientNavigation fullName={state.user ? `${state.user.firstName} ${state.user.lastName}`.trim() : ""}
    destinations={destinations}
    onLogout={state.user ? () => client.logout({ returnTo: embedded ? "/" : pathname + search }) : undefined} />;
}
export function Header({ embedded = false }) {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width:680px)");
    const sync = () => { setMobile(media.matches); setOpen(false); };
    sync();
    media.addEventListener("change",sync);
    return () => media.removeEventListener("change",sync);
  }, []);
  const {client, state} = useClientSession();
  const entry = <ClientEntry client={client} state={state} embedded={embedded} />;
  const header = useSite().sections.header;
  const toggle = React.useRef(null);
  const [open, setOpen] = useState(false);
  const { pathname, search, hash } = useLocation();
  useEffect(() => {
    setOpen(false);
  }, [pathname, search, hash]);
  useEffect(() => {
    if (!open) return;
    document.querySelector("#main-nav a")?.focus();
    const onKey = (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) { setOpen(false); toggle.current?.focus(); }
    };
    const outside = event => {
      if (!toggle.current?.parentElement.contains(event.target)) setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("focusin", outside);
    document.addEventListener("pointerdown", outside);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("pointerdown", outside);
    };
  }, [open]);
  return (
    <header className={state.user ? "header signed-in" : "header"}>
      <div className="header-inner">
        <Brand />
        <nav
          id="main-nav"
          className={open ? "nav open" : "nav"}
          aria-label={embedded ? "Navigation du site" : "Navigation principale"}
        >
          {header.visible && mainLinks(header.items).map(({to,label}) =>
            embedded ? <a key={to} href={to}>{label}</a> : <NavLink key={to} to={to} end={to === "/"}>{label}</NavLink>)}
          {mobile && open && entry}
        </nav>
        {!mobile && <React.Fragment key={pathname}>{entry}</React.Fragment>}
        <button
          className="menu-button" ref={toggle}
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={open ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}
export function Footer() {
  const { company, footer, social } = useSite().sections;
  const socialLinks = social.visible ? social.links.filter((l) => l.label && safeHref(l.url)) : [];
  const hasCoordinates = company.phone || company.address;
  return (
    <div className="pd"><footer className="footer" itemScope itemType="https://schema.org/Organization">
      <meta itemProp="name" content={company.name} />
      <meta itemProp="url" content="https://pro-digital.net" />
      <meta itemProp="email" content={company.email} />
      <div className="shell">
        <div className="footer-grid">
          <div className="signature"><Brand /><p>{rich(footer.tagline, company.email)}</p></div>
          <div><h2>Le studio</h2>{footer.links.filter(l => !["/solutions", "/logiciels", "/tarifs", "/comparer", "/essai", "/demonstration"].includes(l.to)).map((l,i) =>
            <SmartLink key={i} to={l.to}>{l.label}</SmartLink>)}</div>
          <div><h2>Logiciels</h2>{footer.links.filter(l => ["/solutions", "/logiciels"].includes(l.to)).map((l,i) =>
            <SmartLink key={i} to={l.to}>{l.label}</SmartLink>)}
            {!footer.links.some(l => l.to === "/logiciels") && <a href="/logiciels">Offres et démonstrations</a>}
          </div>
          <button className="up" aria-label="Retour en haut de page" onClick={() => { document.querySelector("#main, #contenu")?.focus({preventScroll:true}); window.scrollTo(0,0); }}><ArrowUp aria-hidden="true" /></button>
        </div>
        <a href={"mailto:" + company.email}>{company.email} <ArrowUpRight size={18} aria-hidden="true" /></a>
      </div>
      {(hasCoordinates || socialLinks.length > 0) && (
        <div className="container footer-extra">
          {hasCoordinates && (
            <address>
              {company.phone && <a href={`tel:${company.phone.replace(/[^+\d]/g, "")}`} itemProp="telephone">{company.phone}</a>}
              {company.address && <span itemProp="address">{rich(company.address)}</span>}
            </address>
          )}
          {socialLinks.length > 0 && (
            <nav aria-label="Réseaux sociaux">
              {socialLinks.map((l, i) => <a key={`${l.url}-${i}`} href={safeHref(l.url)} target="_blank" rel="noopener noreferrer" itemProp="sameAs">{l.label} <ArrowUpRight size={14} aria-hidden="true" /></a>)}
            </nav>
          )}
        </div>
      )}
      <div className="shell footnote">
        <span>© {new Date().getFullYear()} {company.name}</span>
        <span>{footer.bottomText}</span>
        <a href="/confidentialite">{footer.privacyLabel}</a>
      </div>
    </footer></div>
  );
}
