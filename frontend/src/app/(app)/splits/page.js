'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { Check, Copy, Plus, Split, Trash2, Users, X } from 'lucide-react'
import { useToast } from '@/context/ToastContext.jsx'
import { listAccounts } from '@/services/accountService.js'
import { getErrorMessage } from '@/lib/api'
import { formatDate, formatINR, maskAccountNumber } from '@/utils/format'
import { validateAmount } from '@/utils/validation'
import {
    MAX_PEOPLE,
    equalShares,
    newSplitId,
    overallTotals,
    readSplits,
    splitTotals,
    writeSplits,
    yourShare,
} from '@/utils/splits.js'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import Alert from '@/components/common/Alert.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'

const selectClassName =
    'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20'

export default function SplitsPage() {
    const toast = useToast()
    const [accounts, setAccounts] = useState([])
    const [accountsError, setAccountsError] = useState('')
    const [loading, setLoading] = useState(true)
    const [splits, setSplits] = useState([])
    const [splitsLoaded, setSplitsLoaded] = useState(false)
    const [copiedId, setCopiedId] = useState('')

    // Create form
    const [title, setTitle] = useState('')
    const [total, setTotal] = useState('')
    const [accountId, setAccountId] = useState('')
    const [mode, setMode] = useState('equal')
    const [people, setPeople] = useState([{ name: '', share: '' }])
    const [formError, setFormError] = useState('')

    useEffect(() => {
        let cancelled = false
        setSplits(readSplits())
        setSplitsLoaded(true)
        listAccounts()
            .then((list) => {
                if (cancelled) return
                setAccounts(list)
                if (list.length > 0) setAccountId(list[0].id)
            })
            .catch((err) => {
                if (!cancelled) setAccountsError(getErrorMessage(err))
            })
            .finally(() => {
                if (!cancelled) setLoading(false)
            })
        return () => {
            cancelled = true
        }
    }, [])

    useEffect(() => {
        if (splitsLoaded) writeSplits(splits)
    }, [splits, splitsLoaded])

    const totalError = total === '' ? '' : validateAmount(total)
    const totalValid = total !== '' && totalError === ''
    // Equal mode: shares for [you, ...people] — you take the first slot, so any
    // leftover paise land on your share.
    const equalValues = useMemo(() => {
        if (!totalValid) return null
        return equalShares(total, people.length + 1)
    }, [total, totalValid, people.length])

    const customSum = useMemo(
        () => people.reduce((sum, p) => sum + (Number(p.share) || 0), 0),
        [people],
    )
    const customYourShare = totalValid ? Math.max(0, Math.round((Number(total) - customSum) * 100) / 100) : null

    const totals = useMemo(() => overallTotals(splits), [splits])
    const sortedSplits = useMemo(
        () => [...splits].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
        [splits],
    )

    const setPerson = (index, field, value) => {
        setPeople((prev) => prev.map((p, i) => (i === index ? { ...p, [field]: value } : p)))
    }

    const addPerson = () => {
        if (people.length >= MAX_PEOPLE) return
        setPeople((prev) => [...prev, { name: '', share: '' }])
    }

    const removePerson = (index) => {
        if (people.length <= 1) return
        setPeople((prev) => prev.filter((_, i) => i !== index))
    }

    const handleCreate = () => {
        setFormError('')
        if (title.trim() === '') {
            setFormError('Give the bill a name — dinner, groceries, rent…')
            return
        }
        if (title.trim().length > 100) {
            setFormError('The bill name must be at most 100 characters.')
            return
        }
        if (totalError !== '') {
            setFormError(totalError)
            return
        }
        if (!accountId) {
            setFormError('Pick the account you paid from.')
            return
        }
        if (people.some((p) => p.name.trim() === '')) {
            setFormError('Give every person a name.')
            return
        }
        let shares
        if (mode === 'equal') {
            shares = people.map((_, i) => equalValues[i + 1])
        } else {
            for (const p of people) {
                const err = validateAmount(p.share)
                if (err !== '') {
                    setFormError(`Share for ${p.name.trim()}: ${err.toLowerCase()}`)
                    return
                }
            }
            if (customSum > Number(total)) {
                setFormError(
                    `The shares add up to ${formatINR(customSum)} — more than the ${formatINR(Number(total))} bill.`,
                )
                return
            }
            shares = people.map((p) => Number(p.share))
        }
        const split = {
            id: newSplitId(),
            title: title.trim(),
            total: Number(total),
            accountId,
            createdAt: new Date().toISOString(),
            participants: people.map((p, i) => ({
                id: newSplitId(),
                name: p.name.trim(),
                share: shares[i],
                paid: false,
            })),
        }
        setSplits((prev) => [split, ...prev])
        setTitle('')
        setTotal('')
        setPeople([{ name: '', share: '' }])
        setMode('equal')
        toast.success('Split created.')
    }

    const togglePaid = (splitId, personId) => {
        setSplits((prev) =>
            prev.map((s) =>
                s.id === splitId
                    ? {
                          ...s,
                          participants: s.participants.map((p) =>
                              p.id === personId ? { ...p, paid: !p.paid } : p,
                          ),
                      }
                    : s,
            ),
        )
    }

    const deleteSplit = (splitId, splitTitle) => {
        if (!window.confirm(`Delete the "${splitTitle}" split? This can't be undone.`)) return
        setSplits((prev) => prev.filter((s) => s.id !== splitId))
        toast.success('Split deleted.')
    }

    const copyAccountId = async (split) => {
        try {
            await navigator.clipboard.writeText(split.accountId)
            setCopiedId(split.id)
            setTimeout(() => setCopiedId(''), 2000)
        } catch {
            toast.error('Could not copy the account ID.')
        }
    }

    const accountFor = (id) => accounts.find((a) => a.id === id)

    if (loading) return <Spinner label="Loading split bills…" />

    return (
        <div className="animate-fade-up space-y-6">
            <div>
                <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                        <Split className="h-5 w-5" aria-hidden="true" />
                    </span>
                    Split bills
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                    You paid the bill — track who owes you their share.
                </p>
            </div>

            <Alert type="info">
                Splits are saved in this browser only. Creating a split doesn&apos;t move money — when someone pays
                you, they send a transfer to your account, and you mark their share paid once it arrives.
            </Alert>

            {accountsError && <Alert type="error">{accountsError}</Alert>}

            <div className="grid gap-4 sm:grid-cols-3">
                <Card className="p-5">
                    <p className="text-sm font-medium text-slate-500">You&apos;re owed</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatINR(totals.owed)}</p>
                    <p className="text-sm text-slate-500">across {totals.open} open split{totals.open === 1 ? '' : 's'}</p>
                </Card>
                <Card className="p-5">
                    <p className="text-sm font-medium text-slate-500">Received</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">{formatINR(totals.received)}</p>
                    <p className="text-sm text-slate-500">shares marked paid</p>
                </Card>
                <Card className="p-5">
                    <p className="text-sm font-medium text-slate-500">Open splits</p>
                    <p className="mt-1 text-2xl font-extrabold tabular-nums">{totals.open}</p>
                    <p className="text-sm text-slate-500">
                        {splits.length} split{splits.length === 1 ? '' : 's'} in total
                    </p>
                </Card>
            </div>

            <Card className="p-5 sm:p-6">
                <h2 className="text-lg font-bold">New split</h2>
                {accounts.length === 0 ? (
                    <EmptyState
                        icon={Users}
                        title="No account to pay from"
                        description="Create an account first — a split records a bill you paid from one of your accounts."
                        action={
                            <Link
                                href="/accounts"
                                className="inline-flex items-center gap-2 rounded-full bg-brand-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-brand-700"
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                Go to My Accounts
                            </Link>
                        }
                    />
                ) : (
                    <>
                        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <Input
                                label="What's the bill for?"
                                placeholder="Dinner, groceries, rent…"
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                            />
                            <Input
                                label="Total amount (₹)"
                                placeholder="1200.00"
                                inputMode="decimal"
                                value={total}
                                onChange={(e) => setTotal(e.target.value)}
                                error={totalError}
                            />
                            <div>
                                <label htmlFor="split-account" className="mb-1.5 block text-sm font-semibold text-ink">
                                    You paid from
                                </label>
                                <select
                                    id="split-account"
                                    value={accountId}
                                    onChange={(e) => setAccountId(e.target.value)}
                                    className={selectClassName}
                                >
                                    {accounts.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.accountType} ••••{String(a.accountNumber).slice(-4)} —{' '}
                                            {formatINR(a.balance)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>

                        <div className="mt-4">
                            <span className="mb-1.5 block text-sm font-semibold text-ink">How to split it</span>
                            <div className="flex gap-2" role="group" aria-label="Split method">
                                {[
                                    ['equal', 'Split equally'],
                                    ['custom', 'Custom shares'],
                                ].map(([value, label]) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setMode(value)}
                                        aria-pressed={mode === value}
                                        className={`rounded-full px-4 py-2.5 text-sm font-bold transition ${
                                            mode === value
                                                ? 'bg-ink text-white'
                                                : 'bg-slate-100 text-ink hover:bg-slate-200'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <ul className="mt-4 space-y-3">
                            <li className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                                    You
                                </span>
                                <span className="min-w-0 flex-1 truncate text-sm font-semibold text-ink">
                                    You (paid the bill)
                                </span>
                                <span className="text-sm font-semibold tabular-nums text-slate-600">
                                    {mode === 'equal'
                                        ? equalValues
                                            ? `${formatINR(equalValues[0])} each`
                                            : '—'
                                        : customYourShare != null
                                          ? `${formatINR(customYourShare)} left for you`
                                          : '—'}
                                </span>
                            </li>
                            {people.map((p, i) => (
                                <li key={i} className="flex items-center gap-3">
                                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                                        {p.name.trim() ? p.name.trim().charAt(0).toUpperCase() : '?'}
                                    </span>
                                    <input
                                        type="text"
                                        placeholder="Name"
                                        aria-label={`Person ${i + 1} name`}
                                        value={p.name}
                                        onChange={(e) => setPerson(i, 'name', e.target.value)}
                                        className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                                    />
                                    <input
                                        type="text"
                                        placeholder="Share (₹)"
                                        aria-label={`Person ${i + 1} share`}
                                        inputMode="decimal"
                                        disabled={mode === 'equal'}
                                        value={mode === 'equal' ? (equalValues ? String(equalValues[i + 1]) : '') : p.share}
                                        onChange={(e) => setPerson(i, 'share', e.target.value)}
                                        className="w-28 shrink-0 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm tabular-nums focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-50 disabled:text-slate-500"
                                    />
                                    <button
                                        type="button"
                                        onClick={() => removePerson(i)}
                                        disabled={people.length <= 1}
                                        aria-label={`Remove person ${i + 1}`}
                                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                                    >
                                        <X className="h-4 w-4" aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <div className="mt-3">
                            <Button
                                variant="secondary"
                                onClick={addPerson}
                                disabled={people.length >= MAX_PEOPLE}
                            >
                                <Plus className="h-4 w-4" aria-hidden="true" /> Add person
                            </Button>
                            {mode === 'custom' && totalValid && (
                                <p className="mt-2 text-sm text-slate-500">
                                    Shares add up to {formatINR(customSum)} of {formatINR(Number(total))} —{' '}
                                    {formatINR(customYourShare)} is your share.
                                </p>
                            )}
                        </div>

                        {formError && (
                            <p className="mt-3 text-sm font-medium text-red-600" role="alert">
                                {formError}
                            </p>
                        )}
                        <div className="mt-4">
                            <Button onClick={handleCreate}>Create split</Button>
                        </div>
                    </>
                )}
            </Card>

            {splits.length === 0 ? (
                <Card className="p-5 sm:p-6">
                    <EmptyState
                        icon={Split}
                        title="No splits yet"
                        description="Paid a dinner, a cab or the rent for the group? Create a split and keep track of who owes you what."
                    />
                </Card>
            ) : (
                <div className="space-y-4">
                    {sortedSplits.map((split) => {
                        const t = splitTotals(split)
                        const pct = split.total > 0 ? Math.min(100, Math.round((t.received / split.total) * 100)) : 0
                        const acc = accountFor(split.accountId)
                        return (
                            <Card key={split.id} className="p-5 sm:p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <h3 className="text-lg font-bold">{split.title}</h3>
                                        <p className="mt-0.5 text-sm text-slate-500">
                                            {formatDate(split.createdAt)} · Total {formatINR(split.total)}
                                            {acc ? ` · from ${acc.accountType} ${maskAccountNumber(acc.accountNumber)}` : ''}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <span
                                            className={`rounded-full px-3 py-1 text-xs font-bold ${
                                                t.settled
                                                    ? 'bg-brand-50 text-brand-700'
                                                    : 'bg-amber-100 text-amber-800'
                                            }`}
                                        >
                                            {t.settled ? 'Settled' : `${formatINR(t.owed)} owed`}
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() => deleteSplit(split.id, split.title)}
                                            aria-label={`Delete ${split.title}`}
                                            className="flex h-9 w-9 items-center justify-center rounded-full text-slate-400 hover:bg-red-50 hover:text-red-600"
                                        >
                                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                                        </button>
                                    </div>
                                </div>

                                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                                    <div
                                        className="h-full rounded-full bg-brand-600"
                                        style={{ width: `${pct}%` }}
                                    />
                                </div>
                                <p className="mt-2 text-sm text-slate-500">
                                    {formatINR(t.received)} received of {formatINR(split.total)} · your share{' '}
                                    {formatINR(yourShare(split))}
                                </p>

                                <ul className="mt-4 space-y-2">
                                    {split.participants.map((p) => (
                                        <li
                                            key={p.id}
                                            className="flex items-center gap-3 rounded-xl border border-slate-100 px-4 py-3"
                                        >
                                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-50 text-sm font-bold text-brand-700">
                                                {p.name.charAt(0).toUpperCase()}
                                            </span>
                                            <span className="min-w-0 flex-1 truncate font-semibold text-ink">
                                                {p.name}
                                            </span>
                                            <span className="text-sm font-semibold tabular-nums">{formatINR(p.share)}</span>
                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-bold ${
                                                    p.paid
                                                        ? 'bg-brand-50 text-brand-700'
                                                        : 'bg-amber-100 text-amber-800'
                                                }`}
                                            >
                                                {p.paid ? 'Paid' : 'Owes'}
                                            </span>
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                onClick={() => togglePaid(split.id, p.id)}
                                            >
                                                {p.paid ? (
                                                    <>
                                                        <X className="h-3.5 w-3.5" aria-hidden="true" /> Mark as unpaid
                                                    </>
                                                ) : (
                                                    <>
                                                        <Check className="h-3.5 w-3.5" aria-hidden="true" /> Mark as paid
                                                    </>
                                                )}
                                            </Button>
                                        </li>
                                    ))}
                                </ul>

                                <p className="mt-4 text-sm text-slate-500">
                                    They pay you at account ID{' '}
                                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-ink">
                                        {split.accountId || '—'}
                                    </code>{' '}
                                    <button
                                        type="button"
                                        onClick={() => copyAccountId(split)}
                                        className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline"
                                    >
                                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                        {copiedId === split.id ? 'Copied' : 'Copy'}
                                    </button>{' '}
                                    — paste it in a transfer, then mark the share paid when it arrives.
                                </p>
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
