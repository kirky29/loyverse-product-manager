# Deploying to Vercel (and GitHub)

## Repository

1. Create a GitHub repository and push this project.
2. In [Vercel](https://vercel.com), import the repository.

## Environment variables

In Vercel → Project → Settings → Environment Variables, add every variable from [`.env.example`](./.env.example):

- All `NEXT_PUBLIC_FIREBASE_*` values come from the Firebase console (Project settings → Your apps → Web app config).
- `FIREBASE_SERVICE_ACCOUNT_JSON` must be the **entire** service account JSON object as a **single-line** string (Firebase console → Project settings → Service accounts → Generate new private key). This is required for API routes that verify the user and read the Loyverse token from Firestore.

Redeploy after changing variables.

## Firestore rules

Deploy [`firestore.rules`](./firestore.rules) to your Firebase project (Firebase CLI: `firebase deploy --only firestore:rules` after `firebase login` and `firebase use <projectId>`), or paste the rules into the Firestore Rules editor in the console.

## Optional scheduled sync

To run pulls on a schedule, add a Vercel Cron job that `POST`s to a route you protect with a secret header (e.g. `CRON_SECRET`), and verify that header in the Route Handler before calling the same sync logic as `/api/sync/pull`. This is not implemented by default; extend the app when you need it.

## Local development

Copy `.env.example` to `.env.local`, fill in values, then `npm run dev`. Enable **Email/Password** (or your chosen providers) under Firebase Authentication.
