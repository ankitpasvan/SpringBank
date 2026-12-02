import api from '@/lib/api'

// POST /api/accounts (201) { accountType: 'SAVINGS' | 'CURRENT' }
// -> AccountResponse { id, accountNumber, userId, accountType, balance, createdAt, updatedAt }
export async function createAccount(accountType) {
    const { data } = await api.post('/accounts', { accountType })
    return data
}

// GET /api/accounts -> AccountResponse[]
export async function listAccounts() {
    const { data } = await api.get('/accounts')
    return Array.isArray(data) ? data : []
}

// GET /api/accounts/{id} -> AccountResponse (other user's account = 404)
export async function getAccount(id) {
    const { data } = await api.get(`/accounts/${id}`)
    return data
}

// GET /api/accounts/{id}/statement?from=&to=&format=csv|pdf — file download.
// -> { blob, filename }. The backend names the file
// statement-{accountNumber}-{from}-to-{to}.{csv|pdf}; when no dates are given
// it defaults to the current calendar month up to today.
export async function downloadStatement(accountId, { from, to, format }) {
    const { data, headers } = await api.get(`/accounts/${accountId}/statement`, {
        params: { from, to, format },
        responseType: 'blob',
    })
    const disposition = typeof headers?.get === 'function'
        ? headers.get('content-disposition')
        : headers?.['content-disposition']
    const match = disposition && /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition)
    const filename = match ? match[1].replace(/['"]/g, '') : `statement-${accountId}.${format}`
    return { blob: data, filename }
}

// POST /api/accounts/{id}/statement/email?from=&to=&format=csv|pdf — emails the
// same statement file to the account owner's registered email address.
// -> { email, format, from, to, transactions }
export async function emailStatement(accountId, { from, to, format }) {
    const { data } = await api.post(`/accounts/${accountId}/statement/email`, null, {
        params: { from, to, format },
    })
    return data
}

// The statement endpoint returns errors as a blob too — unwrap the JSON
// message so the user sees the real reason (e.g. range over 366 days).
export async function statementErrorMessage(error) {
    const data = error?.response?.data
    if (data instanceof Blob) {
        try {
            const parsed = JSON.parse(await data.text())
            if (parsed?.message) return parsed.message
        } catch { /* fall through to the generic message */ }
    }
    return null
}
