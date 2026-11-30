'use client'

export default function Card({ children, className = '', hover = false }) {
    return (
        <div className={`rounded-2xl border border-slate-100 bg-white shadow-card ${hover ? 'card-hover' : ''} ${className}`}>
            {children}
        </div>
    )
}