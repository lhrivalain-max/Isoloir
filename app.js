"use strict";

const POSITION = { favorable: "Soutient", critique: "Critique", neutre: "Nuance", officiel: "Position officielle" };
const VIDE = {
  institutions: ["Pas de nouveau sujet", "Les récaps restent en ligne cinq jours. Les prochains arrivent après relecture."],
  presidentielle: ["Pas de nouveau sujet sur la campagne", "Les récaps restent en ligne cinq jours. Les prochains arrivent après relecture."],
};
const ENTETE = {
  institutions: ["La politique, pour tous.", "Les derniers récaps de l'actualité politique."],
  presidentielle: ["La présidentielle, pour tous.", "Premier tour le 11\u00a0avril\u00a02027, second\u00a0tour le\u00a025\u00a0avril."],
};
const $ = (id) => document.getElementById(id);
const feed = $("feed");
const ouverts = new Set();
const DUREE = 120 * 36e5; // un sujet disparaît 5 jours après sa publication
const recent = (p) => p.reviewed_at && Date.now() - new Date(p.reviewed_at) < DUREE;
let posts = null;
let libres = {}; // photos libres de droits par sujet (photos-libres.json), à la place des photos des médias
let rubrique = "institutions";

function el(tag, props, ...enfants) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (k === "class") n.className = v;
    else if (k === "text") n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...enfants.filter(Boolean));
  return n;
}
function lien(url, texte, aide) {
  let href = "#";
  try { const u = new URL(url); if (/^https?:$/.test(u.protocol)) href = u.href; } catch { /* adresse invalide : lien neutralisé */ }
  return el("a", { href, target: "_blank", rel: "noopener noreferrer", text: texte, ...(aide ? { "aria-label": aide } : {}) });
}
/* Espaces insécables : un guillemet ou un « ? » ne passe jamais seul à la ligne. */
const propre = (t) => t.replace(/« /g, "«\u00a0").replace(/ ([»?!:;%€])/g, "\u00a0$1").replace(/(\d) (\d{3})/g, "$1\u00a0$2");
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/* Noms des médias à la suite du texte, séparés par des virgules. */
function liens(ids, parId) {
  const vus = new Set();
  const ligne = el("span", { class: "liens" });
  for (const id of ids) {
    const s = parId[id];
    if (!s || vus.has(s.name)) continue;
    ligne.append(vus.size ? ", " : "Lire : ", lien(s.url, s.name, `Lire l'article de ${s.name}, nouvel onglet`));
    vus.add(s.name);
  }
  return vus.size ? ligne : null;
}

function detail(p) {
  const parId = Object.fromEntries(p.sources.map((s) => [s.id, s]));
  const bloc = el("div", { class: "more", id: "more-" + p.id });
  bloc.append(el("h4", { text: "L'essentiel" }), el("ul", { class: "points" }, ...p.points.map((x) => el("li", {}, x.text, liens(x.sources || [], parId)))));
  if (p.perspectives?.length) {
    bloc.append(el("h4", { text: "Les points de vue" }), el("ul", { class: "avis" }, ...p.perspectives.map((x) =>
      el("li", {}, el("b", { text: POSITION[x.position] || "Point de vue" }), x.text, liens([x.source], parId)))));
  }
  bloc.append(el("details", { class: "srcs" },
    el("summary", {}, el("span", { text: `Les ${p.sources.length} articles lus` })),
    el("ul", {}, ...p.sources.map((s) => el("li", {}, lien(s.url, s.title), el("span", { text: s.name }))))));
  bloc.append(el("p", { class: "mention", text: `Rédigé avec l'aide de l'IA, relu par un humain le ${new Date(p.reviewed_at).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" })}.` }));
  return bloc;
}

function carte(p, une) {
  const c = el("article", { class: une ? "card une" : "card" });
  const lib = p.libre || libres[p.id];   // photo libre choisie à la relecture, sinon la sélection faite à la main
  if (lib?.length) {
    const LIC = { "Public domain": "domaine public", "Licence Ouverte": "Licence ouverte", "European Parliament": "© Union européenne" };
    const cases = lib.map((x) => {
      const img = el("img", { src: x.url, alt: x.nom || "", referrerpolicy: "no-referrer", ...(une ? {} : { loading: "lazy" }) });
      img.style.objectPosition = `50% ${(x.focus_y ?? .22) * 100}%`;
      img.addEventListener("error", () => img.closest("figure").remove()); // photo en panne : pas de case grise
      return el("div", { class: "case" }, img, x.nom ? el("span", { class: "nom", text: x.nom }) : null);
    });
    const credits = lib.flatMap((x, i) => [i ? " · " : "", lien(x.page, x.licence ? `${x.auteur} (${LIC[x.licence] || x.licence})` : x.auteur)]);
    c.append(el("figure", { class: "libre n" + lib.length }, el("div", { class: "cases" }, ...cases), el("figcaption", {}, lib.length > 1 ? "Photos : " : "Photo : ", ...credits)));
  } else if (p.image?.url) {
    const img = el("img", { src: p.image.url, alt: "", width: "1000", height: "562", referrerpolicy: "no-referrer", ...(une ? {} : { loading: "lazy" }) });
    img.style.objectPosition = `${(p.image.focus_x ?? .5) * 100}% ${(p.image.focus_y ?? .3) * 100}%`;
    img.addEventListener("error", () => img.closest("figure").remove());
    c.append(el("figure", {}, img, el("figcaption", {}, "Photo : ", lien(p.image.article_url, p.image.source))));
  }
  const medias = new Set(p.sources.map((s) => s.name)).size; // les médias des articles listés, comme dans l'app
  const bouton = el("button", { class: "bouton", type: "button", "aria-controls": "more-" + p.id });
  c.append(el("h3", { text: p.headline }), el("p", { class: "chapo", text: p.chapo }),
    el("p", { class: "infos", text: `${pluriel(medias, "média")} et ${pluriel(p.sources.length, "article")} lus` }), bouton);
  const fermer = el("button", { class: "bouton clair", type: "button", text: "Fermer le récap" });
  let bloc = null;
  function afficher(ouvert) {
    bouton.setAttribute("aria-expanded", String(ouvert));
    bouton.textContent = ouvert ? "Voir moins" : "Voir plus";
    if (ouvert) { bloc = bloc || detail(p); c.append(bloc, fermer); ouverts.add(p.id); }
    else { bloc?.remove(); fermer.remove(); ouverts.delete(p.id); }
  }
  bouton.addEventListener("click", () => afficher(!ouverts.has(p.id)));
  fermer.addEventListener("click", () => { afficher(false); c.scrollIntoView(); bouton.focus({ preventScroll: true }); });
  afficher(ouverts.has(p.id));
  return c;
}

const jourParis = (d) => new Date(d).toLocaleDateString("fr-CA", { timeZone: "Europe/Paris" });
function nomJour(cle) {
  const texte = new Date(cle + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  if (cle === jourParis(Date.now())) return `Aujourd'hui, ${texte}`;
  if (cle === jourParis(Date.now() - 864e5)) return `Hier, ${texte}`;
  return texte[0].toUpperCase() + texte.slice(1);
}

function etat(titre, texte, bouton) { feed.replaceChildren(el("div", { class: "etat" }, el("strong", { text: titre }), el("p", { text: texte }), bouton)); }

function afficherListe() {
  if (!posts) return;
  const liste = posts.filter((p) => p.section === rubrique);
  const comparateur = rubrique === "presidentielle" && window.FEATURES?.comparateur
    ? el("a", { class: "bouton clair", href: "comparateur.html", text: "Comparer les programmes" }) : null;
  if (!liste.length) return etat(...VIDE[rubrique], comparateur);
  const jours = new Map();
  for (const p of liste) { const j = jourParis(p.reviewed_at); jours.set(j, [...(jours.get(j) || []), p]); }
  const noeuds = comparateur ? [comparateur] : [];
  let une = true;
  for (const j of [...jours.keys()].sort().reverse()) {
    noeuds.push(el("h2", { class: "jour", text: nomJour(j) }));
    for (const p of jours.get(j)) { noeuds.push(carte(p, une)); une = false; }
  }
  feed.replaceChildren(...noeuds);
}

// Dates du scrutin : 11 et 25 avril 2027.
const ELECTION_START = new Date("2027-04-10T22:00:00Z"); // 11 avril 2027, 00h00 à Paris (UTC+2)
let countdownTimer = null;

function tickCountdown() {
  const ms = ELECTION_START - Date.now();
  const box = document.getElementById("countdown");
  if (ms <= 0) { setCountdown(false); return; }
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n) => String(n).padStart(2, "0");
  document.getElementById("cd-d").textContent = String(days);
  document.getElementById("cd-h").textContent = pad(hours);
  document.getElementById("cd-m").textContent = pad(minutes);
  document.getElementById("cd-s").textContent = pad(seconds);
  // Lecteurs d'écran : une phrase mise à jour à la minute, sans les secondes qui défilent.
  box.setAttribute("aria-label", `Plus que ${days} jours, ${hours} heures et ${minutes} minutes avant le 11 avril 2027`);
}

function setCountdown(actif) {
  clearInterval(countdownTimer);
  $("countdown").hidden = !actif;
  if (actif) { tickCountdown(); countdownTimer = setInterval(tickCountdown, 1000); }
}

const onglets = [...document.querySelectorAll(".tab")];
function choisir(b, focus) {
  rubrique = b.dataset.section;
  for (const t of onglets) { t.setAttribute("aria-selected", String(t === b)); t.tabIndex = t === b ? 0 : -1; }
  if (focus) b.focus();
  feed.setAttribute("aria-labelledby", b.id);
  [$("hero-title").textContent, $("hero-text").textContent] = ENTETE[rubrique];
  setCountdown(rubrique === "presidentielle" && ELECTION_START > Date.now());
  afficherListe();
  scrollTo(0, 0);
}
onglets.forEach((b, i) => {
  b.addEventListener("click", () => choisir(b));
  b.addEventListener("keydown", (e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") choisir(onglets[(i + 1) % onglets.length], true); });
});

let empreinte = ""; // ce qui est affiché : version des données, jour et sujets encore en ligne
let charge = 0;

async function lire() {
  libres = await fetch("photos-libres.json", { cache: "no-store" }).then((x) => (x.ok ? x.json() : {})).catch(() => ({}));
  const r = await fetch("data/posts.json", { cache: "no-store" });
  if (!r.ok) throw new Error(r.status);
  const data = await r.json();
  const liste = (data.posts || []).filter(recent);
  for (const p of liste) { p.headline = propre(p.headline); p.chapo = propre(p.chapo); for (const x of [...p.points, ...(p.perspectives || [])]) x.text = propre(x.text); }
  charge = Date.now();
  const nouvelle = [data.generated_at, jourParis(charge), ...liste.map((p) => p.id)].join();
  if (nouvelle === empreinte) return;
  empreinte = nouvelle;
  posts = liste;
  afficherListe();
}

async function charger() {
  feed.setAttribute("aria-busy", "true");
  feed.replaceChildren(el("div", { class: "jour", text: "Chargement des récaps" }), el("div", { class: "attente" }), el("div", { class: "attente" }));
  try {
    empreinte = "";
    await lire();
  } catch {
    const b = el("button", { class: "bouton", type: "button", text: "Réessayer" });
    b.addEventListener("click", charger);
    etat("Les récaps ne se chargent pas", "Vérifie ta connexion, puis réessaie.", b);
  }
  feed.setAttribute("aria-busy", "false");
}

charger();

// Retour sur la page restée ouverte : on relit les données sans rien effacer si le réseau manque.
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && posts && Date.now() - charge > 5 * 6e4) lire().catch(() => {});
});

// Hors ligne : enregistré ici plutôt qu'en script dans la page, pour que la politique de sécurité interdise tout script en ligne.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");
