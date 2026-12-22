// Mesure d'audience sans cookie : compte les visites et les clics vers l'extérieur, rien d'autre (GoatCounter).
const MESURE = {
  adresse: "https://isoloir.goatcounter.com/count",  // tableau de bord : https://isoloir.goatcounter.com
  domaine: "lhrivalain-max.github.io",          // on ne compte que le vrai site, pas les essais sur le Mac
};
(() => {
  if (!MESURE.adresse || location.hostname !== MESURE.domaine) return;
  const envoyer = (champs) => { new Image().src = MESURE.adresse + "?" + new URLSearchParams({ ...champs, rnd: Math.random() }); };
  envoyer({ p: "site", r: document.referrer });
  const clic = (e) => {
    if (e.type === "auxclick" && e.button !== 1) return;          // bouton du milieu : ouvre aussi le lien
    const a = e.target.closest?.("a[href]");
    if (!a || !/^https?:$/.test(a.protocol) || a.host === location.host) return;
    envoyer({ p: "clic-" + a.hostname.replace(/^www\./, ""), e: "true" });
  };
  addEventListener("click", clic, true);
  addEventListener("auxclick", clic, true);
})();
