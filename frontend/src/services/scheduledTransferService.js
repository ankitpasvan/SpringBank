import api from '@/lib/api'

// POST /api/scheduled-transfers (201)
// { fromAccountId, toAccountId, amount, description?, frequency, startDate? }
// -> ScheduledTransferResponse { id, fromAccountId, fromAccountNumber,
//    toAccountId, toAccountNumber, amount, description, frequency,
//    nextRunDate, active, createdAt, updatedAt }
// GET /api/scheduled-transfers -> list, newest first
// GET /api/scheduled-transfers/{id} -> one schedule
// PUT /api/scheduled-transfers/{id}/active { active } -> pause / resume
// DELETE /api/scheduled-transfers/{id} (204) -> cancel (also deletes its runs)
// GET /api/scheduled-transfers/{id}/runs -> run history, newest first
// CRITICAL: toAccountId is the destination account's UUID id, NOT its
// 12-digit account number — same rule as one-off transfers.
export async function createScheduledTransfer({ fromAccountId, toAccountId, amount, description, frequency, startDate }) {
    const { data } = await api.post('/scheduled-transfers', {
        fromAccountId,
        toAccountId,
        amount: Number(amount),
        description: description || undefined,
        frequency,
        startDate: startDate || undefined,
    })
    return data
}

export async function listScheduledTransfers() {
    const { data } = await api.get('/scheduled-transfers')
    return data
}

export async function getScheduledTransfer(id) {
    const { data } = await api.get(`/scheduled-transfers/${id}`)
    return data
}

export async function setScheduledTransferActive(id, active) {
    const { data } = await api.put(`/scheduled-transfers/${id}/active`, { active })
    return data
}

export async function cancelScheduledTransfer(id) {
    await api.delete(`/scheduled-transfers/${id}`)
}

export async function listScheduledTransferRuns(id) {
    const { data } = await api.get(`/scheduled-transfers/${id}/runs`)
    return data
}
