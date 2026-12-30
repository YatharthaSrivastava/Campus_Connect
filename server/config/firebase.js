const admin = require('firebase-admin');

let app = null;

const stripSurroundingQuotes = (val = '') =>
  val.trim().replace(/^["']|["']$/g, '').trim();

const hasRealFirebaseConfig = () => {
  const projectId = stripSurroundingQuotes(process.env.FIREBASE_PROJECT_ID || '');
  const clientEmail = stripSurroundingQuotes(process.env.FIREBASE_CLIENT_EMAIL || '');
  const privateKey = stripSurroundingQuotes(process.env.FIREBASE_PRIVATE_KEY || '');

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
    projectId: stripSurroundingQuotes(process.env.FIREBASE_PROJECT_ID || ''),
    clientEmail: stripSurroundingQuotes(process.env.FIREBASE_CLIENT_EMAIL || ''),
    privateKey: stripSurroundingQuotes(process.env.FIREBASE_PRIVATE_KEY || '')
      .replace(/\\n/g, '\n')
      .replace(/\r\n/g, '\n'),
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
