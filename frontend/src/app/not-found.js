import Link from 'next/link'

export default function NotFound() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-ink px-4 text-center text-white">
            <p className="text-7xl font-extrabold tracking-tight text-accent">404</p>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight">Page not found</h1>
            <p className="mt-2 max-w-sm text-white/70">
                The page you are looking for does not exist or has moved.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
                <Link
                    href="/"
                    className="btn-press inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 font-bold text-ink transition hover:bg-accentDark hover:text-white"
                >
                    Back to home
                </Link>
                <Link
                    href="/dashboard"
                    className="btn-press inline-flex items-center gap-2 rounded-full border border-white/30 px-6 py-3 font-semibold text-white transition hover:bg-white/10"
                >
                    Go to dashboard
                </Link>
            </div>
        </div>
    )
}