import React from "react";
import { createRoot } from "react-dom/client";
import { mountClientSpace } from "@prodigital/espace-client";
import "@prodigital/espace-client/style.css";
import "./client-space.css";

const header = <header className="pd-client-header">
  <a href="/"><img src="/assets/brand/prodigital-connexion.svg" width="36" height="35" alt="" /> ProDigital</a>
  <a href="/contact">Contact</a>
</header>;
const footer = <footer className="pd-client-footer">
  <a href="/">Retour au site</a><a href="/confidentialite">Confidentialité</a>
</footer>;
const root = document.getElementById("espace-client");
const config = window.__CLIENT_SPACE_CONFIG__;
if (config) {
  mountClientSpace(root, { ...config, header, footer });
} else {
  createRoot(root).render(<>{header}<main className="pd-client-unavailable">
    <h1>L’espace client est momentanément indisponible.</h1>
    <a href="/contact">Contacter ProDigital</a>
  </main>{footer}</>);
}
