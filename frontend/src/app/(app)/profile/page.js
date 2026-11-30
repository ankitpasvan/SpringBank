'use client'

import { useState } from 'react'
import { Info, ShieldCheck, User } from 'lucide-react'
import { useAuth } from '@/context/AuthContext.jsx'
import { useToast } from '@/context/ToastContext.jsx'
import { getErrorMessage } from '@/lib/api'
import { formatDateTime } from '@/utils/format'
import { validateName } from '@/utils/validation'
import Card from '@/components/common/Card.jsx'
import Button from '@/components/common/Button.jsx'
import Input from '@/components/common/Input.jsx'
import Alert from '@/components/common/Alert.jsx'

export default function ProfilePage() {
    const { user, updateProfile } = useAuth()
    const toast = useToast()
    const [name, setName] = useState(user?.name || '')
    const [editing, setEditing] = useState(false)
    const [error, setError] = useState('')
    const [saving, setSaving] = useState(false)

    const startEdit = () => {
        setName(user?.name || '')
        setError('')
        setEditing(true)
    }

    const handleSave = async (e) => {
        e.preventDefault()
        const nameError = validateName(name)
        if (nameError) {
            setError(nameError)
            return
        }
        setSaving(true)
        try {
            await updateProfile({ name: name.trim() })
            toast.success('Your name was updated.')
            setEditing(false)
        } catch (err) {
            toast.error(getErrorMessage(err))
        } finally {
            setSaving(false)
        }
    }

    return (
        <div className="mx-auto max-w-2xl animate-fade-up space-y-6">
            <div>
                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Profile</h1>
                <p className="mt-1 text-slate-600">Your SpringBank profile details.</p>
            </div>

            <Card hover className="overflow-hidden p-0">
                <div className="bg-ink px-6 py-6 text-white sm:px-8">
                    <div className="flex items-center gap-4">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-brand-600 text-2xl font-extrabold text-white ring-4 ring-white/10">
            {(user?.name || 'S').charAt(0).toUpperCase()}
          </span>
                        <div className="min-w-0">
                            <h2 className="truncate text-xl font-extrabold">{user?.name || '—'}</h2>
                            <p className="truncate text-sm text-white/70">{user?.email || '—'}</p>
                            {user?.createdAt && (
                                <p className="mt-0.5 text-xs text-white/50">Member since {formatDateTime(user.createdAt)}</p>
                            )}
                        </div>
                    </div>
                </div>

                <div className="p-6 sm:p-8">
                    <dl className="space-y-3 text-sm">
                        <div className="flex justify-between gap-3 rounded-xl bg-mist px-4 py-3 transition hover:bg-brand-50/60">
                            <dt className="text-slate-500">Full name</dt>
                            <dd className="font-semibold text-ink">{user?.name || '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-3 rounded-xl bg-mist px-4 py-3 transition hover:bg-brand-50/60">
                            <dt className="text-slate-500">Email address</dt>
                            <dd className="break-all font-semibold text-ink">{user?.email || '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-3 rounded-xl bg-mist px-4 py-3 transition hover:bg-brand-50/60">
                            <dt className="text-slate-500">User ID</dt>
                            <dd className="break-all font-mono text-xs font-semibold text-ink">{user?.id || '—'}</dd>
                        </div>
                    </dl>

                    {!editing ? (
                        <Button variant="secondary" onClick={startEdit} className="mt-6">
                            <User className="h-4 w-4" aria-hidden="true" />
                            Edit name
                        </Button>
                    ) : (
                        <form onSubmit={handleSave} noValidate className="mt-6 space-y-4 border-t border-slate-100 pt-6">
                            <Input
                                label="Full name"
                                id="profile-name"
                                type="text"
                                value={name}
                                onChange={(e) => {
                                    setName(e.target.value)
                                    setError('')
                                }}
                                error={error}
                                hint="2–100 characters. Your email address cannot be changed."
                            />
                            <div className="flex gap-2">
                                <Button type="submit" loading={saving}>
                                    Save changes
                                </Button>
                                <Button type="button" variant="secondary" onClick={() => setEditing(false)}>
                                    Cancel
                                </Button>
                            </div>
                        </form>
                    )}
                </div>
            </Card>

            <Card hover className="p-6">
                <h2 className="flex items-center gap-2 text-base font-bold">
                    <ShieldCheck className="h-5 w-5 text-brand-600" aria-hidden="true" />
                    Security
                </h2>
                <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-600">
                    <li className="flex gap-2"><span className="text-brand-600">✓</span> JWT session — your token expires after 1 hour, then you sign in again.</li>
                    <li className="flex gap-2"><span className="text-brand-600">✓</span> Passwords are hashed with BCrypt on the server.</li>
                    <li className="flex gap-2"><span className="text-brand-600">✓</span> You can only access your own accounts — the backend checks ownership on every request.</li>
                    <li className="flex gap-2"><span className="text-brand-600">✓</span> Never share your password or token. SpringBank will never ask for them.</li>
                </ul>
            </Card>

            <Alert type="info">
        <span className="flex items-start gap-2">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Change password is not available yet.</strong> The current backend has no
            change-password endpoint, so this app does not offer one. It will be added once the
            backend supports it.
          </span>
        </span>
            </Alert>
        </div>
    )
}