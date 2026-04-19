/**
 * TEMPORARILY DISABLED — CIM Google Drive auto-upload (production stability).
 *
 * The previous implementation is in git history. Re-enable by restoring that
 * version of this file (including defineSecret + runWith secrets).
 *
 * This stub keeps the same export name and trigger path but does nothing and
 * does not bind GOOGLE_SERVICE_ACCOUNT_JSON, so deploy proceeds without
 * secret prompts.
 */

import * as functions from "firebase-functions/v1";

export const uploadCIMToDrive = functions.firestore
  .document("deliveries/{deliveryId}")
  .onUpdate(async () => {
    return;
  });
