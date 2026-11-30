'use client'

import { useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { HERO_VIDEO_SRC, IMAGES } from '@/lib/site.js'
import MediaImage from './MediaImage.jsx'

// Large rounded video section. While HERO_VIDEO_SRC is empty
// (see src/lib/site.js) this renders the poster image with a clearly
// labelled placeholder — it never pretends a video is playing. Once a
// real mp4 is added, the video autoplays muted and loops, with a
// working play/pause button.
export default function VideoHero({ src = HERO_VIDEO_SRC, poster = IMAGES.heroPayment, label = 'SpringBank — banking, made clear' }) {
    const videoRef = useRef(null)
    const [playing, setPlaying] = useState(true)

    if (!src) {
        return (
            <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lift">
                <MediaImage src={poster} alt={label} className="aspect-video w-full" />
                <div className="absolute inset-0 bg-ink/25" aria-hidden="true" />
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-5 sm:p-8">
                    <div className="rounded-2xl bg-white p-4 shadow-lift sm:p-5">
                        <p className="text-sm font-bold text-ink">Total balance</p>
                        <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Your real balance, live</p>
                        <p className="mt-1 text-xs text-slate-500">Sign in to see your accounts and transactions.</p>
                    </div>
                    <span className="hidden shrink-0 rounded-full bg-ink/80 px-4 py-2 text-xs font-bold text-white backdrop-blur sm:block">
                        Video placeholder — add public/videos/hero.mp4
                    </span>
                </div>
            </div>
        )
    }

    const toggle = () => {
        const video = videoRef.current
        if (!video) return
        if (video.paused) {
            video.play()
            setPlaying(true)
        } else {
            video.pause()
            setPlaying(false)
        }
    }

    return (
        <div className="relative overflow-hidden rounded-3xl border border-white/10 shadow-lift">
            <video
                ref={videoRef}
                src={src}
                poster={poster}
                autoPlay
                muted
                loop
                playsInline
                className="aspect-video w-full object-cover"
                aria-label={label}
            />
            <button
                type="button"
                onClick={toggle}
                aria-label={playing ? 'Pause video' : 'Play video'}
                className="btn-press absolute right-4 top-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-ink shadow-lift transition hover:bg-slate-100"
            >
                {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
            </button>
            <div className="absolute inset-x-0 bottom-0 flex items-end p-5 sm:p-8">
                <div className="rounded-2xl bg-white p-4 shadow-lift sm:p-5">
                    <p className="text-sm font-bold text-ink">Total balance</p>
                    <p className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Your real balance, live</p>
                    <p className="mt-1 text-xs text-slate-500">Sign in to see your accounts and transactions.</p>
                </div>
            </div>
        </div>
    )
}