import Link from 'next/link'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CheckCircle2, CreditCard, ShieldCheck, Wallet } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

const FEATURES = [
    { Icon: CreditCard, title: 'Accounts that fit you', text: 'Open a Savings or Current account in seconds. Your 12-digit account number is generated for you, and your balance starts at zero.' },
    { Icon: ArrowDownLeft, title: 'Deposit & withdraw', text: 'Add money or take it out whenever you need it. Every movement is recorded with the balance after it.' },
    { Icon: ArrowLeftRight, title: 'Send money', text: 'Transfer between SpringBank accounts using the destination account ID. Protected against double-submission, never overdraws.' },
    { Icon: Wallet, title: 'Full transaction history', text: 'Filter by type and date, page through your history, and see every deposit, withdrawal and transfer — newest first.' },
]

export default function HomePage() {
    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pt-20 lg:px-8">
                    <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-bold text-accent">
                        <span className="h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
                        Modern banking, built on Spring Boot
                    </span>
                    <h1 className="display-headline mt-6 max-w-4xl">
                        Banking, <span className="text-brand-400">made clear.</span>
                    </h1>
                    <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                        Open an account, deposit, withdraw and send money — with a clear record of
                        every transaction. No clutter, no hidden numbers, no pretend features.
                    </p>
                    <div className="mt-9 flex flex-wrap items-center gap-4">
                        <Link href="/register" className="btn-press inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                            Create your free account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                        <Link href="/services" className="btn-press inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10">Explore services</Link>
                    </div>
                    <div className="mt-12 overflow-hidden rounded-3xl border border-white/10 shadow-lift">
                        <img src="https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1800&auto=format&fit=crop" alt="Paying with a card" loading="lazy" className="aspect-video w-full object-cover" />
                        <div className="flex flex-wrap items-center justify-between gap-4 bg-white p-5 text-ink sm:p-6">
                            <div>
                                <p className="text-sm font-bold">Total balance</p>
                                <p className="mt-0.5 text-2xl font-extrabold tracking-tight sm:text-3xl">Your real balance, live</p>
                                <p className="mt-1 text-xs text-slate-500">Sign in to see your accounts and transactions.</p>
                            </div>
                            <Link href="/dashboard" className="btn-press rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800">Open dashboard</Link>
                        </div>
                    </div>
                </div>
            </section>

            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">Get started in three steps</h2>
                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {[
                            { n: '1', title: 'Register in minutes', text: 'Name, email and a strong password. No paperwork, no waiting room.' },
                            { n: '2', title: 'Open a bank account', text: 'Choose Savings or Current. Your 12-digit account number is issued instantly.' },
                            { n: '3', title: 'Deposit and start using it', text: 'Add money, withdraw, send it on, and track every transaction from your dashboard.' },
                        ].map(({ n, title, text }) => (
                            <article key={n} className="card-hover rounded-3xl bg-white p-7 shadow-card sm:p-8">
                                <p className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-lg font-extrabold text-white">{n}</p>
                                <h3 className="mt-5 text-xl font-bold leading-snug">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="bg-brand-700 py-16 text-white sm:py-20">
                <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 md:grid-cols-3 lg:px-8">
                    {[
                        { value: '11', label: 'API endpoints', text: 'Auth, accounts, deposits, withdrawals, transfers and history — all live on the Spring Boot backend.' },
                        { value: '6', label: 'Controllers', text: 'Auth, Account, Transaction, Transfer, TransactionHistory and User — one job each, cleanly layered.' },
                        { value: '1 hr', label: 'JWT session', text: 'Every request is authenticated. Your token expires after one hour and you sign in again.' },
                    ].map(({ value, label, text }) => (
                        <div key={label}>
                            <p className="text-5xl font-extrabold tracking-tight text-accent">{value}</p>
                            <p className="mt-2 text-xl font-bold">{label}</p>
                            <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/70">{text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid items-center gap-10 lg:grid-cols-2">
                    <div className="overflow-hidden rounded-3xl shadow-lift">
                        <img src="https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1600&auto=format&fit=crop" alt="Modern financial infrastructure" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    </div>
                    <div>
                        <span className="inline-flex items-center gap-2 rounded-full bg-mist px-3.5 py-1.5 text-xs font-bold text-ink">For people who want clarity</span>
                        <h2 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Real banking logic, without the clutter</h2>
                        <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
                            Every balance change is one database transaction: debit, credit and ledger together,
                            protected by pessimistic locking. If a move would overdraw you, the bank refuses it.
                        </p>
                        <Link href="/services" className="btn-press mt-7 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white transition hover:bg-slate-800">
                            Explore services <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>
                </div>
            </section>

            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Everything you need to run your money</h2>
                    <p className="mt-4 max-w-2xl text-lg text-slate-600">Every feature below is powered by the SpringBank backend — nothing is a mock-up.</p>
                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                        {FEATURES.map(({ Icon, title, text }) => (
                            <article key={title} className="card-hover rounded-3xl border border-slate-100 bg-white p-6 shadow-card">
                                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                                <h3 className="mt-4 text-base font-bold">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid items-center gap-10 rounded-3xl bg-ink p-8 text-white sm:p-12 lg:grid-cols-2">
                    <div>
                        <ShieldCheck className="h-10 w-10 text-accent" aria-hidden="true" />
                        <h2 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Security is built in, not bolted on</h2>
                        <p className="mt-4 max-w-lg leading-relaxed text-white/70">JWT authentication, BCrypt passwords, idempotent money moves and ownership checks on every request.</p>
                    </div>
                    <ul className="space-y-4">
                        {['JWT session — expires after 1 hour', 'No overdrafts, ever — the server refuses them', 'Duplicate-safe deposits, withdrawals and transfers'].map((t) => (
                            <li key={t} className="flex items-center gap-3 rounded-2xl bg-white/5 p-5 transition hover:bg-white/10">
                                <CheckCircle2 className="h-5 w-5 shrink-0 text-accent" aria-hidden="true" />
                                <span className="font-semibold">{t}</span>
                            </li>
                        ))}
                    </ul>
                </div>
                <div className="mt-14 text-center">
                    <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">Ready to take control of your money?</h2>
                    <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">Open your SpringBank account today — it takes less than a minute.</p>
                    <Link href="/register" className="btn-press mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                        Create your free account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    )
}