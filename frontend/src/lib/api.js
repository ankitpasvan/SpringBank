import axios from 'axios'

export const TOKEN_KEY = 'springbank_token'
export const REFRESH_TOKEN_KEY = 'springbank_refresh_token'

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

export function getAccessToken() {
    return typeof window !== 'undefined' ? localStorage.getItem(TOKEN_KEY) : null
}

export function getRefreshToken() {
    return typeof window !== 'undefined' ? localStorage.getItem(REFRESH_TOKEN_KEY) : null
}

// The backend ROTATES refresh tokens: every /auth/refresh returns a new one,
// and the old one stops working. Always store both values from the response.
export function setTokens({ token, refreshToken }) {
    if (typeof window === 'undefined') return
    if (token) localStorage.setItem(TOKEN_KEY, token)
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
}

export function clearTokens() {
    if (typeof window === 'undefined') return
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(REFRESH_TOKEN_KEY)
}

function redirectToLoginExpired() {
    if (typeof window === 'undefined') return
    const path = window.location.pathname
    if (path !== '/login' && path !== '/register') {
        window.location.href = '/login?session=expired'
    }
}

// Auth calls never go through the refresh flow: a 401 on login means wrong
// credentials, a 401 on refresh means the session is over, and logout must
// never bounce the user to an "expired" page.
function isAuthCall(config) {
    const url = config?.url || ''
    return (
        url.includes('/auth/login') ||
        url.includes('/auth/register') ||
        url.includes('/auth/refresh') ||
        url.includes('/auth/logout')
    )
}

// One refresh at a time: concurrent 401s share the same promise instead of
// each rotating the refresh token (which would invalidate the others).
let refreshPromise = null

async function refreshAccessToken() {
    if (!refreshPromise) {
        refreshPromise = (async () => {
            const refreshToken = getRefreshToken()
            try {
                // Raw axios, not the `api` instance: this call must not itself
                // trigger the interceptor, or a failed refresh would loop.
                const { data } = await axios.post(
                    `${API_BASE_URL}/auth/refresh`,
                    { refreshToken },
                    { timeout: 15000 },
                )
                setTokens({ token: data?.token, refreshToken: data?.refreshToken })
                return data?.token || null
            } catch (err) {
                // The refresh token is dead (401): the session is over.
                // Clear it NOW, inside the shared promise, before it
                // settles — otherwise a late 401 from another in-flight
                // request would see the token still stored and start a
                // second refresh with the same dead token.
                if (err?.response?.status === 401) {
                    clearTokens()
                    return null
                }
                throw err
            }
        })().finally(() => {
            refreshPromise = null
        })
    }
    return refreshPromise
}

// Attach JWT on every request when present.
api.interceptors.request.use((config) => {
    const token = getAccessToken()
    if (token) config.headers.Authorization = `Bearer ${token}`
    return config
})

// 401 = expired / invalid token -> try ONE silent refresh, then retry the
// original request. Only when that fails is the session really over.
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const { config, response } = error || {}
        if (response?.status !== 401 || !config || isAuthCall(config)) {
            return Promise.reject(error)
        }
        // Already retried once, or nothing to refresh with: session is over.
        if (config._retry || !getRefreshToken()) {
            clearTokens()
            redirectToLoginExpired()
            return Promise.reject(error)
        }
        config._retry = true
        try {
            const token = await refreshAccessToken()
            if (!token) {
                // Refresh token dead — already cleared inside refreshAccessToken.
                redirectToLoginExpired()
                return Promise.reject(error)
            }
            config.headers.Authorization = `Bearer ${token}`
            return api(config)
        } catch {
            // The refresh itself failed (e.g. network): don't kill the
            // session, just fail this request — the user can retry.
            return Promise.reject(error)
        }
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
