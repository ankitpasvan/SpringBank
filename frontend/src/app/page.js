import Link from 'next/link'
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    CheckCircle2,
    CreditCard,
    Landmark,
    Lock,
    ShieldCheck,
    Wallet,
} from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import FeatureGrid from '@/components/home/FeatureGrid.jsx'

const STEPS = [
    { n: '1', title: 'Create your account', text: 'Register with your name, email and a strong password. No paperwork, no waiting room.' },
    { n: '2', title: 'Open a bank account', text: 'Choose Savings or Current. Your account number is issued instantly.' },
    { n: '3', title: 'Deposit and go', text: 'Add funds, send money, and track every transaction from your dashboard.' },
]

const FAQS = [
    { q: 'Is SpringBank a real bank?', a: 'No. SpringBank is a demo banking application built on Spring Boot. No real money moves and no real international remittance happens here.' },
    { q: 'What can I do with SpringBank?', a: 'Open Savings or Current accounts, deposit, withdraw, transfer between accounts, and see your full transaction history — newest first, with the balance after each movement.' },
    { q: 'Is my money safe here?', a: 'Sign-in uses JWT with a 1-hour session, passwords are hashed with BCrypt, transfers are idempotent, and the backend refuses any move that would overdraw your account.' },
]

export default function LandingPage() {
    return (
        <PublicLayout>
            <div className="bg-white">
                <section className="mx-auto max-w-7xl px-4 pb-16 pt-14 sm:px-6 sm:pt-20 lg:px-8">
                    <div className="grid items-center gap-12 lg:grid-cols-2">
                        <div className="animate-fade-up">
                            <span className="inline-flex items-center gap-2 rounded-full bg-brand-50 px-3.5 py-1.5 text-xs font-bold text-brand-700">
                                <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true" />
                                Modern banking, built on Spring Boot
                            </span>
                            <h1 className="mt-5 text-4xl font-extrabold leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]">
                                Your money,<br />clearly in <span className="text-brand-600">your hands.</span>
                            </h1>
                            <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
                                SpringBank is a simple, secure way to manage your money online. Open an account,
                                deposit, withdraw and send money — with a clear record of every transaction.
                            </p>
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link href="/register" className="btn-press inline-flex items-center gap-2 rounded-full bg-brand-600 px-6 py-3 font-semibold text-white transition hover:bg-brand-700 hover:shadow-lift">
                                    Open an account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                                <Link href="/login" className="btn-press inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-6 py-3 font-semibold text-ink transition hover:bg-slate-50">Log in</Link>
                            </div>
                            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-slate-600">
                                {['No hidden fees to open an account', 'JWT-secured sign-in', 'Live balance after every transaction'].map((t) => (
                                    <li key={t} className="flex items-center gap-1.5"><CheckCircle2 className="h-4 w-4 text-brand-600" aria-hidden="true" />{t}</li>
                                ))}
                            </ul>
                        </div>

                        <div className="animate-fade-up-delayed relative">
                            <div className="rounded-3xl border border-slate-100 bg-mist p-5 shadow-lift sm:p-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <Landmark className="h-5 w-5" aria-hidden="true" />
                  </span>
                                        <div>
                                            <p className="text-sm font-bold text-ink">SpringBank</p>
                                            <p className="text-xs text-slate-500">Your dashboard</p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-lime-accent/60 px-3 py-1 text-xs font-bold text-ink">Live balance</span>
                                </div>
                                <div className="mt-6 rounded-2xl bg-ink p-5 text-white">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Total balance</p>
                                    <p className="mt-1 text-3xl font-extrabold tracking-tight">₹0.00</p>
                                    <p className="mt-1 text-xs text-white/60">Your real balance appears here after you sign in.</p>
                                </div>
                                <div className="mt-4 grid grid-cols-3 gap-3">
                                    {[
                                        { Icon: ArrowDownLeft, label: 'Deposit' },
                                        { Icon: ArrowUpRight, label: 'Withdraw' },
                                        { Icon: ArrowLeftRight, label: 'Transfer' },
                                    ].map(({ Icon, label }) => (
                                        <div key={label} className="card-hover flex flex-col items-center gap-1.5 rounded-2xl border border-slate-100 bg-white px-2 py-4">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                                            <span className="text-xs font-semibold text-ink">{label}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>

                <section id="features" className="scroll-mt-20 bg-mist py-16 sm:py-20">
                    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                        <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">Everything you need to run your money</h2>
                        <p className="mt-3 max-w-2xl text-lg text-slate-600">Every feature below is powered by the SpringBank backend — nothing is a mock-up.</p>
                        <FeatureGrid />
                    </div>
                </section>

                <section id="how-it-works" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get started in three steps</h2>
                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {STEPS.map(({ n, title, text }) => (
                            <article key={n} className="card-hover relative rounded-2xl border border-slate-100 bg-white p-6 shadow-card">
                                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-lime-accent text-base font-extrabold text-ink">{n}</span>
                                <h3 className="mt-4 text-base font-bold">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                            </article>
                        ))}
                    </div>
                </section>

                <section id="security" className="scroll-mt-20 bg-ink py-16 text-white sm:py-20">
                    <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
                        <div>
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><ShieldCheck className="h-6 w-6 text-lime-accent" aria-hidden="true" /></span>
                            <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Security is built in, not bolted on</h2>
                            <p className="mt-4 max-w-lg leading-relaxed text-white/70">Every request is authenticated with a JWT that expires after one hour. Transfers are protected against duplicate submission, and the backend refuses any withdrawal or transfer that would overdraw your account.</p>
                        </div>
                        <ul className="space-y-4 self-center">
                            {[
                                { Icon: Lock, title: 'JWT authentication', text: 'Your session token is sent securely and expires after 1 hour.' },
                                { Icon: ShieldCheck, title: 'No overdrafts, ever', text: 'Insufficient-funds withdrawals and transfers are rejected by the server.' },
                                { Icon: CheckCircle2, title: 'Duplicate-safe money moves', text: 'Each deposit, withdrawal and transfer carries a unique idempotency key.' },
                            ].map(({ Icon, title, text }) => (
                                <li key={title} className="flex gap-4 rounded-2xl bg-white/5 p-5 transition hover:bg-white/10">
                                    <Icon className="h-6 w-6 shrink-0 text-lime-accent" aria-hidden="true" />
                                    <div><p className="font-bold">{title}</p><p className="mt-1 text-sm leading-relaxed text-white/70">{text}</p></div>
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section id="faq" className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Frequently asked questions</h2>
                    <div className="mt-8 space-y-4">
                        {FAQS.map((f) => (
                            <details key={f.q} className="group rounded-2xl border border-slate-100 bg-white p-5 shadow-card transition hover:border-brand-200">
                                <summary className="cursor-pointer font-bold text-ink">{f.q}</summary>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.a}</p>
                            </details>
                        ))}
                    </div>
                    <div className="mt-12 text-center">
                        <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Ready to take control of your money?</h2>
                        <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">Open your SpringBank account today — it takes less than a minute.</p>
                        <Link href="/register" className="btn-press mt-8 inline-flex items-center gap-2 rounded-full bg-brand-600 px-7 py-3.5 font-semibold text-white transition hover:bg-brand-700 hover:shadow-lift">
                            Create your free account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                        </Link>
                    </div>
                </section>
            </div>
        </PublicLayout>
    )
}