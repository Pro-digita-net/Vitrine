import React, { useEffect, useRef, useState } from "react";
import { ArrowRight, Check } from "lucide-react";
import { Link } from "react-router-dom";
import { useSubscription } from "./clientSession.js";
import { accountOrigin, formatPrice, formatMoney, publicPrice, publishedCents, subscribeHref, twoMonthsFree } from "../../shared/commerceCatalog.js";
import "./pricing.css";

const endpoint = "/api/v1/public/catalog";
const periodName = { month: "mois", year: "an" };
const money = (row, tax, currency) => {
  const cents = tax?.regime === "vat" ? row?.incl_tax_cents : row?.excl_tax_cents;
  if (!Number.isFinite(cents)) return "";
  return formatMoney(cents, currency) + (tax?.regime === "vat" ? " TTC" : "");
};

function usePublicData(url, body, retry) {
  const [result, setResult] = useState({});
  const key = JSON.stringify([url,body,retry]);
  useEffect(() => {
    if (!url) return;
    const controller = new AbortController();
    const { signal } = controller;
    let timer;
    const load = async () => {
      try {
        const response = await fetch(url, { signal, credentials: "omit", ...(body ? {
          method: "POST", headers: { "Content-Type": "application/json" }, body,
        } : {}) });
        if (signal.aborted) return;
        if (response.status === 429) {
          const wait = response.headers.get("Retry-After");
          const ms = wait && !Number.isFinite(Number(wait)) ? Date.parse(wait) - Date.now() : Number(wait) * 1000;
          timer = setTimeout(load, Math.max(1000, ms || 3000));
          return;
        }
        if (!response.ok) throw new Error();
        const { data } = await response.json();
        if (!data) throw new Error();
        if (!signal.aborted) setResult({ key, data });
      } catch {
        if (!signal.aborted) setResult({ key, failed: true });
      }
    };
    timer = setTimeout(load, body ? 250 : 0);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [url, body, key]);
  return { ...result, busy: Boolean(url && result.key !== key) };
}

function PathToAccount({ account, path, children }) {
  const base = account.subscribe_base === "/espace-client" ? "/espace-client" : accountOrigin(account.subscribe_base ?? account.url);
  if (!base || !path?.startsWith("/souscrire?")) return null;
  return <a className="rate-action" href={base + path}>{children} <ArrowRight size={18} /></a>;
}

export function SubscriptionAction({ subscription, offer }) {
  if (subscription.plan === offer.code) return <button type="button" className="rate-action" disabled>
    <Check size={18} aria-hidden="true" />Votre offre actuelle
  </button>;
  if (!subscription.changeHref) return null;
  return <a className="rate-action" href={subscription.changeHref + encodeURIComponent(offer.code)}>
    Passer à {offer.name} <ArrowRight size={18} aria-hidden="true" />
  </a>;
}

export function SubscriptionNotice({ subscription }) {
  if (!subscription || subscription.changeHref) return null;
  return <p className="subscription-notice">Votre entreprise a déjà un abonnement. Demandez au responsable de le modifier.</p>;
}

function Configure({ product, offer, interval, currency, account, subscription, onClose, choose }) {
  const [quantity, setQuantity] = useState(offer.prices.find(p => p.interval === interval && p.currency === currency)?.starting?.licenses ?? offer.min_licenses ?? 1);
  const [chosen, setChosen] = useState({});
  const [retry, setRetry] = useState(0);
  const modules = product.offers.filter(o => o.kind === "option" && offer.compatible_options.includes(o.code));
  const options = modules.filter(m => chosen[m.code] > 0).map(m => ({
    code: m.code, quantity: m.per_license ? Number(quantity) : chosen[m.code],
  }));
  const ready = Number.isSafeInteger(Number(quantity)) && Number(quantity) >= (offer.min_licenses ?? 1)
    && (offer.max_licenses == null || quantity <= offer.max_licenses)
    && modules.every(m => !chosen[m.code] || (Number.isSafeInteger(chosen[m.code]) && chosen[m.code] >= 0 && (m.max_licenses == null || chosen[m.code] <= m.max_licenses)));
  const body = JSON.stringify({ application: product.application, plan: offer.code, interval, currency, quantity: Number(quantity), options });
  const result = usePublicData(ready ? endpoint + "/configure" : null, body, retry);
  const data = ready && !result.busy ? result.data : null;
  const fresh = data && !result.busy;
  const missing = fresh ? (data.completed_options || []).filter(item => !chosen[item.code] && modules.some(m => m.code === item.code)) : [];
  const recommended = fresh && data.recommendation;
  const update = (code, value) => setChosen(old => ({ ...old, [code]: value }));
  return <section className="config" aria-label="Configuration">
    <div>
      <h2>{offer.name}</h2>
      <label className="quantity">Nombre de licences
        <input type="number" min={offer.min_licenses ?? 1} max={offer.max_licenses ?? undefined} step="1" value={quantity}
          onChange={e => setQuantity(e.target.value)} />
      </label>
      {modules.length > 0 && <fieldset><legend>Modules à la carte</legend>
        {modules.map(m => <label key={m.code} className="module">
          {m.features_included.length || m.per_license ?
            <input type="checkbox" checked={Boolean(chosen[m.code])} onChange={e => update(m.code, e.target.checked ? 1 : 0)} />
            : <input type="number" min="0" max={m.max_licenses ?? undefined} value={chosen[m.code] ?? 0}
                onChange={e => update(m.code, e.target.value === "" ? "" : Number(e.target.value))} />}
          <span>{m.name}{m.per_license && " · par licence"}<small>{m.description}</small></span>
        </label>)}
      </fieldset>}
    </div>
    <aside aria-live="polite" aria-busy={result.busy}>
      <button className="rate-link" onClick={onClose}>Fermer la configuration</button>
      {!ready && <p>Vérifiez les quantités et les limites indiquées pour cette offre.</p>}
      {ready && !result.busy && result.failed && <><p>Le calcul est momentanément indisponible.</p>
        <button className="rate-link" onClick={() => setRetry(retry + 1)}>Réessayer</button></>}
      {result.busy && <p>Calcul en cours…</p>}
      {data && <>
        {data.lines?.map(line => <div className="total-line" key={line.code}><span>{line.name} × {line.quantity}</span><b>{money(line, data.tax, currency)}</b></div>)}
        {data.total && <p className="total">{money(data.total, data.tax, currency)} / {periodName[interval]}</p>}
        {data.tax?.mention && <p>{data.tax.mention}</p>}
        {interval === "year" && Number.isFinite(data.per_month_cents) && <p>Soit {formatMoney(data.per_month_cents, currency)} par mois</p>}
        {data.trial_days > 0 && <p>Essai de {data.trial_days} jours</p>}
        {fresh && data.issues?.map((issue,i) => <p key={i}>{issue.message}</p>)}
        {missing.length > 0 && <button className="rate-link" onClick={() => setChosen(Object.fromEntries(data.completed_options.map(m => [m.code,m.quantity])))}>
          Ajouter {missing.map(x => modules.find(m => m.code === x.code).name).join(", ")}
        </button>}
        {fresh && data.valid === true && product.subscribable && money(data.total, data.tax, currency) &&
          (subscription ? subscription.plan !== offer.code && <SubscriptionAction subscription={subscription} offer={offer} />
            : <PathToAccount account={account} path={data.subscribe_path}>Souscrire</PathToAccount>)}
        {recommended && <div className="suggestion"><p>{recommended.message}</p>
          <strong>{recommended.name} · {money(recommended.total, data.tax, currency)}</strong>
          <button className="rate-link" onClick={() => choose({...recommended, tax:data.tax})}>Choisir {recommended.name}</button></div>}
      </>}
    </aside>
  </section>;
}

const states = { excluded:"Non incluse", option:"À la carte", unlimited:"Illimité" };
function licenseInfo(offer, published, price) {
  const limits = published?.licenses;
  const included = limits?.included ?? price?.licenses?.included ?? price?.starting?.licenses;
  const max = limits?.max ?? offer.max_licenses;
  const extra = price?.licenses?.extra_amount_cents ?? (price?.interval === "month" ? limits?.extra_amount_cents : null);
  const unit = price?.tax?.regime === "vat"
    ? price.tax_behavior === "inclusive" ? " TTC" : price.tax_behavior === "exclusive" ? " HT" : ""
    : "";
  return {
    included, max,
    supplement: Number.isFinite(extra) && extra > 0 && periodName[price.interval]
      ? formatMoney(extra, price.currency) + unit + " / " + periodName[price.interval] : null,
  };
}

function comparisonGroups(offers, published, categories, interval, currency) {
  const limits = offers.map(offer => licenseInfo(offer, published.find(o => o.code === offer.code),
    offer.prices.find(p => p.interval === interval && p.currency === currency)));
  const rows = [["included","Licences comprises"],["max","Plafond de licences"],["supplement","Par licence supplémentaire"]]
    .filter(([key]) => limits.some(item => item[key] != null))
    .map(([code,name]) => ({ code, name, cells:Object.fromEntries(offers.map((offer,i) => [offer.code,{ value:limits[i][code] }])) }));
  const quotas = categories.flatMap(group => group.rows.filter(row => row.kind === "quota" && (row.code !== "users.max" || !rows.length)));
  const features = categories.map(group => ({ ...group, rows:group.rows.filter(row => row.kind !== "quota") }));
  return [{ code:"license-terms", name:"Licences", rows },
    { code:"usage-limits", name:"Quotas et limites", rows:quotas }, ...features].filter(group => group.rows.length);
}

function cellLabel(cell) {
  return cell?.text || (cell?.value ?? states[cell?.state] ?? (cell?.state === "included" ? "Incluse" : "—"));
}

function Matrix({ offers, groups }) {
  const [differences, setDifferences] = useState(false);
  const [filter, setFilter] = useState("");
  const query = filter.toLocaleLowerCase("fr").trim();
  const shown = groups.map(group => ({ ...group, rows: group.rows.filter(row => {
    if (!(row.name + " " + group.name).toLocaleLowerCase("fr").includes(query)) return false;
    const first = cellLabel(row.cells[offers[0].code]);
    return !differences || offers.some(o => cellLabel(row.cells[o.code]) !== first);
  }) })).filter(group => group.rows.length);
  useEffect(() => {
    if (groups.length && window.location.hash === "#comparatif") document.getElementById("comparatif")?.scrollIntoView();
  }, [Boolean(groups.length)]);
  if (!groups.length) return null;
  return <section className="matrix" id="comparatif">
    <h2>Comparer les offres</h2>
    <div className="matrix-controls">
      <label>Rechercher un quota ou une fonctionnalité<input type="search" value={filter} onChange={e => setFilter(e.target.value)} /></label>
      {offers.length > 1 && <label className="differences">
        <input type="checkbox" checked={differences} onChange={e => setDifferences(e.target.checked)} />
        Afficher les différences uniquement
      </label>}
    </div>
    {!shown.length ? <p role="status">Aucun résultat.</p> :
    <div className="matrix-scroll" tabIndex={0} role="region" aria-label="Comparatif des fonctionnalités, défilement horizontal">
      <table><thead><tr><th scope="col">Critères</th>{offers.map(o => <th key={o.code} scope="col">{o.name}</th>)}</tr></thead>
      {shown.map(group => <tbody key={group.code}>
        <tr><th scope="rowgroup" colSpan={offers.length+1}>{group.name}</th></tr>
        {group.rows.map(row => <tr key={row.code}>
          <th scope="row">{row.name}{row.description && <small>{row.description}</small>}</th>
          {offers.map(o => {
            const label = cellLabel(row.cells[o.code]);
            return <td key={o.code}>{label === "Incluse" ? <>
              <Check size={20} strokeWidth={2.5} aria-hidden="true" />
              <span className="sr-only">Incluse</span>
            </> : label}</td>;
          })}
        </tr>)}
      </tbody>)}</table>
    </div>}
  </section>;
}

function fallbackGroups(product, plans) {
  const names = new Map(product.features.map(f => [f.code, f.label || f.name]));
  const codes = new Set(plans.flatMap(o => o.features_included).filter(code => names.has(code)));
  return [{ code:"published", name:"Fonctionnalités publiées", rows:[...codes].map(code => ({
    code, kind:"feature", name:names.get(code),
    cells:Object.fromEntries(plans.map(o => [o.code, {state:o.features_included.includes(code) ? "included" : o.features_excluded.includes(code) ? "excluded" : ""}])),
  })) }].filter(g => g.rows.length);
}

export function ProductPricing({ product, account }) {
  const subscription = useSubscription(product.application);
  const plans = product.offers.filter(o => o.kind !== "option");
  const currencies = [...new Set(plans.flatMap(o => o.prices.map(p => p.currency)))];
  const [unit, setUnit] = useState("");
  const currency = currencies.includes(unit) ? unit : currencies[0];
  const [period, setPeriod] = useState("month");
  const [config, setConfig] = useState("");
  const [retry, setRetry] = useState(0);
  const configRef = useRef(null);
  const controls = useRef(null);
  const [picked, setPicked] = useState(null);
  const url = endpoint + "/" + encodeURIComponent(product.application) + "/comparison" + (currency ? "?currency="+encodeURIComponent(currency) : "");
  const result = usePublicData(url, null, retry);
  const comparison = !result.busy && result.data?.application === product.application && result.data.currency === currency ? result.data : null;
  const published = comparison?.offers || [];
  const categories = comparison?.categories || fallbackGroups(product, plans);
  const available = ["month","year"].filter(key => plans.some(o => o.prices.some(p => p.interval === key && p.currency === currency)));
  const interval = available.includes(period) ? period : available[0];
  const groups = comparisonGroups(plans, published, categories, interval, currency);
  const configured = plans.find(o => o.code === config && o.prices.some(p => p.interval === interval && p.currency === currency));
  const selectPlan = code => {
    setConfig(code);
    requestAnimationFrame(() => (code ? configRef : controls).current?.focus());
  };
  if (!plans.length) return <p>Aucune offre publiée pour {product.name}.</p>;
  const filters = <div className="rate-period" ref={controls} tabIndex={-1}>
    {currencies.length > 1 && <label>Devise <select value={currency} onChange={e => {setUnit(e.target.value); setConfig("");setPicked(null);}}>{currencies.map(c => <option key={c}>{c}</option>)}</select></label>}
    {available.length > 1 && <div role="group" aria-label="Fréquence de facturation" className={"frequency " + interval}>
      {available.map(k => <button key={k} aria-pressed={interval === k} onClick={() => {setPeriod(k);setPicked(null);}}>{k === "month" ? "Mensuel" : "Annuel"}</button>)}
    </div>}
  </div>;
  const matrix = <Matrix key={product.application} groups={groups} offers={plans} />;
  return <>
    <div className="rate-top"><h2>Les offres <em>{product.name}</em></h2>{filters}</div>
    {result.failed && !result.busy && plans.some(o => o.offer_type) && <p role="status">Comparatif détaillé indisponible. <button className="rate-link" onClick={() => setRetry(retry+1)}>Réessayer</button></p>}
    <SubscriptionNotice subscription={subscription} />
    <div className="rate-list" data-count={plans.length} aria-label="Offres" role="region">
      {plans.map(offer => {
        const detail = published.find(o => o.code === offer.code);
        const current = subscription?.plan === offer.code;
        const solo = offer.code === "solo";
        const description = solo && product.application === "atlas"
          ? "Idéale pour les indépendants et les micro-entrepreneurs"
          : detail?.description || offer.description;
        const prices = Object.fromEntries(offer.prices.filter(p => p.currency === currency).map(p => [p.interval, p]));
        const price = prices[interval];
        const value = detail?.prices?.[interval];
        const from = detail?.from ?? (offer.offer_type === "custom" || (price?.starting?.licenses != null && offer.max_licenses > price.starting.licenses));
        const {included:count, max, supplement} = licenseInfo(offer, detail, price);

        const trial = detail?.trial_days ?? offer.trial_days;
        const custom = offer.offer_type === "custom";
        const selected = picked?.plan === offer.code;
        const cents = selected ? publishedCents(picked.total) : publishedCents(value) ?? publishedCents(price);
        const tax = selected ? picked.tax : comparison?.tax ?? price?.tax;
        const amount = cents !== null ? publicPrice(cents, currency, interval, tax) : "";
        const quantity = selected ? picked.quantity : price?.starting?.licenses ?? offer.min_licenses;
        const purchasable = product.subscribable && price && price.billing_model !== "custom" && price.starting !== null;
        return <article key={offer.code} className={(subscription ? current : offer.highlighted || selected) ? "rate featured" : "rate"}>
          <div><h3>{offer.name}</h3>
            {solo && description && <span>{description}</span>}
            {count != null && <span>{count} licence{count>1 ? "s" : ""} incluse{count>1 ? "s" : ""}</span>}
            {max != null && count != null && max > count && <span>Jusqu’à {max} licences</span>}
            {supplement && <span>Licence supplémentaire · {supplement}</span>}
          </div>
          <div>{(solo || from) && !selected && amount && <span>À partir de</span>}
            <strong>{amount || (price ? formatPrice(price) : "Tarif non publié pour cette période")}</strong>
            {trial > 0 && <span>Essai de {trial} jour{trial>1 ? "s" : ""}</span>}
            {value && comparison.tax?.mention && <span>{comparison.tax.mention}</span>}
            {interval === "year" && !selected && amount && twoMonthsFree(detail?.prices ?? prices) && <mark>2 mois offerts</mark>}
            {interval === "year" && !selected && Number.isFinite(value?.per_month_cents) && <span>Soit {formatMoney(value.per_month_cents,currency)} par mois</span>}
            {offer.prices.filter(p => !periodName[p.interval] && p.currency === currency).map((p,i) => <span key={i}>{formatPrice(p)}</span>)}
          </div>
          <div>{selected && <span>Votre choix · {quantity} licence{quantity>1?"s":""}</span>}
            {subscription && (current || (purchasable && configured !== offer)) && <SubscriptionAction subscription={subscription} offer={offer} />}
            {!subscription && purchasable && configured !== offer && (!custom || selected) && <a className="rate-action" aria-label={"Souscrire à "+offer.name} href={subscribeHref({account, application:product.application,plan:offer.code,interval,currency,quantity})}>Souscrire <ArrowRight size={18}/></a>}
            {purchasable && configured !== offer && (custom || from || max > count || supplement) && <button className={custom ? "rate-action" : "rate-link"} onClick={() => selectPlan(offer.code)}>{custom ? "Configurer" : "Ajuster les licences"}</button>}
            {!subscription && price && price.starting === null && <Link className="rate-link" to={"/contact?solution="+encodeURIComponent(product.name)}>Demander un devis</Link>}
          </div>
        </article>;
      })}
    </div>
    {product.application === "atlas" && <p className="quota-note">Les achats de quotas supplémentaires sont facultatifs. Aucun dépassement n’est facturé automatiquement.</p>}
    {configured && product.subscribable && <div tabIndex={-1} ref={configRef} className="config-anchor">
      <Configure subscription={subscription} key={configured.code + currency} product={product} account={account} offer={configured} currency={currency} interval={interval}
        onClose={() => selectPlan("")} choose={r => {setPicked(r);selectPlan("");}} />
    </div>}
    {groups.length ? matrix : <div id="comparatif" role="status">{result.busy ? "Chargement du comparatif…" : "Comparatif indisponible."}</div>}
  </>;
}
