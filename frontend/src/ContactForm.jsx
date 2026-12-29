import React, { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, CircleAlert, Download, Mail, Plus } from "lucide-react";
import { contactEmail } from "../../shared/data.js";
import {
  buildContactMessage,
  isKnownSubject,
  resolveContactQuestions,
  subjectTopicGroupsOf,
  topicItems,
  topicOf,
} from "../../shared/contactQuestions.js";
import { useCatalog, useSite } from "./cms.jsx";
import { track } from "./tracking.js";
import { rich } from "./rich.jsx";

const ENDPOINT = "/api/contact-requests";
const EMPTY = { given_name: "", family_name: "", email: "", company: "", subject: "", message: "" };
// Clé d'envoi : identique tant que le contenu ne change pas, pour qu'un double
// clic ou un renvoi après coupure réseau ne crée jamais deux demandes.
const newKey = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`);

function unavailableReason(status, code) {
  if (status === 429) return "Plusieurs demandes ont été envoyées récemment. Patientez avant de réessayer."
  if (status === 409) return "Une demande différente a déjà été reçue. Vérifiez votre message avant de le renvoyer."
  if (code === "too_large" || status === 413) return "Votre demande est trop longue. Raccourcissez votre message ou contactez-nous par e-mail."
  if (status === 400) return "Vérifiez les champs signalés puis réessayez."
  if (status === 403 || status === 404 || status === 405) return "Ce formulaire ne peut pas transmettre votre demande. Utilisez le lien de contact par e-mail."
  return "Le service ne répond pas correctement. Vérifiez la réception de votre demande avant de la renvoyer."
}

function networkReason(error) {
  if (error?.name === "TimeoutError" || error?.name === "AbortError")
    return "Le délai de réponse est dépassé. La réception de votre demande n’est pas confirmée."
  if (typeof navigator !== "undefined" && navigator.onLine === false)
    return "Vous semblez hors connexion. Reconnectez-vous puis réessayez sans quitter cette page."
  return "Impossible de joindre le service. Vérifiez votre connexion puis réessayez."
}

const EMAIL_RE = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;

function fieldProblem(input, schema) {
  const value = typeof input.value === "string" ? input.value.trim() : "";
  const question = schema.fields.find((field) => field.id === input.name);
  if (input.name === "message") {
    if (value.length < 10) return "Le message est trop court : décrivez votre demande en au moins 10 caractères.";
    if (value.length > 5000) return "Le message dépasse 5 000 caractères.";
    return "";
  }
  if (input.required && value.length < 1) {
    const named = {
      given_name: "Le prénom est vide.",
      family_name: "Le nom est vide.",
      email: "L’e-mail est vide.",
      topic: "Aucun sujet n’est choisi.",
      subject: "Le sujet précis n’est pas choisi.",
    };
    if (named[input.name]) return named[input.name];
    if (question) return `« ${question.label} » n’est pas renseigné.`;
    return `Le champ « ${input.name || "inconnu"} » est vide.`;
  }
  if (input.name === "email" && value && !EMAIL_RE.test(value)) return "L’e-mail n’a pas une forme valide (exemple : nom@domaine.fr).";
  if (input.name === "given_name" && value.length > 80) return "Le prénom dépasse 80 caractères.";
  if (input.name === "family_name" && value.length > 80) return "Le nom dépasse 80 caractères.";
  if (input.name === "company" && value.length > 150) return "Le nom de l’entreprise dépasse 150 caractères.";
  if (question && value.length > 400) return `La réponse « ${question.label} » dépasse 400 caractères.`;
  return "";
}

// Titre d'étape, dans le style des intertitres du site (numéro bleu, filet, capitales).
function StepTitle({ number, children, as: Tag = "p" }) {
  return <Tag className="form-step-title"><span aria-hidden="true">{number}</span><i aria-hidden="true" />{children}</Tag>;
}

// Une réponse courte (liste aux choix brefs, téléphone) peut partager une ligne avec une autre.
const isShort = (field) => field.type === "tel" || (field.type === "select" && field.options.every(option => option.length <= 26));
// Deux réponses courtes consécutives vont côte à côte ; tout le reste prend la largeur.
function withLayout(fields) {
  const wide = fields.map(() => true);
  for (let i = 0; i < fields.length; i += 1) {
    if (isShort(fields[i]) && fields[i + 1] && isShort(fields[i + 1])) { wide[i] = wide[i + 1] = false; i += 1; }
    else if (isShort(fields[i]) && i === fields.length - 1) wide[i] = false;
  }
  return fields.map((field, i) => ({ field, wide: wide[i] }));
}
// Espace insécable avant ? : ! — la ponctuation ne passe jamais seule à la ligne.
const typo = (text) => text.replace(/ ([?:!])/g, " $1");

function Question({ field, value, onChange, disabled, hideOptionalTag = false, wide = false }) {
  const props = {
    id: `request-${field.id}`,
    name: field.id,
    value: value || "",
    required: field.required,
    onChange,
    disabled,
  };
  return (
    <label htmlFor={props.id} className={wide ? "wide" : undefined}>
      <span className="field-label">{typo(field.label)}{field.required ? <span className="required" aria-hidden="true"> *</span> : !hideOptionalTag && <small> (facultatif)</small>}</span>
      {field.type === "select" ? (
        <select {...props} data-empty={props.value ? undefined : ""}>
          <option value="">Choisir une réponse</option>
          {field.options.map(option => <option key={option}>{option}</option>)}
        </select>
      ) : (
        <input {...props} type={field.type} placeholder={field.placeholder} maxLength={400} />
      )}
    </label>
  );
}

/** Introduction : l'astérisque est rendu comme dans la version d'origine (marque des champs obligatoires). */
function formIntro(text) {
  const parts = String(text).split("*");
  return parts.flatMap((part, i) => (i < parts.length - 1 ? [part, <span key={i} className="required">*</span>] : [part]));
}

export default function ContactForm({ initialSubject = "" }) {
  const catalog = useCatalog();
  const site = useSite().sections;
  const formText = site.form;
  const started = useRef(false);
  const markStarted = () => { if (!started.current) { started.current = true; track("form_start"); } };
  const knownInitial = isKnownSubject(initialSubject, catalog) ? initialSubject : "";
  const [form, setForm] = useState({ ...EMPTY, subject: knownInitial });
  // Premier choix (expertise, « Formations », « Logiciels »…) ; `form.subject` reste le sujet précis.
  const [topic, setTopic] = useState(topicOf(initialSubject, catalog));
  const family = topicItems(topic, catalog);
  const topicEdited = useRef(false);
  useEffect(() => {
    if (!knownInitial || topicEdited.current) return;
    setTopic(topicOf(knownInitial, catalog));
    setForm(previous => previous.subject === knownInitial ? previous : { ...previous, subject: knownInitial });
  }, [knownInitial, catalog]);
  // Keep each subject's draft separately; only the selected subject is exported.
  const [drafts, setDrafts] = useState({});
  const [website, setWebsite] = useState(""); // champ piège anti-robots, invisible
  // idle | sending | sent | invalid | unavailable
  const [status, setStatus] = useState("idle");
  const [feedback, setFeedback] = useState({ message: "", errors: [], code: "" });
  const [receipt, setReceipt] = useState(null);
  const [copyStatus, setCopyStatus] = useState("");
  const keyRef = useRef(newKey());
  const sendingRef = useRef(false);
  const resultRef = useRef(null);

  const schema = resolveContactQuestions(form.subject, catalog);
  const answers = drafts[form.subject] || {};
  const requiredFields = schema.fields.filter(field => field.required);
  const optionalFields = schema.fields.filter(field => !field.required);
  const sending = status === "sending";
  const message = buildContactMessage(form, answers, catalog);
  const emailHref = `mailto:${site.company.email}?subject=${encodeURIComponent(`Projet ProDigital — ${form.subject || "Premier échange"}`)}&body=${encodeURIComponent(message)}`;

  const edited = () => {
    keyRef.current = newKey();
    setCopyStatus("");
    if (status !== "idle") { setStatus("idle"); setFeedback({ message: "", errors: [], code: "" }); }
  };
  const update = (event) => {
    const { name, value } = event.target;
    event.target.setCustomValidity("");
    if (name === "subject") topicEdited.current = true;
    setForm(previous => ({ ...previous, [name]: value }));
    edited();
  };
  const updateTopic = (event) => {
    const { value } = event.target;
    event.target.setCustomValidity("");
    topicEdited.current = true;
    setTopic(value);
    // Une famille attend le choix précis dans la seconde liste ; sinon le choix est le sujet.
    setForm(previous => ({ ...previous, subject: topicItems(value, catalog) ? "" : value }));
    edited();
  };
  const updateAnswer = (event) => {
    const { name, value } = event.target;
    event.target.setCustomValidity("");
    setDrafts(previous => ({ ...previous, [form.subject]: { ...previous[form.subject], [name]: value } }));
    edited();
  };
  const focusResult = () => requestAnimationFrame(() => resultRef.current?.focus());

  const send = async () => {
    if (sendingRef.current) return; // double soumission
    sendingRef.current = true;
    setStatus("sending");
    setFeedback({ message: "", errors: [], code: "" });
    try {
      const response = await fetch(ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": keyRef.current },
        body: JSON.stringify({ ...form, answers, website }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await response.json().catch(() => null);
      if (!data || typeof data !== "object") {
        setFeedback({
          message: unavailableReason(response.status, data?.error),
          errors: [],
          code: "unreadable_response",
        });
        setStatus("unavailable");
        return;
      }
      // La confirmation n'apparaît que si le serveur atteste l'enregistrement.
      if ((response.status === 201 || response.status === 200) && data.id) {
        setReceipt({ id: data.id, email: form.email.trim(), name: form.given_name.trim() });
        setStatus("sent");
        track("form_submit", { label: form.subject.slice(0, 80) });
      } else if ((response.status === 201 || response.status === 200) && !data.id) {
        setFeedback({
          message: unavailableReason(response.status, data?.error),
          errors: [],
          code: data.error || "missing_id",
        });
        setStatus("unavailable");
      } else if (response.status === 400 || response.status === 409 || response.status === 429) {
        setFeedback({
          message: unavailableReason(response.status, data.error),
          errors: Array.isArray(data.errors) ? data.errors : [],
          code: data.error || String(response.status),
        });
        setStatus("invalid");
        track("form_error", { label: data.error || "validation" });
        if (response.status === 409) keyRef.current = newKey();
      } else {
        setFeedback({
          message: unavailableReason(response.status, data.error),
          errors: Array.isArray(data.errors) ? data.errors : [],
          code: data.error || String(response.status),
        });
        setStatus("unavailable");
      }
    } catch (error) {
      setFeedback({ message: networkReason(error), errors: [], code: error?.name || "network" });
      setStatus("unavailable");
    } finally {
      sendingRef.current = false;
      focusResult();
    }
  };

  const submit = (event) => {
    event.preventDefault();
    for (const input of event.currentTarget.elements) {
      if (typeof input.setCustomValidity === "function" && typeof input.value === "string") {
        input.setCustomValidity(fieldProblem(input, schema));
      }
    }
    if (!event.currentTarget.reportValidity()) return;
    void send();
  };
  const restart = () => {
    setForm(EMPTY);
    setDrafts({});
    setTopic("");
    setReceipt(null);
    setStatus("idle");
    keyRef.current = newKey();
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([message], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mon-projet-prodigital.txt";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopyStatus("Message copié. Collez-le dans un e-mail à " + site.company.email + ".");
    } catch {
      setCopyStatus("La copie n’est pas disponible. Vous pouvez télécharger le message ou le sélectionner dans l’aperçu.");
    }
  };

  if (status === "sent" && receipt) {
    return (
      <div className="contact-form">
        <section className="prepared contact-sent" aria-labelledby="sent-heading" role="status">
          <Check aria-hidden="true" />
          <div>
            <h2 id="sent-heading" ref={resultRef} tabIndex={-1}>{formText.successTitle}</h2>
            <p>{formText.successMessage.replaceAll("{prenom}", receipt.name).replaceAll("{email}", receipt.email)}</p>
            <p className="contact-reference">{formText.referenceLabel}<br /><code>{receipt.id}</code></p>
            <button type="button" className="download-link" onClick={restart}>{formText.anotherLabel}</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <form className="contact-form" onSubmit={submit} aria-busy={sending} onChange={markStarted}>
      <h2>{formText.title}</h2>
      <p className="form-intro">{formIntro(formText.intro)}</p>
      <section className="form-step">
      <StepTitle number="01">{formText.stepContact}</StepTitle>
      <div className="form-row">
        <label><span className="field-label">Votre prénom <span className="required" aria-hidden="true">*</span></span><input name="given_name" autoComplete="given-name" value={form.given_name} onChange={update} required maxLength={80} disabled={sending} /></label>
        <label><span className="field-label">Votre nom <span className="required" aria-hidden="true">*</span></span><input name="family_name" autoComplete="family-name" value={form.family_name} onChange={update} required maxLength={80} disabled={sending} /></label>
      </div>
      <div className="form-row">
        <label><span className="field-label">Votre entreprise <small>(facultatif)</small></span><input name="company" autoComplete="organization" value={form.company} onChange={update} maxLength={150} disabled={sending} /></label>
        <label><span className="field-label">Votre e-mail <span className="required" aria-hidden="true">*</span></span><input type="email" name="email" autoComplete="email" value={form.email} onChange={update} required maxLength={200} disabled={sending} /></label>
      </div>
      </section>
      <div className="contact-trap" aria-hidden="true">
        <label>Ne pas remplir ce champ<input name="website" tabIndex={-1} autoComplete="off" value={website} onChange={event => setWebsite(event.target.value)} /></label>
      </div>
      <section className="form-step">
      <StepTitle number="02">{formText.stepSubject}</StepTitle>
      <label><span className="field-label">De quoi souhaitez-vous parler ? <span className="required" aria-hidden="true">*</span></span>
        <select name="topic" value={topic} onChange={updateTopic} required aria-describedby="subject-help" disabled={sending} data-empty={topic ? undefined : ""}>
          <option value="">Choisir un sujet</option>
          {subjectTopicGroupsOf(catalog).map(group => <optgroup key={group.label} label={group.label}>{group.names.map(name => <option key={name}>{name}</option>)}</optgroup>)}
          <hr />
          <option>Autre besoin</option>
        </select>
      </label>
      {family && <label className="contact-subject-detail" key={topic}><span className="field-label">{topic === "Formations" ? "Quelle formation vous intéresse ?" : "Quel logiciel vous intéresse ?"} <span className="required" aria-hidden="true">*</span></span>
        <select name="subject" value={form.subject} onChange={update} required aria-describedby="subject-help" disabled={sending} data-empty={form.subject ? undefined : ""}>
          <option value="">{topic === "Formations" ? "Choisir une formation" : "Choisir un logiciel"}</option>
          {family.map(group => <optgroup key={group.category} label={group.category}>{group.names.map(name => <option key={name}>{name}</option>)}</optgroup>)}
        </select>
      </label>}
      <p className="contact-question-help" id="subject-help" role="status">
        {form.subject ? (requiredFields.length ? `${requiredFields.length} question${requiredFields.length > 1 ? "s" : ""} essentielle${requiredFields.length > 1 ? "s" : ""} ci-dessous, le reste est facultatif.` : "Les précisions ci-dessous sont facultatives.") : family ? (topic === "Formations" ? "Les formations sont classées par thème. Choisissez celle qui vous intéresse pour afficher les questions." : "Les logiciels sont classés par usage. Choisissez celui qui vous intéresse pour afficher les questions.") : "Vous hésitez ? Choisissez « Autre besoin » et expliquez votre situation."}
      </p>
      </section>
      {!form.subject && <section className="form-step">
        <StepTitle number="03">Précisions et pièces jointes</StepTitle>
        <p className="contact-question-help">Choisissez votre sujet pour afficher les questions correspondantes.</p>
      </section>}
      {form.subject && <fieldset className="form-step contact-questions" key={form.subject}>
        <StepTitle number="03" as="legend">{schema.title}</StepTitle>
        <p className="contact-question-help">{schema.hint}</p>
        {requiredFields.map(field => <Question key={field.id} field={field} value={answers[field.id]} onChange={updateAnswer} disabled={sending} />)}
        {!!optionalFields.length && <details className="contact-optional">
          <summary><Plus size={16} aria-hidden="true" /><span className="contact-optional-title">Ajouter des précisions<small>Facultatif · {optionalFields.length} question{optionalFields.length > 1 ? "s" : ""}</small></span></summary>
          <p className="contact-question-help">Renseignez ce que vous savez déjà : nous préparerons un échange plus utile.</p>
          <div className="contact-optional-grid">
            {withLayout(optionalFields).map(({ field, wide }) => <Question key={field.id} field={field} wide={wide} value={answers[field.id]} onChange={updateAnswer} disabled={sending} hideOptionalTag />)}
          </div>
        </details>}
        <details className="contact-optional">
          <summary>Pièces jointes par e-mail</summary>
          <p>Pour joindre des fichiers, <a href={emailHref}>ouvrir la demande dans votre messagerie</a> et y ajouter vos documents. Le formulaire envoie uniquement le texte.</p>
        </details>
      </fieldset>}
      <section className="form-step">
      <StepTitle number="04">{formText.stepMessage === "Votre message" ? "Validation et envoi" : formText.stepMessage}</StepTitle>
      <label><span className="field-label">Votre demande en quelques mots <span className="required" aria-hidden="true">*</span></span>
        <textarea name="message" rows={5} placeholder={form.subject === "Support IT" ? "Présentez votre entreprise, votre organisation actuelle et ce que vous attendez d’un support informatique." : "Présentez votre activité et ajoutez le contexte utile à votre demande."} value={form.message} onChange={update} required minLength={10} maxLength={5000} aria-describedby="message-help" disabled={sending} />
      </label>
      <p id="message-help" className="contact-question-help">{formText.messageHelp}</p>
      </section>
      <div className="form-submit">
      <p className="form-privacy">{rich(formText.privacyNote, site.company.email)}</p>
      <button type="submit" className="button" disabled={sending}>{sending ? "Envoi en cours…" : formText.submitLabel} <ArrowUpRight size={18} aria-hidden="true" /></button>
      </div>

      {status === "invalid" && <section className="prepared contact-alert" role="alert">
        <CircleAlert aria-hidden="true" />
        <div>
          <h3 ref={resultRef} tabIndex={-1}>{formText.errorTitle}</h3>
          <p>{feedback.message}</p>
          {feedback.code && <details className="contact-question-help"><summary>Détail pour l’assistance</summary><p>{feedback.code}</p></details>}
          {!!feedback.errors.length && <ul>{feedback.errors.map(error => <li key={`${error.field}:${error.message}`}>{error.message}</li>)}</ul>}
        </div>
      </section>}

      {status === "unavailable" && <section className="prepared contact-alert" aria-labelledby="unavailable-heading" role="alert">
        <CircleAlert aria-hidden="true" />
        <div>
          <h3 id="unavailable-heading" ref={resultRef} tabIndex={-1}>{formText.unavailableTitle}</h3>
          <p>{feedback.message}</p>
          {feedback.code && <details className="contact-question-help"><summary>Détail pour l’assistance</summary><p>{feedback.code}</p></details>}
          <p>{rich(formText.unavailableText, site.company.email)}</p>
          {!!feedback.errors.length && <ul>{feedback.errors.map(error => <li key={error.field || error.message}>{error.message}</li>)}</ul>}
          <button type="submit" className="button">{formText.retryLabel} <ArrowUpRight size={17} aria-hidden="true" /></button>
          <details className="contact-message-preview"><summary>Envoyer par e-mail à la place</summary>
            <pre>{message}</pre>
            <a className="button secondary" href={emailHref}>Ouvrir ma messagerie <Mail size={17} aria-hidden="true" /></a>
            <div className="contact-message-actions">
              <button type="button" className="download-link" onClick={copy}>Copier le message</button>
              <button type="button" className="download-link" onClick={download}><Download size={16} aria-hidden="true" /> Télécharger le message</button>
            </div>
            <p role="status">{copyStatus}</p>
          </details>
        </div>
      </section>}
    </form>
  );
}
