import Link from 'next/link'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CheckCircle2, CreditCard, LayoutDashboard, ReceiptText, ShieldCheck, User } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

// Every service below maps to a real Spring Boot endpoint.
// No loans, cards, international payments or currency conversion:
// the backend does not support them, so they are not listed here.
const SERVICES = [
    {
        Icon: CreditCard,
        title: 'Account management',
        text: 'Open a Savings or Current account. Your 12-digit account number is generated immediately, your balance starts at zero, and you can list or view any account you own.',
        href: '/accounts',
        cta: 'Open an account',
        image: 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=1600&auto=format&fit=crop',
        alt: 'Paying with a card',
    },
    {
        Icon: ArrowDownLeft,
        title: 'Deposit money',
        text: 'Add money to any of your accounts from its detail page. Every deposit is validated, recorded as a transaction, and protected against accidental double-submission.',
        href: '/accounts',
        cta: 'Go to my accounts',
        image: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?q=80&w=1600&auto=format&fit=crop',
        alt: 'Cash and money management',
    },
    {
        Icon: ArrowUpRight,
        title: 'Withdraw money',
        text: 'Take money out when you need it. The bank refuses any withdrawal above your balance, so an account can never go negative.',
        href: '/accounts',
        cta: 'Go to my accounts',
        image: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=1600&auto=format&fit=crop',
        alt: 'Saving and withdrawing money',
    },
    {
        Icon: ArrowLeftRight,
        title: 'Secure fund transfers',
        text: 'Transfer between SpringBank accounts using the destination account ID. Sender debit, receiver credit and both ledger entries are processed in one atomic database transaction.',
        href: '/transfer',
        cta: 'Transfer money',
        image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1600&auto=format&fit=crop',
        alt: 'Sending money from a phone',
    },
    {
        Icon: ReceiptText,
        title: 'Transaction history',
        text: 'Your full history, newest first. Filter by type and date, page through it — and see the balance after every single movement.',
        href: '/transactions',
        cta: 'View transactions',
        image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=1600&auto=format&fit=crop',
        alt: 'Reviewing transactions and records',
    },
    {
        Icon: LayoutDashboard,
        title: 'Account overview',
        text: 'One dashboard for everything: total balance across all accounts, money in versus money out from your real history, and your latest activity.',
        href: '/dashboard',
        cta: 'Open dashboard',
        image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1800&auto=format&fit=crop',
        alt: 'Account overview on screen',
    },
    {
        Icon: User,
        title: 'Profile management',
        text: 'View your profile and update your name. Your email and user ID stay fixed — the backend is the authority on who you are, and you can only ever access your own data.',
        href: '/profile',
        cta: 'View profile',
        image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1600&auto=format&fit=crop',
        alt: 'Your profile and account',
    },
]

const STEPS = [
    { n: '1', title: 'Create your account', text: 'Register with your name, email and a strong password.' },
    { n: '2', title: 'Open a bank account', text: 'Choose Savings or Current. Your 12-digit account number is issued immediately.' },
    { n: '3', title: 'Deposit and transfer', text: 'Add funds, transfer money and track every transaction from your dashboard.' },
]

// Only security features that are actually implemented in the backend.
const SECURITY = [
    { title: 'JWT session — 1 hour', text: 'Every API request carries a signed token. It expires after one hour and you sign in again.' },
    { title: 'BCrypt passwords', text: 'Passwords are hashed on the server. They are never stored or sent in plain text.' },
    { title: 'Duplicate-safe money moves', text: 'Deposits, withdrawals and transfers carry idempotency keys, so a double-click never moves money twice.' },
    { title: 'Ownership checks', text: 'The backend checks on every request that the account belongs to you. Another user’s account returns 404.' },
    { title: 'No overdrafts', text: 'A withdrawal or transfer above your balance is refused by the bank — an account can never go negative.' },
    { title: 'Atomic transfers', text: 'Sender debit, receiver credit and both ledger entries are processed in one database transaction, protected by pessimistic locking.' },
]

export default function ServicesPage() {
    return (
        <PublicLayout>
            {/* Hero */}
            <section className="bg-ink text-white">
                <div className="bg-dots">
                    <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8">
                        <h1 className="max-w-4xl text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-6xl">Banking services, built on real APIs</h1>
                        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                            Each service below is provided by the SpringBank API. Select a service to open the
                            working feature.
                        </p>
                        <div className="mt-9 flex flex-wrap items-center gap-4">
                            <Link href="/register" className="btn-press inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                                Create your account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <Link href="/dashboard" className="btn-press inline-flex items-center gap-2 rounded-full border border-white/30 px-7 py-3.5 font-semibold text-white transition hover:bg-white/10">
                                Open dashboard
                            </Link>
                        </div>

                        {/* Banking photos — real Unsplash photos from the site's image set. */}
                        <div className="mt-12 grid gap-4 sm:grid-cols-3">
                            {[
                                { src: 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=800&auto=format&fit=crop', alt: 'Paying with a card' },
                                { src: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=800&auto=format&fit=crop', alt: 'Paying with a phone at a counter' },
                                { src: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=800&auto=format&fit=crop', alt: 'Saving money, clearly organised' },
                            ].map(({ src, alt }) => (
                                <div key={src} className="overflow-hidden rounded-3xl border border-white/10 shadow-lift">
                                    <img src={src} alt={alt} loading="eager" className="aspect-[16/10] w-full object-cover" />
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* Services overview */}
            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">What you can do with SpringBank</h2>
                    <p className="mt-3 max-w-2xl text-lg text-slate-600">Seven services, each one provided by the backend. Select one to get started.</p>
                    <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                        {SERVICES.map(({ Icon, title, text, href, cta }) => (
                            <article key={title} className="card-hover rounded-3xl border border-slate-100 bg-white p-6 shadow-card sm:p-7">
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                                <h3 className="mt-4 text-xl font-bold">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                                <Link href={href} className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-brand-700 hover:underline">
                                    {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                </Link>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Service details, alternating image-text */}
            <section className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                {SERVICES.map(({ Icon, title, text, href, cta, image, alt }, i) => (
                    <article key={title} className="grid items-center gap-10 lg:grid-cols-2">
                        <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
                            <div className="overflow-hidden rounded-3xl shadow-lift">
                                <img src={image} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover" />
                            </div>
                        </div>
                        <div className={i % 2 === 1 ? 'lg:order-1' : ''}>
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                            <h2 className="mt-5 text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{title}</h2>
                            <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-600">{text}</p>
                            <Link href={href} className="btn-press mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white transition hover:bg-slate-800">
                                {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </article>
                ))}
            </section>

            {/* How SpringBank works */}
            <section className="bg-mist py-16 sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="max-w-xl text-3xl font-extrabold tracking-tight sm:text-4xl">How SpringBank works</h2>
                    <p className="mt-3 max-w-2xl text-lg text-slate-600">Three steps, and your money is organised.</p>
                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {STEPS.map(({ n, title, text }) => (
                            <article key={n} className="card-hover rounded-3xl bg-white p-7 shadow-card sm:p-8">
                                <p className="flex h-11 w-11 items-center justify-center rounded-full bg-brand-600 text-lg font-extrabold text-white">{n}</p>
                                <h3 className="mt-5 text-xl font-bold leading-snug">{title}</h3>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">{text}</p>
                            </article>
                        ))}
                    </div>
                </div>
            </section>

            {/* Security — only what the backend actually implements */}
            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid items-start gap-10 lg:grid-cols-3">
                    <div>
                        <ShieldCheck className="h-10 w-10 text-brand-600" aria-hidden="true" />
                        <h2 className="mt-5 text-3xl font-extrabold leading-[1.05] tracking-tight sm:text-4xl">Protection in every transaction</h2>
                        <p className="mt-4 max-w-md leading-relaxed text-slate-600">
                            Everything below is implemented in the Spring Boot backend and verified in its tests —
                            not a marketing claim.
                        </p>
                    </div>
                    <ul className="space-y-4 lg:col-span-2">
                        {SECURITY.map(({ title, text }) => (
                            <li key={title} className="card-hover flex items-start gap-3 rounded-2xl border border-slate-100 bg-white p-5 shadow-card">
                                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />
                                <span>
                                    <span className="block font-bold text-ink">{title}</span>
                                    <span className="mt-1 block text-sm leading-relaxed text-slate-600">{text}</span>
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            </section>

            {/* Final CTA */}
            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
                <div className="rounded-3xl bg-mist p-8 text-center sm:p-12">
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">If a service isn’t listed here, SpringBank doesn’t offer it</h2>
                    <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">
                        Loans, debit cards, international payments and currency conversion are not part of
                        SpringBank — the backend does not support them, so this site does not present them as available.
                    </p>
                    <Link href="/register" className="btn-press mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                        Create your account <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    )
}
