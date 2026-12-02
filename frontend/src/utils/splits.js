// Bill splits are tracked in this browser only (localStorage), like budgets:
// the backend has no split endpoints, and creating a split never moves money.
// A split records that you paid a bill and who owes you their share; when the
// money arrives as a transfer, you mark that share paid.

export const SPLITS_KEY = 'springbank_splits'

const MAX_PEOPLE = 10

export function readSplits() {
    try {
        const raw = localStorage.getItem(SPLITS_KEY)
        if (!raw) return []
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed
            .filter((s) => s && typeof s.id === 'string' && typeof s.title === 'string'
                && Number(s.total) > 0 && Array.isArray(s.participants))
            .map((s) => ({
                id: s.id,
                title: s.title,
                total: Number(s.total),
                accountId: typeof s.accountId === 'string' ? s.accountId : '',
                createdAt: typeof s.createdAt === 'string' ? s.createdAt : new Date().toISOString(),
                participants: s.participants
                    .filter((p) => p && typeof p.name === 'string' && p.name.trim() !== '')
                    .map((p) => ({
                        // Two people can share a name, so each participant
                        // carries its own id; old entries fall back to the name.
                        id: typeof p.id === 'string' ? p.id : p.name,
                        name: p.name,
                        share: Number(p.share) || 0,
                        paid: !!p.paid,
                    })),
            }))
    } catch {
        return []
    }
}

export function writeSplits(list) {
    try {
        localStorage.setItem(SPLITS_KEY, JSON.stringify(list))
    } catch {
        // Browser-only storage; a full or blocked store just means the split
        // lives for this session.
    }
}

export function newSplitId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
    return `split-${Date.now()}-${Math.floor(Math.random() * 100000)}`
}

function toPaise(amount) {
    return Math.round(Number(amount || 0) * 100)
}

// Equal shares in whole paise, so they always sum exactly to the total:
// any leftover paise go to the first people in the list.
export function equalShares(total, count) {
    const totalPaise = toPaise(total)
    const base = Math.floor(totalPaise / count)
    const remainder = totalPaise - base * count
    return Array.from({ length: count }, (_, i) => (base + (i < remainder ? 1 : 0)) / 100)
}

// Your share of a split = what's left after everyone else's share.
export function yourShare(split) {
    const others = split.participants.reduce((sum, p) => sum + toPaise(p.share), 0)
    return Math.max(0, (toPaise(split.total) - others) / 100)
}

export function splitTotals(split) {
    const owed = split.participants
        .filter((p) => !p.paid)
        .reduce((sum, p) => sum + toPaise(p.share), 0) / 100
    const received = split.participants
        .filter((p) => p.paid)
        .reduce((sum, p) => sum + toPaise(p.share), 0) / 100
    return { owed, received, settled: split.participants.length > 0 && owed === 0 }
}

export function overallTotals(splits) {
    return splits.reduce(
        (acc, s) => {
            const t = splitTotals(s)
            acc.owed += t.owed
            acc.received += t.received
            acc.open += t.settled ? 0 : 1
            return acc
        },
        { owed: 0, received: 0, open: 0 },
    )
}

export { MAX_PEOPLE }
