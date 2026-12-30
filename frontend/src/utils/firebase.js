import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

// These values are public by design. The rules in firestore.rules protect the data
const app = initializeApp({
    apiKey: 'FIREBASE_API_KEY_HERE',
    authDomain: 'FIREBASE_PROJECT_ID_HERE.firebaseapp.com',
    projectId: import.meta.env.VITE_FIREBASE_EMULATORS ? 'demo-preptalk' : 'FIREBASE_PROJECT_ID_HERE',
    appId: 'FIREBASE_APP_ID_HERE'
})

export const auth = getAuth(app)
export const firestore = getFirestore(app)

// For testing without a real Firebase project
if (import.meta.env.VITE_FIREBASE_EMULATORS) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(firestore, '127.0.0.1', 8080)
}
