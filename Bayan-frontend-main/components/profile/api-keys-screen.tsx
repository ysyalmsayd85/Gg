'use client'

import { useEffect, useState, useCallback } from 'react'
import { ChevronRight, Key, Plus, Copy, Eye, EyeOff, Trash2, Loader2, CheckCircle2, AlertCircle } from 'lucide-react'
import { apiKeysApi, type ApiKey, type ApiKeyCreated } from '@/lib/api/api-keys'
import { useLanguage } from '@/lib/hooks/use-language'
import { getIntlLocale } from '@/lib/i18n'

interface ApiKeysScreenProps {
  onBack?: () => void
}

export function ApiKeysScreen({ onBack }: ApiKeysScreenProps) {
  const [keys, setKeys] = useState<ApiKey[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [newKey, setNewKey] = useState<ApiKeyCreated | null>(null)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName] = useState('')
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [copied, setCopied] = useState(false)
  const [showPlaintext, setShowPlaintext] = useState(false)
  const [revokeConfirm, setRevokeConfirm] = useState<string | null>(null)
  const { t, language } = useLanguage()

  const fetchKeys = useCallback(async () => {
    try {
      const data = await apiKeysApi.list()
      setKeys(data)
    } catch {
      setError(t('profile.api_keys_load_error'))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    fetchKeys()
  }, [fetchKeys])

  const handleCreate = async () => {
    if (!newName.trim()) return
    setCreating(true)
    setError(null)
    try {
      const result = await apiKeysApi.create(newName.trim())
      setNewKey(result)
      setShowCreateForm(false)
      setNewName('')
      setShowPlaintext(true)
      await fetchKeys()
    } catch {
      setError(t('profile.api_keys_create_error'))
    } finally {
      setCreating(false)
    }
  }

  const handleRevoke = async (keyId: string) => {
    if (revokeConfirm !== keyId) {
      setRevokeConfirm(keyId)
      return
    }
    setRevokeConfirm(null)
    try {
      await apiKeysApi.revoke(keyId)
      setKeys((prev) => prev.filter((k) => k.id !== keyId))
    } catch {
      setError(t('profile.api_keys_revoke_error'))
    }
  }

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard not available
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl space-y-4">
      <div className="flex items-center gap-3">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('common.back')}
            className="flex size-9 items-center justify-center rounded-full glass text-foreground transition-colors hover:bg-accent"
          >
            <ChevronRight className="size-5" />
          </button>
        )}
        <div className="flex flex-1 items-center gap-2">
          <h1 className="font-heading text-xl font-extrabold text-foreground sm:text-2xl">
            {t('profile.api_keys_title')}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => { setShowCreateForm(true); setNewKey(null) }}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110"
        >
          <Plus className="size-4" />
          {t('profile.new_key')}
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          <AlertCircle className="size-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Create form */}
      {showCreateForm && (
        <div className="glass rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={t('profile.key_name_placeholder')}
              className="flex-1 rounded-xl border border-border bg-card px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-primary/40"
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') handleCreate() }}
            />
            <button
              type="button"
              disabled={creating || !newName.trim()}
              onClick={handleCreate}
              className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition-colors hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {creating ? <Loader2 className="size-4 animate-spin" /> : <Key className="size-4" />}
              {t('profile.create_key')}
            </button>
          </div>
        </div>
      )}

      {/* Newly created key */}
      {newKey && (
        <div className="glass-strong rounded-2xl border-2 border-secondary/50 p-4">
          <div className="mb-3 flex items-center gap-2">
            <CheckCircle2 className="size-5 text-secondary" />
            <h3 className="font-heading text-sm font-bold text-foreground glass-text-strong">{t('profile.key_created')}</h3>
          </div>
          <p className="mb-2 text-xs text-destructive font-bold glass-text-strong">
            {t('profile.key_warning')}
          </p>
          <div className="flex items-center gap-2 rounded-xl bg-accent/30 p-3">
            <code className={`flex-1 text-xs font-mono ${showPlaintext ? '' : 'blur-sm select-none'}`} dir="ltr">
              {newKey.plaintext_key}
            </code>
            <button
              type="button"
              onClick={() => setShowPlaintext(!showPlaintext)}
              aria-label={showPlaintext ? t('aria.hide_key') : t('aria.show_key')}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent"
            >
              {showPlaintext ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
            </button>
            <button
              type="button"
              onClick={() => handleCopy(newKey.plaintext_key)}
              aria-label={t('aria.copy_key')}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent"
            >
              {copied ? <CheckCircle2 className="size-4 text-secondary" /> : <Copy className="size-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Keys list */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      ) : keys.length === 0 ? (
        <div className="glass flex flex-col items-center justify-center rounded-3xl px-6 py-16 text-center">
          <Key className="mb-4 size-12 text-muted-foreground/40" />
          <h3 className="font-heading text-lg font-bold text-foreground glass-text-strong">{t('profile.no_keys')}</h3>
          <p className="mt-1.5 max-w-xs text-sm text-muted-foreground glass-text">
            {t('profile.no_keys_desc')}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {keys.map((key) => (
            <div key={key.id} className="glass flex items-center gap-4 rounded-2xl p-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Key className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-foreground glass-text-strong">{key.name}</p>
                <p className="text-xs text-muted-foreground font-mono glass-text" dir="ltr">{key.key_prefix}</p>
                <p className="text-xs text-muted-foreground glass-text">
                  {key.is_active ? t('profile.key_active') : t('profile.key_revoked')} · {t('profile.key_created_on', { date: new Date(key.created_at).toLocaleDateString(getIntlLocale(language)) })}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleRevoke(key.id)}
                className={`flex size-9 items-center justify-center rounded-xl transition-colors ${
                  revokeConfirm === key.id
                    ? 'bg-destructive text-destructive-foreground animate-pulse'
                    : 'text-destructive hover:bg-destructive/10'
                }`}
                aria-label={revokeConfirm === key.id ? t('profile.confirm_revoke') : t('profile.revoke_key')}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
