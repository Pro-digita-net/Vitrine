import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useClientSession } from "./clientSession.js";

// RC9 exposes header/footer slots only. Enhance the visible page header, never
// the forms or their state. Missing markup leaves the original screen intact.
function Guide({ page }) {
  const { state } = useClientSession();
  const checkout = useLocation().state?.returnTo?.startsWith("/souscrire");
  const destination = key => state.links.find(link => link.key === key)?.href;

  if (page === "organisations") return <div className="account-guide">
    {checkout ? <>
      <strong>Votre offre est sélectionnée</strong>
      <p>Choisissez ou créez l’entreprise qui utilisera le logiciel. Vous retrouverez ensuite votre souscription.</p>
    </> : <>
    <strong>Une nouvelle entreprise ?</strong>
    <p>Choisissez une offre, puis associez votre entreprise à la souscription avant de confirmer.</p>
    <a href="/logiciels">Voir les logiciels ↗</a>
    </>}
  </div>;
  if (!destination("subscriptions")) return null;
  return <div className="account-guide">
    <strong>Abonnement et accès individuels</strong>
    <p>Résilier un abonnement met fin à l’offre pour toute l’entreprise. Retirer un accès individuel laisse l’abonnement actif.</p>
    {destination("licences") && <p>Pour changer de titulaire, libérez la licence depuis la page Licences, puis attribuez-la à un autre membre.</p>}
    {destination("licences") && <a href={destination("licences")}>Licences et invitations ↗</a>}
    {destination("invoices") && <a href={destination("invoices")}>Mes factures ↗</a>}
  </div>;
}

export function AccountGuide() {
  const { pathname } = useLocation();
  const page = pathname === "/organisations/courante" ? "" : pathname.split("/")[1];
  const [view, setView] = useState(null);
  useEffect(() => {
    if (!["abonnements","organisations"].includes(page)) return;
    const sync = () => {
      const main = document.querySelector(".workspace #contenu");
      const target = main?.querySelector("header h1")?.parentElement;
      if (!target) return setView(null);
      setView(old => old?.target === target && old.page === page ? old : {target,page});
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.getElementById("espace-client"), {childList:true,subtree:true,characterData:true});
    sync();
    return () => observer.disconnect();
  }, [pathname,page]);
  return view?.page === page ? createPortal(<Guide page={page} />,view.target) : null;
}
