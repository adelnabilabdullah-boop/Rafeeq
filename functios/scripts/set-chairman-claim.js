"use strict";
// Run only from a trusted admin environment with Application Default Credentials.
// No service-account JSON or private key belongs in this repository.
const { initializeApp, applicationDefault } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");

const PROJECT_ID = "rafeeq-8bac9";
const CHAIRMAN_EMAIL = "adelnabilabdullah@gmail.com";

(async () => {
  initializeApp({ credential: applicationDefault(), projectId: PROJECT_ID });
  const auth = getAuth();
  const user = await auth.getUserByEmail(CHAIRMAN_EMAIL);
  const existing = user.customClaims || {};
  await auth.setCustomUserClaims(user.uid, {
    ...existing,
    role: "chairman",
    admin: true,
    permissions: [],
  });
  const verified = await auth.getUser(user.uid);
  if (verified.customClaims?.role !== "chairman" || verified.customClaims?.admin !== true) {
    throw new Error("Chairman claim verification failed.");
  }
  console.log(`Chairman claim configured for ${CHAIRMAN_EMAIL}.`);
  console.log("Ask the account owner to sign out and sign in again to refresh the ID token.");
})().catch(error => {
  console.error("Unable to configure chairman claim:", error.message);
  process.exitCode = 1;
});
