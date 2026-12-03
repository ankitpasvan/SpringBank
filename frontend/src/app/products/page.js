import Link from 'next/link'
import { ArrowUpRight, CheckCircle2, CreditCard, LayoutDashboard, ReceiptText } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import MediaImage from '@/components/common/MediaImage.jsx'
import { IMAGES } from '@/lib/site.js'

const PRODUCTS = [
    { Icon: CreditCard, title: 'Savings Account', text: 'For money you want to keep and grow. Open in seconds, deposit anytime, withdraw when you need it.', href: '/accounts' },
    { Icon: CreditCard, title: 'Current Account', text: 'For everyday money — deposits, withdrawals and transfers, with the same clear transaction history.', href: '/accounts' },
    { Icon: LayoutDashboard, title: 'Dashboard', text: 'Total balance, all your accounts, money in vs money out, and your latest activity — on one page.', href: '/dashboard' },
    { Icon: ReceiptText, title: 'Transaction history', text: 'Filter by type and date, page through everything, export a CSV, and see the balance after each movement.', href: '/transactions' },
]

const COMPARE = [
    { label: 'Opening balance', savings: '0.00', current: '0.00' },
    { label: 'Deposit', savings: 'Yes', current: 'Yes' },
    { label: 'Withdraw', savings: 'Yes', current: 'Yes' },
    { label: 'Send & receive transfers', savings: 'Yes', current: 'Yes' },
    { label: 'Transaction history', savings: 'Yes', current: 'Yes' },
    { label: 'Monthly fee (demo)', savings: 'Free', current: 'Free' },
]

export default function ProductsPage() {
    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-24 sm:px-6 sm:pt-28 lg:px-8">
                    <h1 className="display-headline max-w-4xl text-white">Products, kept simple</h1>
                    <p className="mt-6 max-w-2xl text-lg font-medium leading-relaxed text-white/70">
                        Two account types. One dashboard. One clear history. Pick the account that fits,
                        or open both — it takes seconds.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                    {PRODUCTS.map(({ Icon, title, text, href }) => (
                        <article key={title} className="card-hover flex flex-col rounded-[1.75rem] border border-slate-100 bg-white p-6 shadow-card">
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon className="h-5 w-5" aria-hidden="true" /></span>
                            <h2 className="mt-4 text-lg font-bold">{title}</h2>
                            <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{text}</p>
                            <Link href={href} className="link-underline mt-4 inline-flex w-fit items-center gap-1 text-sm font-bold text-brand-700">
                                Open <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </article>
                    ))}
                </div>

                <div className="mt-16 grid items-center gap-10 lg:grid-cols-2">
                    <MediaImage src={IMAGES.cardPayment} alt="Paying with a card" className="aspect-[4/3] rounded-[2rem] shadow-lift" />
                    <div>
                        <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">Savings vs Current — at a glance</h2>
                        <div className="mt-7 overflow-hidden rounded-2xl border border-slate-100 shadow-card">
                            <table className="w-full text-left text-sm">
                                <thead>
                                <tr className="bg-ink text-white">
                                    <th className="px-4 py-3 font-semibold">Feature</th>
                                    <th className="px-4 py-3 font-semibold">Savings</th>
                                    <th className="px-4 py-3 font-semibold">Current</th>
                                </tr>
                                </thead>
                                <tbody>
                                {COMPARE.map((row) => (
                                    <tr key={row.label} className="border-t border-slate-100 transition hover:bg-brand-50/40">
                                        <td className="px-4 py-3 font-semibold text-ink">{row.label}</td>
                                        <td className="px-4 py-3 text-slate-600">{row.savings}</td>
                                        <td className="px-4 py-3 text-slate-600">{row.current}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        </div>
                        <p className="mt-4 flex items-start gap-2 text-sm text-slate-500">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" aria-hidden="true" />
                            Both account types do exactly the same things in this demo — the difference is how you use them.
                        </p>
                    </div>
                </div>
            </section>
        </PublicLayout>
    )
}