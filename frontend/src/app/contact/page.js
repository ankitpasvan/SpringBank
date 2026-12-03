'use client'

import { useState } from 'react'
import { Mail, Send } from 'lucide-react'
import PublicLayout from '@/components/layout/PublicLayout.jsx'
import MediaImage from '@/components/common/MediaImage.jsx'
import { IMAGES } from '@/lib/site.js'

const SUPPORT_EMAIL = 'ankitpasvan208@gmail.com'

// SpringBank has no contact backend endpoint, so this form does not
// pretend to submit to a server: it opens the visitor's own email app
// with a pre-filled message to the support address.
export default function ContactPage() {
    const [form, setForm] = useState({ name: '', email: '', message: '' })
    const [error, setError] = useState('')

    const submit = (e) => {
        e.preventDefault()
        if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
            setError('Please fill in your name, email and message.')
            return
        }
        if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) {
            setError('Please enter a valid email address.')
            return
        }
        setError('')
        const subject = encodeURIComponent(`SpringBank contact — ${form.name.trim()}`)
        const body = encodeURIComponent(`${form.message.trim()}\n\n— ${form.name.trim()} (${form.email.trim()})`)
        window.location.href = `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`
    }

    return (
        <PublicLayout>
            <section className="bg-ink text-white">
                <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-24 sm:px-6 sm:pt-28 lg:grid-cols-2 lg:px-8">
                    <div>
                        <h1 className="display-headline max-w-4xl">Contact SpringBank</h1>
                        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/70">
                            Questions about SpringBank, or a problem to report? Send a message and it will reach
                            the developer directly.
                        </p>
                    </div>
                    <div className="relative">
                        <MediaImage src={IMAGES.phoneBanking} alt="Banking from your phone" className="rounded-3xl border border-white/10 shadow-lift" imgClassName="aspect-[4/3] w-full object-cover" />
                        <span className="absolute bottom-3 left-3 rounded-full bg-ink/70 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur">ankitpasvan208@gmail.com</span>
                    </div>
                </div>
            </section>

            <section className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-2 lg:px-8">
                <div>
                    <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">Get in touch</h2>
                    <p className="mt-4 max-w-md text-lg leading-relaxed text-slate-600">
                        This form opens your email app with a pre-filled message. There is no contact
                        backend in this demonstration, so nothing is sent to a server — your email goes directly
                        to the support address.
                    </p>
                    <a href={`mailto:${SUPPORT_EMAIL}`} className="card-hover mt-7 flex items-center gap-4 rounded-3xl border border-slate-100 bg-white p-6 shadow-card">
                        <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Mail className="h-6 w-6" aria-hidden="true" /></span>
                        <span>
                            <span className="block text-sm font-semibold text-slate-500">Email us directly</span>
                            <span className="block font-bold text-ink">{SUPPORT_EMAIL}</span>
                        </span>
                    </a>
                    <div className="mt-6 rounded-3xl bg-ink p-6 text-white">
                        <p className="text-lg font-bold">Before you write</p>
                        <p className="mt-2 text-sm leading-relaxed text-white/70">For account problems, include the email you registered with. Never include your password or token — support will never ask for them.</p>
                    </div>
                </div>

                <form onSubmit={submit} noValidate className="h-fit rounded-3xl border border-slate-100 bg-white p-6 shadow-card sm:p-8">
                    <label className="block text-sm font-semibold">Your name
                        <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} maxLength={100} placeholder="Enter your full name" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                    </label>
                    <label className="mt-4 block text-sm font-semibold">Email
                        <input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} maxLength={100} placeholder="you@example.com" className="mt-1.5 w-full rounded-xl border border-slate-300 px-4 py-2.5 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                    </label>
                    <label className="mt-4 block text-sm font-semibold">Message
                        <textarea value={form.message} onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))} rows={5} maxLength={1000} placeholder="How can we help?" className="mt-1.5 w-full resize-y rounded-xl border border-slate-300 px-4 py-2.5 outline-none transition focus:border-brand-600 focus:ring-2 focus:ring-brand-600/20" />
                    </label>
                    {error && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>}
                    <button type="submit" className="btn-press mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-6 py-3.5 font-bold text-ink transition hover:bg-accentDark hover:text-white">
                        <Send className="h-4 w-4" aria-hidden="true" /> Send via email
                    </button>
                </form>
            </section>
        </PublicLayout>
    )
}