import React, { useEffect, useRef, useState } from "react";

// The host supplies only links authorized by Account. No session inference in the public shell.
export function ClientNavigation({ fullName, destinations = {}, onLogout }) {
  const [open, setOpen] = useState(false);
  const container = useRef(null);
  const trigger = useRef(null);
  const links = [
    ...(!destinations.software && destinations.home ? [["home","Mon espace"]] : []),
    ["software", "Mes logiciels"],
    ["licences", "Licences"],
    ["consumption", "Consommations"],
    ["billing", "Abonnements et factures"],
    ["profile", "Mon profil"],
    ["settings", "Paramètres"],
  ].filter(([key]) => /^\/espace-client\/[a-z0-9/-]+(?:[?#].*)?$/i.test(destinations[key]));

  useEffect(() => {
    if (!open) return;
    const outside = event => {
      if (!container.current?.contains(event.target)) setOpen(false);
    };
    const close = event => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  const arrow = <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor"
    strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 19 19 5M6 5H19V18" />
  </svg>;
  if (!fullName?.trim() || typeof onLogout !== "function") {
    return <a className="account-entry" href="/espace-client/connexion">Espace Client {arrow}</a>;
  }
  return <div ref={container} className="client-navigation">
    <button className="account-entry" ref={trigger} aria-expanded={open} aria-controls="client-links"
      onClick={() => { setOpen(!open); }}>
      <span className="client-name">{fullName}</span><span className="client-short">Mon compte</span>{arrow}
    </button>
    <nav id="client-links" aria-label="Mon compte" hidden={!open}>
      {links.map(([key,label]) => <a key={key} href={destinations[key]}>{label}</a>)}
      <button onClick={() => { setOpen(false); trigger.current?.focus(); onLogout(); }}>Se déconnecter</button>
    </nav>
  </div>;
}
