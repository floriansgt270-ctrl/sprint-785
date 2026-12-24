export type Category = "verbs" | "linkers" | "vocabulary" | "forms" | "reading";

export type Question = {
  category: Category;
  difficulty: 1 | 2 | 3;
  text: string;
  options: [string, string, string, string];
  /** Index of the right option. */
  answer: 0 | 1 | 2 | 3;
  explanation: string;
  passage?: string;
};

export const categories: Record<Category, { name: string; detail: string }> = {
  verbs: { name: "Temps et verbes", detail: "les temps, les conditions et le passif" },
  linkers: { name: "Mots de liaison", detail: "despite, otherwise, as long as et leurs pièges" },
  vocabulary: { name: "Vocabulaire pro", detail: "les mots du bureau, des achats et des voyages" },
  forms: { name: "Formes de mots", detail: "nom, adjectif ou adverbe : choisir en 5 secondes" },
  reading: { name: "Lecture", detail: "trouver l'information sans tout relire" },
};

const kitchenEmail = `Subject: Third-floor kitchen
From: Nadia Brooks, Facilities

The third-floor kitchen will be closed from Monday 8 to Wednesday 10 March while a new water system is installed. During this time, please use the kitchen on the first floor. The café in the lobby will also stay open until 6 p.m. instead of 4 p.m.

If you have left any food in the third-floor refrigerator, please remove it by noon on Friday 5 March. Anything left after that will be thrown away. The microwave ovens will be back in place on Thursday 11 March.`;

export const questions: Question[] = [
  {
    category: "verbs",
    difficulty: 1,
    text: "The finance team ___ the report before yesterday's meeting started.",
    options: ["has finished", "had finished", "finishes", "will finish"],
    answer: 1,
    explanation: "Deux actions passées : le rapport était fini avant le début de la réunion. L'action la plus ancienne se met au past perfect.",
  },
  {
    category: "forms",
    difficulty: 1,
    text: "The marketing campaign was ___ successful in Northern Europe.",
    options: ["surprise", "surprising", "surprisingly", "surprised"],
    answer: 2,
    explanation: "On précise l'adjectif « successful » : il faut un adverbe, donc la forme en -ly.",
  },
  {
    category: "linkers",
    difficulty: 1,
    text: "___ the heavy snow, all of our trucks arrived on time.",
    options: ["Although", "Because", "However", "Despite"],
    answer: 3,
    explanation: "« Despite » est suivi d'un nom. « Although » demanderait un sujet et un verbe : although it snowed.",
  },
  {
    category: "vocabulary",
    difficulty: 1,
    text: "The conference was ___ until March because the venue was flooded.",
    options: ["postponed", "prevented", "reminded", "attended"],
    answer: 0,
    explanation: "« Postpone » veut dire reporter. « Prevent » veut dire empêcher.",
  },
  {
    category: "verbs",
    difficulty: 1,
    text: "If the supplier ___ the parts by Friday, we will start production on Monday.",
    options: ["will deliver", "would deliver", "delivers", "delivering"],
    answer: 2,
    explanation: "Après « if », pas de « will » quand la suite est au futur : on garde le présent.",
  },
  {
    category: "linkers",
    difficulty: 2,
    text: "Employees may work from home ___ their manager agrees in advance.",
    options: ["in case of", "as long as", "due to", "as well as"],
    answer: 1,
    explanation: "« As long as » veut dire à condition que. « In case of » et « due to » sont suivis d'un nom.",
  },
  {
    category: "forms",
    difficulty: 2,
    text: "Ms. Carter will be responsible for the ___ of the new software.",
    options: ["implementation", "implement", "implemented", "implementable"],
    answer: 0,
    explanation: "Entre « the » et « of », il faut un nom : la mise en place.",
  },
  {
    category: "vocabulary",
    difficulty: 2,
    text: "Submit your travel expenses within ten days to be eligible for ___.",
    options: ["commitment", "recruitment", "announcement", "reimbursement"],
    answer: 3,
    explanation: "On envoie ses frais de déplacement pour obtenir un remboursement : « reimbursement ».",
  },
  {
    category: "linkers",
    difficulty: 2,
    text: "Please keep your receipt; ___, we cannot process your refund.",
    options: ["unless", "otherwise", "whereas", "therefore"],
    answer: 1,
    explanation: "« Otherwise » veut dire sinon. « Unless » veut dire à moins que et introduit une condition.",
  },
  {
    category: "forms",
    difficulty: 2,
    text: "Both proposals are strong, but the second is ___ more cost-effective.",
    options: ["considerable", "consider", "considerably", "consideration"],
    answer: 2,
    explanation: "On renforce un comparatif avec un adverbe : « considerably more ».",
  },
  {
    category: "vocabulary",
    difficulty: 2,
    text: "We are pleased to ___ you a full refund for the damaged item.",
    options: ["offer", "propose", "suggest", "apply"],
    answer: 0,
    explanation: "« Offer » accepte la forme « offer somebody something ». Avec « propose » et « suggest », il faudrait « to you » : le piège vient du français.",
  },
  {
    category: "verbs",
    difficulty: 3,
    text: "The new offices ___ by the time the London team arrives in June.",
    options: ["will complete", "have completed", "are completing", "will have been completed"],
    answer: 3,
    explanation: "Les bureaux seront déjà terminés à ce moment-là, et ils ne se construisent pas seuls : futur antérieur au passif.",
  },
  {
    category: "reading",
    difficulty: 1,
    text: "Why will the kitchen be closed?",
    options: ["It needs to be cleaned", "A water system is being installed", "The lobby is being renovated", "The refrigerator is broken"],
    answer: 1,
    explanation: "La première phrase le dit : « while a new water system is installed ».",
    passage: kitchenEmail,
  },
  {
    category: "reading",
    difficulty: 2,
    text: "What time does the café normally close?",
    options: ["At noon", "At 6 p.m.", "At 4 p.m.", "At 10 a.m."],
    answer: 2,
    explanation: "« Until 6 p.m. instead of 4 p.m. » : 18 h est exceptionnel, 16 h est l'horaire habituel.",
    passage: kitchenEmail,
  },
  {
    category: "reading",
    difficulty: 3,
    text: "What will probably be possible again on 11 March?",
    options: ["Heating food on the third floor", "Collecting food left in the refrigerator", "Staying at the café until 6 p.m.", "Reporting a water problem"],
    answer: 0,
    explanation: "Les micro-ondes reviennent ce jour-là, donc on pourra à nouveau réchauffer son repas au troisième étage.",
    passage: kitchenEmail,
  },
];
