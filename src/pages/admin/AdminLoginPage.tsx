import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { ApiError, authApi } from '@/lib/api'

export function AdminLoginPage() {
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitting) return
    setError(null)
    setSubmitting(true)
    try {
      await authApi.login(email.trim(), password)
      navigate('/admin', { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Identifiants invalides.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-ivory px-4 py-12">
      <div className="w-full max-w-md border border-sand bg-white p-8 sm:p-10">
        <div className="border-b border-sand pb-6 text-center">
          <p className="font-serif text-3xl font-light tracking-[0.28em] text-charcoal">ALYRIA</p>
          <p className="mt-1 text-[9px] font-medium uppercase tracking-[0.34em] text-gold">
            ESPACE ADMINISTRATION
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          {error && (
            <div
              role="alert"
              className="border border-crimson/40 bg-crimson/5 px-3.5 py-2.5 text-xs text-crimson"
            >
              {error}
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
              Email Administrateur
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@alyria.world"
              required
              autoComplete="email"
              className="w-full border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.14em] text-taupe">
              Mot de passe
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              className="w-full border border-sand bg-ivory px-3.5 py-2.5 text-sm text-charcoal focus:border-charcoal focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex w-full items-center justify-center gap-2 border border-charcoal bg-charcoal px-6 py-3.5 text-xs font-medium uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-charcoal/90 disabled:opacity-60"
          >
            <Lock className="h-3.5 w-3.5" strokeWidth={1.4} />
            {submitting ? 'Connexion…' : 'Se connecter'}
          </button>
        </form>

        <div className="mt-6 border-t border-sand pt-4 text-center">
          <Link
            to="/"
            className="text-[11px] uppercase tracking-[0.16em] text-taupe hover:text-charcoal"
          >
            ← Retour à la boutique
          </Link>
        </div>
      </div>
    </div>
  )
}
