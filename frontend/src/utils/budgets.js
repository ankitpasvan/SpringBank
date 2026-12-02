import { formatINR } from './format.js'
import { CATEGORIES } from './categories.js'

// Budgets cover spending only — income, transfers between accounts, and
// moves to and from savings pots are not something you budget for.
export const SPENDING_CATEGORIES = CATEGORIES.filter(
    (c) => c.id !== 'income' && c.id !== 'transfers' && c.id !== 'pots')

export function budgetStatus(spent, limit) {
    const pct = limit > 0 ? (spent / limit) * 100 : 0
    if (pct > 100) return { pct, label: 'Over budget', tone: 'red', note: `Over by ${formatINR(spent - limit)}` }
    if (pct >= 100) return { pct, label: 'Limit reached', tone: 'amber', note: 'No room left this month' }
    if (pct >= 80) return { pct, label: 'Approaching limit', tone: 'amber', note: `${formatINR(limit - spent)} left` }
    return { pct, label: 'On track', tone: 'green', note: `${formatINR(limit - spent)} left` }
}

export function budgetStorageKey(accountId) {
    return `springbank_budgets_${accountId}`
}

// Read one account's budgets from this browser's storage, keeping only
// valid entries (positive numbers on a spending category).
export function readBudgets(accountId) {
    try {
        const raw = localStorage.getItem(budgetStorageKey(accountId))
        const parsed = raw ? JSON.parse(raw) : {}
        const clean = {}
        Object.entries(parsed || {}).forEach(([id, amount]) => {
            if (typeof amount === 'number' && amount > 0 && SPENDING_CATEGORIES.some((c) => c.id === id)) {
                clean[id] = amount
            }
        })
        return clean
    } catch {
        return {}
    }
}

export function writeBudgets(accountId, budgets) {
    try {
        localStorage.setItem(budgetStorageKey(accountId), JSON.stringify(budgets))
    } catch {
        // Storage full or unavailable — budgets just won't persist.
    }
}
