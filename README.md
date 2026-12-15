# Rafeeq — Rebuilt from Zero

A clean, modular PWA foundation for the Rafeeq animal-care platform.

## Current release scope
This is a new codebase, not a copy of any previous Rafeeq files. It includes:
- Responsive Arabic-first PWA shell with English toggle.
- Firebase Authentication (Google and email/password).
- Firestore user profile creation and activity-application submission.
- A wallet request interface for deposit/withdrawal requests.
- Firestore rules that prevent clients from changing wallet balances or ledger entries.
- Installable web-app manifest and service worker.

## Important: not a production financial system yet
No real money movement, wallet credit/debit, payment gateway, file upload, escrow, settlement, medical-record upload, or live chat is implemented in this foundation. Deposit/withdrawal requests are records for administrative review only. A trusted backend (Cloud Functions on Blaze or a separately hosted trusted server) is required before any balance can be changed safely. Never put admin credentials or service-account keys in frontend files.

## Setup
1. Create/use a Firebase project.
2. Enable Authentication providers: Google and Email/Password.
3. Create a Firestore database.
4. Copy `public/js/firebase-config.example.js` to `public/js/firebase-config.js` and fill in your Firebase web-app config.
5. Deploy `security/firestore.rules` to Firestore after reviewing them.
6. Deploy the `public` folder to Firebase Hosting or another static host.

## Local preview
Serve the `public` directory using any static HTTP server. Opening `index.html` as a `file://` URL is not supported because ES modules and service workers require HTTP/HTTPS.

## Security notes
- Firebase web config is public client configuration, not a secret.
- Authorization must be enforced by Firestore rules and trusted backend code, never by hiding buttons.
- Set custom claims (`admin`, `staff`, `permissions`) only from a trusted Admin SDK environment.
- This release does not include an admin balance-adjustment function.
