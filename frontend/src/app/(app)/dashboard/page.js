'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CheckCircle2, CreditCard, PiggyBank, Plus, ReceiptText, Wallet } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { listAccounts } from '@/services/accountService.js'
import { listTransactions } from '@/services/transactionService.js'
import { listPots } from '@/services/potService.js'
import { listScheduledTransfers, listScheduledTransferRuns } from '@/services/scheduledTransferService.js'
import { getErrorMessage } from '@/lib/api'
import { formatAmount, formatDate, formatINR, isOutgoing } from '@/utils/format'
import { categorizeTransaction, categoryById } from '@/utils/categories.js'
import { budgetStatus, readBudgets } from '@/utils/budgets.js'
import Card from '@/components/common/Card.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import Alert from '@/components/common/Alert.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'
import TransactionTable from '@/components/common/TransactionTable.jsx'
import StatCard from '@/components/dashboard/StatCard.jsx'
import BalanceChart from '@/components/dashboard/BalanceChart.jsx'

export default function DashboardPage() {
    const { user } = useAuth()
    const [accounts, setAccounts] = useState([])
    const [recent, setRecent] = useState([])
    const [pots, setPots] = useState([])
    const [potsError, setPotsError] = useState(false)
    const [alerts, setAlerts] = useState([])
    const [alertsError, setAlertsError] = useState(false)
    const [widgetsLoading, setWidgetsLoading] = useState(true)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    // Savings goals + alerts load separately from the main dashboard data:
    // a slow or failing widget must never block the page.
    const loadWidgets = useCallback(async (accountList) => {
        setWidgetsLoading(true)
        try {
            const list = await listPots()
            setPots(list || [])
            setPotsError(false)
        } catch {
            setPots([])
            setPotsError(true)
        }
        const found = []
        let schedulesFailed = false
        try {
            const schedules = await listScheduledTransfers()
            const active = (schedules || []).filter((s) => s.active)
            const runsLists = await Promise.all(
                active.map((s) => listScheduledTransferRuns(s.id).catch(() => [])),
            )
            const cutoff = new Date()
            cutoff.setDate(cutoff.getDate() - 30)
            active.forEach((s, i) => {
                const failed = (runsLists[i] || [])
                    .filter((r) => r.status === 'FAILED' && r.runDate && new Date(r.runDate) >= cutoff)
                    .slice(0, 2)
                failed.forEach((r) => found.push({
                    id: `run-${r.id}`,
                    tone: 'red',
                    title: 'Scheduled transfer failed',
                    body: `${s.description || 'Transfer'} of ${formatINR(s.amount)} to ••••${String(s.toAccountNumber || '').slice(-4)} failed on ${formatDate(r.runDate)}${r.failureReason ? `: ${r.failureReason}` : ''}.`,
                    href: '/scheduled-transfers',
                    linkLabel: 'View schedules',
                }))
            })
        } catch {
            schedulesFailed = true
        }
        // Budget alerts for the current month, across accounts. Best-effort:
        // a failed fetch just means no budget alert from that account.
        try {
            const now = new Date()
            const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
            const monthName = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
            const last = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
            const from = `${month}-01`
            const to = `${month}-${String(last).padStart(2, '0')}`
            for (const acc of accountList) {
                const budgets = readBudgets(acc.id)
                const ids = Object.keys(budgets)
                if (ids.length === 0) continue
                const all = []
                let page = 0
                let totalPages = 1
                while (page < totalPages) {
                    const res = await listTransactions(acc.id, { from, to, page, size: 100 })
                    all.push(...(res.content || []))
                    totalPages = res.totalPages ?? 1
                    page += 1
                }
                const spentByCat = new Map()
                all.filter((tx) => isOutgoing(tx.type)).forEach((tx) => {
                    const cat = categorizeTransaction(tx)
                    spentByCat.set(cat.id, (spentByCat.get(cat.id) || 0) + Number(tx.amount || 0))
                })
                ids.forEach((id) => {
                    const spent = spentByCat.get(id) || 0
                    const status = budgetStatus(spent, budgets[id])
                    if (status.tone === 'red' || status.tone === 'amber') {
                        const cat = categoryById(id)
                        const title = status.label === 'Over budget'
                            ? `${cat.label} is over budget`
                            : status.label === 'Limit reached'
                                ? `${cat.label} has reached its limit`
                                : `${cat.label} is approaching its limit`
                        found.push({
                            id: `budget-${acc.id}-${id}`,
                            tone: status.tone,
                            title,
                            body: `${formatINR(spent)} of ${formatINR(budgets[id])} in ${monthName} — ${status.note}.`,
                            href: '/insights',
                            linkLabel: 'View insights',
                        })
                    }
                })
            }
        } catch {
            // Budget alerts are best-effort; skip them if the data won't load.
        }
        found.sort((a, b) => (a.tone === 'red' ? 0 : 1) - (b.tone === 'red' ? 0 : 1))
        setAlerts(found.slice(0, 5))
        setAlertsError(schedulesFailed)
        setWidgetsLoading(false)
    }, [])

    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const list = await listAccounts()
            setAccounts(list)
            loadWidgets(list)
            if (list.length > 0) {
                // Recent transactions for the first account (newest first, page 0).
                const page = await listTransactions(list[0].id, { page: 0, size: 5 })
                setRecent(page.content || [])
            } else {
                setRecent([])
            }
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }, [loadWidgets])

    useEffect(() => {
        load()
    }, [load])

    if (loading) return <Spinner label="Loading your dashboard…" />

    const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0)

    const sortedPots = [...pots].sort((a, b) => Number(b.balance || 0) - Number(a.balance || 0))
    const potCurrencies = [...new Set(pots.map((p) => p.currency).filter(Boolean))]
    const totalSaved = potCurrencies.length === 1 ? pots.reduce((s, p) => s + Number(p.balance || 0), 0) : null
    const shownPots = sortedPots.slice(0, 3)

    return (
        <div className="animate-fade-up space-y-6">
            {/* Navy hero: greeting + total balance */}
            <div className="flex flex-wrap items-end justify-between gap-5 rounded-3xl bg-ink p-6 text-white sm:p-8">
                <div>
                    <p className="text-sm font-semibold text-white/60">
                        Hello, {user?.name?.split(' ')[0] || 'there'}
                    </p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-white/50">Total balance</p>
                    <p className="mt-1 text-4xl font-extrabold tracking-tight sm:text-5xl">{formatAmount(totalBalance)}</p>
                    <p className="mt-2 text-sm text-white/60">
                        {accounts.length} account{accounts.length === 1 ? '' : 's'} · Here is a summary of your money today.
                    </p>
                </div>
                <Link
                    href="/accounts"
                    className="btn-press inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 text-sm font-bold text-ink transition hover:bg-accentDark hover:text-white"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Open an account
                </Link>
            </div>

            {error && <Alert type="error">{error}</Alert>}

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <StatCard icon={Wallet} label="Total balance" value={formatAmount(totalBalance)} sub={`${accounts.length} account${accounts.length === 1 ? '' : 's'}`} />
                <StatCard
                    icon={CreditCard}
                    label="Accounts"
                    value={String(accounts.length)}
                    sub={accounts.length ? accounts.map((a) => a.accountType).join(' · ') : 'No accounts yet — open your first one.'}
                    tone="dark"
                />
                <StatCard
                    icon={ReceiptText}
                    label="Recent transactions"
                    value={String(recent.length)}
                    sub={recent.length ? 'Showing your latest activity.' : 'No transactions yet.'}
                    tone="green"
                />
            </div>

            {/* Accounts overview */}
            <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Your accounts</h2>
                    <Link href="/accounts" className="link-underline text-sm font-semibold text-brand-700">
                        View all
                    </Link>
                </div>
                {accounts.length === 0 ? (
                    <EmptyState
                        icon={CreditCard}
                        title="No accounts yet"
                        description="Open your first Savings or Current account to get started. It only takes a moment."
                        action={
                            <Link
                                href="/accounts"
                                className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                Open an account
                            </Link>
                        }
                    />
                ) : (
                    <ul className="mt-4 divide-y divide-slate-100">
                        {accounts.map((a) => (
                            <li key={a.id}>
                                <Link href={`/accounts/${a.id}`} className="flex items-center gap-4 py-3.5 transition hover:bg-brand-50/40">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-ink">
                                            {a.accountType === 'SAVINGS' ? 'Savings Account' : 'Current Account'}
                                        </p>
                                        <p className="font-mono text-sm text-slate-500">•••• {String(a.accountNumber).slice(-4)}</p>
                                    </div>
                                    <p className="text-base font-extrabold text-ink">{formatAmount(a.balance)}</p>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
                <BalanceChart transactions={recent} />

                {/* Quick actions */}
                <Card className="p-5 sm:p-6">
                    <h2 className="text-lg font-bold">Quick actions</h2>
                    <p className="mt-0.5 text-sm text-slate-500">Move money or open a new account.</p>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                        <Link href="/accounts" className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5 transition hover:border-brand-200 hover:bg-brand-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white">
                <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
              </span>
                            <span className="text-sm font-semibold text-ink">Deposit</span>
                        </Link>
                        <Link href="/accounts" className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5 transition hover:border-brand-200 hover:bg-brand-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white">
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              </span>
                            <span className="text-sm font-semibold text-ink">Withdraw</span>
                        </Link>
                        <Link href="/transfer" className="flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5 transition hover:border-brand-200 hover:bg-brand-50">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-ink">
                <ArrowLeftRight className="h-5 w-5" aria-hidden="true" />
              </span>
                            <span className="text-sm font-semibold text-ink">Transfer</span>
                        </Link>
                    </div>
                    <p className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm leading-relaxed text-slate-500">
                        Deposits and withdrawals happen on an account&apos;s detail page. Transfers need the
                        destination account&apos;s ID — you can find an account&apos;s ID on its detail page.
                    </p>
                </Card>
            </div>

            <div className="grid gap-4 lg:grid-cols-2">
                {/* Savings goals */}
                <Card className="p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Savings goals</h2>
                        <Link href="/pots" className="link-underline text-sm font-semibold text-brand-700">
                            View all
                        </Link>
                    </div>
                    {widgetsLoading ? (
                        <Spinner label="Loading savings goals…" />
                    ) : potsError ? (
                        <p className="mt-4 text-sm text-slate-500">Couldn&apos;t load your pots right now.</p>
                    ) : pots.length === 0 ? (
                        <EmptyState
                            icon={PiggyBank}
                            title="No savings pots yet"
                            description="Set money aside for a goal — a holiday, a new phone, a safety net."
                            action={
                                <Link
                                    href="/pots"
                                    className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
                                >
                                    <Plus className="h-4 w-4" aria-hidden="true" />
                                    Create a pot
                                </Link>
                            }
                        />
                    ) : (
                        <>
                            <p className="mt-0.5 text-sm text-slate-500">
                                {pots.length} pot{pots.length === 1 ? '' : 's'}
                                {totalSaved != null && <> · {formatAmount(totalSaved)} saved</>}
                            </p>
                            <ul className="mt-4 space-y-4">
                                {shownPots.map((pot) => {
                                    const target = Number(pot.targetAmount || 0)
                                    const balance = Number(pot.balance || 0)
                                    const pct = target > 0 ? Math.min(100, Math.round((balance / target) * 100)) : null
                                    return (
                                        <li key={pot.id}>
                                            <div className="flex items-center gap-3">
                                                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                                                    <PiggyBank className="h-5 w-5" aria-hidden="true" />
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <p className="truncate font-semibold text-ink">{pot.name}</p>
                                                    <p className="text-sm text-slate-500">
                                                        {formatAmount(balance)} saved
                                                        {target > 0 ? ` of ${formatAmount(target)} · ${pct}%` : ' · No target set'}
                                                        {pot.currency ? ` · ${pot.currency}` : ''}
                                                    </p>
                                                </div>
                                            </div>
                                            {pct != null && (
                                                <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100">
                                                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
                                                </div>
                                            )}
                                        </li>
                                    )
                                })}
                            </ul>
                            {pots.length > 3 && (
                                <p className="mt-4 text-sm text-slate-500">
                                    +{pots.length - 3} more pot{pots.length - 3 === 1 ? '' : 's'} —{' '}
                                    <Link href="/pots" className="font-semibold text-brand-700">
                                        view all
                                    </Link>
                                </p>
                            )}
                        </>
                    )}
                </Card>

                {/* Alerts */}
                <Card className="p-5 sm:p-6">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold">Needs your attention</h2>
                        {alerts.length > 0 && (
                            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-red-500 text-xs font-bold text-white">
                                {alerts.length}
                            </span>
                        )}
                    </div>
                    {widgetsLoading ? (
                        <Spinner label="Checking for alerts…" />
                    ) : alerts.length === 0 ? (
                        <div className="mt-4 flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                                <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                            </span>
                            <div>
                                <p className="font-semibold text-ink">All clear</p>
                                <p className="text-sm text-slate-500">
                                    Nothing needs your attention right now — no failed transfers, no budgets over their limit.
                                </p>
                                {alertsError && (
                                    <p className="mt-1 text-sm text-slate-500">Couldn&apos;t check scheduled transfers just now.</p>
                                )}
                            </div>
                        </div>
                    ) : (
                        <ul className="mt-4 space-y-3">
                            {alerts.map((a) => (
                                <li
                                    key={a.id}
                                    className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${a.tone === 'red' ? 'border-red-200 bg-red-50/60' : 'border-amber-200 bg-amber-50/60'}`}
                                >
                                    <AlertTriangle
                                        className={`mt-0.5 h-5 w-5 shrink-0 ${a.tone === 'red' ? 'text-red-500' : 'text-amber-600'}`}
                                        aria-hidden="true"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-ink">{a.title}</p>
                                        <p className="text-sm text-slate-600">{a.body}</p>
                                        <Link href={a.href} className="mt-1 inline-block text-sm font-semibold text-brand-700 hover:underline">
                                            {a.linkLabel}
                                        </Link>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>
            </div>

            {/* Recent transactions */}
            <Card className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Recent transactions</h2>
                    <Link href="/transactions" className="link-underline text-sm font-semibold text-brand-700">
                        View all
                    </Link>
                </div>
                {recent.length === 0 ? (
                    <EmptyState
                        icon={ReceiptText}
                        title="No transactions yet"
                        description="Once you deposit, withdraw or transfer, your latest activity will show up here."
                    />
                ) : (
                    <div className="mt-2">
                        <TransactionTable transactions={recent} />
                    </div>
                )}
            </Card>
        </div>
    )
}