import api, { getErrorMessage } from '@/lib/api'

// POST /api/assistant/chat { message } (max 500 chars)
// -> AssistantResponse { reply, toolsUsed, draft, aiPowered, notice }
// draft (only when the assistant prepared a transfer): { toAccountId,
// toAccountNumber (masked), toName, amount, description }. The draft moves
// no money - the Transfer page prefills from it and the user confirms there.
export async function sendAssistantMessage(message) {
    const { data } = await api.post('/assistant/chat', { message })
    return data
}

export function assistantErrorMessage(err) {
    return getErrorMessage(err)
}

export const ASSISTANT_HISTORY_KEY = 'springbank_assistant_history'
export const TRANSFER_DRAFT_KEY = 'springbank_transfer_draft'
const MAX_HISTORY_MESSAGES = 50

// Chat history lives in this browser only (same honest pattern as budgets
// and splits). Each message keeps its role, text, and - for assistant
// messages - the draft, notice and aiPowered flag.
export function readAssistantHistory() {
    try {
        const raw = window.localStorage.getItem(ASSISTANT_HISTORY_KEY)
        if (!raw) return []
        const parsed = JSON.parse(raw)
        if (!Array.isArray(parsed)) return []
        return parsed
            .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string')
            .slice(-MAX_HISTORY_MESSAGES)
    } catch {
        return []
    }
}

export function writeAssistantHistory(messages) {
    try {
        window.localStorage.setItem(
            ASSISTANT_HISTORY_KEY,
            JSON.stringify(messages.slice(-MAX_HISTORY_MESSAGES)))
    } catch {
        // Storage full or unavailable - history is a convenience, not the chat.
    }
}

export function clearAssistantHistory() {
    try {
        window.localStorage.removeItem(ASSISTANT_HISTORY_KEY)
    } catch {
        // Ignore.
    }
}
