import Link from 'next/link'
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, CreditCard, ReceiptText } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import MediaImage from '@/components/common/MediaImage.jsx'
import { IMAGES } from '@/lib/site.js'

const SERVICES = [
    { Icon: CreditCard, title: 'Accounts', text: 'Open Savings or Current accounts in seconds. A 12-digit account number is generated for you; your balance starts at zero.', href: '/accounts', cta: 'Open an account', image: IMAGES.cardPayment, alt: 'Paying with a card' },
    { Icon: ArrowDownLeft, title: 'Deposit & withdraw', text: 'Add money or take it out from any account detail page. Every movement is validated — withdrawals above your balance are refused by the bank.', href: '/accounts', cta: 'Go to my accounts', image: IMAGES.money, alt: 'Cash and money management' },
    { Icon: ArrowLeftRight, title: 'Send money', text: 'Transfer between SpringBank accounts using the destination account ID. Each transfer is protected against accidental double-submission.', href: '/transfer', cta: 'Send money', image: IMAGES.phoneBanking, alt: 'Sending money from a phone' },
    { Icon: ReceiptText, title: 'Transaction history', text: 'Your full history, newest first — filter by type and date, page through it, and see the balance after every single movement.', href: '/transactions', cta: 'View transactions', image: IMAGES.savings, alt: 'Tracking savings over time' },
]

export default function ServicesPage() {
    return (
        <PublicLayout>
            <section className="bg-lime-accent">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pt-20 lg:px-8">
                    <h1 className="display-headline max-w-4xl text-ink">Services that actually work</h1>
                    <p className="mt-6 max-w-2xl text-lg font-medium leading-relaxed text-ink/80">
                        Every service below is backed by a real Spring Boot API. Nothing here is a mock-up —
                        sign in and use it.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-7xl space-y-16 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                {SERVICES.map(({ Icon, title, text, href, cta, image, alt }, i) => (
                    <article key={title} className="grid items-center gap-10 lg:grid-cols-2">
                        <div className={i % 2 === 1 ? 'lg:order-2' : ''}>
                            <MediaImage src={image} alt={alt} className="aspect-[4/3] rounded-[2rem] shadow-lift" />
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
        </PublicLayout>
    )
}