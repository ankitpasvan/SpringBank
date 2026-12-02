'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import {
    ArrowRight,
    CalendarClock,
    CheckCircle2,
    ChevronDown,
    Pause,
    Play,
    Trash2,
    XCircle,
} from 'lucide-react'
import { useToast } from '@/context/ToastContext.jsx'
import { listAccounts } from '@/services/accountService.js'
import {
    cancelScheduledTransfer,
    createScheduledTransfer,
    listScheduledTransferRuns,
    listScheduledTransfers,
    setScheduledTransferActive,
} from '@/services/scheduledTransferService.js'
import { getErrorMessage } from '@/lib/api'
import { formatAmount, formatDate, maskAccountNumber } from '@/utils/format'
import { validateAmount, validateDescription, validateUuid } from '@/utils/validation'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Alert from '@/components/common/Alert.jsx'
import Spinner from '@/components/common/Spinner.jsx'
import EmptyState from '@/components/common/EmptyState.jsx'

const FREQUENCIES = [
    { value: 'DAILY', label: 'Daily' },
    { value: 'WEEKLY', label: 'Weekly' },
    { value: 'MONTHLY', label: 'Monthly' },
]

const QUICK_AMOUNTS = [500, 1000, 5000]

// Local-date-safe yyyy-MM-dd (toISOString would shift the day in IST).
function toISODate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

const FREQUENCY_LABELS = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly' }

export default function ScheduledTransfersPage() {
    const toast = useToast()
    const router = useRouter()
    const [accounts, setAccounts] = useState([])
    const [schedules, setSchedules] = useState([])
    const [loading, setLoading] = useState(true)
    const [fromAccountId, setFromAccountId] = useState('')
    const [form, setForm] = useState({
        toAccountId: '',
        amount: '',
        description: '',
        frequency: 'MONTHLY',
        startDate: toISODate(new Date()),
    })
    const [errors, setErrors] = useState({})
    const [submitting, setSubmitting] = useState(false)
    const [expandedId, setExpandedId] = useState(null)
    const [runsById, setRunsById] = useState({})
    const [runsLoadingId, setRunsLoadingId] = useState(null)
    const [busyId, setBusyId] = useState(null)

    async function loadSchedules() {
        try {
            setSchedules(await listScheduledTransfers())
        } catch (err) {
            toast.error(getErrorMessage(err))
        }
    }

    useEffect(() => {
        async function load() {
            try {
                const list = await listAccounts()
                setAccounts(list)
                if (list.length > 0) setFromAccountId(list[0].id)
            } catch (err) {
                toast.error(getErrorMessage(err))
            }
            await loadSchedules()
            setLoading(false)
        }
        load()
    }, []) // eslint-disable-line react-hooks/exhaustive-deps

    const fromAccount = accounts.find((a) => a.id === fromAccountId)

    const handleSubmit = async (e) => {
        e.preventDefault()
        const next = {}
        const toError = validateUuid(form.toAccountId)
        if (toError) next.toAccountId = toError
        else if (form.toAccountId.trim() === fromAccountId) {
            next.toAccountId = 'You cannot schedule a transfer to the same account.'
        }
        const amountError = validateAmount(form.amount)
        if (amountError) next.amount = amountError
        const descError = validateDescription(form.description)
        if (descError) next.description = descError
        if (!form.startDate) next.startDate = 'Start date is required.'
        else if (form.startDate < toISODate(new Date())) {
            next.startDate = 'Start date cannot be in the past.'
        }
        setErrors(next)
        if (Object.keys(next).length) return

        setSubmitting(true)
        try {
            await createScheduledTransfer({
                fromAccountId,
                toAccountId: form.toAccountId.trim(),
                amount: form.amount,
                description: form.description.trim(),
                frequency: form.frequency,
                startDate: form.startDate,
            })
            toast.success('Scheduled transfer created.')
            setForm((f) => ({ ...f, toAccountId: '', amount: '', description: '' }))
            setErrors({})
            await loadSchedules()
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setSubmitting(false)
        }
    }

    const toggleRuns = async (scheduleId) => {
        if (expandedId === scheduleId) {
            setExpandedId(null)
            return
        }
        setExpandedId(scheduleId)
        if (runsById[scheduleId]) return
        setRunsLoadingId(scheduleId)
        try {
            const runs = await listScheduledTransferRuns(scheduleId)
            setRunsById((prev) => ({ ...prev, [scheduleId]: runs }))
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setRunsLoadingId(null)
        }
    }

    const toggleActive = async (schedule) => {
        setBusyId(schedule.id)
        try {
            const updated = await setScheduledTransferActive(schedule.id, !schedule.active)
            setSchedules((prev) => prev.map((s) => (s.id === schedule.id ? updated : s)))
            toast.success(updated.active ? 'Scheduled transfer resumed.' : 'Scheduled transfer paused.')
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    const cancel = async (schedule) => {
        if (!window.confirm('Cancel this scheduled transfer? Its run history will be deleted too.')) return
        setBusyId(schedule.id)
        try {
            await cancelScheduledTransfer(schedule.id)
            setSchedules((prev) => prev.filter((s) => s.id !== schedule.id))
            setRunsById((prev) => {
                const next = { ...prev }
                delete next[schedule.id]
                return next
            })
            if (expandedId === schedule.id) setExpandedId(null)
            toast.success('Scheduled transfer cancelled.')
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setBusyId(null)
        }
    }

    if (loading) return <Spinner label="Loading your scheduled transfers…" />

    return (
        <div className="mx-auto max-w-2xl animate-fade-up space-y-6">
            <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Scheduled transfers</h1>
                <p className="mt-1 text-slate-600">Set it once — SpringBank sends it on time, every time.</p>
            </div>

            <Alert type="info">
                Runs every day at 2:00 AM. A run that fails — usually because the balance is too low — is
                recorded in the run history, never hidden, and the next run still happens on schedule.
            </Alert>

            {accounts.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={CalendarClock}
                        title="No accounts yet"
                        description="Open an account first, then you can schedule transfers from it."
                        action={
                            <Button onClick={() => router.push('/accounts')}>Open an account</Button>
                        }
                    />
                </Card>
            ) : (
                <Card className="p-6 sm:p-8">
                    <form onSubmit={handleSubmit} noValidate className="space-y-5">
                        <div>
                            <label htmlFor="scheduled-from" className="mb-1.5 block text-sm font-semibold text-ink">
                                From account
                            </label>
                            <select
                                id="scheduled-from"
                                value={fromAccountId}
                                onChange={(e) => setFromAccountId(e.target.value)}
                                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-[15px] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
                            >
                                {accounts.map((a) => (
                                    <option key={a.id} value={a.id}>
                                        {a.accountType} · {a.accountNumber} · balance {formatAmount(a.balance)}
                                    </option>
                                ))}
                            </select>
                            {fromAccount && (
                                <p className="mt-1.5 text-xs text-slate-500">
                                    Available balance: <span className="font-bold text-ink">{formatAmount(fromAccount.balance)}</span>
                                </p>
                            )}
                        </div>

                        <Input
                            label="Destination account ID"
                            id="scheduled-to"
                            type="text"
                            placeholder="e.g. 123e4567-e89b-12d3-a456-426614174000"
                            value={form.toAccountId}
                            onChange={(e) => setForm((f) => ({ ...f, toAccountId: e.target.value }))}
                            error={errors.toAccountId}
                            hint="Enter the destination account's UUID (shown on its detail page). This is NOT the 12-digit account number — transfers using the account number will fail."
                        />

                        <div>
                            <Input
                                label="Amount"
                                id="scheduled-amount"
                                type="number"
                                inputMode="decimal"
                                step="0.01"
                                min="0.01"
                                max="1000000"
                                placeholder="0.00"
                                value={form.amount}
                                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
                                error={errors.amount}
                                hint="Between 0.01 and 1,000,000.00, up to 2 decimal places."
                            />
                            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick amounts">
                                {QUICK_AMOUNTS.map((amt) => (
                                    <button
                                        key={amt}
                                        type="button"
                                        onClick={() => setForm((f) => ({ ...f, amount: String(amt) }))}
                                        className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                                            form.amount === String(amt)
                                                ? 'bg-ink text-white'
                                                : 'bg-mist text-ink hover:bg-brand-50 hover:text-brand-700'
                                        }`}
                                    >
                                        {formatAmount(amt)}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <Input
                            label="Description (optional)"
                            id="scheduled-description"
                            type="text"
                            placeholder="e.g. Rent, every month"
                            maxLength={100}
                            value={form.description}
                            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                            error={errors.description}
                        />

                        <div>
                            <span className="mb-1.5 block text-sm font-semibold text-ink">How often</span>
                            <div className="flex flex-wrap gap-2" role="group" aria-label="Frequency">
                                {FREQUENCIES.map(({ value, label }) => (
                                    <button
                                        key={value}
                                        type="button"
                                        onClick={() => setForm((f) => ({ ...f, frequency: value }))}
                                        aria-pressed={form.frequency === value}
                                        className={`rounded-full px-4 py-2 text-sm font-bold transition ${
                                            form.frequency === value
                                                ? 'bg-ink text-white'
                                                : 'bg-mist text-ink hover:bg-brand-50 hover:text-brand-700'
                                        }`}
                                    >
                                        {label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <Input
                            label="First run"
                            id="scheduled-start-date"
                            type="date"
                            min={toISODate(new Date())}
                            value={form.startDate}
                            onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
                            error={errors.startDate}
                            hint="The first transfer runs on this date, then repeats on the same schedule."
                        />

                        <Button type="submit" loading={submitting} className="w-full" size="lg">
                            <CalendarClock className="h-4 w-4" aria-hidden="true" />
                            Schedule transfer
                        </Button>
                    </form>
                </Card>
            )}

            <div>
                <h2 className="text-lg font-extrabold tracking-tight">Your schedules</h2>
                <p className="mt-0.5 text-sm text-slate-600">
                    {schedules.length === 0
                        ? 'Nothing scheduled yet.'
                        : `${schedules.length} schedule${schedules.length === 1 ? '' : 's'} · ${schedules.filter((s) => s.active).length} active${schedules.some((s) => !s.active) ? ` · ${schedules.filter((s) => !s.active).length} paused` : ''}`}
                </p>
            </div>

            {schedules.length === 0 ? (
                <Card>
                    <EmptyState
                        icon={CalendarClock}
                        title="No scheduled transfers yet"
                        description="Set one up above and SpringBank will send it on time — daily, weekly or monthly."
                    />
                </Card>
            ) : (
                <div className="space-y-4">
                    {schedules.map((schedule) => {
                        const runs = runsById[schedule.id] || []
                        const expanded = expandedId === schedule.id
                        return (
                            <Card key={schedule.id} className="p-5 sm:p-6">
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div>
                                        <p className="text-xl font-extrabold tracking-tight text-ink">
                                            {formatAmount(schedule.amount)}
                                        </p>
                                        <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-slate-600">
                                            <span>{maskAccountNumber(schedule.fromAccountNumber)}</span>
                                            <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                                            <span>{maskAccountNumber(schedule.toAccountNumber)}</span>
                                        </p>
                                        {schedule.description && (
                                            <p className="mt-1 text-sm text-slate-600">{schedule.description}</p>
                                        )}
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
                                            {FREQUENCY_LABELS[schedule.frequency] || schedule.frequency}
                                        </span>
                                        <span className={`rounded-full px-3 py-1 text-xs font-bold ${
                                            schedule.active ? 'bg-brand-50 text-brand-700' : 'bg-mist text-slate-600'
                                        }`}>
                                            {schedule.active ? 'Active' : 'Paused'}
                                        </span>
                                    </div>
                                </div>

                                <p className="mt-3 text-sm text-slate-600">
                                    Next run: <span className="font-bold text-ink">{formatDate(schedule.nextRunDate)}</span>
                                </p>

                                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                                    <button
                                        type="button"
                                        onClick={() => toggleRuns(schedule.id)}
                                        aria-expanded={expanded}
                                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-ink transition hover:bg-slate-100"
                                    >
                                        Run history
                                        <ChevronDown className={`h-4 w-4 transition-transform ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyId === schedule.id}
                                        onClick={() => toggleActive(schedule)}
                                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm font-semibold text-ink transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
                                    >
                                        {schedule.active ? (
                                            <><Pause className="h-4 w-4" aria-hidden="true" /> Pause</>
                                        ) : (
                                            <><Play className="h-4 w-4" aria-hidden="true" /> Resume</>
                                        )}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={busyId === schedule.id}
                                        onClick={() => cancel(schedule)}
                                        className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:text-slate-400"
                                    >
                                        <Trash2 className="h-4 w-4" aria-hidden="true" /> Cancel
                                    </button>
                                </div>

                                {expanded && (
                                    <div className="mt-4 space-y-2 rounded-2xl bg-mist p-4">
                                        {runsLoadingId === schedule.id ? (
                                            <p className="text-sm text-slate-500">Loading run history…</p>
                                        ) : runs.length === 0 ? (
                                            <p className="text-sm text-slate-500">
                                                No runs yet — the first run is scheduled for {formatDate(schedule.nextRunDate)}.
                                            </p>
                                        ) : (
                                            runs.map((run) => (
                                                <div key={run.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2 text-sm last:border-0 last:pb-0">
                                                    <div className="flex items-center gap-2">
                                                        {run.status === 'SUCCESS' ? (
                                                            <CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" />
                                                        ) : (
                                                            <XCircle className="h-4 w-4 text-red-500" aria-hidden="true" />
                                                        )}
                                                        <span className="font-semibold text-ink">{formatDate(run.runDate)}</span>
                                                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                                            run.status === 'SUCCESS' ? 'bg-brand-50 text-brand-700' : 'bg-red-50 text-red-600'
                                                        }`}>
                                                            {run.status === 'SUCCESS' ? 'Completed' : 'Failed'}
                                                        </span>
                                                    </div>
                                                    <span className="font-bold text-ink">{formatAmount(run.amount)}</span>
                                                    {run.status === 'FAILED' && run.failureReason && (
                                                        <p className="w-full text-xs text-red-600">{run.failureReason}</p>
                                                    )}
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}
                            </Card>
                        )
                    })}
                </div>
            )}
        </div>
    )
}
