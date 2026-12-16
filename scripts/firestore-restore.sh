#!/usr/bin/env bash
set -euo pipefail
PROJECT_ID="rafeeq-8bac9"
: "${BACKUP_URI:?Set BACKUP_URI to a previously created gs://.../firestore/... export directory}"
if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Restore can overwrite/merge production data. Set CONFIRM_RESTORE=YES only after validating the backup and approving a maintenance window." >&2
  exit 2
fi
echo "Importing ${BACKUP_URI} into ${PROJECT_ID}/(default)"
gcloud firestore import "$BACKUP_URI" --project="$PROJECT_ID" --database="(default)"
echo "Import command completed. Verify data and application behavior before reopening traffic."
