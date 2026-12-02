'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
    Car,
    ChevronDown,
    Gift,
    GraduationCap,
    HeartPulse,
    Home,
    PiggyBank,
    Plane,
    ShieldCheck,
    Target,
    Trash2,
} from 'lucide-react'
import { useToast } from '@/context/ToastContext.jsx'
import { listAccounts } from '@/services/accountService.js'
import {
    addMoney,
    createPot,
    deletePot,
    disableAutoDeposit,
    listPots,
    setAutoDeposit,
    withdrawMoney,
} from '@/services/potService.js'
import { CURRENCIES } from '@/lib/currency.js'
import { getErrorMessage, getFieldErrors } from '@/lib/api'
import { formatAmount, maskAccountNumber } from '@/utils/format'
import { validateAmount } from '@/utils/validation'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Alert from '@/components/common/Alert.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'
import Modal from '@/components/common/Modal.jsx'

const ICONS = {
    target: { label: 'Target', Icon: Target },
    'piggy-bank': { label: 'Piggy bank', Icon: PiggyBank },
    plane: { label: 'Travel', Icon: Plane },
    home: { label: 'Home', Icon: Home },
    car: { label: 'Car', Icon: Car },
    gift: { label: 'Gift', Icon: Gift },
    'graduation-cap': { label: 'Education', Icon: GraduationCap },
    'heart-pulse': { label: 'Health', Icon: HeartPulse },
    shield: { label: 'Emergency fund', Icon: ShieldCheck },
}

function PotIcon({ icon, className }) {
    const { Icon } = ICONS[icon] || ICONS.target
    return <Icon className={className} aria-hidden="true" />
}

const EMPTY_CREATE = { name: '', targetAmount: '', currency: 'INR', icon: 'piggy-bank' }

function validateTarget(value) {
    if (value === '' || value === null || value === undefined) return 'Target amount is required.'
    const n = Number(value)
    if (Number.isNaN(n)) return 'Enter a valid amount.'
    if (!/^\d+(\.\d{1,2})?$/.test(String(value).trim())) return 'Target amount can have at most 2 decimal places.'
    if (n < 0) return 'Target amount must be zero or more.'
    return ''
}

export default function PotsPage() {
    const toast = useToast()
    const [pots, setPots] = useState([])
    const [accounts, setAccounts] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState('')
    const [create, setCreate] = useState(EMPTY_CREATE)
    const [createErrors, setCreateErrors] = useState({})
    const [creating, setCreating] = useState(false)
    const [modal, setModal] = useState(null) // { kind: 'add' | 'withdraw', pot }
    const [modalAccountId, setModalAccountId] = useState('')
    const [modalAmount, setModalAmount] = useState('')
    const [modalErrors, setModalErrors] = useState({})
    const [submitting, setSubmitting] = useState(false)
    const [expandedPotId, setExpandedPotId] = useState(null)
    const [adAmount, setAdAmount] = useState('')
    const [adAccountId, setAdAccountId] = useState('')
    const [adError, setAdError] = useState('')
    const [adSaving, setAdSaving] = useState(false)
    const [busyId, setBusyId] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const [p, a] = await Promise.all([listPots(), listAccounts()])
            setPots(p)
            setAccounts(a)
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    const setCreateField = (key) => (e) => {
        setCreate((f) => ({ ...f, [key]: e.target.value }))
        setCreateErrors((prev) => ({ ...prev, [key]: '' }))
    }

    const handleCreate = async (e) => {
        e.preventDefault()
        const next = {}
        if (!create.name.trim()) next.name = 'Pot name is required.'
        else if (create.name.trim().length > 100) next.name = 'Pot name must be at most 100 characters.'
        const targetError = validateTarget(create.targetAmount)
        if (targetError) next.targetAmount = targetError
        setCreateErrors(next)
        if (Object.keys(next).length) return

        setCreating(true)
        try {
            const pot = await createPot({
                name: create.name.trim(),
                targetAmount: create.targetAmount,
                currency: create.currency,
                icon: create.icon,
            })
            setPots((prev) => [pot, ...prev])
            setCreate({ ...EMPTY_CREATE, currency: create.currency, icon: create.icon })
            toast.success(`Savings pot "${pot.name}" created.`)
        } catch (err) {
            setCreateErrors(getFieldErrors(err))
            setError(getErrorMessage(err))
        } finally {
            setCreating(false)
        }
    }

    const openModal = (kind, pot) => {
        setModal({ kind, pot })
        setModalAccountId(accounts[0]?.id || '')
        setModalAmount('')
        setModalErrors({})
    }

    const modalAccount = accounts.find((a) => a.id === modalAccountId)
    const modalAmountNum = Number(modalAmount)
    const modalAmountValid = modalAmount !== '' && !Number.isNaN(modalAmountNum) && modalAmountNum > 0
    const modalPotAfter =
        modal && modalAmountValid
            ? modal.kind === 'add'
                ? Number(modal.pot.balance) + modalAmountNum
                : Number(modal.pot.balance) - modalAmountNum
            : null
    const modalAccountAfter =
        modal && modalAmountValid && modalAccount
            ? modal.kind === 'add'
                ? Number(modalAccount.balance) - modalAmountNum
                : Number(modalAccount.balance) + modalAmountNum
            : null

    const handleMoney = async (e) => {
        e.preventDefault()
        const next = {}
        const amountError = validateAmount(modalAmount)
        if (amountError) next.amount = amountError
        if (!modalAccountId) next.account = 'Choose an account.'
        if (!amountError && modal) {
            if (modal.kind === 'withdraw' && modalAmountNum > Number(modal.pot.balance)) {
                next.amount = 'Amount is more than the pot balance.'
            }
            if (modal.kind === 'add' && modalAccount && modalAmountNum > Number(modalAccount.balance)) {
                next.amount = 'Amount is more than the account balance.'
            }
        }
        setModalErrors(next)
        if (Object.keys(next).length) return

        setSubmitting(true)
        try {
            const updated =
                modal.kind === 'add'
                    ? await addMoney(modal.pot.id, { accountId: modalAccountId, amount: modalAmount })
                    : await withdrawMoney(modal.pot.id, { accountId: modalAccountId, amount: modalAmount })
            setPots((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            setAccounts(await listAccounts())
            toast.success(
                modal.kind === 'add'
                    ? `${formatAmount(modalAmount)} added to "${modal.pot.name}".`
                    : `${formatAmount(modalAmount)} withdrawn from "${modal.pot.name}".`,
            )
            setModal(null)
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setSubmitting(false)
        }
    }

    const toggleAutoDeposit = (pot) => {
        if (expandedPotId === pot.id) {
            setExpandedPotId(null)
            return
        }
        setExpandedPotId(pot.id)
        setAdAmount(pot.autoDepositAmount != null ? String(pot.autoDepositAmount) : '')
        setAdAccountId(pot.autoDepositAccountId || accounts[0]?.id || '')
        setAdError('')
    }

    const handleAutoDeposit = async (pot) => {
        const amountError = validateAmount(adAmount)
        if (amountError) {
            setAdError(amountError)
            return
        }
        if (!adAccountId) {
            setAdError('Choose an account.')
            return
        }
        setAdError('')
        setAdSaving(true)
        try {
            const updated = await setAutoDeposit(pot.id, { accountId: adAccountId, amount: adAmount })
            setPots((prev) => prev.map((p) => (p.id === updated.id ? updated : p)))
            toast.success(`Monthly auto-deposit set for "${pot.name}".`)
        } catch (err) {
            setAdError(getErrorMessage(err))
        } finally {
            setAdSaving(false)
        }
    }

    const handleDisableAutoDeposit = async (pot) => {
        if (!window.confirm(`Stop the monthly auto-deposit for "${pot.name}"?`)) return
        setBusyId(pot.id)
        try {
            await disableAutoDeposit(pot.id)
            setPots((prev) =>
                prev.map((p) => (p.id === pot.id ? { ...p, autoDepositAmount: null, autoDepositAccountId: null } : p)),
            )
            toast.success(`Auto-deposit stopped for "${pot.name}".`)
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    const handleDelete = async (pot) => {
        if (Number(pot.balance) > 0) return
        if (!window.confirm(`Delete pot "${pot.name}"?`)) return
        setBusyId(pot.id)
        try {
            await deletePot(pot.id)
            setPots((prev) => prev.filter((p) => p.id !== pot.id))
            toast.success(`Pot "${pot.name}" deleted.`)
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    if (loading) return <Spinner label="Loading your savings pots…" />

    const totalSaved = pots.reduce((sum, p) => sum + (Number(p.balance) || 0), 0)

    return (
        <div className="animate-fade-up space-y-6">
            <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <PiggyBank className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Savings pots</h1>
                    <p className="mt-1 text-sm text-slate-600">Set money aside for a goal — add from an account, withdraw it back, or let a monthly auto-deposit do it for you.</p>
                </div>
            </div>

            <Alert type="info">
                A pot must be empty before you can delete it — withdraw all its money first. Money moves between a pot and one of your accounts.
            </Alert>

            {error && <Alert type="error">{error}</Alert>}

            <Card className="p-5 sm:p-6">
                <h2 className="text-lg font-bold">Create a pot</h2>
                <p className="mt-0.5 text-sm text-slate-500">Give it a name and a target. You can add money to it right after.</p>
                <form onSubmit={handleCreate} noValidate className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <Input
                        label="Pot name"
                        id="pot-name"
                        type="text"
                        placeholder="e.g. Holiday fund"
                        maxLength={100}
                        value={create.name}
                        onChange={setCreateField('name')}
                        error={createErrors.name}
                    />
                    <Input
                        label="Target amount"
                        id="pot-target"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={create.targetAmount}
                        onChange={setCreateField('targetAmount')}
                        error={createErrors.targetAmount}
                        hint="0 means no target — just save."
                    />
                    <div>
                        <label htmlFor="pot-currency" className="mb-1.5 block text-sm font-semibold text-ink">
                            Currency
                        </label>
                        <select
                            id="pot-currency"
                            value={create.currency}
                            onChange={setCreateField('currency')}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        >
                            {CURRENCIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                    {c.code} — {c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="pot-icon" className="mb-1.5 block text-sm font-semibold text-ink">
                            Icon
                        </label>
                        <select
                            id="pot-icon"
                            value={create.icon}
                            onChange={setCreateField('icon')}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        >
                            {Object.entries(ICONS).map(([value, { label }]) => (
                                <option key={value} value={value}>
                                    {label}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                        <Button type="submit" loading={creating}>
                            Create pot
                        </Button>
                    </div>
                </form>
            </Card>

            {pots.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={PiggyBank}
                        title="No savings pots yet"
                        description="Create your first pot above — a holiday, a new phone, an emergency fund. Whatever you are saving for."
                    />
                </Card>
            ) : (
                <>
                    <p className="text-sm text-slate-500">
                        {pots.length} pot{pots.length === 1 ? '' : 's'} · Total saved {formatAmount(totalSaved)}
                    </p>
                    <div className="grid gap-4 sm:grid-cols-2">
                        {pots.map((pot) => {
                            const balance = Number(pot.balance) || 0
                            const target = Number(pot.targetAmount) || 0
                            const pct = target > 0 ? Math.min(100, Math.round((balance / target) * 100)) : 0
                            const adAccount = accounts.find((a) => a.id === pot.autoDepositAccountId)
                            const expanded = expandedPotId === pot.id
                            return (
                                <Card key={pot.id} hover className="p-5 sm:p-6">
                                    <div className="flex items-start justify-between gap-3">
                                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                                            <PotIcon icon={pot.icon} className="h-5 w-5" />
                                        </span>
                                        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">
                                            {pot.currency}
                                        </span>
                                    </div>
                                    <h3 className="mt-4 text-lg font-extrabold tracking-tight text-ink">{pot.name}</h3>
                                    <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink">{formatAmount(balance)}</p>
                                    {target > 0 ? (
                                        <>
                                            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                                                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${pct}%` }} />
                                            </div>
                                            <p className="mt-1.5 text-xs text-slate-500">
                                                {pct}% of target · {formatAmount(balance)} of {formatAmount(target)}
                                            </p>
                                        </>
                                    ) : (
                                        <p className="mt-3 text-xs text-slate-500">No target set — just saving.</p>
                                    )}
                                    <p className="mt-3 text-xs font-semibold">
                                        {pot.autoDepositAmount != null ? (
                                            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-brand-700">
                                                Auto-deposit {formatAmount(pot.autoDepositAmount)}/month
                                                {adAccount ? ` from •••• ${String(adAccount.accountNumber).slice(-4)}` : ''}
                                            </span>
                                        ) : (
                                            <span className="text-slate-400">No auto-deposit</span>
                                        )}
                                    </p>
                                    <div className="mt-4 flex flex-wrap items-center gap-2">
                                        <Button size="sm" onClick={() => openModal('add', pot)}>
                                            Add money
                                        </Button>
                                        <Button size="sm" variant="secondary" onClick={() => openModal('withdraw', pot)}>
                                            Withdraw
                                        </Button>
                                        <button
                                            type="button"
                                            onClick={() => toggleAutoDeposit(pot)}
                                            aria-expanded={expanded}
                                            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-slate-300 hover:bg-slate-50"
                                        >
                                            Auto-deposit
                                            <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                                        </button>
                                        <button
                                            type="button"
                                            disabled={Number(pot.balance) > 0 || busyId === pot.id}
                                            title={Number(pot.balance) > 0 ? 'Withdraw all money from the pot first' : 'Delete this pot'}
                                            onClick={() => handleDelete(pot)}
                                            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                                        </button>
                                    </div>
                                    {expanded && (
                                        <div className="mt-4 rounded-2xl bg-mist p-4">
                                            {pot.autoDepositAmount != null && (
                                                <p className="text-sm text-slate-600">
                                                    Currently: <span className="font-bold text-ink">{formatAmount(pot.autoDepositAmount)}/month</span>
                                                    {adAccount ? ` from ${adAccount.accountType} •••• ${String(adAccount.accountNumber).slice(-4)}` : ''}. Change it below, or stop it.
                                                </p>
                                            )}
                                            <div className="mt-3 grid gap-3 sm:grid-cols-2">
                                                <Input
                                                    label="Monthly amount"
                                                    id={`ad-amount-${pot.id}`}
                                                    type="number"
                                                    inputMode="decimal"
                                                    step="0.01"
                                                    min="0.01"
                                                    placeholder="0.00"
                                                    value={adAmount}
                                                    onChange={(e) => {
                                                        setAdAmount(e.target.value)
                                                        setAdError('')
                                                    }}
                                                />
                                                <div>
                                                    <label htmlFor={`ad-account-${pot.id}`} className="mb-1.5 block text-sm font-semibold text-ink">
                                                        From account
                                                    </label>
                                                    <select
                                                        id={`ad-account-${pot.id}`}
                                                        value={adAccountId}
                                                        onChange={(e) => setAdAccountId(e.target.value)}
                                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                                                    >
                                                        {accounts.map((a) => (
                                                            <option key={a.id} value={a.id}>
                                                                {a.accountType} · {maskAccountNumber(a.accountNumber)} · balance {formatAmount(a.balance)}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            </div>
                                            {adError && (
                                                <p role="alert" className="mt-2 text-sm font-medium text-red-600">
                                                    {adError}
                                                </p>
                                            )}
                                            <div className="mt-3 flex flex-wrap items-center gap-3">
                                                <Button size="sm" loading={adSaving} onClick={() => handleAutoDeposit(pot)}>
                                                    {pot.autoDepositAmount != null ? 'Update auto-deposit' : 'Enable auto-deposit'}
                                                </Button>
                                                {pot.autoDepositAmount != null && (
                                                    <button
                                                        type="button"
                                                        disabled={busyId === pot.id}
                                                        onClick={() => handleDisableAutoDeposit(pot)}
                                                        className="text-sm font-semibold text-red-600 transition hover:underline disabled:opacity-60"
                                                    >
                                                        Stop auto-deposit
                                                    </button>
                                                )}
                                            </div>
                                            <p className="mt-3 text-xs leading-relaxed text-slate-500">
                                                Runs once a month, early in the month, from the account above. If the account is short that day, it is tried again the next day.
                                            </p>
                                        </div>
                                    )}
                                </Card>
                            )
                        })}
                    </div>
                </>
            )}

            <Modal open={modal !== null} onClose={() => setModal(null)} title={modal ? `${modal.kind === 'add' ? 'Add money to' : 'Withdraw money from'} "${modal.pot.name}"` : ''}>
                {modal && (
                    <form onSubmit={handleMoney} noValidate className="space-y-5">
                        {accounts.length === 0 ? (
                            <Alert type="info">
                                Open an account first to move money into this pot.{' '}
                                <Link href="/accounts" className="font-semibold text-brand-700 hover:underline">
                                    Go to My Accounts
                                </Link>
                            </Alert>
                        ) : (
                            <>
                                <div>
                                    <label htmlFor="pot-move-account" className="mb-1.5 block text-sm font-semibold text-ink">
                                        {modal.kind === 'add' ? 'From account' : 'To account'}
                                    </label>
                                    <select
                                        id="pot-move-account"
                                        value={modalAccountId}
                                        onChange={(e) => setModalAccountId(e.target.value)}
                                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                                    >
                                        {accounts.map((a) => (
                                            <option key={a.id} value={a.id}>
                                                {a.accountType} · {maskAccountNumber(a.accountNumber)} · balance {formatAmount(a.balance)}
                                            </option>
                                        ))}
                                    </select>
                                    {modalErrors.account && (
                                        <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                                            {modalErrors.account}
                                        </p>
                                    )}
                                </div>
                                <Input
                                    label="Amount"
                                    id="pot-move-amount"
                                    type="number"
                                    inputMode="decimal"
                                    step="0.01"
                                    min="0.01"
                                    max="1000000"
                                    placeholder="0.00"
                                    value={modalAmount}
                                    onChange={(e) => {
                                        setModalAmount(e.target.value)
                                        setModalErrors({})
                                    }}
                                    error={modalErrors.amount}
                                    hint="Between 0.01 and 1,000,000.00, up to 2 decimal places."
                                />
                                {modalAmountValid && (
                                    <p className="rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-500">
                                        Pot balance after: <span className="font-bold text-ink">{formatAmount(modalPotAfter)}</span>
                                        {modalAccount && (
                                            <>
                                                {' · '}Account balance after:{' '}
                                                <span className="font-bold text-ink">{formatAmount(modalAccountAfter)}</span>
                                            </>
                                        )}
                                    </p>
                                )}
                                <p className="text-xs leading-relaxed text-slate-500">
                                    Pot movements don&apos;t show in your transaction history yet.
                                </p>
                                <Button type="submit" loading={submitting} className="w-full" size="lg">
                                    {modal.kind === 'add' ? 'Add money' : 'Withdraw'}
                                </Button>
                            </>
                        )}
                    </form>
                )}
            </Modal>
        </div>
    )
}
