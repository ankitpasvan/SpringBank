import Link from 'next/link'
import { ArrowUpRight, CheckCircle2 } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'

const VALUES = [
    { title: 'Clarity first', text: 'Every transaction shows the balance after it. No hidden numbers, no guessing where your money went.' },
    { title: 'Safety by design', text: 'Atomic transfers, pessimistic locking, idempotency keys and ownership checks — the backend refuses anything unsafe.' },
    { title: 'Honest scope', text: 'SpringBank does only what its backend supports. No fake cards, no fake international transfers, no pretend features.' },
]

export default function AboutPage() {
    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto max-w-7xl px-4 pb-14 pt-16 sm:px-6 sm:pt-20 lg:px-8">
                    <h1 className="display-headline max-w-4xl">Banking, built clearly — by a developer, for real use</h1>
                    <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                        SpringBank is a full-stack banking application: a Spring Boot backend with PostgreSQL,
                        and a Next.js frontend. It was built to demonstrate secure API design, transaction
                        safety and honest engineering — not to look like a bank it is not.
                    </p>
                </div>
            </section>

            <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
                <div className="grid items-center gap-10 lg:grid-cols-2">
                    <div>
                        <h2 className="text-4xl font-extrabold leading-[1.05] tracking-tight sm:text-5xl">What SpringBank is — and what it is not</h2>
                        <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-600">
                            It is a working demo bank. You can register, open accounts, deposit, withdraw,
                            transfer and see your history. It is not a licensed bank, it holds no real money,
                            and it cannot move money internationally.
                        </p>
                        <ul className="mt-6 space-y-3">
                            {['Java 21 + Spring Boot 4.1.1 + PostgreSQL', 'Next.js 15 + React 19 + Tailwind CSS', 'JWT auth, BCrypt passwords, Swagger docs'].map((t) => (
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
                    <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">What we believe</h2>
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