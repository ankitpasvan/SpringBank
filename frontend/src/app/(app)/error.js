'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function AppError({ error, reset }) {
    useEffect(() => {
        console.error(error)
    }, [error])

    return (
        <div className="mx-auto max-w-xl rounded-3xl bg-white p-8 text-center shadow-card sm:p-10">
            <p className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl font-extrabold text-ink">!</p>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight">Something went wrong here</h1>
            <p className="mt-2 text-slate-600">
                This section hit an unexpected error. Your session is still active — try again, or go back to your dashboard.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
                <button
                    type="button"
                    onClick={() => reset()}
                    className="btn-press rounded-full bg-accent px-6 py-3 font-bold text-ink transition hover:bg-accentDark hover:text-white"
                >
                    Try again
                </button>
                <Link
                    href="/dashboard"
                    className="btn-press rounded-full bg-ink px-6 py-3 font-semibold text-white transition hover:bg-slate-800"
                >
                    Back to dashboard
                </Link>
            </div>
        </div>
    )
}