import React, { useLayoutEffect, useState } from "react";
import { useLocation } from "react-router-dom";

// RC8 exposes slots but owns all actions, OIDC state and error handling.
export function AccountTransitions() {
  const { pathname } = useLocation();
  const [message, setMessage] = useState(null);
  useLayoutEffect(() => {
    const root = document.getElementById("espace-client");
    function sync() {
      const main = root.querySelector("aside.bg-action + main");
      if (pathname === "/connexion") {
        const login = main?.querySelector("button.w-full:not(section *)");
        const label = login?.lastChild;
        if (label?.nodeValue?.trim() === "Continuer avec ProDigital") label.nodeValue = "Se connecter avec ProDigital";
        const reset = main?.querySelector("button.underline")?.lastChild;
        if (reset?.nodeValue === "Mot de passe oublié") reset.nodeValue += " ?";
      }
      if (root.querySelector('[role="alert"]')) return setMessage(null);
      if (pathname === "/auth/callback" && main?.querySelector('[role="status"]'))
        return setMessage("Un instant, nous finalisons votre connexion…");
      if (["/connexion", "/inscription"].includes(pathname) && main?.querySelector('[aria-busy="true"]'))
        return setMessage("Nous ouvrons votre accès ProDigital…");
      const pending = root.querySelector(".grid.min-h-dvh.place-items-center");
      setMessage(pending?.textContent === "Chargement de votre espace…" ? "Nous préparons votre espace…" : null);
    }
    const observer = new MutationObserver(sync);
    observer.observe(root, { subtree:true, childList:true, characterData:true, attributeFilter:["aria-busy","role"] });
    sync();
    return () => observer.disconnect();
  }, [pathname]);
  return message ? <pd-wait key={pathname} message={message} /> : null;
}
