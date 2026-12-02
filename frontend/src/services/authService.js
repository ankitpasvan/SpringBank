import api, { REFRESH_TOKEN_KEY, clearTokens, setTokens } from '@/lib/api'

// POST /api/auth/register (201) -> UserResponse { id, name, email, createdAt }
// NOTE: register returns NO token. The caller must redirect to /login.
export async function register({ name, email, password }) {
    const { data } = await api.post('/auth/register', { name, email, password })
    return data
}

// POST /api/auth/login -> { token, refreshToken, user: { id, name, email, createdAt } }
// The refresh token is stored too: when the 1-hour access token expires, the
// api layer rotates it silently instead of kicking the user to /login.
export async function login({ email, password }) {
    const { data } = await api.post('/auth/login', { email, password })
    if (data?.token) setTokens({ token: data.token, refreshToken: data.refreshToken })
    return data
}

// GET /api/users/me -> UserResponse
export async function fetchMe() {
    const { data } = await api.get('/users/me')
    return data
}

// PUT /api/users/me { name } -> UserResponse (email cannot change)
export async function updateMe({ name }) {
    const { data } = await api.put('/users/me', { name })
    return data
}

// PUT /api/users/me/password { currentPassword, newPassword } -> 204.
// The backend revokes every refresh token and denies the current access
// token too, so the caller must log out and send the user to /login.
export async function changePassword({ currentPassword, newPassword }) {
    await api.put('/users/me/password', { currentPassword, newPassword })
}

// POST /api/auth/logout -> 204. The backend denylists the access token from
// the Authorization header and revokes the refresh token in the body, so the
// session ends server-side too. A failure here never blocks the local logout:
// the tokens are cleared either way (e.g. after a password change the backend
// has already revoked everything, so logout 401s — that is fine).
export async function logout() {
    const refreshToken =
        typeof window !== 'undefined' ? localStorage.getItem(REFRESH_TOKEN_KEY) : null
    try {
        await api.post('/auth/logout', refreshToken ? { refreshToken } : undefined)
    } catch {
        // The session is over either way; the local tokens are cleared below.
    } finally {
        clearTokens()
    }
}
