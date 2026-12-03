import Link from 'next/link'
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    CheckCircle2,
    ChevronDown,
    CreditCard,
    Landmark,
    LayoutDashboard,
    Lock,
    ReceiptText,
    ShieldCheck,
    User,
    Wallet,
} from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

// Home page — "Spring" design direction.
// Brex: dark hero + proof strip + alternating product volleys + audience segments.
// Chime: one idea per section, plain language, FAQ that answers the hard questions.
// Jupiter: product cards with imagery, tangible numbers, honest disclosure footer.
// Every claim below is backed by the SpringBank backend (40 endpoints) —
// no cards, loans, investments, UPI or international payments are shown.
const PRODUCTS = [
    {
        Icon: CreditCard,
        title: 'Accounts',
        text: 'Open a Savings or Current account. Your 12-digit account number is generated immediately and your balance starts at zero.',
        href: '/accounts',
        cta: 'Open an account',
    },
    {
        Icon: ArrowDownLeft,
        title: 'Deposits',
        text: 'Add money to any account from its detail page. Every deposit is validated and recorded with the balance after it.',
        href: '/accounts',
        cta: 'Deposit',
    },
    {
        Icon: ArrowUpRight,
        title: 'Withdrawals',
        text: 'Take money out when you need it. The bank refuses any withdrawal above your balance, so an account can never go negative.',
        href: '/accounts',
        cta: 'Withdraw',
    },
    {
        Icon: ArrowLeftRight,
        title: 'Transfers',
        text: 'Move money between SpringBank accounts using the destination account ID. Checked against your balance first, processed atomically.',
        href: '/transfer',
        cta: 'Transfer money',
    },
    {
        Icon: ReceiptText,
        title: 'Transaction history',
        text: 'Your full history, newest first. Filter by type and date, and see the balance after every single movement.',
        href: '/transactions',
        cta: 'View history',
    },
    {
        Icon: LayoutDashboard,
        title: 'Dashboard',
        text: 'Total balance across all accounts, money in versus money out from your real history, and your latest activity in one place.',
        href: '/dashboard',
        cta: 'Open dashboard',
    },
    {
        Icon: User,
        title: 'Profile',
        text: 'View your account holder details and update your name. Your email and user ID stay fixed.',
        href: '/profile',
        cta: 'View profile',
    },
]

const PROOF = [
    { value: '40', label: 'API endpoints in the backend' },
    { value: '14', label: 'Controllers, all secured' },
    { value: '1 hour', label: 'JWT session length' },
    { value: '0', label: 'Fake features on this site' },
]

const VOLLEYS = [
    {
        title: 'See your money clearly',
        text: 'One dashboard shows your total balance across every account, how much came in and went out, and your latest transactions — all read from the backend, nothing invented.',
        bullets: ['Total balance across all accounts', 'Money in vs money out from your real history', 'Latest activity, newest first'],
        href: '/dashboard',
        cta: 'Open your dashboard',
        image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1600&auto=format&fit=crop',
        alt: 'Reviewing account details on a screen',
    },
    {
        title: 'Move money without the worry',
        text: 'Transfers are checked against your balance before anything moves. Sender debit, receiver credit and both ledger entries are processed in one atomic database transaction.',
        bullets: ['Checked against your balance first', 'Duplicate-safe — a double-click never moves money twice', 'Atomic debit and credit, protected by pessimistic locking'],
        href: '/transfer',
        cta: 'Transfer money',
        image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1600&auto=format&fit=crop',
        alt: 'Sending money from a phone',
    },
    {
        title: 'Every transaction, accounted for',
        text: 'Each deposit, withdrawal and transfer is stored as a ledger entry with the balance after it. Filter by type or date and page through your history whenever you need to check something.',
        bullets: ['Filter by type and date range', 'Balance after every movement', 'Paginated, newest first'],
        href: '/transactions',
        cta: 'View your history',
        image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=1600&auto=format&fit=crop',
        alt: 'Reviewing transactions and records',
    },
]

const AUDIENCES = [
    {
        title: 'Starting out',
        text: 'New to SpringBank? Register, open your first account and make your first deposit — your account number is issued immediately.',
        href: '/register',
        cta: 'Create your account',
    },
    {
        title: 'Everyday banking',
        text: 'Deposit, withdraw and transfer between accounts. The everyday moves, each one validated and recorded.',
        href: '/transfer',
        cta: 'Move money',
    },
    {
        title: 'Keeping track',
        text: 'Filter your history, check the balance after each movement, and see money in versus money out on the dashboard.',
        href: '/transactions',
        cta: 'Check your history',
    },
]

const FAQS = [
    {
        q: 'Is SpringBank a real bank?',
        a: 'No. SpringBank is a demo banking application built to demonstrate secure banking APIs. It is not a licensed bank, it holds no real money, and it cannot move money internationally or issue cards.',
    },
    {
        q: 'What can I actually do here?',
        a: 'Register and log in, open Savings or Current accounts, deposit, withdraw, transfer money between accounts, review your full transaction history, and manage your profile. That is the complete list — nothing else is presented as available.',
    },
    {
        q: 'How is my account protected?',
        a: 'Sign-in uses JWT authentication with a 1-hour session, passwords are hashed with BCrypt, every request checks that the account belongs to you, transfers carry idempotency keys so a double-click never moves money twice, and the backend refuses any withdrawal or transfer above your balance.',
    },
    {
        q: 'Why do transfers need an account ID?',
        a: 'Transfers are addressed by the destination account’s UUID, not its 12-digit account number. You can copy the account ID from any account’s detail page. A lookup by account number is a planned backend improvement.',
    },
]

export default function LandingPage() {
    return (
        <PublicLayout>
            {/* Hero — Brex-style dark, Jupiter-style tangible, Chime-style plain */}
            <section className="bg-ink text-white">
                <div className="bg-dots">
                    <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:grid-cols-2 lg:px-8">
                        <div>
                            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 px-3.5 py-1.5 text-xs font-bold text-white/80">
                                <span className="h-2 w-2 rounded-full bg-brand-400" aria-hidden="true" />
                                Digital banking · Spring Boot + Next.js
                            </span>
                            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-[-0.02em] sm:text-6xl">
                                Every rupee,
                                <br />
                                <span className="text-brand-400">accounted for.</span>
                            </h1>
                            <p className="mt-5 max-w-lg text-lg leading-relaxed text-white/70">
                                Open accounts, move money and see the balance after every transaction — one secure
                                digital banking application, built on Spring Boot.
                            </p>
                            <div className="mt-8 flex flex-wrap gap-3">
                                <Link href="/register" className="btn-press inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white">
                                    Create your account
                                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                                <Link href="/services" className="btn-press inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3.5 font-semibold text-white transition hover:bg-white/10">
                                    See services
                                </Link>
                            </div>
                            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium text-white/70">
                                {['Account number issued immediately', 'JWT-secured sign-in', 'Balance shown after every transaction'].map((t) => (
                                    <li key={t} className="flex items-center gap-1.5">
                                        <CheckCircle2 className="h-4 w-4 text-brand-400" aria-hidden="true" />
                                        {t}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Dashboard preview — built from real UI shapes, honestly labelled. */}
                        <div className="relative">
                            <div className="rounded-3xl border border-white/10 bg-white p-5 text-ink shadow-lift sm:p-6">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-600 text-white">
                                            <Landmark className="h-5 w-5" aria-hidden="true" />
                                        </span>
                                        <div>
                                            <p className="text-sm font-bold">SpringBank</p>
                                            <p className="text-xs text-slate-500">Your dashboard</p>
                                        </div>
                                    </div>
                                    <span className="rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">Dashboard preview</span>
                                </div>
                                <div className="mt-6 rounded-2xl bg-ink p-5 text-white">
                                    <p className="text-xs font-semibold uppercase tracking-wide text-white/60">Total balance</p>
                                    <p className="num-tabular mt-1 text-3xl font-extrabold tracking-tight">0.00</p>
                                    <p className="mt-1 text-xs text-white/60">Your real balance appears here after you sign in.</p>
                                </div>
                                <div className="mt-4 grid grid-cols-3 gap-3">
                                    {[
                                        { Icon: ArrowDownLeft, label: 'Deposit' },
                                        { Icon: ArrowUpRight, label: 'Withdraw' },
                                        { Icon: ArrowLeftRight, label: 'Transfer' },
                                    ].map(({ Icon, label }) => (
                                        <div key={label} className="flex flex-col items-center gap-1.5 rounded-2xl border border-slate-100 bg-mist px-2 py-4">
                                            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-600">
                                                <Icon className="h-4 w-4" aria-hidden="true" />
                                            </span>
                                            <span className="text-xs font-semibold">{label}</span>
                                        </div>
                                    ))}
                                </div>
                                <div className="mt-4 flex items-center gap-3 rounded-2xl border border-dashed border-slate-200 px-4 py-3.5">
                                    <Wallet className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
                                    <p className="text-sm text-slate-500">No transactions yet — your first deposit will appear here.</p>
                                </div>
                            </div>

                            {/* Banking photo — real Unsplash photo from the site's image set. */}
                            <div className="relative mt-5 overflow-hidden rounded-3xl border border-white/10 shadow-lift">
                                <img
                                    src="https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1200&auto=format&fit=crop"
                                    alt="Banking from a phone and laptop"
                                    loading="eager"
                                    className="aspect-[16/10] w-full object-cover"
                                />
                                <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">
                                    Banking from your phone and laptop
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Proof strip — Brex trust wall, but with backend facts, not logos */}
            <section className="border-b border-slate-100 bg-white">
                <div className="mx-auto grid max-w-7xl grid-cols-2 gap-6 px-4 py-10 sm:px-6 md:grid-cols-4 lg:px-8">
                    {PROOF.map(({ value, label }) => (
                        <div key={label}>
                            <p className="num-tabular text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{value}</p>
                            <p className="mt-1 text-sm text-slate-500">{label}</p>
                        </div>
                    ))}
                </div>
            </section>

            {/* Products — Jupiter-style product grid, SpringBank's own services */}
            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">Everything you can do, in one place</h2>
                    <p className="mt-3 max-w-2xl text-lg text-slate-600">Seven services, each one provided by the backend. Select one to get started.</p>
                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {PRODUCTS.map(({ Icon, title, text, href, cta }) => (
                            <article key={title} className="card-hover rounded-3xl border border-slate-100 bg-white p-6 shadow-card sm:p-7">
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                                <Link href={href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline">
                                    {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                            </article>
                        ))}
                        <article className="flex flex-col justify-between rounded-3xl bg-ink p-6 text-white shadow-card sm:p-7">
                            <div>
                                <h3 className="text-xl font-bold">And nothing else — on purpose</h3>
                                <p className="mt-2 text-sm leading-relaxed text-white/70">No cards, loans, investments or international payments. The backend does not support them, so this site does not present them as available.</p>
                            </div>
                            <Link href="/services" className="mt-6 inline-flex items-center gap-1.5 text-sm font-bold text-accent hover:underline">
                                See the full list <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </article>
                    </div>
                </div>
            </section>

            {/* Volleys — Brex-style alternating product sections */}
            <section className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                {VOLLEYS.map(({ title, text, bullets, href, cta, image, alt }, i) => (
                    <article key={title} className="grid items-center gap-10 lg:grid-cols-2">
                        <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
                            <div className="overflow-hidden rounded-3xl shadow-lift">
                                <img src={image} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                            </div>
                        </div>
                        <div className={i % 2 === 1 ? 'lg:order-1' : ''}>
                            <h2 className="text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl">{title}</h2>
                            <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-600">{text}</p>
                            <ul className="mt-5 space-y-2.5">
                                {bullets.map((b) => (
                                    <li key={b} className="flex items-start gap-2.5 font-medium text-ink">
                                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                                        {b}
                                    </li>
                                ))}
                            </ul>
                            <Link href={href} className="btn-press mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white transition hover:bg-slate-800">
                                {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </article>
                ))}
            </section>

            {/* Who it's for — Brex-style audience segmentation, mapped to real features */}
            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">Built for wherever you are</h2>
                    <p className="mt-3 max-w-2xl text-lg text-slate-600">Three starting points, one banking application.</p>
                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {AUDIENCES.map(({ title, text, href, cta }) => (
                            <article key={title} className="card-hover rounded-3xl border border-slate-100 bg-white p-7 shadow-card">
                                <h3 className="text-xl font-bold">{title}</h3>
                                <p className="mt-3 text-sm leading-relaxed text-slate-600">{text}</p>
                                <Link href={href} className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline">
                                    {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Security — only what the backend actually implements */}
            <section className="bg-ink py-16 text-white sm:py-20">
                <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:px-8">
                    <div>
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10">
                            <ShieldCheck className="h-6 w-6 text-accent" aria-hidden="true" />
                        </span>
                        <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Protection in every transaction</h2>
                        <p className="mt-4 max-w-lg leading-relaxed text-white/70">
                            Every request is authenticated with a JWT that expires after one hour. Transfers are
                            protected against duplicate submission, and the backend refuses any withdrawal or
                            transfer that would overdraw your account.
                        </p>
                    </div>
                    <ul className="space-y-4 self-center">
                        {[
                            { Icon: Lock, title: 'JWT authentication', text: 'Your session token is sent securely and expires after 1 hour.' },
                            { Icon: ShieldCheck, title: 'No overdrafts', text: 'Withdrawals and transfers above your balance are rejected by the server.' },
                            { Icon: CheckCircle2, title: 'Duplicate-safe money moves', text: 'Each deposit, withdrawal and transfer carries a unique idempotency key.' },
                        ].map(({ Icon, title, text }) => (
                            <li key={title} className="flex gap-4 rounded-2xl bg-white/5 p-5">
                                <Icon className="h-6 w-6 shrink-0 text-accent" aria-hidden="true" />
                                <div>
                                    <p className="font-bold">{title}</p>
                                    <p className="mt-1 text-sm leading-relaxed text-white/70">{text}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* FAQ — Chime-style: answer the hard questions plainly */}
            <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Questions, answered plainly</h2>
                <div className="mt-8 space-y-3">
                    {FAQS.map(({ q, a }) => (
                        <details key={q} className="group rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-card open:border-brand-200">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-ink">
                                {q}
                                <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden="true" />
                            </summary>
                            <p className="mt-3 text-sm leading-relaxed text-slate-600">{a}</p>
                        </details>
                    ))}
                </div>
            </section>

            {/* Final CTA */}
            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
                <div className="rounded-3xl bg-mist p-8 text-center sm:p-12">
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Every rupee, accounted for.</h2>
                    <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">Open your SpringBank account to get started.</p>
                    <Link href="/register" className="btn-press mt-8 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white">
                        Create your account
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    )
}
