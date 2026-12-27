import React from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { mountClientSpace } from "@prodigital/espace-client";
import "@prodigital/espace-client/style.css";
import "./client-space.css";

// Account owns the redirect and the full checkout query, including repeated options.
// Render a public label in its selection panel without changing the authentication state.
function SelectionLabel() {
  const { pathname, state } = useLocation();
  const from = state?.from;
  const [selection, setSelection] = React.useState(null);
  React.useEffect(() => {
    if (pathname !== "/connexion" || !from?.startsWith("/souscrire?")) return;
    const controller = new AbortController();
    const params = new URLSearchParams(from.split("?")[1]);
    const panel = root.querySelector("#contenu section:has(> p.break-words) > h2");
    if (!panel) return;
    const period = params.get("interval") === "year" ? "Annuel" : "Mensuel";
    fetch("/api/v1/public/catalog", { signal:controller.signal, credentials:"omit" })
      .then(response => response.json())
      .then(({data}) => {
        const app = data.find(row => row.application === params.get("application"));
        const plan = app?.offers.find(row => row.code === params.get("plan"));
        const text = app?.name && plan?.name ? [app.name, plan.name, period].join(" · ") : "Sélection à vérifier après connexion";
        if (!controller.signal.aborted) setSelection({panel,text,from});
      }).catch(() => {
        if (!controller.signal.aborted) setSelection({panel, text:"Sélection à vérifier après connexion", from});
      });
    return () => controller.abort();
  }, [pathname, from]);
  return selection && selection.from === from && pathname === "/connexion"
    ? createPortal(<span className="pd-choice">{selection.text}</span>,selection.panel) : null;
}

const header = <header className="pd-client-header">
  <a href="/"><img src="/assets/brand/prodigital-connexion.svg" width="36" height="35" alt="" /> ProDigital</a>
  <a href="/">Retour à la vitrine ↗</a>
</header>;
const footer = <footer className="pd-client-footer">
  <a href="/">Retour au site</a><a href="/confidentialite">Confidentialité</a>
</footer>;
const root = document.getElementById("espace-client");
const config = window.__CLIENT_SPACE_CONFIG__;
if (config) {
  mountClientSpace(root, { ...config, header: <>{header}<SelectionLabel /></>, footer });
} else {
  createRoot(root).render(<>{header}<main className="pd-client-unavailable">
    <h1>L’espace client est momentanément indisponible.</h1>
    <a href="/contact">Contacter ProDigital</a>
  </main>{footer}</>);
}
