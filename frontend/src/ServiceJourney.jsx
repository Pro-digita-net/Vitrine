import React, { useEffect, useRef, useState } from "react";
import { ArrowRight } from "lucide-react";
import { expertiseSituations } from "../../shared/data.js";
import { definitionFor, readContent } from "../../shared/siteContent.js";
import { rich } from "./rich.jsx";
import "./journey.css";

const defaults = readContent(definitionFor("expertises")).sections.method.steps;
const journeys = {
  lancement: [
    "À qui vous adressez-vous et comment vos premiers clients vont-ils vous trouver ?",
    "Nous dessinons le parcours entre la découverte de votre activité et le premier contact.",
    "Nous mettons votre site en ligne et testons chaque demande, du formulaire à votre messagerie.",
    "Vous apprenez à actualiser vos contenus et à suivre vos premières demandes.",
  ],
  croissance: [
    "Nous suivons une demande client avec votre équipe pour repérer les doubles saisies.",
    "Nous choisissons avec vous les outils à relier et les tâches à simplifier en priorité.",
    "Nous configurons les accès et testons le nouveau parcours avec un premier groupe.",
    "Vos équipes prennent en main leurs outils sur des cas réels. Nous ajustons avec elles.",
  ],
  incidents: [
    "Qu’est-ce qui bloque, depuis quand et pour qui ? Nous évaluons l’impact sur votre activité.",
    "Nous vous expliquons les pistes de résolution et les précautions à prendre avant d’intervenir.",
    "Nous corrigeons le problème et vérifions avec vous que le travail peut reprendre.",
    "Vous gardez une trace de l’intervention et les bons réflexes si le problème revient.",
  ],
};

export function ServiceJourney({ situations, method }) {
  const [index, setIndex] = useState(0);
  const section = useRef(null);
  const timer = useRef();
  const items = situations.items.filter(item => item.title);
  const selected = items[index] ? index : 0;
  const item = items[selected];
  const scenario = expertiseSituations.find(entry => entry.title === item?.title);
  const cancel = () => clearTimeout(timer.current);
  useEffect(() => {
    const node = section.current;
    if (!node || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        node.classList.add("seen");
        observer.disconnect();
      }
    }, {threshold:.15});
    observer.observe(node);
    return () => { observer.disconnect(); cancel(); };
  }, [situations.visible,items.length]);
  if (!situations.visible || !item) return null;
  const choose = i => { cancel(); setIndex(i); };
  function move(event,i) {
    const next = {ArrowDown:i+1,ArrowRight:i+1,ArrowUp:i-1,ArrowLeft:i-1,Home:0,End:items.length-1}[event.key];
    if (next == null) return;
    event.preventDefault();
    const target = (next + items.length) % items.length;
    choose(target);
    event.currentTarget.parentNode.children[target].focus();
  }
  return <section className="journey" ref={section} aria-labelledby="journey-title">
    <div className="journey-inner">
      <div>
        <p className="journey-label">{situations.eyebrow}</p>
        <h2 id="journey-title">{rich(situations.title)}</h2>
        <div className="journey-options" role="group" aria-label="Choisir votre situation">
          {items.map(({title},i) => <button key={title+i} aria-pressed={i===selected}
            aria-controls="journey-answer" onKeyDown={event => move(event,i)} onClick={() => choose(i)}
            onPointerEnter={event => {
              if (event.pointerType === "mouse" && window.matchMedia("(hover:hover)").matches) {
                cancel();
                timer.current = setTimeout(() => choose(i), 110);
              }
            }} onPointerLeave={cancel}>
            <small>0{i+1}</small>{title}<ArrowRight aria-hidden="true" size={22} />
          </button>)}
        </div>
      </div>
      <div id="journey-answer" aria-live="polite" aria-atomic="true">
        {method.visible && <p className="journey-label">{method.eyebrow}</p>}
        <p className="journey-lead">{item.description}</p>
        {method.visible && <ol key={selected}>
          {method.steps.map((step,i) => <li key={step.title+i}>
            <h3>{step.title}</h3>
            <p>{defaults[i]?.description === step.description && defaults[i].title === step.title
              ? journeys[scenario?.id]?.[i] ?? step.description : step.description}</p>
          </li>)}
        </ol>}
      </div>
    </div>
  </section>;
}
