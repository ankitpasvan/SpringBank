'use client'

import { useCallback, useEffect, useState } from 'react'
import { CheckCircle2, Trash2, Users } from 'lucide-react'
import api, { getErrorMessage, getFieldErrors } from '@/lib/api.js'
import { createBeneficiary, deleteBeneficiary, listBeneficiaries, verifyBeneficiary } from '@/services/beneficiaryService.js'
import { CURRENCIES } from '@/lib/currency.js'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Alert from '@/components/common/Alert.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'

const EMPTY = { nickname: '', legalName: '', currency: 'INR', country: 'India', accountNumber: '', ifsc: '', bankName: '' }

export default function BeneficiariesPage() {
    const [items, setItems] = useState([])
    const [accounts, setAccounts] = useState([])
    const [form, setForm] = useState(EMPTY)
    const [errors, setErrors] = useState({})
    const [message, setMessage] = useState('')
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(true)
    const [saving, setSaving] = useState(false)
    const [busyId, setBusyId] = useState(null)

    const load = useCallback(async () => {
        setLoading(true)
        setError('')
        try {
            const [b, a] = await Promise.all([listBeneficiaries(), api.get('/accounts').then((r) => r.data)])
            setItems(b)
            setAccounts(a)
        } catch (e) {
            setError(getErrorMessage(e))
        } finally {
            setLoading(false)
        }
    }, [])

    useEffect(() => { load() }, [load])

    const setField = (key) => (e) => {
        setForm((f) => ({ ...f, [key]: e.target.value }))
        setErrors((prev) => ({ ...prev, [key]: '' }))
    }

    const submit = async (e) => {
        e.preventDefault()
        const next = {}
        if (!form.nickname.trim()) next.nickname = 'Nickname is required.'
        if (!form.legalName.trim()) next.legalName = 'Legal name is required.'
        if (!form.country.trim()) next.country = 'Country is required.'
        if (!form.accountNumber.trim()) {
            next.accountNumber = 'Account number is required.'
        } else if (form.accountNumber.trim().length < 9) {
            next.accountNumber = 'Account number must be at least 9 characters.'
        }
        if (form.ifsc.trim() && form.ifsc.trim().length > 11) next.ifsc = 'IFSC must be at most 11 characters.'
        setErrors(next)
        if (Object.keys(next).length) return

        setError('')
        setMessage('')
        setSaving(true)
        try {
            const created = await createBeneficiary({
                nickname: form.nickname.trim(),
                legalName: form.legalName.trim(),
                currency: form.currency,
                country: form.country.trim(),
                accountNumber: form.accountNumber.trim(),
                ifsc: form.ifsc.trim() ? form.ifsc.trim().toUpperCase() : null,
                bankName: form.bankName.trim() || null,
            })
            setItems((prev) => [created, ...prev])
            setForm(EMPTY)
            setMessage('Beneficiary added.')
        } catch (err) {
            setErrors(getFieldErrors(err))
            setError(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    const onVerify = async (id) => {
        setError('')
        setBusyId(id)
        try {
            const updated = await verifyBeneficiary(id)
            setItems((prev) => prev.map((b) => (b.id === id ? updated : b)))
            setMessage('Beneficiary verified — details confirmed as well-formed.')
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    const onDelete = async (b) => {
        if (!window.confirm(`Delete ${b.nickname}?`)) return
        setError('')
        setBusyId(b.id)
        try {
            await deleteBeneficiary(b.id)
            setItems((prev) => prev.filter((x) => x.id !== b.id))
        } catch (err) {
            setError(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    return (
        <div className="animate-fade-up space-y-6">
            <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <Users className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Beneficiaries</h1>
                    <p className="mt-1 text-sm text-slate-600">Save people and businesses once, then send money to them in one tap.</p>
                </div>
            </div>

            {message && <Alert type="success">{message}</Alert>}
            {error && <Alert type="error">{error}</Alert>}

            <Card className="p-5 sm:p-6">
                <h2 className="text-lg font-bold">Add a beneficiary</h2>
                <p className="mt-0.5 text-sm text-slate-500">
                    Verification only checks that the details are well-formed — a valid IFSC format or an account number of 9+ digits. It is not a bank verification.
                </p>
                <form onSubmit={submit} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
                    <Input
                        label="Nickname"
                        id="ben-nickname"
                        type="text"
                        placeholder="e.g. Mom"
                        maxLength={100}
                        value={form.nickname}
                        onChange={setField('nickname')}
                        error={errors.nickname}
                    />
                    <Input
                        label="Legal name"
                        id="ben-legal-name"
                        type="text"
                        placeholder="Full name as on bank account"
                        maxLength={100}
                        value={form.legalName}
                        onChange={setField('legalName')}
                        error={errors.legalName}
                    />
                    <div>
                        <label htmlFor="ben-currency" className="mb-1.5 block text-sm font-semibold text-ink">
                            Currency
                        </label>
                        <select
                            id="ben-currency"
                            value={form.currency}
                            onChange={setField('currency')}
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm transition focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                        >
                            {CURRENCIES.map((c) => (
                                <option key={c.code} value={c.code}>
                                    {c.code} — {c.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <Input
                        label="Country"
                        id="ben-country"
                        type="text"
                        maxLength={100}
                        value={form.country}
                        onChange={setField('country')}
                        error={errors.country}
                    />
                    <Input
                        label="Account number"
                        id="ben-account-number"
                        type="text"
                        placeholder="9–34 characters"
                        maxLength={34}
                        value={form.accountNumber}
                        onChange={setField('accountNumber')}
                        error={errors.accountNumber}
                    />
                    <Input
                        label="IFSC (India, optional)"
                        id="ben-ifsc"
                        type="text"
                        placeholder="SBIN0123456"
                        maxLength={11}
                        value={form.ifsc}
                        onChange={(e) => {
                            setForm((f) => ({ ...f, ifsc: e.target.value.toUpperCase() }))
                            setErrors((prev) => ({ ...prev, ifsc: '' }))
                        }}
                        error={errors.ifsc}
                    />
                    <div className="sm:col-span-2">
                        <Input
                            label="Bank name (optional)"
                            id="ben-bank-name"
                            type="text"
                            maxLength={100}
                            value={form.bankName}
                            onChange={setField('bankName')}
                            error={errors.bankName}
                        />
                    </div>
                    <div className="sm:col-span-2">
                        <Button type="submit" loading={saving}>
                            Add beneficiary
                        </Button>
                        <p className="mt-3 text-xs text-slate-400">
                            Your accounts on file:{' '}
                            {loading
                                ? 'Loading…'
                                : accounts.length
                                  ? accounts.map((a) => a.accountNumber).join(', ')
                                  : 'none yet — create an account first.'}
                        </p>
                    </div>
                </form>
            </Card>

            {loading ? (
                <Spinner label="Loading beneficiaries…" />
            ) : items.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={Users}
                        title="No beneficiaries yet"
                        description="Add your first beneficiary above — nickname, full name and account number are all you need."
                    />
                </Card>
            ) : (
                <div className="space-y-3">
                    {items.map((b) => (
                        <Card key={b.id} className="p-5 sm:p-6">
                            <div className="flex flex-wrap items-center gap-4">
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-ink">
                                        {b.nickname} <span className="font-normal text-slate-500">— {b.legalName}</span>
                                    </p>
                                    <p className="mt-1 text-sm text-slate-500">
                                        {b.currency} · {b.country} · {b.accountNumber}
                                        {b.ifsc ? ` · IFSC ${b.ifsc}` : ''}
                                        {b.bankName ? ` · ${b.bankName}` : ''}
                                    </p>
                                    <p className="mt-1.5 text-xs font-semibold">
                                        {b.verified ? (
                                            <span className="inline-flex items-center gap-1 text-brand-700">
                                                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                                            </span>
                                        ) : (
                                            <span className="text-amber-700">Not verified yet</span>
                                        )}
                                    </p>
                                </div>
                                {!b.verified && (
                                    <Button size="sm" loading={busyId === b.id} onClick={() => onVerify(b.id)}>
                                        Verify
                                    </Button>
                                )}
                                <button
                                    type="button"
                                    disabled={busyId === b.id}
                                    onClick={() => onDelete(b)}
                                    className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-60"
                                >
                                    <Trash2 className="h-4 w-4" aria-hidden="true" /> Delete
                                </button>
                            </div>
                        </Card>
                    ))}
                </div>
            )}
        </div>
    )
}
