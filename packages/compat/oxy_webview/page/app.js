const copyOf = (id) => document.getElementById(id).content.cloneNode(true);

for (const name of ["task-badge", "info-card"]) {
  customElements.define(name, class extends HTMLElement {
    connectedCallback() {
      if (!this.shadowRoot) this.attachShadow({ mode: "open" }).append(copyOf(name));
    }
  });
}

oxy.onState(({ tasks }) => {
  document.querySelector(".tasks").replaceChildren(...tasks.map(({ id, text }) => {
    const row = copyOf("task");
    row.querySelector(".text").textContent = text;
    row.querySelector(".done").addEventListener("click", () => oxy.send({ Done: id }));
    return row;
  }));
  document.querySelector("output").textContent = tasks.length;
});
document.querySelector("form").addEventListener("submit", (event) => {
  event.preventDefault();
  oxy.send({ Add: event.target.text.value });
});

const made = document.createElement("p");
made.className = "made";
made.innerHTML = "Made by <i>a script</i>";
document.querySelector("main").append(made);
