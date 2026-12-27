import React from "react";
import { Link } from "react-router-dom";

import { presentationUrl } from "../../shared/presentation.js";

export function PresentationLink({ to, address, children, className }) {
  const href = presentationUrl(address);
  return href
    ? <a href={href} className={className} rel="noreferrer" referrerPolicy="no-referrer">{children}</a>
    : <Link className={className} to={to}>{children}</Link>;
}

export function PresentationChoice({ path, address, onChange, disabled }) {
  const external = address != null;
  const invalid = external && !presentationUrl(address);
  return <fieldset className="a-card a-fields a-presentation" disabled={disabled}>
    <legend>Page de présentation</legend>
    <label><input type="radio" name="presentation" checked={!external} onChange={() => onChange(null)} />
      Page interne <code>{path}</code></label>
    <label><input type="radio" name="presentation" checked={external} onChange={() => onChange("")} />
      Site externe</label>
    {external && <label>Adresse de présentation
      <input type="url" required autoComplete="off" className="a-input" value={address}
        aria-describedby="presentation-help" aria-invalid={invalid} onChange={event => onChange(event.target.value)} />
    </label>}
    <p id="presentation-help" aria-live="polite" className="a-hint">
      {invalid ? "Saisissez une adresse HTTPS complète sans identifiants." : "Le titre et l’image restent sur la carte. Ce choix ne modifie aucun lien de souscription."}
    </p>
  </fieldset>;
}
