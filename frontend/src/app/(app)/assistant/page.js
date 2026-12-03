'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeftRight, Loader2, Send, Sparkles, Trash2 } from 'lucide-react'
import { useToast } from '@/context/ToastContext.jsx'
import {
    TRANSFER_DRAFT_KEY,
    assistantErrorMessage,
    clearAssistantHistory,
    readAssistantHistory,
    sendAssistantMessage,
    writeAssistantHistory,
} from '@/services/assistantService.js'
import { formatINR } from '@/utils/format'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Alert from '@/components/common/Alert.jsx'

const SUGGESTIONS = [
    "What's my balance?",
    'How much did I spend this month?',
    'Show my recent transactions',
    'Show my savings pots',
    'Send ₹500 to my Current account',
]

export default function AssistantPage() {
    const toast = useToast()
    const router = useRouter()
    const [messages, setMessages] = useState([])
    const [historyLoaded, setHistoryLoaded] = useState(false)
    const [input, setInput] = useState('')
    const [sending, setSending] = useState(false)
    const bottomRef = useRef(null)

    useEffect(() => {
        setMessages(readAssistantHistory())
        setHistoryLoaded(true)
    }, [])

    useEffect(() => {
        if (historyLoaded) writeAssistantHistory(messages)
    }, [messages, historyLoaded])

    useEffect(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'instant', block: 'end' })
    }, [messages, sending])

    const send = async (text) => {
        const message = (text ?? input).trim()
        if (!message || sending) return
        if (message.length > 500) {
            toast.error('Your message must be at most 500 characters.')
            return
        }
        setInput('')
        setMessages((prev) => [...prev, { role: 'user', text: message }])
        setSending(true)
        try {
            const res = await sendAssistantMessage(message)
            setMessages((prev) => [...prev, {
                role: 'assistant',
                text: res.reply,
                draft: res.draft || null,
                notice: res.notice || null,
                aiPowered: res.aiPowered,
            }])
        } catch (err) {
            toast.error(assistantErrorMessage(err))
        } finally {
            setSending(false)
        }
    }

    const reviewDraft = (index, draft) => {
        try {
            window.localStorage.setItem(TRANSFER_DRAFT_KEY, JSON.stringify(draft))
        } catch {
            toast.error('Could not save the draft. Try the Transfer page directly.')
            return
        }
        router.push('/transfer')
    }

    const dismissDraft = (index) => {
        setMessages((prev) => prev.map((m, i) => (i === index ? { ...m, draft: null } : m)))
    }

    const clearHistory = () => {
        if (!window.confirm('Clear this chat history? It is saved in this browser only.')) return
        clearAssistantHistory()
        setMessages([])
    }

    return (
        <div className="mx-auto max-w-2xl animate-fade-up space-y-6">
            <div className="flex items-start gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
                    <Sparkles className="h-6 w-6" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                    <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">AI Assistant</h1>
                    <p className="mt-1 text-slate-600">
                        Ask about your money — balances, spending, pots, schedules. Answers come from your real
                        account data, never invented.
                    </p>
                </div>
                {messages.length > 0 && (
                    <button
                        type="button"
                        onClick={clearHistory}
                        aria-label="Clear chat history"
                        className="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold text-slate-500 transition hover:bg-slate-100 hover:text-red-600"
                    >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                        Clear
                    </button>
                )}
            </div>

            <Alert type="info">
                The assistant reads your accounts, transactions, pots and schedules to answer. It never sends
                money — when you ask for a transfer it only prepares a draft for you to review. Chat history is
                saved in this browser only.
            </Alert>

            <Card className="p-4 sm:p-6">
                {messages.length === 0 && !sending ? (
                    <div className="py-2">
                        <p className="text-sm font-bold text-ink">Try asking:</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {SUGGESTIONS.map((s) => (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => send(s)}
                                    className="rounded-full bg-mist px-3.5 py-2 text-xs font-bold text-ink transition hover:bg-brand-50 hover:text-brand-700"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div className="space-y-4" role="log" aria-label="Chat with the assistant" aria-live="polite">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'flex-row-reverse' : ''}`}>
                                <span
                                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                                        m.role === 'user' ? 'bg-ink text-white' : 'bg-brand-50 text-brand-600'
                                    }`}
                                    aria-hidden="true"
                                >
                                    {m.role === 'user' ? (
                                        <span className="text-xs font-bold">You</span>
                                    ) : (
                                        <Sparkles className="h-4 w-4" />
                                    )}
                                </span>
                                <div className={`max-w-[85%] space-y-2 ${m.role === 'user' ? 'text-right' : ''}`}>
                                    <div
                                        className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-[15px] leading-relaxed ${
                                            m.role === 'user'
                                                ? 'inline-block bg-ink text-left text-white'
                                                : 'bg-mist text-left text-ink'
                                        }`}
                                    >
                                        {m.text}
                                    </div>
                                    {m.role === 'assistant' && m.notice && (
                                        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-left text-xs font-semibold text-amber-800">
                                            {m.notice}
                                        </p>
                                    )}
                                    {m.role === 'assistant' && m.draft && (
                                        <div className="rounded-2xl border border-brand-100 bg-white p-4 text-left shadow-card">
                                            <p className="text-xs font-bold uppercase tracking-wide text-brand-700">
                                                Transfer draft — not sent yet
                                            </p>
                                            <p className="mt-2 text-sm font-bold text-ink">
                                                {formatINR(m.draft.amount)} to {m.draft.toName}
                                            </p>
                                            <p className="mt-0.5 text-xs text-slate-500">
                                                {m.draft.toAccountNumber}
                                                {m.draft.description ? ` · ${m.draft.description}` : ''}
                                            </p>
                                            <div className="mt-3 flex flex-wrap gap-2">
                                                <Button size="sm" onClick={() => reviewDraft(i, m.draft)}>
                                                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                                                    Review on Transfer page
                                                </Button>
                                                <Button size="sm" variant="secondary" onClick={() => dismissDraft(i)}>
                                                    Dismiss
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                    {m.role === 'assistant' && (
                                        <p className="text-left text-[11px] text-slate-400">
                                            {m.aiPowered ? 'Answered by AI' : 'Answered from your account data'}
                                        </p>
                                    )}
                                </div>
                            </div>
                        ))}
                        {sending && (
                            <div className="flex gap-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-600" aria-hidden="true">
                                    <Sparkles className="h-4 w-4" />
                                </span>
                                <div className="flex items-center gap-2 rounded-2xl bg-mist px-4 py-3 text-sm text-slate-500">
                                    <Loader2 className="h-4 w-4 animate-spin text-brand-600" aria-hidden="true" />
                                    Thinking…
                                </div>
                            </div>
                        )}
                        <div ref={bottomRef} />
                    </div>
                )}
            </Card>

            <div className="flex gap-2">
                <input
                    type="text"
                    value={input}
                    maxLength={500}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') send()
                    }}
                    placeholder="Ask about your balance, spending, pots…"
                    aria-label="Message the assistant"
                    disabled={sending}
                    className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-[15px] focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-slate-50"
                />
                <Button onClick={() => send()} loading={sending} disabled={!input.trim()} aria-label="Send message">
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Send
                </Button>
            </div>
            <p className="text-center text-xs text-slate-400">
                The assistant can make mistakes — check important numbers on the relevant page. History is saved in this browser only.
            </p>
        </div>
    )
}
