'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, Plus, ReceiptText, Wallet } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { listAccounts } from '@/services/accountService.js'
import { listTransactions } from '@/services/transactionService.js'
import { getErrorMessage } from '@/lib/api'
import { formatAmount, formatINR, maskAccountNumber } from '@/utils/format'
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
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')

    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const list = await listAccounts()
            setAccounts(list)
            if (list.length > 0) {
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
    }, [])

    useEffect(() => {
        load()
    }, [load])

    const totalBalance = accounts.reduce((sum, a) => sum + (Number(a.balance) || 0), 0)
    const spending = useMemo(() => {
        let inflow = 0
        let outflow = 0
        for (const tx of recent) {
            if (tx.type === 'DEPOSIT' || tx.type === 'TRANSFER_IN') inflow += Number(tx.amount) || 0
            if (tx.type === 'WITHDRAWAL' || tx.type === 'TRANSFER_OUT') outflow += Number(tx.amount) || 0
        }
        return { inflow, outflow }
    }, [recent])

    if (loading) return <Spinner label="Loading your dashboard…" />

    return (
        <div className="animate-fade-up space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                        Hello, {user?.name?.split(' ')[0] || 'there'}
                    </h1>
                    <p className="mt-1 text-slate-600">Here is a summary of your money today.</p>
                </div>
                <Link
                    href="/accounts"
                    className="btn-press inline-flex items-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 hover:shadow-lift"
                >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Open an account
                </Link>
            </div>

            {error && <Alert type="error">{error}</Alert>}

            <Card className="overflow-hidden p-0">
                <div className="bg-ink p-6 text-white sm:p-7">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Total balance across {accounts.length} account{accounts.length === 1 ? '' : 's'}</p>
                    <p className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{formatINR(totalBalance)}</p>
                    <p className="mt-2 text-sm text-white/60">
                        {formatAmount(totalBalance)} · In {formatAmount(spending.inflow)} · Out {formatAmount(spending.outflow)} (latest activity)
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <Link href="/accounts" className="btn-press rounded-full bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-slate-100">Deposit</Link>
                        <Link href="/transfer" className="btn-press rounded-full bg-lime-accent px-4 py-2 text-sm font-bold text-ink transition hover:bg-[#8bd95e]">Send money</Link>
                        <Link href="/transactions" className="btn-press rounded-full border border-white/30 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/10">View transactions</Link>
                    </div>
                </div>
            </Card>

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
                    tone="lime"
                />
            </div>

            <Card hover className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Your accounts</h2>
                    <Link href="/accounts" className="link-underline text-sm font-semibold text-brand-700">View all</Link>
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
                                <Link href={`/accounts/${a.id}`} className="group flex items-center gap-4 rounded-xl py-3.5 transition hover:bg-brand-50/40">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600 transition group-hover:scale-105">
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                  </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="font-semibold text-ink">
                                            {a.accountType === 'SAVINGS' ? 'Savings Account' : 'Current Account'}
                                        </p>
                                        <p className="text-sm text-slate-500">•••• {maskAccountNumber(a.accountNumber).slice(-4)} · {a.accountNumber}</p>
                                    </div>
                                    <p className="text-base font-extrabold text-ink">{formatAmount(a.balance)}</p>
                                    <span className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" aria-hidden="true">→</span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
                <BalanceChart transactions={recent} />
                <Card hover className="p-5 sm:p-6">
                    <h2 className="text-lg font-bold">Quick actions</h2>
                    <p className="mt-0.5 text-sm text-slate-500">Move money or open a new account.</p>
                    <div className="mt-5 grid grid-cols-3 gap-3">
                        <Link href="/accounts" className="card-hover flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-600 text-white">
                <ArrowDownLeft className="h-5 w-5" aria-hidden="true" />
              </span>
                            <span className="text-sm font-semibold text-ink">Deposit</span>
                        </Link>
                        <Link href="/accounts" className="card-hover flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-ink text-white">
                <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
              </span>
                            <span className="text-sm font-semibold text-ink">Withdraw</span>
                        </Link>
                        <Link href="/transfer" className="card-hover flex flex-col items-center gap-2 rounded-2xl border border-slate-100 bg-mist px-2 py-5">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-accent text-ink">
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

            <Card hover className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Recent transactions</h2>
                    <Link href="/transactions" className="link-underline text-sm font-semibold text-brand-700">View all</Link>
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