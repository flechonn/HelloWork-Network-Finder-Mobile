const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const core = require("../network-finder-core");

class MockElement {
  constructor(ownerDocument, tagName) {
    this.ownerDocument = ownerDocument;
    this.tagName = tagName;
    this.attributes = new Map();
    this.children = [];
    this.listeners = new Map();
    this.textContent = "";
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  getAttribute(name) {
    return this.attributes.get(name);
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    if (child.id) {
      this.ownerDocument.elements.set(child.id, child);
    }
    return child;
  }

  append(...children) {
    children.forEach((child) => this.appendChild(child));
  }

  addEventListener(name, listener) {
    this.listeners.set(name, listener);
  }

  click() {
    this.listeners.get("click")?.();
  }

  remove() {
    this.parentElement?.children.splice(
      this.parentElement.children.indexOf(this),
      1
    );
    if (this.id) {
      this.ownerDocument.elements.delete(this.id);
    }
  }
}

test("affiche une alerte si Connections.csv manque et permet de la fermer", async () => {
  const document = {
    elements: new Map(),
    createElement(tagName) {
      return new MockElement(this, tagName);
    },
    getElementById(id) {
      return this.elements.get(id) || null;
    },
    querySelector(selector) {
      if (selector === "h1 a[href*='/entreprises/']") {
        return { textContent: "Kaizen" };
      }
      return null;
    },
    querySelectorAll() {
      return [];
    }
  };
  document.body = document.createElement("body");
  document.documentElement = document.createElement("html");
  const contentScript = fs.readFileSync(
    path.join(__dirname, "..", "content.js"),
    "utf8"
  );
  const context = {
    HelloWorkNetworkFinder: core,
    URL,
    browser: { runtime: { getURL: () => "extension://id/Connections.csv" } },
    window: { location: new URL("https://www.hellowork.com/emplois/job-123") },
    document,
    console: { info() {}, warn() {}, error() {} },
    fetch: async () => ({ status: 404, ok: false }),
    MutationObserver: class {
      observe() {}
      disconnect() {}
    },
    setTimeout,
    clearTimeout
  };

  vm.runInNewContext(contentScript, context);
  await new Promise((resolve) => setImmediate(resolve));

  const panel = document.getElementById("hellowork-network-finder");
  assert.ok(panel, "l'alerte doit être affichée");
  assert.equal(panel.getAttribute("role"), "alert");
  assert.ok(
    panel.children.some((child) =>
      child.textContent.includes("Connections.csv manquant")
    )
  );

  const closeButton = panel.children.find(
    (child) => child.getAttribute("aria-label") === "Fermer"
  );
  assert.ok(closeButton, "la pop-up doit avoir un bouton de fermeture");
  closeButton.click();
  assert.equal(document.getElementById("hellowork-network-finder"), null);
});
