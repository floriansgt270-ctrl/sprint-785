# Sprint 785

Préparation au TOEIC : mini-test gratuit, 3 niveaux de 30 séances avec leçon, tests de niveau, révision des erreurs, 4 examens blancs. Next.js, PostgreSQL, Stripe, Resend.

```bash
cp .env.example .env      # puis remplis DATABASE_URL, ADMIN_PASSWORD et APP_SECRET
npm install
npm run db:deploy         # crée les tables
npm run content           # charge les questions, en brouillon
npm run build && npm start
```

Le dossier `content/` (les 1 994 questions et leurs réponses) n'est pas dans ce dépôt, car il est public. Il est dans l'archive ZIP du projet : recopie-le ici avant `npm run content`, les tests complets ou `npm run preview`.

- Mise en ligne, sauvegardes et pannes : [docs/mise-en-ligne.md](docs/mise-en-ligne.md)
- Règles et décisions du projet : [CLAUDE.md](CLAUDE.md)
- Tests : `npm test`, puis `npm run e2e` sur une base de test seulement (ils effacent les comptes)
