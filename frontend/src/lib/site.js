// Single place for public-site content. Change a value here and every
// public page updates. No backend data lives here — only what the
// 40-endpoint Spring Boot backend actually supports.

// Video: leave empty until you add your own file at
// public/videos/hero.mp4 — then set this to '/videos/hero.mp4'.
// Never point this at a Wise video or any video you do not own/have a
// licence for. While empty, VideoHero shows a clearly labelled placeholder.
export const HERO_VIDEO_SRC = ''

export const SUPPORT_EMAIL = 'ankitpasvan208@gmail.com'

// Only backend-supported, meaningful public pages. No Products/Pricing
// pages: the backend has no product catalogue and charges no fees,
// so those pages would be invented content.
export const NAV_LINKS = [
    { href: '/', label: 'Home' },
    { href: '/about', label: 'About' },
    { href: '/services', label: 'Services' },
    { href: '/contact', label: 'Contact' },
]

// Unsplash photos (free to use). If any of them fails to load,
// MediaImage swaps in a designed fallback panel instead of a broken box.
export const IMAGES = {
    heroPayment: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?q=80&w=1800&auto=format&fit=crop',
    buildings: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?q=80&w=1600&auto=format&fit=crop',
    savings: 'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?q=80&w=1600&auto=format&fit=crop',
    cardPayment: 'https://images.unsplash.com/photo-1556740738-b6a63e27c4df?q=80&w=1600&auto=format&fit=crop',
    money: 'https://images.unsplash.com/photo-1526304640581-d334cdbbf45e?q=80&w=1600&auto=format&fit=crop',
    phoneBanking: 'https://images.unsplash.com/photo-1563986768609-322da13575f3?q=80&w=1600&auto=format&fit=crop',
}

// Real counts from the repo — not marketing claims.
export const PUBLIC_STATS = [
    { value: '40', label: 'API endpoints', text: 'Auth, accounts, deposits, withdrawals, transfers, scheduled transfers, beneficiaries, savings pots, FX rates, statements, audit logs and the AI assistant — all live on the Spring Boot backend.' },
    { value: '14', label: 'Controllers', text: 'Auth, Account, Transaction, Transfer, TransactionHistory, User, Beneficiary, SavingsPot, ExchangeRate, Health, Statement, AuditLog, ScheduledTransfer and Assistant — one job each, cleanly layered.' },
    { value: '1 hr', label: 'JWT session', text: 'Every request is authenticated. Your token expires after one hour and you sign in again.' },
]

export const STEPS = [
    { n: '1', title: 'Register in minutes', text: 'Name, email and a strong password. No paperwork, no waiting room.' },
    { n: '2', title: 'Open a bank account', text: 'Choose Savings or Current. Your 12-digit account number is issued instantly.' },
    { n: '3', title: 'Deposit and start using it', text: 'Add money, withdraw, send it on, and track every transaction from your dashboard.' },
]