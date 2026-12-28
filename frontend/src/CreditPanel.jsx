import React, { useState } from "react";
import "./credits.css";

// Presentation only. Account owns authorization, quotes, checkout and payment confirmation.
// All labels, amounts and warning states must come from the provider. No client-side charging.
export function CreditPanel({ resource, used, remaining, renewal, warning, packs = [],
  onSelect, quote, checkout, confirmation, busy = false, error }) {
  const [selected, setSelected] = useState(null);
  const current = packs.find(pack => pack.id === selected);
  const priced = current && quote?.packId === current.id && quote.amount;
  return <section className="credit-panel" aria-label={resource} aria-busy={busy}>
    <h2>{resource}</h2>
    {used == null && remaining == null && !renewal && !error && !busy &&
      <p>Aucun relevé de consommation disponible.</p>}
    <dl>
      {used != null && <div><dt>Consommation</dt><dd>{used}</dd></div>}
      {remaining != null && <div><dt>Solde disponible</dt><dd>{remaining}</dd></div>}
      {renewal && <div><dt>Renouvellement</dt><dd>{renewal}</dd></div>}
    </dl>
    {warning && <p className="credit-warning" role="status">{warning}</p>}
    {error && <p role="alert">{error}</p>}
    {confirmation ? <p role="status">{confirmation}</p> : onSelect && packs.length > 0 ? <>
      <fieldset disabled={busy}>
        <legend>Recharge ponctuelle</legend>
        <p>Sans renouvellement automatique. Choisissez une recharge pour vérifier son montant.</p>
        {packs.map(pack => <label key={pack.id}>
          <input type="radio" name={"recharge-" + resource} checked={selected === pack.id}
            onChange={() => { setSelected(pack.id); onSelect(pack.id); }} />
          <span>{pack.label}<small>{pack.terms}</small></span><strong>{pack.amount}</strong>
        </label>)}
      </fieldset>
      <div aria-live="polite">
        {busy && <p>Vérification en cours…</p>}
        {priced && !busy && !error && <>
          <p>Montant à régler <strong>{quote.amount}</strong></p>
          {quote.terms && <p>{quote.terms}</p>}
          {checkout}
        </>}
      </div>
    </> : null}
  </section>;
}
