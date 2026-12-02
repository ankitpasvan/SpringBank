import api from '@/lib/api.js'

// GET /api/accounts/{accountId}/audit-logs?page&size -> PageResponse:
// { content: [{ id, type, amount, balanceAfter, description, toAccountId,
//   createdAt }], page, size, totalElements, totalPages }. Newest first.
// One entry per money move, written in the same transaction as the move
// itself: a transfer writes two entries (out on the sender, in on the
// receiver); a replayed transfer writes none.
export async function listAuditLogs(accountId, { page = 0, size = 20 } = {}) {
    const { data } = await api.get(`/accounts/${accountId}/audit-logs`, { params: { page, size } })
    return data
}
