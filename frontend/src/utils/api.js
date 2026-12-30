import axios from 'axios'
import { auth } from './firebase'

// Set VITE_API_URL to the backend's address when the website is hosted
export const API_URL = (import.meta.env.VITE_API_URL || 'http://localhost:5005').replace(/\/$/, '')

/** @returns {Promise<string>} Proves to the backend who is logged in. Empty if nobody is */
export const getLoginToken = async () => (auth.currentUser ? auth.currentUser.getIdToken() : '')

const api = axios.create({ baseURL: `${API_URL}/api` })
api.interceptors.request.use(async (config) => {
    config.headers.Authorization = `Bearer ${await getLoginToken()}`
    return config
})

/** The free backend sleeps when nobody uses it. This wakes it early, so it is ready when it is needed */
export const wakeBackend = () => {
    fetch(API_URL, { mode: 'no-cors' }).catch(() => {}) // Pages that need the backend show their own errors
}

export default api
