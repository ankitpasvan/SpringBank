'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Landmark, Menu, X } from 'lucide-react'
import Toast from '../common/Toast.jsx'

const NAV_LINKS = [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About' },
    { href: '/services', label: 'Services' },
    { href: '/contact', label: 'Contact' },
]

export function Logo({ dark = false }) {
    return (
        <Link href="/" className="group flex items-center gap-2" aria-label="SpringBank home">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white transition group-hover:scale-105 group-hover:bg-brand-700">
                <Landmark className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className={`text-xl font-extrabold tracking-tight ${dark ? 'text-white' : 'text-ink'}`}>
                Spring<span className="text-brand-500">Bank</span>
            </span>
        </Link>
    )
}

export default function PublicLayout({ children }) {
    const [open, setOpen] = useState(false)
    const pathname = usePathname()

    return (
        <div className="flex min-h-screen flex-col bg-white">
            <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <Logo />
                    <nav className="hidden items-center gap-1 lg:flex" aria-label="Public">
                        {NAV_LINKS.map((l) => {
                            const active = pathname === l.href
                            return (
                                <Link
                                    key={l.href}
                                    href={l.href}
                                    aria-current={active ? 'page' : undefined}
                                    className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                                        active ? 'bg-ink text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-ink'
                                    }`}
                                >
                                    {l.label}
                                </Link>
                            )
                        })}
                        <Link href="/login" className="btn-press ml-2 rounded-full px-4 py-2 text-sm font-semibold text-ink transition hover:bg-slate-100">Log in</Link>
                        <Link href="/register" className="btn-press rounded-full bg-accent px-4 py-2 text-sm font-bold text-ink transition hover:bg-accentDark hover:text-white hover:shadow-lift sm:px-5">Create account</Link>
                    </nav>
                    <button type="button" onClick={() => setOpen(!open)} className="rounded-full p-2 text-slate-600 hover:bg-slate-100 lg:hidden" aria-label="Toggle menu" aria-expanded={open}>
                        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
                    </button>
                </div>
                {open && (
                    <nav className="animate-fade-up border-t border-slate-100 px-4 py-3 lg:hidden" aria-label="Mobile">
                        <div className="flex flex-col gap-1">
                            {NAV_LINKS.map((l) => (
                                <Link key={l.href} href={l.href} onClick={() => setOpen(false)} aria-current={pathname === l.href ? 'page' : undefined} className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition ${pathname === l.href ? 'bg-ink text-white' : 'text-ink hover:bg-slate-100'}`}>{l.label}</Link>
                            ))}
                            <Link href="/login" onClick={() => setOpen(false)} className="rounded-xl px-3 py-2.5 text-sm font-semibold text-ink hover:bg-slate-100">Log in</Link>
                            <Link href="/register" onClick={() => setOpen(false)} className="mt-1 rounded-full bg-accent px-4 py-2.5 text-center text-sm font-bold text-ink">Create account</Link>
                        </div>
                    </nav>
                )}
            </header>
            <main className="flex-1">{children}</main>
            <footer className="bg-ink text-white">
                <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
                    <div>
                        <Logo dark />
                        <p className="mt-4 max-w-xs text-sm leading-relaxed text-white/60">Manage your accounts, move money and track every transaction through one secure digital experience.</p>
                    </div>
                    <div>
                        <h3 className="text-sm font-bold uppercase tracking-wide text-accent">Pages</h3>
                        <ul className="mt-4 space-y-2.5 text-sm text-white/70">
                            {NAV_LINKS.map((l) => (
                                <li key={l.href}><Link href={l.href} className="transition hover:text-white">{l.label}</Link></li>
                            ))}
                        </ul>
                    </div>
                    <div>
                        <h3 className="text-sm font-bold uppercase tracking-wide text-accent">Account</h3>
                        <ul className="mt-4 space-y-2.5 text-sm text-white/70">
                            <li><Link href="/login" className="transition hover:text-white">Log in</Link></li>
                            <li><Link href="/register" className="transition hover:text-white">Create account</Link></li>
                            <li><Link href="/dashboard" className="transition hover:text-white">Dashboard</Link></li>
                            <li><Link href="/transfer" className="transition hover:text-white">Transfer money</Link></li>
                        </ul>
                    </div>
                    <div>
                        <h3 className="text-sm font-bold uppercase tracking-wide text-accent">Built on</h3>
                        <p className="mt-4 text-sm leading-relaxed text-white/60">Java 21 · Spring Boot 4.1.1 · PostgreSQL · Next.js 15 · JWT authentication with 1-hour sessions.</p>
                    </div>
                </div>
                <div className="border-t border-white/10 px-4 py-5 sm:px-6 lg:px-8">
                    <p className="mx-auto max-w-7xl text-xs leading-relaxed text-white/40">
                        SpringBank is a demo banking application. It is not a licensed bank, holds no real money,
                        and offers no cards, loans, investments or international payments. Banking services on this
                        site are provided by the SpringBank Spring Boot API, and only the features the backend
                        supports are listed here.
                    </p>
                    <p className="mx-auto mt-2 max-w-7xl text-xs text-white/40">© {new Date().getFullYear()} SpringBank.</p>
                </div>
            </footer>
            <Toast />
        </div>
    )
}
