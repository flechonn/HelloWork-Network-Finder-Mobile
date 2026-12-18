(() => {
  "use strict";

  const PANEL_ID = "hellowork-network-finder";
  const DEBUG_PREFIX = "[HelloWork Network Finder]";
  const core = globalThis.HelloWorkNetworkFinder;
  const extensionApi = globalThis.browser || globalThis.chrome;

  class ConnectionsFileMissingError extends Error {
    constructor() {
      super("Connections.csv est manquant");
      this.name = "ConnectionsFileMissingError";
    }
  }

  function debug(message, details) {
    if (details === undefined) {
      console.info(`${DEBUG_PREFIX} ${message}`);
    } else {
      console.info(`${DEBUG_PREFIX} ${message}`, details);
    }
  }

  function extractCompanyName() {
    const hostname = window.location.hostname.toLowerCase();
    const isWelcomeToTheJungle =
      hostname === "welcometothejungle.com" ||
      hostname.endsWith(".welcometothejungle.com");
    const isFranceTravail =
      hostname === "francetravail.fr" ||
      hostname.endsWith(".francetravail.fr");
    const selectors = [
      "[data-testid='company-name']",
      "[data-testid*='company-name']",
      "[data-testid*='employer']",
      "[data-qa*='company']",
      "[class*='company-name']",
      "[class*='CompanyName']",
      "[class*='employer-name']",
      "[class*='EmployerName']",
      "[itemprop='hiringOrganization'] [itemtype] [itemprop='name']",
      "[itemprop='hiringOrganization'] [itemprop='name']",
      "[itemprop='hiringOrganization']"
    ];

    if (isFranceTravail) {
      selectors.unshift(
        ".offer-detail-company",
        "[class*='entreprise'] [class*='nom']",
        "[class*='employeur'] [class*='nom']"
      );
    }

    if (isWelcomeToTheJungle) {
      selectors.unshift("main a[href*='/companies/']");
    } else if (!isFranceTravail) {
      selectors.unshift("h1 a[href*='/entreprises/']");
    }

    const searchRoots = [document];
    if (isFranceTravail) {
      const offerElement = document.querySelector("descriptif-offre");
      if (offerElement?.shadowRoot) {
        searchRoots.unshift(offerElement.shadowRoot);
      }
    }

    const readName = (element) =>
      (element?.textContent || "").replace(/\s+/g, " ").trim();

    for (const selector of selectors) {
      for (const root of searchRoots) {
        const element = root.querySelector(selector);
        const text = readName(element);
        if (text && text.length <= 120) {
          return { name: text, source: selector };
        }
      }
    }

    for (const root of searchRoots) {
      const scripts = root.querySelectorAll('script[type="application/ld+json"]');
      for (const script of scripts) {
        try {
          const data = JSON.parse(script.textContent);
          const entries = Array.isArray(data) ? data : [data];
          const queue = [...entries];

          while (queue.length) {
            const entry = queue.shift();
            if (!entry || typeof entry !== "object") {
              continue;
            }

            const company = entry.hiringOrganization?.name;
            if (typeof company === "string" && company.trim()) {
              return {
                name: company.trim(),
                source: "JSON-LD hiringOrganization.name"
              };
            }

            if (Array.isArray(entry["@graph"])) {
              queue.push(...entry["@graph"]);
            }
          }
        } catch {
          // Ignore invalid structured data blocks.
        }
      }
    }

    return { name: "", source: "aucun sélecteur" };
  }

  function waitForCompanyName(timeoutMs = 10000) {
    return new Promise((resolve) => {
      const initialUrl = window.location.href;
      let timeoutId;
      let settled = false;
      const observedRoots = new Set();
      const observer = new MutationObserver(() => {
        if (window.location.href !== initialUrl) {
          finish({ name: "", source: "URL modifiée pendant l'extraction" });
          return;
        }

        observeSearchRoots();
        const extraction = extractCompanyName();
        if (extraction.name) {
          finish(extraction);
        }
      });

      function finish(extraction) {
        if (settled) {
          return;
        }
        settled = true;
        observer.disconnect();
        clearTimeout(timeoutId);
        resolve(extraction);
      }

      function observeSearchRoots() {
        const roots = [document];
        const offerElement = document.querySelector("descriptif-offre");
        if (offerElement?.shadowRoot) {
          roots.push(offerElement.shadowRoot);
        }

        for (const root of roots) {
          const target =
            root.nodeType === Node.DOCUMENT_NODE ? root.documentElement : root;
          if (!target || observedRoots.has(target)) {
            continue;
          }
          observer.observe(target, {
            childList: true,
            subtree: true
          });
          observedRoots.add(target);
        }
      }

      observeSearchRoots();
      timeoutId = setTimeout(
        () => finish({ name: "", source: "délai d'attente dépassé" }),
        timeoutMs
      );

      const extraction = extractCompanyName();
      if (extraction.name) {
        finish(extraction);
      }
    });
  }

  async function loadContacts() {
    const resourceUrl = extensionApi.runtime.getURL("Connections.csv");
    debug("Chargement de l'export LinkedIn", { resourceUrl });

    const response = await fetch(resourceUrl, {
      cache: "no-store"
    });

    debug("Réponse HTTP pour Connections.csv", {
      status: response.status,
      ok: response.ok
    });

    if (!response.ok) {
      if (response.status === 404) {
        throw new ConnectionsFileMissingError();
      }
      throw new Error(`Impossible de charger Connections.csv (${response.status})`);
    }

    const csv = await response.text();
    const contacts = core.parseConnectionsCsv(csv);
    debug("Contacts chargés", { count: contacts.length });
    return contacts;
  }

  function createPanel(label) {
    document.getElementById(PANEL_ID)?.remove();

    const panel = document.createElement("aside");
    panel.id = PANEL_ID;
    panel.setAttribute("aria-label", label);

    const closeButton = document.createElement("button");
    closeButton.type = "button";
    closeButton.className = "hw-network-finder-close";
    closeButton.setAttribute("aria-label", "Fermer");
    closeButton.textContent = "×";
    closeButton.addEventListener("click", () => panel.remove());
    panel.appendChild(closeButton);

    return panel;
  }

  function appendPanel(panel) {
    const host =
      document.querySelector("main") ||
      document.querySelector("#main") ||
      document.body;
    host.appendChild(panel);
  }

  function renderMissingConnectionsFile() {
    const panel = createPanel("Fichier Connections.csv manquant");
    panel.className = "hw-network-finder-error";
    panel.setAttribute("role", "alert");

    const heading = document.createElement("strong");
    heading.className = "hw-network-finder-heading";
    heading.textContent = "Fichier Connections.csv manquant";

    const message = document.createElement("p");
    message.className = "hw-network-finder-error-message";
    message.textContent =
      "Ajoutez Connections.csv au dossier de l’extension, puis rechargez-la.";

    panel.append(heading, message);
    appendPanel(panel);
  }

  function renderPanel(companyName, contacts) {
    const panel = createPanel("Contacts de votre réseau");

    const heading = document.createElement("strong");
    heading.className = "hw-network-finder-heading";
    heading.textContent = `${contacts.length} contact${contacts.length > 1 ? "s" : ""} chez ${companyName}`;

    const list = document.createElement("div");
    list.className = "hw-network-finder-list";

    for (const contact of contacts) {
      const item = document.createElement("article");
      item.className = "hw-network-finder-contact";

      const name = document.createElement("div");
      name.className = "hw-network-finder-name";
      name.textContent = contact.name || "Contact";
      item.appendChild(name);

      if (contact.position) {
        const position = document.createElement("div");
        position.textContent = contact.position;
        item.appendChild(position);
      }

      if (contact.linkedin) {
        try {
          const profileUrl = new URL(contact.linkedin);
          if (
            profileUrl.protocol === "https:" &&
            (profileUrl.hostname === "linkedin.com" ||
              profileUrl.hostname.endsWith(".linkedin.com"))
          ) {
            const link = document.createElement("a");
            link.className = "hw-network-finder-link";
            link.href = profileUrl.href;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Voir le profil LinkedIn";
            item.appendChild(link);
          }
        } catch (error) {
          console.warn(`${DEBUG_PREFIX} URL LinkedIn invalide`, {
            name: contact.name,
            error
          });
        }
      }

      list.appendChild(item);
    }

    panel.append(heading, list);

    appendPanel(panel);
  }

  async function findNetworkContacts() {
    const trace = {
      url: window.location.href,
      pathname: window.location.pathname,
      isDetailedPage: core.isDetailedJobPage(window.location)
    };
    debug("Analyse de l'URL", trace);

    if (!trace.isDetailedPage) {
      debug("Aucune analyse : il ne s'agit pas d'une page d'offre détaillée");
      document.getElementById(PANEL_ID)?.remove();
      return;
    }

    let extraction = extractCompanyName();
    if (!extraction.name) {
      debug("Nom d'entreprise pas encore présent, attente du chargement de la page");
      extraction = await waitForCompanyName();
    }

    const companyName = extraction.name;
    debug("Résultat de l'extraction de l'entreprise", extraction);

    if (!companyName) {
      console.warn(`${DEBUG_PREFIX} Nom d'entreprise introuvable sur cette offre`);
      document.getElementById(PANEL_ID)?.remove();
      return;
    }

    try {
      const contacts = await loadContacts();
      const matches = core.findMatchingContacts(companyName, contacts);
      debug("Correspondances trouvées", {
        companyName,
        normalizedCompany: core.normalizeCompany(companyName),
        count: matches.length,
        names: matches.map((contact) => contact.name)
      });

      if (matches.length) {
        renderPanel(companyName, matches);
        debug("Panneau affiché", { panelId: PANEL_ID });
      } else {
        document.getElementById(PANEL_ID)?.remove();
        debug("Aucun affichage : aucun contact ne correspond");
      }
    } catch (error) {
      if (error instanceof ConnectionsFileMissingError) {
        console.error(`${DEBUG_PREFIX} Connections.csv est manquant`, error);
        renderMissingConnectionsFile();
        return;
      }
      console.error(`${DEBUG_PREFIX} Échec de l'exécution`, error);
    }
  }

  console.info(`${DEBUG_PREFIX} Contenu démarré`);
  let lastUrl = window.location.href;
  findNetworkContacts();

  new MutationObserver(() => {
    if (window.location.href !== lastUrl) {
      debug("Changement d'URL détecté", {
        previousUrl: lastUrl,
        newUrl: window.location.href
      });
      lastUrl = window.location.href;
      findNetworkContacts();
    }
  }).observe(document.documentElement, {
    childList: true,
    subtree: true
  });
})();
