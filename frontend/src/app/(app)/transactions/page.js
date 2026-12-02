'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight, Download, ReceiptText } from 'lucide-react'
import { listAccounts } from '@/services/accountService.js'
import { listTransactions } from '@/services/transactionService.js'
import { getErrorMessage } from '@/lib/api'
import { formatAmount, formatDate, formatDateTime } from '@/utils/format'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import Alert from '@/components/common/Alert.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'
import TransactionTable from '@/components/common/TransactionTable.jsx'

import { Suspense } from 'react'

const TYPES = [
    { value: '', label: 'All types' },
    { value: 'DEPOSIT', label: 'Deposits' },
    { value: 'WITHDRAWAL', label: 'Withdrawals' },
    { value: 'TRANSFER_OUT', label: 'Transfers out' },
    { value: 'TRANSFER_IN', label: 'Transfers in' },
]

const PAGE_SIZE = 20

function toISODate(d) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

function downloadCsv(rows, accountNumber) {
    const header = 'Date,Type,Description,Amount,Balance after\n'
    const lines = rows.map((tx) => [
        formatDateTime(tx.createdAt),
        tx.type,
        `"${String(tx.description || '').replace(/"/g, '""')}"`,
        tx.amount,
        tx.balanceAfter ?? '',
    ].join(','))
    const blob = new Blob([header + lines.join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `springbank-transactions-${accountNumber || 'account'}.csv`
    a.click()
    URL.revokeObjectURL(url)
}

function TransactionsContent() {
    const searchParams = useSearchParams()
    const router = useRouter()
    const [accounts, setAccounts] = useState([])
    const [accountId, setAccountId] = useState(searchParams.get('accountId') || '')
    const [type, setType] = useState('')
    const [from, setFrom] = useState('')
    const [to, setTo] = useState('')
    const [search, setSearch] = useState('')
    const [debouncedSearch, setDebouncedSearch] = useState('')
    const [page, setPage] = useState(0)
    const [data, setData] = useState(null)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [dateError, setDateError] = useState('')
    const today = toISODate(new Date())
    const filterKey = `${accountId}|${type}|${from}|${to}|${debouncedSearch}`
    const lastFilterKeyRef = useRef(filterKey)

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

    // Debounce the search box: the backend searches descriptions across all
    // pages, so wait until the user stops typing before re-fetching.
    useEffect(() => {
        const t = setTimeout(() => setDebouncedSearch(search.trim()), 400)
        return () => clearTimeout(t)
    }, [search])

    const loadTransactions = useCallback(async () => {
        if (!accountId) {
            setLoading(false)
            return
        }
        // "From" after "To" is not a valid range: show the error and keep the
        // last good results instead of fetching an empty page.
        if (from && to && from > to) {
            setDateError('The "To" date must be on or after the "From" date.')
            setLoading(false)
            return
        }
        setDateError('')
        setLoading(true)
        setError('')
        try {
            const result = await listTransactions(accountId, { type, from, to, q: debouncedSearch, page, size: PAGE_SIZE })
            setData(result)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }, [accountId, type, from, to, debouncedSearch, page])

    // One effect for loading: when the filters change, go back to page 0
    // first and skip the fetch (the page change triggers the real fetch).
    // Without this, changing a filter on page 2 fetched page 2 of a
    // 1-page result and showed "No transactions found" for results that exist.
    useEffect(() => {
        if (lastFilterKeyRef.current !== filterKey) {
            lastFilterKeyRef.current = filterKey
            if (page !== 0) {
                setPage(0)
                return
            }
        }
        loadTransactions()
    }, [filterKey, page, loadTransactions])

    const hasActiveFilters = type !== '' || from !== '' || to !== '' || search !== ''

    const clearFilters = () => {
        setType('')
        setFrom('')
        setTo('')
        setSearch('')
        setPage(0)
    }

    const changeAccount = (id) => {
        setAccountId(id)
        setPage(0)
        router.replace(id ? `/transactions?accountId=${id}` : '/transactions')
    }

    const totalPages = data?.totalPages ?? 0
    const selectedAccount = accounts.find((a) => a.id === accountId)
    const filterBits = []
    if (type) filterBits.push(TYPES.find((t) => t.value === type)?.label)
    if (from && to) filterBits.push(`${formatDate(from)} - ${formatDate(to)}`)
    else if (from) filterBits.push(`from ${formatDate(from)}`)
    else if (to) filterBits.push(`until ${formatDate(to)}`)
    if (debouncedSearch) filterBits.push(`matching "${debouncedSearch}"`)

    return (
        <div className="animate-fade-up space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Transactions</h1>
                    <p className="mt-1 text-slate-600">Your full history, newest first. Filter by type, date range, or search descriptions.</p>
                </div>
                <Button
                    variant="secondary"
                    disabled={!data || (data.content || []).length === 0}
                    onClick={() => downloadCsv(data.content || [], selectedAccount?.accountNumber)}
                >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Export CSV
                </Button>
            </div>

            {error && <Alert type="error">{error}</Alert>}

            <Card hover className="p-5 sm:p-6">
                <form onSubmit={(e) => e.preventDefault()} className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
                    <div>
                        <label htmlFor="tx-account" className="mb-1.5 block text-sm font-semibold text-ink">Account</label>
                        <select
                            id="tx-account"
                            value={accountId}
                            onChange={(e) => changeAccount(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        >
                            {accounts.map((a) => (
                                <option key={a.id} value={a.id}>
                                    {a.accountType} · {a.accountNumber}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="tx-type" className="mb-1.5 block text-sm font-semibold text-ink">Type</label>
                        <select
                            id="tx-type"
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        >
                            {TYPES.map((t) => (
                                <option key={t.value} value={t.value}>{t.label}</option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="tx-from" className="mb-1.5 block text-sm font-semibold text-ink">From date</label>
                        <input
                            id="tx-from"
                            type="date"
                            value={from}
                            max={today}
                            onChange={(e) => setFrom(e.target.value)}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        />
                    </div>
                    <div>
                        <label htmlFor="tx-to" className="mb-1.5 block text-sm font-semibold text-ink">To date</label>
                        <input
                            id="tx-to"
                            type="date"
                            value={to}
                            max={today}
                            onChange={(e) => setTo(e.target.value)}
                            className={`w-full rounded-xl border bg-white px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${dateError ? 'border-red-400 focus:border-red-400' : 'border-slate-300 focus:border-brand-600'}`}
                        />
                        {dateError && (
                            <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                                {dateError}
                            </p>
                        )}
                    </div>
                    <div>
                        <label htmlFor="tx-search" className="mb-1.5 block text-sm font-semibold text-ink">Search description</label>
                        <input
                            id="tx-search"
                            type="search"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="e.g. Rent"
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        />
                    </div>
                    <div className="flex items-end">
                        <Button type="button" variant="secondary" className="w-full" disabled={!hasActiveFilters} onClick={clearFilters}>
                            Clear filters
                        </Button>
                    </div>
                </form>
            </Card>

            <Card hover className="p-5 sm:p-6">
                {loading ? (
                    <Spinner label="Loading transactions…" />
                ) : accounts.length === 0 ? (
                    <EmptyState
                        icon={ReceiptText}
                        title="No accounts yet"
                        description="Open an account first — your transactions will appear here once you have one."
                    />
                ) : !data || (data.content || []).length === 0 ? (
                    <EmptyState
                        icon={ReceiptText}
                        title={hasActiveFilters ? 'No transactions match these filters' : 'No transactions found'}
                        description={
                            hasActiveFilters
                                ? 'Try a different type, a wider date range, another word - or clear the filters.'
                                : 'Make your first deposit and your history will appear here.'
                        }
                    />
                ) : (
                    <>
                        <p className="mb-2 text-sm text-slate-500">
                            {data.totalElements} transaction{data.totalElements === 1 ? '' : 's'} · page {page + 1} of {totalPages}
                            {filterBits.length > 0 && ` · ${filterBits.join(' · ')}`}
                        </p>
                        <TransactionTable transactions={data.content || []} />
                        {totalPages > 1 && (
                            <div className="mt-5 flex items-center justify-between">
                                <Button variant="secondary" size="sm" disabled={page === 0} onClick={() => setPage((p) => Math.max(0, p - 1))}>
                                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                                    Previous
                                </Button>
                                <span className="text-sm font-medium text-slate-500">
                  Page {page + 1} of {totalPages}
                </span>
                                <Button variant="secondary" size="sm" disabled={page >= totalPages - 1} onClick={() => setPage((p) => p + 1)}>
                                    Next
                                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                                </Button>
                            </div>
                        )}
                    </>
                )}
            </Card>
        </div>
    )
}


export default function TransactionsPage() {
    return (
        <Suspense fallback={<Spinner label="Loading transactions…" />}>
            <TransactionsContent />
        </Suspense>
    )
}