// Route-level loading UI for the logged-in area: shown instantly while
// a dashboard/accounts/transactions page is loading its data.
export default function AppLoading() {
    return (
        <div className="animate-pulse space-y-6" aria-label="Loading">
            <div className="h-28 rounded-3xl bg-slate-200" />
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="h-28 rounded-2xl bg-slate-200" />
                <div className="h-28 rounded-2xl bg-slate-200" />
                <div className="h-28 rounded-2xl bg-slate-200" />
            </div>
            <div className="h-64 rounded-2xl bg-slate-200" />
        </div>
    )
}