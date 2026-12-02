import {
    ArrowLeftRight,
    Car,
    Clapperboard,
    HeartPulse,
    PiggyBank,
    Receipt,
    ShoppingBag,
    Tag,
    TrendingUp,
    UtensilsCrossed,
} from 'lucide-react'

// Rule-based categorization: a transaction's category comes from its
// description (keyword match, in the order below), with the type as the
// fallback. There is no stored category and no ML — the rules are the
// whole engine, so every assignment is explainable and a description
// change re-categorizes the transaction automatically.
export const CATEGORIES = [
    {
        // Pot movements are identified by their description prefix, not by
        // keywords: "Pot deposit: Holiday fund" must never fall through to
        // Income or Other. First in the list so the prefix check below wins.
        id: 'pots', label: 'Savings Pots', Icon: PiggyBank, color: '#0F766E', soft: '#E6F7F4', keywords: [],
    },
    {
        id: 'food', label: 'Food & Dining', Icon: UtensilsCrossed, color: '#E8590C', soft: '#FFF1E6',
        keywords: ['restaurant', 'cafe', 'coffee', 'pizza', 'burger', 'food', 'grocer', 'supermarket', 'zomato', 'swiggy', 'dinner', 'lunch', 'breakfast', 'bakery', 'chai', 'biryani', 'snack'],
    },
    {
        id: 'transport', label: 'Transport', Icon: Car, color: '#1971C2', soft: '#E7F2FB',
        keywords: ['uber', 'ola', 'petrol', 'diesel', 'metro', 'bus', 'train', 'flight', 'taxi', 'parking', 'fuel', 'toll', 'cab'],
    },
    {
        id: 'bills', label: 'Bills & Utilities', Icon: Receipt, color: '#862E9C', soft: '#F6E9FB',
        keywords: ['electricity', 'water bill', 'internet', 'broadband', 'recharge', 'rent', 'gas bill', 'phone bill', 'utility', 'dth'],
    },
    {
        id: 'entertainment', label: 'Entertainment', Icon: Clapperboard, color: '#C2255C', soft: '#FBE9F0',
        keywords: ['movie', 'cinema', 'netflix', 'spotify', 'prime video', 'game', 'concert', 'ticket', 'streaming'],
    },
    {
        id: 'health', label: 'Health', Icon: HeartPulse, color: '#2B8A3E', soft: '#E9F7EE',
        keywords: ['pharmacy', 'hospital', 'doctor', 'medicine', 'medical', 'gym', 'fitness', 'clinic', 'chemist'],
    },
    {
        id: 'shopping', label: 'Shopping', Icon: ShoppingBag, color: '#F08C00', soft: '#FEF3E2',
        keywords: ['amazon', 'flipkart', 'shopping', 'clothes', 'shoes', 'mall', 'book', 'electronics', 'mobile', 'fashion', 'myntra'],
    },
    {
        id: 'transfers', label: 'Transfers', Icon: ArrowLeftRight, color: '#0A1F33', soft: '#E8EEF2',
        keywords: ['transfer', 'sent to', 'upi'],
    },
    {
        id: 'income', label: 'Income', Icon: TrendingUp, color: '#009E68', soft: '#E8FAF3',
        keywords: ['salary', 'freelance', 'refund', 'gift', 'interest', 'bonus', 'payout', 'advance'],
    },
    { id: 'other', label: 'Other', Icon: Tag, color: '#64748B', soft: '#F1F5F9', keywords: [] },
]

export function categorizeTransaction(tx) {
    const desc = (tx?.description || '').toLowerCase()
    // Pot movements are moves between the account and a pot — never spending
    // or income — so they are caught by prefix before any keyword can claim
    // them ("Holiday fund" must not become Food & Dining).
    if (desc.startsWith('pot deposit:') || desc.startsWith('pot withdrawal:')) {
        return CATEGORIES.find((c) => c.id === 'pots')
    }
    for (const cat of CATEGORIES) {
        if (cat.keywords.some((k) => desc.includes(k))) return cat
    }
    // No keyword matched: fall back to the transaction type.
    if (tx?.type === 'DEPOSIT') return CATEGORIES.find((c) => c.id === 'income')
    if (tx?.type === 'TRANSFER_IN') return CATEGORIES.find((c) => c.id === 'transfers')
    return CATEGORIES.find((c) => c.id === 'other')
}

export function categoryById(id) {
    return CATEGORIES.find((c) => c.id === id) || CATEGORIES.find((c) => c.id === 'other')
}
