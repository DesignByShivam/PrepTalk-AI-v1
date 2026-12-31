import axios from 'axios'
import { auth } from './firebase'

// Set VITE_API_URL to the backend's address when the website is hosted
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5005').replace(/\/$/, '')

/** @returns {Promise<string>} Proves to the backend who is logged in. Empty if nobody is */
export const getLoginToken = async () => (auth.currentUser ? auth.currentUser.getIdToken() : '')

// The free backend sleeps after 15 quiet minutes and needs about a minute to wake up
const STAYS_AWAKE_MS = 10 * 60 * 1000
const MAX_WAKE_MS = API_URL.includes('localhost') ? 5000 : 120000
const RETRY_MS = 2000

let lastSeenAwake = 0
let waking = null // Shared by everything that waits for the backend

const pingUntilAwake = async () => {
    const deadline = Date.now() + MAX_WAKE_MS
    while (Date.now() < deadline) {
        try {
            const response = await fetch(API_URL, { cache: 'no-store', signal: AbortSignal.timeout(30000) })
            if (response.ok) {
                lastSeenAwake = Date.now()
                return
            }
        } catch {
            // Still waking up
        }
        await new Promise(resolve => setTimeout(resolve, RETRY_MS))
    }
}

/** Resolves when the backend is awake, or after MAX_WAKE_MS. The request that follows shows any error */
export const wakeBackend = async () => {
    if (Date.now() - lastSeenAwake < STAYS_AWAKE_MS) return
    waking ??= pingUntilAwake().finally(() => { waking = null })
    await waking
}

// Tells ServerStatus how many requests are waiting for the backend
let waitingRequests = 0
const countWaiting = (change) => {
    waitingRequests += change
    window.dispatchEvent(new CustomEvent('server-waiting', { detail: waitingRequests > 0 }))
}

const api = axios.create({ baseURL: `${API_URL}/api` })
api.interceptors.request.use(async (config) => {
    // Requests with a timeout are part of a live interview, where the backend is already awake
    if (!config.timeout) {
        countWaiting(1)
        await wakeBackend().finally(() => countWaiting(-1))
    }
    config.headers.Authorization = `Bearer ${await getLoginToken()}`
    return config
})
api.interceptors.response.use((response) => {
    lastSeenAwake = Date.now()
    return response
})

export default api
