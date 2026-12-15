# Rafeeq — Spark Foundation (Phase 1)

This is a **working foundation**, not the full commercial Rafeeq marketplace. It replaces the unsafe local demo as the first Firebase-backed slice: sign-in, client profile, activity applications, and chairman/staff review.

## Firebase project
- Project: `rafeeq-8bac9`
- Web app: `Rafeeq Web`
- Chairman email: `adelnabilabdullah@gmail.com`
- Hosting target: Firebase Hosting
- Plan: Spark (no billing account)

The web config in `public/js/firebase-config.js` is the public Firebase Web App config. It is not an Admin SDK key. Never put service-account JSON, private keys, or passwords in `public/`.

## Important Spark limitation (verified against current Firebase docs)
Cloud Storage for Firebase is not accessible on Spark as of 2026-02-03. Therefore document upload is intentionally **not enabled** in this build. The application can be submitted without files; administration can request documents, but actual upload must wait until the project moves to Blaze or an independently reviewed storage provider is added. Do not deploy `security/storage.rules` as an active feature on Spark.
Source: https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024

Cloud Functions are also unavailable on Spark. Consequently:
- No real wallet, escrow, commissions, cashback, QR money collection, merchant payouts, or payment processing is implemented.
- No Admin SDK custom-claim management endpoint is included.
- Chairman access in this phase is recognized by the verified Firebase Auth email claim matching the configured email. Staff access requires custom claims provisioned through a trusted server/Admin SDK process; no client-side role editor exists.
- Do not accept real money or treat displayed balances from the old demo as real.

## Setup (Firebase Console)
1. Authentication → Sign-in method: enable **Email/Password** and **Google**.
2. Authentication → Settings → Authorized domains: ensure the production Firebase Hosting domain and any custom domain are listed.
3. Firestore Database: create/select the production database in the intended region.
4. Confirm the Firestore rules in `security/firestore.rules`.
5. This project config includes the required composite index in `firestore.indexes.json`.
6. Hosting: deploy the `public/` directory using Firebase CLI (steps below).
7. Test with a non-admin account and the chairman account. Verify that the chairman email is verified in Firebase Authentication.

## Deploy from a computer with Node.js and Firebase CLI
```bash
npm install -g firebase-tools
firebase login
firebase use rafeeg-8bac9
firebase deploy --only hosting,firestore:rules,firestore:indexes
```
Do not run `firebase deploy --only storage` while staying on Spark. Storage rules are supplied only as a future Blaze-stage reference.

## What this phase does
- Email/password sign-up and sign-in.
- Google sign-in.
- Email verification and password reset email.
- Client profile creation in Firestore.
- Request to add a business/service activity.
- Activity review by chairman email or staff custom claim `staff=true` plus `permissions` containing `activities.review`.
- Approve/reject/request-more-documents workflow.
- PWA install shell and corrected cache versioning.

## What this phase does not do yet
- File uploads (blocked by Spark Storage requirement).
- ID OCR or KYC verification.
- Actual public listings, product catalog, orders, chats, medical records, adoption/hosting contracts, emergency geolocation and push notification delivery.
- Wallet/ledger, 10% commission, 1% cashback, QR payments, escrow, refunds, or payouts.
- Staff management UI / custom-claims provisioning.
- Full English translation (the current language control changes direction only).

These are explicitly not represented as complete. They require separate implementation and tests. In particular, all financial mutations must be server-authoritative before real payments.

## Security notes
- Firestore rules deny all unlisted collections by default.
- User profile creation is restricted to the authenticated user and initial `role=client`.
- Users cannot approve their own activities or change their role/KYC status.
- Chairman recognition uses verified email claim; staff permissions must come from trusted custom claims.
- Audit log writes are denied from clients; a trusted backend is required to append tamper-resistant audit entries.
- Firebase Web API key is public configuration, not an authorization secret. Security is enforced by Auth + Rules + App Check (App Check setup is recommended before public launch).

## Data safety
This build does not migrate or delete existing Firestore documents. Back up/export your current database before deploying rules. The new rules will deny access to old collections not explicitly covered. Keep the previous site deployment archived so you can roll back.

## Validation performed on this package
- JavaScript syntax checked with Node.js (if available during build).
- JSON files parsed.
- ZIP structure checked for one deploy root (`public/index.html`).
- Firebase Rules are authored for review; they have **not** been run against the Firebase Emulator Suite or your live project. Test before production.
