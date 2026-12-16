#!/usr/bin/env bash
set -euo pipefail
PROJECT_ID="rafeeq-8bac9"
: "${BACKUP_BUCKET:?Set BACKUP_BUCKET to a gs:// bucket dedicated to encrypted backups}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DEST="${BACKUP_BUCKET%/}/firestore/${PROJECT_ID}/${STAMP}"
echo "Exporting Firestore database to: ${DEST}"
gcloud firestore export "$DEST" --project="$PROJECT_ID" --database="(default)"
echo "Firestore export completed. This does not include Cloud Storage objects."
