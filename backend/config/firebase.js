const admin = require('firebase-admin');

let initialized = false;

const getFirebaseApp = () => {
  if (initialized) return admin;

  try {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

    if (!projectId || !clientEmail || !privateKey) {
      console.warn('⚠️ Firebase credentials not set — push notifications disabled');
      return null;
    }

    admin.initializeApp({
      credential: admin.credential.cert({
        projectId,
        clientEmail,
        privateKey,
      }),
    });

    initialized = true;
    console.log('✅ Firebase Admin SDK initialized');
    return admin;
  } catch (err) {
    console.error('❌ Firebase init failed:', err.message);
    return null;
  }
};

module.exports = { getFirebaseApp };
