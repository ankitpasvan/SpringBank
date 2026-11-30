'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function RootError({ error, reset }) {
    useEffect(() => {
        // Keep the real error in the browser console for debugging.
        console.error(error)
    }, [error])

    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-4 text-center text-white">
            <p className="text-6xl font-extrabold tracking-tight text-accent">!</p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Something went wrong</h1>
            <p className="mt-2 max-w-sm text-white/70">
                This page hit an unexpected error. Your accounts and data are safe — try loading it again.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <button
                    type="button"
                    onClick={() => reset()}
                    className="btn-press rounded-full bg-accent px-6 py-3 font-bold text-ink transition hover:bg-accentDark hover:text-white"
                >
                    Try again
                </button>
                <Link
                    href="/"
                    className="btn-press rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
                >
                    Back to home
                </Link>
            </div>
        </div>
    )
}