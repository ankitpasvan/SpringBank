import Link from 'next/link'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, LayoutDashboard, ReceiptText, User } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

// Every service below maps to a real Spring Boot endpoint.
// No loans, cards, international payments or currency conversion:
// the backend does not support them, so they are not listed here.
const SERVICES = [
    {
        Icon: CreditCard,
        title: 'Account management',
        text: 'Open Savings or Current accounts in seconds. A 12-digit account number is generated for you, your balance starts at zero, and you can list or view any account you own.',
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
        Icon: ArrowDownLeft,
        title: 'Withdraw money',
        text: 'Take money out whenever you need it. Withdrawals above your balance are refused by the bank itself — SpringBank never lets an account go negative.',
        href: '/accounts',
        cta: 'Go to my accounts',
        image: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=1600&auto=format&fit=crop',
        alt: 'Saving and withdrawing money',
    },
    {
        Icon: ArrowLeftRight,
        title: 'Secure fund transfers',
        text: 'Transfer between SpringBank accounts using the destination account ID. Sender debit, receiver credit and both ledger entries happen in one atomic database transaction.',
        href: '/transfer',
        cta: 'Send money',
        image: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1600&auto=format&fit=crop',
        alt: 'Sending money from a phone',
    },
    {
        Icon: ReceiptText,
        title: 'Transaction history',
        text: 'Your full history, newest first. Filter by type and date, page through it, search descriptions, export a CSV — and see the balance after every single movement.',
        href: '/transactions',
        cta: 'View transactions',
        image: 'https://images.unsplash.com/photo-1554224155-6726b3ff858f?q=80&w=1600&auto=format&fit=crop',
        alt: 'Reviewing transactions and records',
    },
    {
        Icon: LayoutDashboard,
        title: 'Account overview',
        text: 'One dashboard for everything: total balance across all accounts, money in vs money out from your real history, and your latest activity.',
        href: '/dashboard',
        cta: 'Open dashboard',
        image: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1800&auto=format&fit=crop',
        alt: 'Account overview on screen',
    },
    {
        Icon: User,
        title: 'User profile management',
        text: 'View your profile and update your name. Your email and user ID stay fixed — the backend is the authority on who you are, and you can only ever access your own data.',
        href: '/profile',
        cta: 'View profile',
        image: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1600&auto=format&fit=crop',
        alt: 'Your profile and account',
    },
]

export default function ServicesPage() {
    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pt-20 lg:px-8">
                    <h1 className="display-headline max-w-4xl">Services that actually work</h1>
                    <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                        Every service below is backed by a real Spring Boot API. Nothing here is a mock-up —
                        sign in and use it.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                {SERVICES.map(({ Icon, title, text, href, cta, image, alt }, i) => (
                    <article key={title} className="grid items-center gap-10 lg:grid-cols-2">
                        <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
                            <div className="overflow-hidden rounded-3xl shadow-lift">
                                <img src={image} alt={alt} loading="lazy" className="aspect-[4/3] w-full object-cover transition duration-500 hover:scale-105" />
                            </div>
                        </div>
                        <div className={i % 2 === 1 ? 'lg:order-1' : ''}>
                            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Icon className="h-6 w-6" aria-hidden="true" /></span>
                            <h2 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">{title}</h2>
                            <p className="mt-4 max-w-lg text-lg leading-relaxed text-slate-600">{text}</p>
                            <Link href={href} className="btn-press mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-6 py-3 font-semibold text-white transition hover:bg-slate-800">
                                {cta} <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </div>
                    </article>
                ))}
            </section>

            <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8">
                <div className="rounded-3xl bg-mist p-8 text-center sm:p-12">
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Not listed here? It does not exist yet.</h2>
                    <p className="mx-auto mt-3 max-w-xl text-lg text-slate-600">
                        Loans, debit cards, international payments and currency conversion are not part of
                        SpringBank — the backend does not support them, so this site does not pretend otherwise.
                    </p>
                    <Link href="/register" className="btn-press mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-7 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                        Start with what works <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    )
}