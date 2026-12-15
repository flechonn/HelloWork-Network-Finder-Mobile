(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.HelloWorkNetworkFinder = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const LEGAL_SUFFIXES = [
    "sasu",
    "sarl",
    "sas",
    "eurl",
    "sa",
    "snc",
    "scop",
    "eirl",
    "gmbh",
    "inc",
    "llc",
    "ltd"
  ];

  function normalizeCompany(value) {
    if (typeof value !== "string" || !value.trim()) {
      return "";
    }

    let normalized = value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/\s+\([^)]*\)\s*$/, "")
      .replace(/&/g, " and ")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();

    normalized = normalized
      .replace(/\s+s\s*a\s*s\s*$/, "")
      .replace(/\s+s\s*a\s*r\s*l\s*$/, "")
      .replace(/\s+s\s*a\s*s\s*u\s*$/, "")
      .replace(/\s+s\s*a\s*$/, "")
      .trim();

    const words = normalized.split(" ").filter(Boolean);
    while (words.length > 1 && LEGAL_SUFFIXES.includes(words.at(-1))) {
      words.pop();
    }

    return words.join(" ");
  }

  function isDetailedJobPage(url) {
    if (
      !url ||
      typeof url.pathname !== "string" ||
      typeof url.hostname !== "string"
    ) {
      return false;
    }

    const hostname = url.hostname.toLowerCase();
    const path = url.pathname.toLowerCase();
    const isHost = (domain) =>
      hostname === domain || hostname.endsWith(`.${domain}`);

    if (isHost("hellowork.com")) {
      return (
        /\/(emplois?|jobs?|offres?)\//.test(path) ||
        /-\d+(?:\.html)?\/?$/.test(path)
      );
    }

    if (isHost("welcometothejungle.com")) {
      return /\/companies\/[^/]+\/jobs\/[^/]+\/?$/.test(path);
    }

    if (isHost("francetravail.fr")) {
      return /\/offres\/recherche\/detail\/[^/]+\/?$/.test(path);
    }

    return false;
  }

  function findMatchingContacts(companyName, contacts) {
    if (!Array.isArray(contacts)) {
      return [];
    }

    const normalizedCompany = normalizeCompany(companyName);
    if (!normalizedCompany) {
      return [];
    }

    return contacts.filter(
      (contact) =>
        normalizeCompany(contact && contact.company) === normalizedCompany
    );
  }

  function parseCsvRows(csv) {
    const rows = [];
    let row = [];
    let field = "";
    let inQuotes = false;

    for (let index = 0; index < csv.length; index += 1) {
      const character = csv[index];

      if (inQuotes) {
        if (character === '"' && csv[index + 1] === '"') {
          field += '"';
          index += 1;
        } else if (character === '"') {
          inQuotes = false;
        } else {
          field += character;
        }
      } else if (character === '"' && field.length === 0) {
        inQuotes = true;
      } else if (character === ",") {
        row.push(field);
        field = "";
      } else if (character === "\n" || character === "\r") {
        row.push(field);
        if (row.some((cell) => cell.trim())) {
          rows.push(row);
        }
        row = [];
        field = "";
        if (character === "\r" && csv[index + 1] === "\n") {
          index += 1;
        }
      } else {
        field += character;
      }
    }

    if (field.length || row.length) {
      row.push(field);
      if (row.some((cell) => cell.trim())) {
        rows.push(row);
      }
    }

    return rows;
  }

  function parseConnectionsCsv(csv) {
    const rows = parseCsvRows(csv);
    const headerIndex = rows.findIndex((row) => {
      const headers = row.map((value) => value.trim().replace(/^\uFEFF/, "").toLowerCase());
      return (
        headers.includes("first name") &&
        headers.includes("last name") &&
        headers.includes("company") &&
        headers.includes("position") &&
        headers.includes("url")
      );
    });

    if (headerIndex === -1) {
      throw new Error("En-têtes LinkedIn introuvables dans Connections.csv");
    }

    const headers = rows[headerIndex].map((value) =>
      value.trim().replace(/^\uFEFF/, "").toLowerCase()
    );
    const column = (name) => headers.indexOf(name);

    return rows
      .slice(headerIndex + 1)
      .map((row) => ({
        name: [row[column("first name")], row[column("last name")]]
          .filter(Boolean)
          .join(" ")
          .trim(),
        company: (row[column("company")] || "").trim(),
        position: (row[column("position")] || "").trim(),
        linkedin: (row[column("url")] || "").trim()
      }))
      .filter((contact) => contact.name);
  }

  return {
    normalizeCompany,
    isDetailedJobPage,
    findMatchingContacts,
    parseConnectionsCsv
  };
});
