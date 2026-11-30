'use client'

import { useState } from 'react'
import { ImageOff } from 'lucide-react'

// Large image with a designed fallback: if the photo fails to load,
// show a branded panel instead of a broken image box.
export default function MediaImage({ src, alt, className = '', imgClassName = 'h-full w-full object-cover' }) {
    const [failed, setFailed] = useState(false)

    if (!src || failed) {
        return (
            <div className={`flex flex-col items-center justify-center gap-3 bg-ink p-8 text-center text-white ${className}`} role="img" aria-label={alt}>
                <ImageOff className="h-8 w-8 text-lime-accent" aria-hidden="true" />
                <p className="max-w-xs text-sm font-semibold leading-relaxed">{alt}</p>
                <p className="text-xs text-white/60">Replace this image in src/lib/site.js</p>
            </div>
        )
    }

    return (
        <div className={`overflow-hidden ${className}`}>
            <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={imgClassName} />
        </div>
    )
}