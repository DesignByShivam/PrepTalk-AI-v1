const admin = require('firebase-admin');

// The project id is public. It is only used to check that logins come from our Firebase project
const FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || 'FIREBASE_PROJECT_ID_HERE';
admin.initializeApp({ projectId: FIREBASE_PROJECT_ID });

/**
 * Checks a login token from the website
 * @param {string} token - Firebase ID token
 * @returns {Promise<string>} The user's id
 * @throws If the token is not valid or the email is not verified
 */
async function verifyUser(token) {
    const user = await admin.auth().verifyIdToken(token);
    if (!user.email_verified) throw new Error('Email is not verified');
    return user.uid;
}

// Express middleware: only logged-in users may continue. Sets req.uid
async function requireUser(req, res, next) {
    try {
        req.uid = await verifyUser((req.headers.authorization || '').replace(/^Bearer /, ''));
    } catch (error) {
        console.error('Login check failed:', error.message);
        return res.status(401).json({ success: false, message: 'Please log in again to continue.' });
    }
    next();
}

module.exports = { verifyUser, requireUser };
