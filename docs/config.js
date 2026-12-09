// Réglages de la mascotte. Modifie ce fichier pour la personnaliser.
export const CONFIG = {
  // Nom affiché en haut de l'écran
  nom: "Mochi",

  // Extension des images du dossier mascotte/ (svg, png, webp, gif…)
  ext: "svg",

  // Une image par émotion : mascotte/<emotion>.<ext>
  // Le worker choisit parmi : neutre, content, reflechit, surpris, desole
  // "parle" sert à animer la bouche pendant que le texte s'écrit.
  emotions: ["neutre", "content", "reflechit", "surpris", "desole", "parle"],

  // Vitesse d'écriture des réponses (millisecondes par caractère)
  vitesseTexte: 22,

  // Nombre de messages gardés en mémoire de conversation
  historiqueMax: 20,

  // Adresse du worker par défaut (sinon elle est saisie dans les réglages de l'app)
  workerUrl: "",
};
