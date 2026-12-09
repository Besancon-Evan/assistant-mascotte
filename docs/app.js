import { CONFIG } from "./config.js";

const $ = (sel) => document.querySelector(sel);

// ---------- Stockage local ----------
const stockage = {
  lire(cle, defaut) {
    try {
      const v = localStorage.getItem(cle);
      return v === null ? defaut : JSON.parse(v);
    } catch {
      return defaut;
    }
  },
  ecrire(cle, valeur) {
    try {
      localStorage.setItem(cle, JSON.stringify(valeur));
    } catch {
      /* stockage indisponible : on ignore */
    }
  },
};

const reglages = {
  workerUrl: stockage.lire("workerUrl", CONFIG.workerUrl),
  token: stockage.lire("token", ""),
  voix: stockage.lire("voix", false),
};

// Chaque élément : { role: "user" | "assistant", content: string, emotion?: string }
let historique = stockage.lire("historique", []);

// ---------- Éléments ----------
const avatar = $("#avatar");
const zoneHistorique = $("#historique");
const form = $("#form");
const saisie = $("#saisie");
const boutonEnvoyer = $("#btn-envoyer");
const boutonMicro = $("#btn-micro");
const boutonVoix = $("#btn-voix");
const dialogue = $("#reglages");

document.title = CONFIG.nom;
$("#nom").textContent = CONFIG.nom;

// ---------- Avatar ----------
const urlImage = (nom) => `mascotte/${nom}.${CONFIG.ext}`;

// Pré-chargement pour éviter les clignotements au changement d'émotion
CONFIG.emotions.forEach((e) => {
  const img = new Image();
  img.src = urlImage(e);
});

let emotionCourante = "neutre";
let animationBouche = null;

function afficherEmotion(nom) {
  const valide = CONFIG.emotions.includes(nom) ? nom : "neutre";
  avatar.src = urlImage(valide);
}

function definirEmotion(nom) {
  emotionCourante = CONFIG.emotions.includes(nom) ? nom : "neutre";
  afficherEmotion(emotionCourante);
}

function etatPense(actif) {
  avatar.classList.toggle("pense", actif);
  if (actif) definirEmotion("reflechit");
}

function demarrerBouche() {
  arreterBouche();
  avatar.classList.add("parle");
  if (!CONFIG.emotions.includes("parle")) return;
  let ouverte = false;
  animationBouche = setInterval(() => {
    ouverte = !ouverte;
    afficherEmotion(ouverte ? "parle" : emotionCourante);
  }, 140);
}

function arreterBouche() {
  clearInterval(animationBouche);
  animationBouche = null;
  avatar.classList.remove("parle");
  afficherEmotion(emotionCourante);
}

// Petit clignement de temps en temps quand rien ne se passe
function clignerPlusTard() {
  setTimeout(() => {
    if (!avatar.classList.contains("parle") && !avatar.classList.contains("pense")) {
      avatar.classList.add("clin");
      setTimeout(() => avatar.classList.remove("clin"), 200);
    }
    clignerPlusTard();
  }, 3000 + Math.random() * 4000);
}
clignerPlusTard();

// ---------- Conversation ----------
function creerMessage(auteur, texte) {
  const el = document.createElement("div");
  el.className = `msg ${auteur}`;
  el.textContent = texte;
  zoneHistorique.appendChild(el);
  defiler();
  return el;
}

function defiler() {
  zoneHistorique.scrollTop = zoneHistorique.scrollHeight;
}

function sauvegarder() {
  historique = historique.slice(-CONFIG.historiqueMax);
  stockage.ecrire("historique", historique);
}

function restaurerHistorique() {
  zoneHistorique.textContent = "";
  historique.forEach((m) => creerMessage(m.role === "user" ? "moi" : "elle", m.content));
  const dernier = [...historique].reverse().find((m) => m.role === "assistant");
  definirEmotion(dernier?.emotion || "neutre");
  defiler();
}

// ---------- Voix (synthèse) ----------
function lireAVoixHaute(texte) {
  if (!reglages.voix || !("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(texte);
  u.lang = "fr-FR";
  window.speechSynthesis.speak(u);
}

function majBoutonVoix() {
  boutonVoix.textContent = reglages.voix ? "🔊" : "🔇";
  boutonVoix.setAttribute("aria-pressed", String(reglages.voix));
}

boutonVoix.addEventListener("click", () => {
  reglages.voix = !reglages.voix;
  stockage.ecrire("voix", reglages.voix);
  if (!reglages.voix && "speechSynthesis" in window) window.speechSynthesis.cancel();
  majBoutonVoix();
});

// ---------- Affichage progressif de la réponse ----------
function ecrireProgressivement(el, texte) {
  return new Promise((resolve) => {
    const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduit) {
      el.textContent = texte;
      defiler();
      resolve();
      return;
    }
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      el.textContent = texte.slice(0, i);
      defiler();
      if (i >= texte.length) {
        clearInterval(timer);
        resolve();
      }
    }, CONFIG.vitesseTexte);
  });
}

// ---------- Envoi ----------
let enCours = false;

async function envoyer(texte) {
  if (enCours) return;
  if (!reglages.workerUrl || !reglages.token) {
    ouvrirReglages();
    return;
  }

  enCours = true;
  boutonEnvoyer.disabled = true;
  creerMessage("moi", texte);
  historique.push({ role: "user", content: texte });
  sauvegarder();
  etatPense(true);

  try {
    const reponse = await fetch(reglages.workerUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${reglages.token}`,
      },
      body: JSON.stringify({ messages: historique }),
    });

    if (reponse.status === 401) throw new Error("Jeton refusé : vérifie-le dans les réglages.");
    if (!reponse.ok) {
      let detail = "";
      try {
        detail = (await reponse.json()).error || "";
      } catch {
        /* pas de JSON */
      }
      throw new Error(detail || `Le serveur a répondu ${reponse.status}.`);
    }

    const donnees = await reponse.json();
    const emotion = CONFIG.emotions.includes(donnees.emotion) ? donnees.emotion : "neutre";
    const reponseTexte = String(donnees.texte || "…");

    etatPense(false);
    definirEmotion(emotion);
    historique.push({ role: "assistant", content: reponseTexte, emotion });
    sauvegarder();

    const bulle = creerMessage("elle", "");
    demarrerBouche();
    lireAVoixHaute(reponseTexte);
    await ecrireProgressivement(bulle, reponseTexte);
    arreterBouche();
  } catch (err) {
    // On retire la question restée sans réponse pour garder une conversation cohérente
    historique.pop();
    sauvegarder();
    etatPense(false);
    definirEmotion("desole");
    const message =
      err?.name === "TypeError" ? "Impossible de joindre le serveur (connexion ou adresse du worker ?)." : err.message;
    creerMessage("erreur", message);
  } finally {
    enCours = false;
    boutonEnvoyer.disabled = false;
    saisie.focus();
  }
}

form.addEventListener("submit", (e) => {
  e.preventDefault();
  const texte = saisie.value.trim();
  if (!texte) return;
  saisie.value = "";
  envoyer(texte);
});

// ---------- Micro (reconnaissance vocale) ----------
const Reconnaissance = window.SpeechRecognition || window.webkitSpeechRecognition;

if (Reconnaissance) {
  boutonMicro.hidden = false;
  const rec = new Reconnaissance();
  rec.lang = "fr-FR";
  rec.interimResults = false;
  rec.maxAlternatives = 1;
  let ecoute = false;

  rec.addEventListener("result", (e) => {
    const texte = e.results[0][0].transcript.trim();
    if (texte) envoyer(texte);
  });
  rec.addEventListener("end", () => {
    ecoute = false;
    boutonMicro.classList.remove("ecoute");
  });
  rec.addEventListener("error", () => {
    ecoute = false;
    boutonMicro.classList.remove("ecoute");
  });

  boutonMicro.addEventListener("click", () => {
    if (ecoute) {
      rec.stop();
      return;
    }
    try {
      window.speechSynthesis?.cancel();
      rec.start();
      ecoute = true;
      boutonMicro.classList.add("ecoute");
    } catch {
      /* déjà en cours */
    }
  });
}

// ---------- Réglages ----------
function ouvrirReglages() {
  $("#r-url").value = reglages.workerUrl || "";
  $("#r-token").value = reglages.token || "";
  $("#r-voix").checked = !!reglages.voix;
  if (!dialogue.open) dialogue.showModal();
}

$("#btn-reglages").addEventListener("click", ouvrirReglages);
$("#r-annuler").addEventListener("click", () => dialogue.close());

$("#form-reglages").addEventListener("submit", () => {
  reglages.workerUrl = $("#r-url").value.trim();
  reglages.token = $("#r-token").value.trim();
  reglages.voix = $("#r-voix").checked;
  stockage.ecrire("workerUrl", reglages.workerUrl);
  stockage.ecrire("token", reglages.token);
  stockage.ecrire("voix", reglages.voix);
  majBoutonVoix();
});

$("#r-effacer").addEventListener("click", () => {
  if (!confirm("Effacer toute la conversation sur cet appareil ?")) return;
  historique = [];
  stockage.ecrire("historique", historique);
  dialogue.close();
  restaurerHistorique();
});

// ---------- Démarrage ----------
majBoutonVoix();
restaurerHistorique();

if (historique.length === 0) {
  const accueil = `Coucou ! Je suis ${CONFIG.nom}. Pose-moi une question, je suis là pour t'aider.`;
  creerMessage("elle", accueil);
  definirEmotion("content");
}

if (!reglages.workerUrl || !reglages.token) {
  setTimeout(ouvrirReglages, 400);
}

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}
