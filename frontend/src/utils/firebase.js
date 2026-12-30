import { initializeApp } from 'firebase/app'
import { getAuth, connectAuthEmulator } from 'firebase/auth'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore'

// These values are public by design. The rules in firestore.rules protect the data
const app = initializeApp({
    apiKey: 'AIzaSyA4jK3iWq1kBujddGaAsjaHgzj2F3G-Z34',
    authDomain: 'preptalk-ai-4ee7a.firebaseapp.com',
    projectId: import.meta.env.VITE_FIREBASE_EMULATORS ? 'demo-preptalk' : 'preptalk-ai-4ee7a',
    appId: '1:1007968285022:web:51647e1e2c523eddd89fcf'
})

export const auth = getAuth(app)
export const firestore = getFirestore(app)

// For testing without a real Firebase project
if (import.meta.env.VITE_FIREBASE_EMULATORS) {
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
    connectFirestoreEmulator(firestore, '127.0.0.1', 8080)
}
