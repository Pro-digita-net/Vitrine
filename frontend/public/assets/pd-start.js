// Avant la configuration et React. Le contenu déjà rendu reste lisible.
(() => {
  const account = document.getElementById("pd-account-loading");
  const host = account || document.getElementById("pd-site-loading");
  if (!host || host.hasAttribute("data-mounted")) return;
  if (!account && document.querySelector("#root:empty")) host.setAttribute("active", "");

  const entry = /^\/espace-client\/(connexion|inscription|mot-de-passe-oublie)\/?$/;
  if (account && entry.test(location.pathname)) {
    host.setAttribute("retry", "");
    host.addEventListener("pd-retry", () => {
      if (!host.hasAttribute("data-mounted") && entry.test(location.pathname)) location.reload();
    });
  }
})();
