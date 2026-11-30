'use client'

export default function GlobalError({ error, reset }) {
    return (
        <html lang="en">
        <body>
        <div
            style={{
                minHeight: '100vh',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#0f2a43',
                color: '#fff',
                fontFamily: 'system-ui, sans-serif',
                textAlign: 'center',
                padding: '1rem',
            }}
        >
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800 }}>Something went wrong</h1>
            <p style={{ color: 'rgba(255,255,255,0.7)', maxWidth: '24rem', marginTop: '0.5rem' }}>
                SpringBank could not load this page. Please try again.
            </p>
            <button
                type="button"
                onClick={() => reset()}
                style={{
                    marginTop: '1.5rem',
                    borderRadius: '9999px',
                    background: '#f59e0b',
                    color: '#0f2a43',
                    fontWeight: 700,
                    padding: '0.75rem 1.5rem',
                    border: 'none',
                    cursor: 'pointer',
                }}
            >
                Try again
            </button>
        </div>
        </body>
        </html>
    )
}