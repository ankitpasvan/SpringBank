import api from '@/lib/api.js'

// Savings pots — POST /api/pots/{id}/add and /withdraw move money between a
// pot and one of your accounts (accountId is the UUID, not the 12-digit
// account number). A pot must be empty before it can be deleted.
export async function listPots() {
    const { data } = await api.get('/pots')
    return data
}

export async function createPot(payload) {
    const { data } = await api.post('/pots', payload)
    return data
}

export async function addMoney(potId, { accountId, amount }) {
    const { data } = await api.post(`/pots/${potId}/add`, { accountId, amount })
    return data
}

export async function withdrawMoney(potId, { accountId, amount }) {
    const { data } = await api.post(`/pots/${potId}/withdraw`, { accountId, amount })
    return data
}

export async function setAutoDeposit(potId, { accountId, amount }) {
    const { data } = await api.put(`/pots/${potId}/auto-deposit`, { accountId, amount })
    return data
}

export async function disableAutoDeposit(potId) {
    await api.delete(`/pots/${potId}/auto-deposit`)
}

export async function deletePot(potId) {
    await api.delete(`/pots/${potId}`)
}
