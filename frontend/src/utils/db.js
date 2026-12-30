import {
    GoogleAuthProvider, createUserWithEmailAndPassword, onAuthStateChanged, sendEmailVerification,
    sendPasswordResetEmail, signInWithEmailAndPassword, signInWithPopup, signOut, updateProfile
} from 'firebase/auth'
import { addDoc, collection, doc, getDoc, getDocs, orderBy, query, setDoc } from 'firebase/firestore'
import { auth, firestore } from './firebase'

/**
 * Login, user profiles and saved interviews.
 * Each user's data is under users/{uid} in Firestore, and only that user can read it (see firestore.rules).
 */

let currentUser = null // { id, name, email, photo }, or null for guests and unverified emails

// Tell other components, such as the Navbar
const setCurrentUser = (user) => {
    currentUser = user
    window.dispatchEvent(new Event('auth-change'))
}

const loadUser = async (firebaseUser) => {
    if (!firebaseUser?.emailVerified) return setCurrentUser(null)

    let profile = {}
    try {
        profile = (await getDoc(doc(firestore, 'users', firebaseUser.uid))).data() || {}
    } catch (error) {
        console.error('Load Profile Error:', error) // The login details below are enough to continue
    }
    if (auth.currentUser?.uid !== firebaseUser.uid) return // Logged out meanwhile

    setCurrentUser({
        id: firebaseUser.uid,
        name: profile.name || firebaseUser.displayName || firebaseUser.email.split('@')[0],
        email: firebaseUser.email,
        photo: profile.photo || firebaseUser.photoURL || null
    })
}

// Firestore accepts only plain data, without undefined values
const toPlainData = (data) => JSON.parse(JSON.stringify(data))

const db = {
    /** Resolves once we know if someone is already logged in */
    ready: new Promise((resolve) => {
        onAuthStateChanged(auth, async (firebaseUser) => {
            await loadUser(firebaseUser)
            resolve()
        })
    }),

    getCurrentUser: () => currentUser,

    /** Creates an account and emails a verification link. The user can log in after opening it */
    signUp: async (email, password) => {
        const { user } = await createUserWithEmailAndPassword(auth, email, password)
        await sendEmailVerification(user)
    },

    /** @returns {Promise<boolean>} false if the email still needs to be verified */
    logIn: async (email, password) => {
        const { user } = await signInWithEmailAndPassword(auth, email, password)
        await loadUser(user)
        return user.emailVerified
    },

    logInWithGoogle: async () => {
        const { user } = await signInWithPopup(auth, new GoogleAuthProvider())
        await loadUser(user)
    },

    /** @returns {Promise<boolean>} true once the user has opened the verification link */
    checkEmailVerified: async () => {
        await auth.currentUser.reload()
        if (!auth.currentUser.emailVerified) return false
        await auth.currentUser.getIdToken(true) // The old token still says "not verified"
        await loadUser(auth.currentUser)
        return true
    },

    resendVerification: () => sendEmailVerification(auth.currentUser),

    resetPassword: (email) => sendPasswordResetEmail(auth, email),

    logOut: async () => {
        await signOut(auth)
        setCurrentUser(null)
    },

    /**
     * @param {{ name: string, photo: string|null }} updates
     * @returns {Promise<Object>} The updated user
     */
    updateUser: async ({ name, photo }) => {
        await setDoc(doc(firestore, 'users', currentUser.id), { name, photo }, { merge: true })
        await updateProfile(auth.currentUser, { displayName: name })
        setCurrentUser({ ...currentUser, name, photo })
        return currentUser
    },

    saveInterview: (interview) => addDoc(
        collection(firestore, 'users', currentUser.id, 'interviews'),
        toPlainData({ ...interview, date: new Date().toISOString() })
    ),

    /** @returns {Promise<Object[]>} The user's interviews, oldest first */
    getUserInterviews: async () => {
        const interviews = collection(firestore, 'users', currentUser.id, 'interviews')
        const snapshot = await getDocs(query(interviews, orderBy('date')))
        return snapshot.docs.map(item => ({ id: item.id, ...item.data() }))
    },

    /** @returns {string} 'light' or 'dark' */
    getTheme: () => localStorage.getItem('theme') || 'light',

    /** @param {string} theme */
    saveTheme: (theme) => {
        localStorage.setItem('theme', theme)
        document.documentElement.classList.toggle('dark', theme === 'dark')
    }
}

// Older versions kept passwords in the browser. Remove them
localStorage.removeItem('users')
localStorage.removeItem('currentUser')

export default db
