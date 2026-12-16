#!/usr/bin/env bash
set -euo pipefail
: "${SOURCE_BUCKET:?Set SOURCE_BUCKET to gs://your-firebase-storage-bucket}"
: "${BACKUP_BUCKET:?Set BACKUP_BUCKET to a separate protected gs:// backup bucket}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="${BACKUP_BUCKET%/}/storage/${STAMP}"
echo "Copying Storage objects from ${SOURCE_BUCKET} to ${DEST}"
gcloud storage rsync --recursive "$SOURCE_BUCKET" "$DEST"
echo "Storage copy completed. Confirm retention, IAM and object counts independently."
