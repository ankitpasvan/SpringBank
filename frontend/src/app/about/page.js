import Link from 'next/link'
import { ArrowUpRight, CheckCircle2 } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import MediaImage from '@/components/common/MediaImage.jsx'
import { IMAGES } from '@/lib/site.js'

const VALUES = [
    { title: 'Clarity first', text: 'Every transaction shows the balance after it. No hidden numbers, no guessing where your money went.' },
    { title: 'Safety by design', text: 'Atomic transfers, pessimistic locking, idempotency keys and ownership checks — the backend refuses anything unsafe.' },
    { title: 'Honest scope', text: 'SpringBank offers only what its backend provides. No cards, no loans, no international transfers, no features presented as available when they are not.' },
]

export default function AboutPage() {
    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:grid-cols-2 lg:px-8">
                    <div>
                        <h1 className="display-headline max-w-4xl">A digital banking application, built on Spring Boot</h1>
                        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                            SpringBank provides accounts, deposits, withdrawals, transfers and transaction history
                            through a Spring Boot API and a Next.js frontend. It is a demonstration application:
                            it is not a licensed bank, and it holds no real money.
                        </p>
                    </div>
                    <div className="relative">
                        <MediaImage src={IMAGES.buildings} alt="Modern glass office buildings" className="rounded-3xl border border-white/10 shadow-lift" imgClassName="aspect-[4/3] w-full object-cover" />
                        <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">Java 21 · Spring Boot 4.1.1</span>
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid items-center gap-10 lg:grid-cols-2">
                    <div>
                        <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">What SpringBank is — and what it is not</h2>
                        <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
                            It is a working demonstration of secure banking APIs. You can register, open accounts,
                            deposit, withdraw, transfer and review your history. It is not a licensed bank, it holds
                            no real money, and it cannot move money internationally.
                        </p>
                        <ul className="mt-6 space-y-3">
                            {['Java 21 + Spring Boot 4.1.1 + PostgreSQL', 'Next.js 15 + React 19 + Tailwind CSS', 'JWT authentication, BCrypt passwords, Swagger API documentation'].map((t) => (
                                <li key={t} className="flex items-center gap-2.5 font-semibold text-ink">
                                    <CheckCircle2 className="h-5 w-5 shrink-0 text-brand-600" aria-hidden="true" />{t}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className="overflow-hidden rounded-3xl shadow-lift">
                        <img src="https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=1600&auto=format&fit=crop" alt="Saving money, clearly organised" loading="lazy" className="aspect-[4/3] w-full object-cover" />
                    </div>
                </div>
            </section>

            <section className="bg-brand-700 py-16 text-white sm:py-20">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">How SpringBank is built</h2>
                    <div className="mt-10 grid gap-5 md:grid-cols-3">
                        {VALUES.map(({ title, text }) => (
                            <article key={title} className="rounded-3xl bg-white/10 p-7 transition hover:bg-white/15">
                                <h3 className="text-xl font-bold text-accent">{title}</h3>
                                <p className="mt-3 text-sm leading-relaxed text-white/75">{text}</p>
                            </article>
                        ))}
                    </div>
                    <p className="mt-10 text-sm text-white/60">Built by Ankit Pasvan — Full Stack Developer, Java & Spring Boot.</p>
                    <Link href="/services" className="btn-press mt-7 inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift">
                        See what you can do <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                </div>
            </section>
        </PublicLayout>
    )
}