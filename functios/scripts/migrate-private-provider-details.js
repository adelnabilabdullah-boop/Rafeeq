// One-time migration for existing approved shelters/rescuers.
// Run from a trusted workstation after: gcloud auth application-default login
// This script copies address details to privateProviderDetails, then removes them from public docs.
const admin = require('firebase-admin');
const { FieldValue } = require('firebase-admin/firestore');
if (!admin.apps.length) admin.initializeApp({ projectId: 'rafeeq-8bac9' });
const db = admin.firestore();

async function main() {
  const snap = await db.collection('serviceProviders').where('status', '==', 'approved').get();
  let batch = db.batch(), count = 0, migrated = 0, skipped = 0;
  for (const docSnap of snap.docs) {
    const p = docSnap.data();
    if (!['shelter', 'rescuer'].includes(p.category)) continue;
    const privateRef = db.doc(`privateProviderDetails/${docSnap.id}`);
    const privateSnap = await privateRef.get();
    const existing = privateSnap.exists ? privateSnap.data() : {};
    const address = String(existing.address || p.address || '').trim();
    const governorate = String(existing.governorate || p.governorate || '').trim();
    const phone = String(existing.phone || p.phone || '').trim();
    if (address.length < 8 || !governorate) { skipped++; continue; }
    batch.set(privateRef, {
      ownerId: p.ownerId,
      address,
      governorate,
      phone,
      privateHome: p.category === 'rescuer',
      updatedAt: FieldValue.serverTimestamp(),
      migrationSource: 'v6.1.3-private-address-migration'
    }, { merge: true });
    batch.update(docSnap.ref, { address: '', governorate: '', phone: '' });
    count += 2; migrated++;
    if (count >= 400) { await batch.commit(); batch = db.batch(); count = 0; }
  }
  if (count) await batch.commit();
  console.log(`Migration finished. migrated=${migrated}, skipped_missing_address=${skipped}`);
}
main().then(() => process.exit(0)).catch(error => { console.error(error); process.exit(1); });
