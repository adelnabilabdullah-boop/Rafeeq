#!/usr/bin/env bash
set -euo pipefail
: "${BACKUP_URI:?Set BACKUP_URI to a protected gs://.../storage/<timestamp> backup directory}"
: "${TARGET_BUCKET:?Set TARGET_BUCKET to gs://your-firebase-storage-bucket}"
if [[ "${CONFIRM_RESTORE:-}" != "YES" ]]; then
  echo "Storage restore copies objects into the target bucket and may overwrite objects with matching names." >&2
  echo "Test in a separate bucket first. Set CONFIRM_RESTORE=YES only after reviewing the backup and approving a maintenance window." >&2
  exit 2
fi
gcloud storage rsync --recursive "$BACKUP_URI" "$TARGET_BUCKET"
echo "Storage restore copy completed. Verify object counts, access rules, metadata and application behavior."
