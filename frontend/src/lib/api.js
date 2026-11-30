import axios from 'axios'

export const TOKEN_KEY = 'springbank_token'

// NEXT_PUBLIC_API_BASE_URL is the backend origin (no trailing /api).
// Set in production (Vercel) to the deployed backend, e.g.
// https://springbank-api.onrender.com — then calls go to <origin>/api/...
// Local dev: unset, so the base is /api and next.config.js proxies it.
const apiOrigin = (process.env.NEXT_PUBLIC_API_BASE_URL || '').replace(/\/$/, '')
export const API_BASE_URL = apiOrigin ? `${apiOrigin}/api` : '/api'

const api = axios.create({
    baseURL: API_BASE_URL,
    headers: { 'Content-Type': 'application/json' },
    timeout: 15000,
})

// Attach JWT on every request when present.
api.interceptors.request.use((config) => {
    const token = typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

// 401 = expired / invalid token -> clear session and send to login.
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error?.response?.status === 401) {
            if (typeof window !== 'undefined') {
                localStorage.removeItem(TOKEN_KEY)
                const path = window.location.pathname
                if (path !== '/login' && path !== '/register') {
                    window.location.href = '/login?session=expired'
                }
            }
        }
        return Promise.reject(error)
    },
)

/**
 * Normalise a backend error into a user-friendly message + per-field errors.
 * Backend error shape: { timestamp, status, error, message, path, fieldErrors }
 */
export function getErrorMessage(error) {
    const data = error?.response?.data
    if (data?.message) return data.message
    if (error?.message) return error.message
    return 'Something went wrong. Please try again.'
}

export function getFieldErrors(error) {
    const data = error?.response?.data
    return data?.fieldErrors && typeof data.fieldErrors === 'object' ? data.fieldErrors : {}
}

export function getErrorStatus(error) {
    return error?.response?.status
}

export default api