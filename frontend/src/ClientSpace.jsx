import React from "react";
import { createPortal } from "react-dom";
import { BrowserRouter, useLocation } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { ClientSpace } from "@prodigital/espace-client";
import "@prodigital/espace-client/style.css";
import { Header, Footer } from "./SiteChrome.jsx";
import { AccountTransitions } from "./AccountTransitions.jsx";
import { AccountGuide } from "./AccountGuide.jsx";
import { ContentProvider } from "./cms.jsx";
import "./hybrid.css";
import "./chrome.css";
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
        if (!app?.name || !plan?.name) return;
        const text = [app.name, plan.name, period].join(" · ");
        if (!controller.signal.aborted) setSelection({panel,text,from});
      }).catch(() => {
        // Keep the original application, plan and interval from Account.
      });
    return () => controller.abort();
  }, [pathname, from]);
  return selection && selection.from === from && pathname === "/connexion"
    ? createPortal(<span className="pd-choice">{selection.text}</span>,selection.panel) : null;
}

const root = document.getElementById("espace-client");
const config = window.__CLIENT_SPACE_CONFIG__;
const header = <Header embedded />;
function ClientFooter() {
  const { pathname } = useLocation();
  const choosing = /^\/choisir-organisation\/?$/i.test(pathname);
  const [secondFactor, setSecondFactor] = React.useState(false);
  React.useLayoutEffect(() => {
    if (!choosing) return;
    // RC10 replaces the chooser in place. Only the MFA panel wraps its heading in an alert.
    const sync = () => setSecondFactor(!!root.querySelector('main [role="alert"] > h1'));
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree: true, childList: true, attributeFilter: ["role"] });
    sync();
    return () => observer.disconnect();
  }, [choosing]);
  const access = /^\/(connexion|inscription|mot-de-passe-oublie|auth\/callback|invitation)\/?$/i.test(pathname);
  return access || (choosing && secondFactor) ? null : <Footer />;
}
const footer = <ClientFooter />;
createRoot(root).render(
  <ContentProvider>
    {config ? <ClientSpace {...config} directLogin header={<>{header}<AccountTransitions /><SelectionLabel /><AccountGuide /></>} footer={footer} />
      : <BrowserRouter>{header}<main id="main" tabIndex={-1} className="pd-client-unavailable">
        <h1>L’espace client est momentanément indisponible.</h1>
        <a href="/contact">Contacter ProDigital</a>
      </main>{footer}</BrowserRouter>}
  </ContentProvider>
);
