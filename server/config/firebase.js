const admin = require('firebase-admin');

let app = null;

const hasRealFirebaseConfig = () => {
  const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (!projectId || !clientEmail || !privateKey) return false;
  if (
    projectId.includes('your-firebase-project-id') ||
    clientEmail.includes('your-project.iam') ||
    privateKey.includes('YOUR_PRIVATE_KEY_HERE') ||
    !privateKey.includes('BEGIN PRIVATE KEY')
  ) {
    return false;
  }
  return true;
};

const initFirebase = () => {
  if (app) return app;

  if (process.env.MOCK_AUTH === 'true') {
    console.log('🔧 Running in MOCK_AUTH mode — Firebase Admin SDK skipped');
    return null;
  }

  if (!hasRealFirebaseConfig()) {
    console.log('ℹ️  Firebase credentials not configured — skipping Firebase Admin SDK (using email/password JWT auth).');
    return null;
  }

  const serviceAccount = {
    projectId: process.env.FIREBASE_PROJECT_ID.trim(),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL.trim(),
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  };

  try {
    app = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
    });
    console.log('✅ Firebase Admin SDK Initialized');
    return app;
  } catch (err) {
    console.warn(`⚠️ Firebase Admin SDK skipped: ${err.message}`);
    return null;
  }
};

const isFirebaseInitialized = () => Boolean(app);

module.exports = { initFirebase, isFirebaseInitialized, admin };
