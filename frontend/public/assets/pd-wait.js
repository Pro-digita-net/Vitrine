// Available even while the public configuration or React bundle is pending.
customElements.define("pd-wait", class extends HTMLElement {
  connectedCallback() {
    this.delay = setTimeout(() => this.show(), 450);
    this.deadline = setTimeout(() => this.timeout(), 15000);
  }

  show() {
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "Espace client ProDigital");
    dialog.innerHTML = `
      <svg viewBox="0 0 300 288" aria-hidden="true" fill="#233bff">
        <use href="/assets/brand/prodigital-connexion.svg#haut"/>
        <use href="/assets/brand/prodigital-connexion.svg#bas"/>
      </svg>
      <p role="status"></p>`;
    this.append(dialog);
    dialog.showModal();
    dialog.querySelector("p").textContent = this.getAttribute("message") || "Nous préparons votre espace…";
  }

  timeout() {
    const dialog = this.querySelector("dialog");
    if (!dialog?.open) return;
    dialog.querySelector("svg").remove();
    dialog.querySelector("p").textContent = "Le délai d’attente est dépassé.";
    const help = document.createElement("a");
    help.href = "/contact";
    help.textContent = "Contacter ProDigital";
    dialog.append(help);
    // Never replay an OIDC callback, checkout or payment return.
    if (/^\/espace-client\/(connexion|inscription|mot-de-passe-oublie)\/?$/.test(location.pathname)) {
      const retry = document.createElement("button");
      retry.textContent = "Réessayer";
      retry.onclick = () => location.reload();
      dialog.querySelector("p").after(retry);
    }
  }

  disconnectedCallback() {
    clearTimeout(this.delay);
    clearTimeout(this.deadline);
    this.querySelector("dialog")?.close();
    this.replaceChildren();
  }
});
