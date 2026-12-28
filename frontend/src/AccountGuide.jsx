import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "react-router-dom";
import { useClientSession } from "./clientSession.js";

// RC7 exposes header/footer slots only. Enhance the visible page header, never
// the forms or their state. Missing markup leaves the original screen intact.
function Guide({ page, cards }) {
  const { state } = useClientSession();
  const checkout = useLocation().state?.returnTo?.startsWith("/souscrire");
  const destination = key => state.links.find(link => link.key === key)?.href;
  const [filter, select] = useState("");
  const names = [...new Set(cards.map(card => card.name))];
  const active = names.includes(filter) ? filter : "";
  useEffect(() => {
    cards.forEach(({element,name}) => element.classList.toggle("pd-filtered", !!active && name !== active));
    return () => cards.forEach(({element}) => element.classList.remove("pd-filtered"));
  }, [cards, active]);

  if (page === "consommations") {
    if (!names.length) return null;
    return <div className="account-guide">
      <label>Relevés par application
        <select value={active} onChange={event => select(event.target.value)}>
          <option value="">Tous les logiciels</option>
          {names.map(name => <option key={name}>{name}</option>)}
        </select>
      </label>
      <p>Un quota absent signifie que le plafond n’est pas renseigné. Aucun dépassement n’est facturé automatiquement.</p>
    </div>;
  }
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
    {destination("team") && <p>Pour changer de titulaire, libérez la licence dans Mon équipe, puis attribuez-la à un autre membre.</p>}
    {destination("team") && <a href={destination("team")}>Accès et invitations ↗</a>}
    {destination("invoices") && <a href={destination("invoices")}>Mes factures ↗</a>}
  </div>;
}

export function AccountGuide() {
  const { pathname } = useLocation();
  const page = pathname === "/organisations/courante" ? "" : pathname.split("/")[1];
  const [view, setView] = useState(null);
  useEffect(() => {
    if (!["consommations","abonnements","organisations"].includes(page)) return;
    const sync = () => {
      const main = document.querySelector(".workspace #contenu");
      const target = main?.querySelector("header h1")?.parentElement;
      if (!target) return setView(null);
      const cards = page !== "consommations" ? [] : [...main.querySelectorAll("section.panel > h2")]
        .filter(h => h.textContent.startsWith("Consommations · "))
        .map(h => ({name:h.textContent.split(" · ").slice(1).join(" · "), element:h.parentElement}));
      setView(old => old?.target === target && old.page === page && old.cards.length === cards.length &&
        cards.every(({name,element},i) => old.cards[i].element === element && old.cards[i].name === name)
        ? old : {target,cards,page});
    };
    const observer = new MutationObserver(sync);
    observer.observe(document.getElementById("espace-client"), {childList:true,subtree:true,characterData:true});
    sync();
    return () => observer.disconnect();
  }, [pathname,page]);
  return view?.page === page ? createPortal(<Guide page={page} cards={view.cards} />,view.target) : null;
}
