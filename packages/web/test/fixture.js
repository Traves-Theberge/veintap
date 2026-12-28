window.pageEvents = [];
for (const type of ["pointerdown", "mousedown", "mouseup", "click", "contextmenu", "keydown"]) {
  document.addEventListener(type, (event) => window.pageEvents.push(`${type}:${event.target.id || event.target.localName}:${event.key ?? ""}`));
}
customElements.define("x-card", class extends HTMLElement {
  connectedCallback() {
    const inner = document.createElement("span");
    inner.id = "inside";
    inner.textContent = "In a shadow root";
    this.attachShadow({ mode: "open" }).append(inner);
  }
});
