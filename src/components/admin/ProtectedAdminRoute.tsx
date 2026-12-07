import React, { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { authApi } from '@/lib/api'
import type { AdminUser } from '@/lib/types'

export function ProtectedAdminRoute() {
  const location = useLocation()
  const [status, setStatus] = useState<'loading' | 'authed' | 'unauthed'>('loading')
  const [admin, setAdmin] = useState<AdminUser | null>(null)

  useEffect(() => {
    let active = true
    authApi
      .me()
      .then((res) => {
        if (!active) return
        if (res.authenticated && res.admin) {
          setAdmin(res.admin)
          setStatus('authed')
        } else {
          setStatus('unauthed')
        }
      })
      .catch(() => {
        if (active) setStatus('unauthed')
      })

    return () => {
      active = false
    }
  }, [location.pathname])

  if (status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory text-xs uppercase tracking-[0.22em] text-taupe">
        Vérification de session ALYRIA…
      </div>
    )
  }

  if (status === 'unauthed') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return <Outlet context={{ admin }} />
}
