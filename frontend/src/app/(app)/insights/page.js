'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { ChartPie, ReceiptText, TrendingDown, TrendingUp } from 'lucide-react'
import { listAccounts } from '@/services/accountService.js'
import { listTransactions } from '@/services/transactionService.js'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime, formatINR, isOutgoing } from '@/utils/format'
import { CATEGORIES, categorizeTransaction, categoryById } from '@/utils/categories.js'
import { validateAmount } from '@/utils/validation.js'
import Button from '@/components/common/Button.jsx'
import Card from '@/components/common/Card.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import Alert from '@/components/common/Alert.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'
import TransactionTable from '@/components/common/TransactionTable.jsx'

const PAGE_SIZE = 100

function monthKey(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function monthLabel(key) {
    const [y, m] = key.split('-').map(Number)
    return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
}

function monthRange(key) {
    const [y, m] = key.split('-').map(Number)
    const last = new Date(y, m, 0).getDate()
    return { from: `${key}-01`, to: `${key}-${String(last).padStart(2, '0')}` }
}

function lastMonths(n) {
    const out = []
    const now = new Date()
    for (let i = 0; i < n; i++) {
        out.push(monthKey(new Date(now.getFullYear(), now.getMonth() - i, 1)))
    }
    return out
}

const MONTHS = lastMonths(6)

// Budgets cover spending only — income and transfers between accounts are
// not something you budget for.
const SPENDING_CATEGORIES = CATEGORIES.filter((c) => c.id !== 'income' && c.id !== 'transfers')

function budgetStatus(spent, limit) {
    const pct = limit > 0 ? (spent / limit) * 100 : 0
    if (pct > 100) return { pct, label: 'Over budget', tone: 'red', note: `Over by ${formatINR(spent - limit)}` }
    if (pct >= 100) return { pct, label: 'Limit reached', tone: 'amber', note: 'No room left this month' }
    if (pct >= 80) return { pct, label: 'Approaching limit', tone: 'amber', note: `${formatINR(limit - spent)} left` }
    return { pct, label: 'On track', tone: 'green', note: `${formatINR(limit - spent)} left` }
}

function budgetStorageKey(accountId) {
    return `springbank_budgets_${accountId}`
}
const SELECT = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20'

export default function InsightsPage() {
    const [accounts, setAccounts] = useState([])
    const [accountId, setAccountId] = useState('')
    const [month, setMonth] = useState(MONTHS[0])
    const [data, setData] = useState([])
    const [categoryFilter, setCategoryFilter] = useState('all')
    const [budgets, setBudgets] = useState({})
    const [budgetsLoaded, setBudgetsLoaded] = useState(false)
    const [budgetCategory, setBudgetCategory] = useState(SPENDING_CATEGORIES[0].id)
    const [budgetAmount, setBudgetAmount] = useState('')
    const [budgetError, setBudgetError] = useState('')
    const [budgetSaved, setBudgetSaved] = useState('')
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const loadAccounts = useCallback(async () => {
        try {
            const list = await listAccounts()
            setAccounts(list)
            if (!accountId && list.length > 0) {
                setAccountId(list[0].id)
            }
        } catch (err) {
            setError(getErrorMessage(err))
            setLoading(false)
        }
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        loadAccounts()
    }, [loadAccounts])

    const loadInsights = useCallback(async () => {
        if (!accountId) {
            setLoading(false)
            return
        }
        setLoading(true)
        setError('')
        try {
            const { from, to } = monthRange(month)
            const all = []
            let page = 0
            let totalPages = 1
            while (page < totalPages) {
                const res = await listTransactions(accountId, { from, to, page, size: PAGE_SIZE })
                all.push(...(res.content || []))
                totalPages = res.totalPages ?? 1
                page += 1
            }
            setData(all)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }, [accountId, month])

    useEffect(() => {
        loadInsights()
    }, [loadInsights])

    // Budgets live in this browser only (localStorage, one entry per account).
    // They don't sync to the account — the backend has no budget endpoint yet.
    useEffect(() => {
        if (!accountId) return
        setBudgetsLoaded(false)
        try {
            const raw = localStorage.getItem(budgetStorageKey(accountId))
            const parsed = raw ? JSON.parse(raw) : {}
            const clean = {}
            Object.entries(parsed || {}).forEach(([id, amount]) => {
                if (typeof amount === 'number' && amount > 0 && SPENDING_CATEGORIES.some((c) => c.id === id)) {
                    clean[id] = amount
                }
            })
            setBudgets(clean)
        } catch {
            setBudgets({})
        }
        setBudgetsLoaded(true)
    }, [accountId])

    useEffect(() => {
        if (!budgetsLoaded || !accountId) return
        try {
            localStorage.setItem(budgetStorageKey(accountId), JSON.stringify(budgets))
        } catch {
            // Storage full or unavailable — budgets just won't persist.
        }
    }, [budgets, budgetsLoaded, accountId])

    const stats = useMemo(() => {
        const rows = data.map((tx) => ({ tx, cat: categorizeTransaction(tx) }))
        const outgoing = rows.filter(({ tx }) => isOutgoing(tx.type))
        const incoming = rows.filter(({ tx }) => !isOutgoing(tx.type))
        const spent = outgoing.reduce((s, { tx }) => s + Number(tx.amount || 0), 0)
        const received = incoming.reduce((s, { tx }) => s + Number(tx.amount || 0), 0)
        const byCat = new Map()
        outgoing.forEach(({ tx, cat }) => {
            const e = byCat.get(cat.id) || { cat, total: 0, count: 0 }
            e.total += Number(tx.amount || 0)
            e.count += 1
            byCat.set(cat.id, e)
        })
        const breakdown = [...byCat.values()].sort((a, b) => b.total - a.total)
        const biggest = outgoing.reduce(
            (m, row) => (!m || Number(row.tx.amount) > Number(m.tx.amount) ? row : m),
            null,
        )
        // Categories present in the month (for the filter pills), most used first.
        const pillCounts = new Map()
        rows.forEach(({ cat }) => pillCounts.set(cat.id, (pillCounts.get(cat.id) || 0) + 1))
        const pills = [...pillCounts.entries()]
            .map(([id, count]) => ({ cat: rows.find((r) => r.cat.id === id).cat, count }))
            .sort((a, b) => b.count - a.count)
        return { rows, outgoing, incoming, spent, received, breakdown, biggest, top: breakdown[0] || null, pills }
    }, [data])

    const changeAccount = (id) => {
        setAccountId(id)
        setCategoryFilter('all')
    }

    const changeMonth = (key) => {
        setMonth(key)
        setCategoryFilter('all')
    }

    const chooseBudgetCategory = (id) => {
        setBudgetCategory(id)
        setBudgetError('')
        setBudgetSaved('')
        setBudgetAmount(budgets[id] != null ? String(budgets[id]) : '')
    }

    const saveBudget = (e) => {
        e.preventDefault()
        const err = validateAmount(budgetAmount)
        if (err) {
            setBudgetError(err)
            setBudgetSaved('')
            return
        }
        setBudgetError('')
        setBudgets((prev) => ({ ...prev, [budgetCategory]: Number(budgetAmount) }))
        setBudgetSaved(`${categoryById(budgetCategory).label} budget saved — ${formatINR(Number(budgetAmount))} a month.`)
        setBudgetAmount('')
    }

    const removeBudget = () => {
        if (!window.confirm(`Remove the ${categoryById(budgetCategory).label} budget?`)) return
        setBudgets((prev) => {
            const next = { ...prev }
            delete next[budgetCategory]
            return next
        })
        setBudgetAmount('')
        setBudgetSaved('')
    }

    const maxTotal = stats.breakdown[0]?.total || 0
    const filteredRows = categoryFilter === 'all'
        ? data
        : stats.rows.filter(({ cat }) => cat.id === categoryFilter).map(({ tx }) => tx)
    const activeCat = categoryFilter === 'all' ? null : stats.rows.find((r) => r.cat.id === categoryFilter)?.cat

    const budgetRows = SPENDING_CATEGORIES
        .filter((cat) => budgets[cat.id] != null)
        .map((cat) => {
            const spent = stats.breakdown.find((b) => b.cat.id === cat.id)?.total || 0
            return { cat, limit: budgets[cat.id], spent, status: budgetStatus(spent, budgets[cat.id]) }
        })
        .sort((a, b) => b.status.pct - a.status.pct)
    const overBudgets = budgetRows.filter((r) => r.status.label === 'Over budget')
    const approachingBudgets = budgetRows.filter((r) => r.status.label === 'Approaching limit' || r.status.label === 'Limit reached')

    return (
        <div className="animate-fade-up space-y-6">
            <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Insights</h1>
                <p className="mt-1 text-slate-600">
                    Where your money goes. Categories are assigned automatically from each transaction&apos;s description.
                </p>
            </div>

            {error && <Alert type="error">{error}</Alert>}

            <Card hover className="p-5 sm:p-6">
                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <label htmlFor="insights-account" className="mb-1.5 block text-sm font-semibold text-ink">Account</label>
                        <select id="insights-account" value={accountId} onChange={(e) => changeAccount(e.target.value)} className={SELECT}>
                            {accounts.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.accountType} · {a.accountNumber}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="insights-month" className="mb-1.5 block text-sm font-semibold text-ink">Month</label>
                        <select id="insights-month" value={month} onChange={(e) => changeMonth(e.target.value)} className={SELECT}>
                            {MONTHS.map((key) => (
                                <option key={key} value={key}>{monthLabel(key)}</option>
                            ))}
                        </select>
                    </div>
                </div>
            </Card>

            {loading ? (
                <Spinner label="Loading insights…" />
            ) : accounts.length === 0 ? (
                <EmptyState
                    icon={ReceiptText}
                    title="No accounts yet"
                    description="Open an account first — your insights will appear here once you have transactions."
                />
            ) : (
                <>
                    <div className="grid gap-4 sm:grid-cols-3">
                        <Card hover className="p-5">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50 text-red-500">
                                    <TrendingDown className="h-4 w-4" aria-hidden="true" />
                                </span>
                                Spent in {monthLabel(month)}
                            </div>
                            <p className="mt-3 text-2xl font-extrabold tracking-tight">{formatINR(stats.spent)}</p>
                            <p className="mt-1 text-sm text-slate-500">
                                {stats.outgoing.length} payment{stats.outgoing.length === 1 ? '' : 's'}
                            </p>
                        </Card>
                        <Card hover className="p-5">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                                    <TrendingUp className="h-4 w-4" aria-hidden="true" />
                                </span>
                                Received in {monthLabel(month)}
                            </div>
                            <p className="mt-3 text-2xl font-extrabold tracking-tight">{formatINR(stats.received)}</p>
                            <p className="mt-1 text-sm text-slate-500">
                                {stats.incoming.length} credit{stats.incoming.length === 1 ? '' : 's'}
                            </p>
                        </Card>
                        <Card hover className="p-5">
                            <div className="flex items-center gap-2 text-sm font-semibold text-slate-500">
                                <span
                                    className="flex h-8 w-8 items-center justify-center rounded-full"
                                    style={stats.top ? { backgroundColor: stats.top.cat.soft, color: stats.top.cat.color } : undefined}
                                >
                                    {stats.top ? (
                                        <stats.top.cat.Icon className="h-4 w-4" aria-hidden="true" />
                                    ) : (
                                        <ChartPie className="h-4 w-4" aria-hidden="true" />
                                    )}
                                </span>
                                Top spending category
                            </div>
                            {stats.top ? (
                                <>
                                    <p className="mt-3 text-2xl font-extrabold tracking-tight">{stats.top.cat.label}</p>
                                    <p className="mt-1 text-sm text-slate-500">
                                        {formatINR(stats.top.total)} · {Math.round((stats.top.total / stats.spent) * 100)}% of spending
                                    </p>
                                </>
                            ) : (
                                <>
                                    <p className="mt-3 text-2xl font-extrabold tracking-tight">—</p>
                                    <p className="mt-1 text-sm text-slate-500">No spending in {monthLabel(month)}.</p>
                                </>
                            )}
                        </Card>
                    </div>

                    <div className="grid gap-4 lg:grid-cols-2">
                        <Card hover className="p-5 sm:p-6">
                            <h2 className="text-lg font-bold">Spending by category</h2>
                            <p className="mt-0.5 text-sm text-slate-500">
                                Money out, grouped by category. Select a row to see its transactions below.
                            </p>
                            {stats.breakdown.length === 0 ? (
                                <p className="mt-4 text-sm text-slate-500">No spending in {monthLabel(month)}.</p>
                            ) : (
                                <ul className="mt-4 space-y-4">
                                    {stats.breakdown.map(({ cat, total, count }) => {
                                        const Icon = cat.Icon
                                        const share = stats.spent > 0 ? Math.round((total / stats.spent) * 100) : 0
                                        return (
                                            <li key={cat.id}>
                                                <button
                                                    type="button"
                                                    onClick={() => setCategoryFilter(cat.id)}
                                                    className="block w-full rounded-xl p-1 text-left transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-600/30"
                                                    aria-pressed={categoryFilter === cat.id}
                                                >
                                                    <span className="flex items-center gap-3">
                                                        <span
                                                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                                                            style={{ backgroundColor: cat.soft, color: cat.color }}
                                                        >
                                                            <Icon className="h-5 w-5" aria-hidden="true" />
                                                        </span>
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate font-semibold text-ink">{cat.label}</span>
                                                            <span className="block text-sm text-slate-500">
                                                                {count} transaction{count === 1 ? '' : 's'} · {share}% of spending
                                                            </span>
                                                        </span>
                                                        <span className="shrink-0 font-bold text-ink">{formatINR(total)}</span>
                                                    </span>
                                                    <span className="mt-2 block h-2 overflow-hidden rounded-full bg-slate-100">
                                                        <span
                                                            className="block h-full rounded-full"
                                                            style={{ width: `${maxTotal > 0 ? (total / maxTotal) * 100 : 0}%`, backgroundColor: cat.color }}
                                                        />
                                                    </span>
                                                </button>
                                            </li>
                                        )
                                    })}
                                </ul>
                            )}
                        </Card>

                        <div className="space-y-4">
                            <Card hover className="p-5 sm:p-6">
                                <h2 className="text-lg font-bold">Biggest single expense</h2>
                                {stats.biggest ? (
                                    <div className="mt-3">
                                        <p className="text-xl font-extrabold tracking-tight">{formatINR(stats.biggest.tx.amount)}</p>
                                        <p className="mt-1 font-medium text-ink">{stats.biggest.tx.description || 'No description'}</p>
                                        <p className="mt-0.5 text-sm text-slate-500">
                                            {formatDateTime(stats.biggest.tx.createdAt)} · {stats.biggest.cat.label}
                                        </p>
                                    </div>
                                ) : (
                                    <p className="mt-3 text-sm text-slate-500">No spending in {monthLabel(month)}.</p>
                                )}
                            </Card>
                            <Card hover className="p-5 sm:p-6">
                                <h2 className="text-lg font-bold">How categories work</h2>
                                <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-slate-600">
                                    <li>
                                        A category comes from the transaction&apos;s description — &ldquo;Rent&rdquo; is Bills &amp; Utilities, &ldquo;Uber&rdquo; is Transport, &ldquo;Salary&rdquo; is Income.
                                    </li>
                                    <li>Money you receive shows as Income; money you send or withdraw is spending.</li>
                                    <li>Pot movements don&apos;t appear here yet — they aren&apos;t in your transaction history.</li>
                                </ul>
                            </Card>
                        </div>
                    </div>

                    <Card hover className="p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h2 className="text-lg font-bold">Monthly budgets</h2>
                                <p className="mt-0.5 text-sm text-slate-500">
                                    Set a monthly limit per category. We flag it at 80% and when you go over. Budgets are saved in this browser only.
                                </p>
                            </div>
                            <span className="shrink-0 text-sm text-slate-500">{monthLabel(month)}</span>
                        </div>

                        {overBudgets.map((row) => (
                            <div className="mt-4" key={`over-${row.cat.id}`}>
                                <Alert type="error">
                                    {row.cat.label} is over budget by {formatINR(row.spent - row.limit)} — {formatINR(row.spent)} spent of {formatINR(row.limit)}.
                                </Alert>
                            </div>
                        ))}
                        {approachingBudgets.map((row) => (
                            <div key={`warn-${row.cat.id}`} role="alert" className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800">
                                {row.cat.label} is at {Math.round(row.status.pct)}% of its {formatINR(row.limit)} budget — {row.status.note}.
                            </div>
                        ))}

                        <form onSubmit={saveBudget} className="mt-4 grid gap-4 md:grid-cols-3">
                            <div>
                                <label htmlFor="budget-category" className="mb-1.5 block text-sm font-semibold text-ink">Category</label>
                                <select id="budget-category" value={budgetCategory} onChange={(e) => chooseBudgetCategory(e.target.value)} className={SELECT}>
                                    {SPENDING_CATEGORIES.map((c) => (
                                        <option key={c.id} value={c.id}>{c.label}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label htmlFor="budget-amount" className="mb-1.5 block text-sm font-semibold text-ink">Monthly limit (₹)</label>
                                <input
                                    id="budget-amount"
                                    type="number"
                                    value={budgetAmount}
                                    onChange={(e) => { setBudgetAmount(e.target.value); setBudgetError(''); setBudgetSaved('') }}
                                    placeholder="e.g. 3000"
                                    className={`w-full rounded-xl border bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${budgetError ? 'border-red-400 focus:border-red-400' : 'border-slate-300 focus:border-brand-600'}`}
                                />
                                {budgetError && (
                                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">{budgetError}</p>
                                )}
                                {budgetSaved && !budgetError && (
                                    <p className="mt-1.5 text-xs font-medium text-brand-700">{budgetSaved}</p>
                                )}
                            </div>
                            <div className="flex items-end gap-2">
                                <Button type="submit" className="flex-1">
                                    {budgets[budgetCategory] != null ? 'Update budget' : 'Set budget'}
                                </Button>
                                {budgets[budgetCategory] != null && (
                                    <Button type="button" variant="secondary" onClick={removeBudget}>
                                        Remove
                                    </Button>
                                )}
                            </div>
                        </form>

                        {budgetRows.length === 0 ? (
                            <p className="mt-4 text-sm text-slate-500">
                                No budgets set yet — pick a category and a monthly limit to start tracking.
                            </p>
                        ) : (
                            <ul className="mt-4 space-y-4">
                                {budgetRows.map((row) => {
                                    const Icon = row.cat.Icon
                                    const tone = row.status.tone === 'red'
                                        ? 'bg-red-100 text-red-700'
                                        : row.status.tone === 'amber'
                                            ? 'bg-amber-100 text-amber-800'
                                            : 'bg-brand-50 text-brand-700'
                                    const bar = row.status.tone === 'red'
                                        ? 'bg-red-500'
                                        : row.status.tone === 'amber'
                                            ? 'bg-amber-500'
                                            : 'bg-brand-600'
                                    return (
                                        <li key={row.cat.id} className="rounded-xl border border-slate-100 p-3 sm:p-4">
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ backgroundColor: row.cat.soft, color: row.cat.color }}>
                                                    <Icon className="h-5 w-5" aria-hidden="true" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-semibold text-ink">{row.cat.label}</p>
                                                    <p className="text-sm text-slate-500">
                                                        {formatINR(row.spent)} of {formatINR(row.limit)} · {row.status.note}
                                                    </p>
                                                </div>
                                                <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${tone}`}>
                                                    {row.status.label}
                                                </span>
                                            </div>
                                            <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div className={`h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, row.status.pct)}%` }} />
                                            </div>
                                            <div className="mt-2 flex justify-end">
                                                <button type="button" onClick={() => chooseBudgetCategory(row.cat.id)} className="text-sm font-semibold text-brand-700 hover:underline">
                                                    Edit
                                                </button>
                                            </div>
                                        </li>
                                    )
                                })}
                            </ul>
                        )}
                    </Card>

                    <Card hover className="p-5 sm:p-6">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-lg font-bold">
                                {activeCat ? `${activeCat.label} transactions` : 'Transactions'} in {monthLabel(month)}
                            </h2>
                            <span className="text-sm text-slate-500">
                                {filteredRows.length} transaction{filteredRows.length === 1 ? '' : 's'}
                            </span>
                        </div>
                        {stats.pills.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button
                                    type="button"
                                    onClick={() => setCategoryFilter('all')}
                                    aria-pressed={categoryFilter === 'all'}
                                    className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${categoryFilter === 'all' ? 'border-ink bg-ink text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'}`}
                                >
                                    All · {data.length}
                                </button>
                                {stats.pills.map(({ cat, count }) => (
                                    <button
                                        key={cat.id}
                                        type="button"
                                        onClick={() => setCategoryFilter(cat.id)}
                                        aria-pressed={categoryFilter === cat.id}
                                        className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${categoryFilter === cat.id ? 'border-ink bg-ink text-white' : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'}`}
                                    >
                                        {cat.label} · {count}
                                    </button>
                                ))}
                            </div>
                        )}
                        {data.length === 0 ? (
                            <EmptyState
                                icon={ReceiptText}
                                title={`No transactions in ${monthLabel(month)}`}
                                description="Make a deposit or a transfer and your insights will appear here."
                            />
                        ) : filteredRows.length === 0 ? (
                            <EmptyState
                                icon={ReceiptText}
                                title="No transactions in this category"
                                description="Try another category, or pick a different month."
                            />
                        ) : (
                            <div className="mt-2">
                                <TransactionTable transactions={filteredRows} />
                            </div>
                        )}
                    </Card>
                </>
            )}
        </div>
    )
}
