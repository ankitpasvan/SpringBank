'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ArrowDownLeft, ArrowUpRight, Copy, CreditCard, Download, Mail, ReceiptText, ShieldCheck } from 'lucide-react'
import { useToast } from '@/context/ToastContext.jsx'
import { downloadStatement, emailStatement, getAccount, statementErrorMessage } from '@/services/accountService.js'
import { deposit, listTransactions, withdraw } from '@/services/transactionService.js'
import { listAuditLogs } from '@/services/auditLogService.js'
import { getErrorMessage, getErrorStatus } from '@/lib/api'
import { formatAmount, formatDateTime } from '@/utils/format'
import { validateAmount, validateDescription } from '@/utils/validation'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Modal from '@/components/common/Modal.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import Alert from '@/components/common/Alert.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'
import TransactionTable from '@/components/common/TransactionTable.jsx'

function toISODate(d) {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

export default function AccountDetailPage() {
    const { id } = useParams()
    const toast = useToast()
    const [account, setAccount] = useState(null)
    const [transactions, setTransactions] = useState([])
    const [auditLogs, setAuditLogs] = useState([])
    const [auditPage, setAuditPage] = useState(0)
    const [auditTotal, setAuditTotal] = useState(0)
    const [auditError, setAuditError] = useState('')
    const [auditLoadingMore, setAuditLoadingMore] = useState(false)
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [modal, setModal] = useState(null)
    const [form, setForm] = useState({ amount: '', description: '' })
    const [formErrors, setFormErrors] = useState({})
    const [submitting, setSubmitting] = useState(false)
    const [copied, setCopied] = useState(false)
    // Statement download: defaults match the backend (current month to today).
    const [stmtFrom, setStmtFrom] = useState(() => {
        const d = new Date()
        d.setDate(1)
        return toISODate(d)
    })
    const [stmtTo, setStmtTo] = useState(() => toISODate(new Date()))
    const [stmtFormat, setStmtFormat] = useState('csv')
    const [stmtBusy, setStmtBusy] = useState(false)
    const [emailBusy, setEmailBusy] = useState(false)
    const [stmtError, setStmtError] = useState('')

    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        setAuditError('')
        try {
            const [acc, page, audit] = await Promise.all([
                getAccount(id),
                listTransactions(id, { page: 0, size: 10 }),
                // Audit logs load separately: if they fail, the account page
                // still works - the Activity section shows the error instead.
                listAuditLogs(id, { page: 0, size: 10 }).catch((err) => ({ error: getErrorMessage(err) })),
            ])
            setAccount(acc)
            setTransactions(page.content || [])
            if (audit?.error) {
                setAuditError(audit.error)
            } else if (audit) {
                setAuditLogs(audit.content || [])
                setAuditPage(audit.page || 0)
                setAuditTotal(audit.totalElements || 0)
            }
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }, [id])

    const loadMoreAudit = async () => {
        const next = auditPage + 1
        setAuditLoadingMore(true)
        try {
            const res = await listAuditLogs(id, { page: next, size: 10 })
            setAuditLogs((prev) => [...prev, ...(res.content || [])])
            setAuditPage(res.page || next)
            setAuditTotal(res.totalElements ?? auditTotal)
        } catch (err) {
            setAuditError(getErrorMessage(err))
        } finally {
            setAuditLoadingMore(false)
        }
    }

    useEffect(() => {
        load()
    }, [load])

    const openModal = (kind) => {
        setForm({ amount: '', description: '' })
        setFormErrors({})
        setModal(kind)
    }

    const handleMoney = async (e) => {
        e.preventDefault()
        const next = {}
        const amountError = validateAmount(form.amount)
        if (amountError) next.amount = amountError
        const descError = validateDescription(form.description)
        if (descError) next.description = descError
        setFormErrors(next)
        if (Object.keys(next).length) return

        setSubmitting(true)
        try {
            const result =
                modal === 'deposit'
                    ? await deposit(id, { amount: form.amount, description: form.description.trim() })
                    : await withdraw(id, { amount: form.amount, description: form.description.trim() })
            toast.success(
                modal === 'deposit'
                    ? `Deposit successful. New balance: ${formatAmount(result.balanceAfter)}.`
                    : `Withdrawal successful. New balance: ${formatAmount(result.balanceAfter)}.`,
            )
            setModal(null)
            await load()
        } catch (err) {
            const status = getErrorStatus(err)
            if (status === 422) {
                toast.error('Insufficient funds — the amount is more than your balance.')
            } else {
                toast.error(getErrorMessage(err))
            }
        } finally {
            setSubmitting(false)
        }
    }

    const handleStatement = async () => {
        setStmtError('')
        if (!stmtFrom || !stmtTo) {
            setStmtError('Choose both a start and an end date.')
            return
        }
        if (stmtFrom > stmtTo) {
            setStmtError('The start date must be on or before the end date.')
            return
        }
        const days = (new Date(stmtTo) - new Date(stmtFrom)) / 86400000 + 1
        if (days > 366) {
            setStmtError('Statements cover at most 366 days — pick a shorter range.')
            return
        }
        setStmtBusy(true)
        try {
            const { blob, filename } = await downloadStatement(id, { from: stmtFrom, to: stmtTo, format: stmtFormat })
            const url = URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = filename
            a.click()
            URL.revokeObjectURL(url)
            toast.success(`Statement downloaded (${stmtFormat.toUpperCase()}).`)
        } catch (err) {
            const unwrapped = await statementErrorMessage(err)
            setStmtError(unwrapped || getErrorMessage(err))
        } finally {
            setStmtBusy(false)
        }
    }

    const handleEmailStatement = async () => {
        setStmtError('')
        if (!stmtFrom || !stmtTo) {
            setStmtError('Choose both a start and an end date.')
            return
        }
        if (stmtFrom > stmtTo) {
            setStmtError('The start date must be on or before the end date.')
            return
        }
        const days = (new Date(stmtTo) - new Date(stmtFrom)) / 86400000 + 1
        if (days > 366) {
            setStmtError('Statements cover at most 366 days — pick a shorter range.')
            return
        }
        setEmailBusy(true)
        try {
            const data = await emailStatement(id, { from: stmtFrom, to: stmtTo, format: stmtFormat })
            toast.success(`Statement emailed to ${data.email}.`)
        } catch (err) {
            const unwrapped = await statementErrorMessage(err)
            setStmtError(unwrapped || getErrorMessage(err))
        } finally {
            setEmailBusy(false)
        }
    }

    const copyId = async () => {
        try {
            await navigator.clipboard.writeText(account.id)
            setCopied(true)
            setTimeout(() => setCopied(false), 2000)
        } catch {
            toast.error('Could not copy the account ID.')
        }
    }

    if (loading) return <Spinner label="Loading account…" />

    if (error || !account) {
        return (
            <div className="space-y-6">
                <Alert type="error">{error || 'Account not found.'}</Alert>
                <Link href="/accounts" className="text-sm font-semibold text-brand-700 hover:underline">
                    ← Back to My Accounts
                </Link>
            </div>
        )
    }

    return (
        <div className="animate-fade-up space-y-6">
            <Link href="/accounts" className="link-underline text-sm font-semibold text-brand-700">
                ← Back to My Accounts
            </Link>

            <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
                        {account.accountType === 'SAVINGS' ? 'Savings Account' : 'Current Account'}
                    </h1>
                    <p className="mt-1 font-mono text-sm text-slate-500">Account no. {account.accountNumber}</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="secondary" onClick={() => openModal('deposit')}>
                        <ArrowDownLeft className="h-4 w-4" aria-hidden="true" />
                        Deposit
                    </Button>
                    <Button variant="dark" onClick={() => openModal('withdraw')}>
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        Withdraw
                    </Button>
                </div>
            </div>

            <div className="grid gap-4 lg:grid-cols-3">
                <div className="rounded-3xl bg-ink p-6 text-white sm:p-8 lg:col-span-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Current balance</p>
                    <p className="mt-2 text-4xl font-extrabold tracking-tight sm:text-5xl">{formatAmount(account.balance)}</p>
                    <p className="mt-2 text-sm text-white/60">Updated {formatDateTime(account.updatedAt)}</p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <button type="button" onClick={() => openModal('deposit')} className="btn-press rounded-full bg-white px-4 py-2 text-sm font-bold text-ink transition hover:bg-slate-100">Deposit</button>
                        <button type="button" onClick={() => openModal('withdraw')} className="btn-press rounded-full bg-accent px-4 py-2 text-sm font-bold text-ink transition hover:bg-accentDark hover:text-white">Withdraw</button>
                        <Link href="/transfer" className="btn-press rounded-full border border-white/30 px-4 py-2 text-sm font-bold text-white transition hover:bg-white/10">Send money</Link>
                    </div>
                </div>
                <Card hover className="p-6">
                    <h2 className="flex items-center gap-2 text-base font-bold">
                        <CreditCard className="h-5 w-5 text-brand-600" aria-hidden="true" />
                        Account details
                    </h2>
                    <dl className="mt-4 space-y-3 text-sm">
                        <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Account number</dt>
                            <dd className="font-mono font-semibold text-ink">{account.accountNumber}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Type</dt>
                            <dd className="font-semibold text-ink">{account.accountType}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                            <dt className="text-slate-500">Opened</dt>
                            <dd className="font-semibold text-ink">{formatDateTime(account.createdAt)}</dd>
                        </div>
                        <div>
                            <dt className="text-slate-500">Account ID (for receiving transfers)</dt>
                            <dd className="mt-1 flex items-center gap-2">
                                <code className="min-w-0 flex-1 break-all rounded-lg bg-slate-100 px-2 py-1.5 font-mono text-xs text-ink">
                                    {account.id}
                                </code>
                                <button
                                    type="button"
                                    onClick={copyId}
                                    aria-label="Copy account ID"
                                    className="shrink-0 rounded-full p-2 text-slate-500 transition hover:bg-slate-100 hover:text-ink"
                                >
                                    <Copy className="h-4 w-4" aria-hidden="true" />
                                </button>
                            </dd>
                            {copied && <p className="mt-1 text-xs font-medium text-brand-700">Account ID copied.</p>}
                            <p className="mt-1.5 text-xs leading-relaxed text-slate-500">
                                Share this ID with anyone sending you money — transfers use the account ID, not the
                                12-digit account number.
                            </p>
                        </div>
                    </dl>
                </Card>
            </div>

            <Card hover className="p-5 sm:p-6">
                <h2 className="flex items-center gap-2 text-lg font-bold">
                    <Download className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    Download statement
                </h2>
                <p className="mt-1 text-sm text-slate-600">Your official record for a date range — every transaction with the balance after each movement. Up to 366 days. Email sends the same file to your registered email address.</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                        <label htmlFor="stmt-from" className="mb-1.5 block text-sm font-semibold text-ink">From</label>
                        <input id="stmt-from" type="date" value={stmtFrom} onChange={(e) => setStmtFrom(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
                    </div>
                    <div>
                        <label htmlFor="stmt-to" className="mb-1.5 block text-sm font-semibold text-ink">To</label>
                        <input id="stmt-to" type="date" value={stmtTo} onChange={(e) => setStmtTo(e.target.value)} className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20" />
                    </div>
                    <div>
                        <span className="mb-1.5 block text-sm font-semibold text-ink">Format</span>
                        <div className="flex gap-2" role="group" aria-label="Statement format">
                            {['csv', 'pdf'].map((f) => (
                                <button key={f} type="button" onClick={() => setStmtFormat(f)} aria-pressed={stmtFormat === f} className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${stmtFormat === f ? 'bg-ink text-white' : 'bg-slate-100 text-ink hover:bg-slate-200'}`}>{f.toUpperCase()}</button>
                            ))}
                        </div>
                    </div>
                    <div className="flex flex-col justify-end gap-2">
                        <Button onClick={handleStatement} loading={stmtBusy} className="w-full">Download {stmtFormat.toUpperCase()}</Button>
                        <Button variant="secondary" onClick={handleEmailStatement} loading={emailBusy} className="w-full">
                            <Mail className="h-4 w-4" aria-hidden="true" /> Email {stmtFormat.toUpperCase()}
                        </Button>
                    </div>
                </div>
                {stmtError && <p className="mt-3 text-sm font-medium text-red-600">{stmtError}</p>}
            </Card>

            <Card hover className="p-5 sm:p-6">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">Recent transactions</h2>
                    <Link href={`/transactions?accountId=${account.id}`} className="link-underline text-sm font-semibold text-brand-700">
                        View all
                    </Link>
                </div>
                {transactions.length === 0 ? (
                    <EmptyState
                        icon={ReceiptText}
                        title="No transactions yet"
                        description="Deposit, withdraw or receive a transfer and it will appear here with the balance after each movement."
                    />
                ) : (
                    <div className="mt-2">
                        <TransactionTable transactions={transactions} />
                    </div>
                )}
            </Card>

            <Card hover className="p-5 sm:p-6">
                <div className="flex items-center justify-between gap-3">
                    <h2 className="flex items-center gap-2 text-lg font-bold">
                        <ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden="true" />
                        Account activity
                    </h2>
                    {auditTotal > 0 && (
                        <span className="shrink-0 text-sm text-slate-500">
                            {auditTotal} {auditTotal === 1 ? 'entry' : 'entries'}
                        </span>
                    )}
                </div>
                <p className="mt-0.5 text-sm text-slate-500">
                    Every money move on this account, recorded in the same moment it happens. A replayed transfer is never recorded twice.
                </p>
                {auditError ? (
                    <div className="mt-4">
                        <Alert type="error">{auditError}</Alert>
                    </div>
                ) : auditLogs.length === 0 ? (
                    <EmptyState
                        icon={ShieldCheck}
                        title="No activity yet"
                        description="Deposit, withdraw or receive a transfer and every move will be recorded here with the balance after each movement."
                    />
                ) : (
                    <div className="mt-2">
                        <TransactionTable transactions={auditLogs} />
                        {(auditPage + 1) * 10 < auditTotal && (
                            <div className="mt-4 text-center">
                                <Button variant="secondary" size="sm" loading={auditLoadingMore} onClick={loadMoreAudit}>
                                    Load more
                                </Button>
                            </div>
                        )}
                    </div>
                )}
            </Card>

            <Modal
                open={modal !== null}
                onClose={() => setModal(null)}
                title={modal === 'deposit' ? 'Deposit money' : 'Withdraw money'}
            >
                <form onSubmit={handleMoney} noValidate className="space-y-5">
                    <Input
                        label="Amount"
                        id="money-amount"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0.01"
                        max="1000000"
                        placeholder="0.00"
                        value={form.amount}
                        onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                        error={formErrors.amount}
                        hint="Between 0.01 and 1,000,000.00, up to 2 decimal places."
                    />
                    <Input
                        label="Description (optional)"
                        id="money-description"
                        type="text"
                        placeholder="e.g. Salary, Rent"
                        maxLength={100}
                        value={form.description}
                        onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                        error={formErrors.description}
                    />
                    <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                        Current balance: <span className="font-bold text-ink">{formatAmount(account.balance)}</span>
                        {modal === 'withdraw' && ' — withdrawals above your balance are rejected by the bank.'}
                    </p>
                    <Button type="submit" loading={submitting} className="w-full" size="lg">
                        {modal === 'deposit' ? 'Deposit' : 'Withdraw'}
                    </Button>
                </form>
            </Modal>
        </div>
    )
}