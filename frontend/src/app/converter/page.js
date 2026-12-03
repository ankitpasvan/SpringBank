'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowLeftRight } from 'lucide-react'
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import { CURRENCIES, formatAmount, recipientGets } from '@/lib/currency.js'
import { fetchRates } from '@/lib/fx.js'
import { fetchRateHistory } from '@/services/rateService.js'
import { getErrorStatus } from '@/lib/api'

export default function ConverterPage() {
    const [amount, setAmount] = useState('10000')
    const [from, setFrom] = useState('INR')
    const [to, setTo] = useState('USD')
    const [rates, setRates] = useState(null)
    const [source, setSource] = useState('')
    const [loading, setLoading] = useState(true)
    const [days, setDays] = useState(30)
    const [history, setHistory] = useState([])
    const [historyState, setHistoryState] = useState('loading')

    useEffect(() => {
        let cancelled = false
        setLoading(true)
        fetchRates(from)
            .then((data) => { if (!cancelled) { setRates(data.rates); setSource(data.source); setLoading(false) } })
            .catch(() => { if (!cancelled) setLoading(false) })
        return () => { cancelled = true }
    }, [from])

    // Rate history: live rates stored by the backend, newest first. The
    // endpoint needs a signed-in user, so logged-out visitors get an
    // honest sign-in note instead of a chart.
    useEffect(() => {
        let cancelled = false
        setHistoryState('loading')
        fetchRateHistory(from, to, days)
            .then((rows) => {
                if (cancelled) return
                const sorted = [...rows].sort((a, b) => new Date(a.fetchedAt) - new Date(b.fetchedAt))
                setHistory(sorted)
                setHistoryState(sorted.length === 0 ? 'empty' : 'ready')
            })
            .catch((err) => {
                if (cancelled) return
                setHistoryState(getErrorStatus(err) === 401 ? 'unauthenticated' : 'error')
            })
        return () => { cancelled = true }
    }, [from, to, days])

    const chartData = history.map((r) => ({
        date: new Date(r.fetchedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }),
        full: new Date(r.fetchedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
        rate: Number(r.rate),
    }))
    const firstRate = chartData.length ? chartData[0].rate : 0
    const lastRate = chartData.length ? chartData[chartData.length - 1].rate : 0
    const changePct = firstRate ? ((lastRate - firstRate) / firstRate) * 100 : 0

    const rate = rates ? Number(rates[to] || 0) : 0
    const { fee, gets } = recipientGets(Number(amount || 0), rate)
    const swap = () => { setFrom(to); setTo(from) }

    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8">
                    <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Currency converter</h1>
                    <p className="mt-3 max-w-2xl text-lg text-white/70">Convert between INR, USD, EUR, GBP, AUD, CAD and SGD at an indicative mid-market rate.</p>
                </div>
            </section>
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
                <div className="grid gap-8 lg:grid-cols-2">
                    <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-card">
                        <label className="block text-xs font-semibold text-slate-500" htmlFor="conv-amount">Amount</label>
                        <div className="mt-1 flex gap-2">
                            <input id="conv-amount" type="number" min="0" value={amount} onChange={(e) => setAmount(e.target.value)} className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-3 text-lg font-bold text-ink outline-none focus:border-brand-600" />
                            <select value={from} onChange={(e) => setFrom(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 font-semibold text-ink outline-none" aria-label="From currency">
                                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
                            </select>
                        </div>
                        <button type="button" onClick={swap} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100" aria-label="Swap currencies">
                            <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" /> Swap
                        </button>
                        <label className="mt-3 block text-xs font-semibold text-slate-500" htmlFor="conv-to">Converted amount</label>
                        <div className="mt-1 flex gap-2">
                            <input id="conv-to" readOnly value={loading ? '…' : formatAmount(gets, to)} className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-mist px-3 py-3 text-lg font-bold text-ink outline-none" />
                            <select value={to} onChange={(e) => setTo(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 font-semibold text-ink outline-none" aria-label="To currency">
                                {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} — {c.name}</option>)}
                            </select>
                        </div>
                        <dl className="mt-5 space-y-2 text-sm">
                            <div className="flex justify-between"><dt className="text-slate-500">Rate</dt><dd className="font-semibold text-ink">{loading ? '…' : `1 ${from} = ${rate.toFixed(4)} ${to}`}</dd></div>
                            <div className="flex justify-between"><dt className="text-slate-500">Fee (0.49% demo)</dt><dd className="font-semibold text-ink">{formatAmount(fee, from)}</dd></div>
                            <div className="flex justify-between"><dt className="text-slate-500">Source</dt><dd className="font-semibold text-ink">{source || '—'}</dd></div>
                        </dl>
                        <p className="mt-3 text-xs leading-relaxed text-slate-400">Indicative rate only, not a transactable rate. Demo — no real money moves.</p>
                    </div>
                    <div className="rounded-3xl border border-slate-100 bg-mist p-6">
                        <h2 className="text-lg font-bold">All rates from {from}</h2>
                        <ul className="mt-4 space-y-3">
                            {CURRENCIES.filter((c) => c.code !== from).map((c) => (
                                <li key={c.code} className="flex items-center justify-between rounded-2xl border border-slate-100 bg-white px-4 py-3">
                                    <span className="font-semibold text-ink">{c.code} <span className="font-normal text-slate-500">— {c.name}</span></span>
                                    <span className="font-bold text-ink">{loading || !rates ? '…' : Number(rates[c.code] || 0).toFixed(4)}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>
                <div className="mt-8 rounded-3xl border border-slate-100 bg-white p-6 shadow-card">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-bold">Rate history — {from} → {to}</h2>
                            <p className="mt-1 text-sm text-slate-600">Live rates stored by SpringBank as they were fetched. The demo fallback never appears here.</p>
                        </div>
                        <div className="flex gap-2" role="group" aria-label="History range">
                            {[7, 30, 90].map((d) => (
                                <button key={d} type="button" onClick={() => setDays(d)} aria-pressed={days === d} className={`rounded-full px-4 py-2 text-sm font-bold transition ${days === d ? 'bg-ink text-white' : 'bg-slate-100 text-ink hover:bg-slate-200'}`}>{d} days</button>
                            ))}
                        </div>
                    </div>
                    {historyState === 'loading' && <p className="mt-6 text-sm text-slate-500">Loading rate history…</p>}
                    {historyState === 'unauthenticated' && (
                        <p className="mt-6 rounded-xl bg-mist px-4 py-3 text-sm text-slate-600">
                            <Link href="/login" className="font-bold text-brand-700 hover:underline">Sign in</Link> to see the stored rate history for {from} → {to}.
                        </p>
                    )}
                    {historyState === 'empty' && (
                        <p className="mt-6 rounded-xl bg-mist px-4 py-3 text-sm text-slate-600">No live rates stored for {from} → {to} in the last {days} days yet — rates are saved each time they are fetched live.</p>
                    )}
                    {historyState === 'error' && (
                        <p className="mt-6 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">Could not load rate history. Please try again.</p>
                    )}
                    {historyState === 'ready' && (
                        <>
                            <div className="mt-4 flex flex-wrap gap-6 text-sm">
                                <span className="text-slate-500">Latest <strong className="text-ink">{lastRate.toFixed(4)}</strong></span>
                                <span className="text-slate-500">Change <strong className={changePct >= 0 ? 'text-brand-700' : 'text-red-600'}>{changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%</strong></span>
                                <span className="text-slate-500">{chartData.length} stored rates</span>
                            </div>
                            <div className="mt-4 h-64 w-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                        <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} minTickGap={24} />
                                        <YAxis domain={['auto', 'auto']} tick={{ fontSize: 12, fill: '#64748b' }} tickLine={false} axisLine={false} tickFormatter={(v) => Number(v).toFixed(4)} width={72} />
                                        <Tooltip formatter={(value) => [Number(value).toFixed(4), `${from} → ${to}`]} labelFormatter={(_, payload) => payload?.[0]?.payload?.full || ''} contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 13 }} />
                                        <Line type="monotone" dataKey="rate" stroke="#009e68" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
                                    </LineChart>
                                </ResponsiveContainer>
                            </div>
                        </>
                    )}
                </div>
            </div>
        </PublicLayout>
    )
}