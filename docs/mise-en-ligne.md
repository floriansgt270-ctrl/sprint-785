# Mettre Sprint 785 en ligne

Rien n'est encore en ligne. Compte une demi-journée, plus la relecture des questions. Les étapes 1 à 4 ne demandent aucun paiement de tes visiteurs : les ventes restent fermées jusqu'à l'étape 7.

## 1. Ce que toi seul peux préparer

- [ ] Ton SIRET et ton adresse, et la mention de TVA donnée par ton comptable
- [ ] Un médiateur de la consommation (obligatoire pour vendre à des particuliers ; le site ne bloque plus les ventes sans lui, choix du 25 décembre 2026)
- [ ] Un nom de domaine et une adresse email de contact
- [ ] Un compte Railway (hébergement), Stripe (paiement), Resend (emails), et Meta si tu fais de la pub
- [ ] Une relecture des textes légaux par un professionnel

Dans Railway (service `sprint-785`, onglet Variables), remplis `LEGAL_NAME`, `LEGAL_ADDRESS`, `LEGAL_SIRET`, `LEGAL_VAT`, `LEGAL_EMAIL`, `LEGAL_PHONE`, `LEGAL_MEDIATOR` et `LEGAL_GUARANTEE`. Pour le dernier, recopie le texte officiel sur les contenus et services numériques, sur [Légifrance](https://www.legifrance.gouv.fr/codes/article_lc/LEGIARTI000045981322/). Les pages se remplissent toutes seules, et la page `/admin` dit ce qui manque.

## 2. Hébergement (Railway)

1. Le code est dans le dépôt GitHub `sprint-785`, sans le dossier `content/` (les questions payantes).
2. Dans Railway : nouveau projet, puis « Deploy from GitHub repo ». Ajoute une base PostgreSQL au même projet. Choisis une région en Europe pour les deux.
3. Dans les variables du site, ajoute :

| Variable | Valeur |
| --- | --- |
| `DATABASE_URL` | la référence vers la base : `${{Postgres.DATABASE_URL}}` |
| `SITE_URL` | `https://ton-domaine.fr`, sans barre à la fin |
| `ADMIN_PASSWORD` | un long mot de passe |
| `APP_SECRET` | le résultat de `openssl rand -base64 32` |
| `CRON_SECRET` | un autre résultat de `openssl rand -base64 32` |
| `ALERT_EMAIL` | ton email, pour recevoir les erreurs |

4. Relie ton domaine dans les réglages du service.
5. Remets le dossier `content/` de l'archive ZIP dans le projet, puis envoie les questions au site, en brouillon : `for f in content/*/*.json; do curl -f -X POST -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" --data-binary @$f https://ton-domaine.fr/api/content; done`

Dans les réglages du service (**Settings**), mets : Build Command `npm run build`, Pre-deploy Command `npm run db:deploy` (met la base à jour), Start Command `npm start`, Healthcheck Path `/api/health`, région Europe. Garde **une seule instance** : la limite d'essais est en mémoire.

## 3. Emails (Resend)

1. Ajoute ton domaine dans Resend et recopie les lignes DNS demandées.
2. Ajoute `RESEND_API_KEY` et `EMAIL_FROM` (exemple : `Sprint 785 <bonjour@ton-domaine.fr>`).
3. Inscris-toi sur le site avec ta propre adresse. L'email doit arriver, et le lien de désinscription doit marcher.

Vérifie dans Resend le nombre d'emails permis par jour avant de prévenir tous les inscrits.

## 4. Relire les questions

Les leçons et les 1 994 questions ont été écrites par une IA. Elles restent des brouillons tant qu'une personne ne les a pas lues. Une personne très à l'aise en anglais doit les relire dans `/admin/contenu`, les corriger si besoin, puis publier chaque séance et chaque examen.

## 5. Paiement en mode test (Stripe)

1. Prends les clés de test (`sk_test_...`) et ajoute `STRIPE_SECRET_KEY`.
2. Crée un webhook vers `https://ton-domaine.fr/api/stripe/webhook` avec ces sept événements : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`. Ajoute son secret dans `STRIPE_WEBHOOK_SECRET`.
3. Dans Stripe, réglages des factures : mets en pied de page par défaut la mention de TVA donnée par ton comptable. Dans les réglages des abonnements, choisis d'annuler l'abonnement si tous les essais de paiement échouent.
4. Mets `SALES_OPEN` à `true` et achète avec la carte de test `4242 4242 4242 4242`.
5. Vérifie : email reçu, connexion, séance, facture, résiliation, rétractation, remboursement visible dans Stripe.

## 6. Tâche de chaque jour

Une fois par jour vers 17 h, appelle : `curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://ton-domaine.fr/api/cron`. Elle envoie les rappels et efface les vieilles données. Dans Railway, crée un petit service planifié avec cette commande.

## 7. Ouvrir les ventes

- [ ] Plus aucun `À COMPLÉTER` sur le site
- [ ] Toutes les questions sont publiées
- [ ] Un achat de test complet a marché, y compris depuis Instagram, sur un iPhone et sur un Android
- [ ] Les sauvegardes sont actives (voir plus bas)

Remplace alors les clés de test par les clés réelles, avec un nouveau webhook réel. Achète une fois avec ta propre carte, puis rembourse-toi. Enfin, dans `/admin`, préviens les inscrits (150 emails par clic).

## Sauvegardes

- Active les sauvegardes automatiques de la base dans Railway, si ton offre les propose.
- Chaque semaine, garde une copie ailleurs : `pg_dump "$DATABASE_URL" -Fc -f sauvegarde.dump`. Ce fichier contient des données personnelles : garde-le dans un endroit protégé.
- Teste une restauration avant l'ouverture, dans une base vide : `pg_restore --no-owner -d "$BASE_VIDE" sauvegarde.dump`.

## En cas de problème

- **Le site est cassé après une mise à jour** : dans Railway, onglet Deployments, reviens à la version d'avant.
- **Arrêter les ventes tout de suite** : mets `SALES_OPEN` à vide. Les élèves gardent leur accès et leur abonnement continue.
- **Un client a payé sans accès** : dans Stripe, ouvre le webhook et renvoie l'événement. Le même événement ne compte jamais deux fois.
- **« À REMBOURSER À LA MAIN » dans l'admin** : la rétractation est enregistrée mais Stripe a refusé. Vérifie que l'abonnement est annulé et rembourse depuis Stripe.
- **Un élève ne peut pas résilier en ligne** : tu reçois un email. Résilie son abonnement depuis Stripe.
