import api from '@/lib/api'

// GET /api/rates/history?base=&target=&days= (days 1-90, max 100 rows)
// -> FxRateResponse[] { base, target, rate, source, fetchedAt }, newest first.
// Live rates only — the demo fallback never appears here, so an empty list
// honestly means "no live rates stored yet". Requires a signed-in user.
export async function fetchRateHistory(base, target, days) {
    const { data } = await api.get('/rates/history', { params: { base, target, days } })
    return Array.isArray(data) ? data : []
}
