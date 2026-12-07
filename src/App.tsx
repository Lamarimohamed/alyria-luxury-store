import React from 'react'
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/components/admin/AdminLayout'
import { ProtectedAdminRoute } from '@/components/admin/ProtectedAdminRoute'
import { StorefrontHomeClient } from '@/components/storefront/StorefrontHomeClient'
import { StorefrontProvider } from '@/components/storefront/StorefrontProvider'
import { StorefrontShell } from '@/components/storefront/StorefrontShell'
import { SuiviClient } from '@/components/storefront/SuiviClient'
import { ProductPage } from '@/pages/ProductPage'
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage'
import { AdminOrdersPage } from '@/pages/admin/AdminOrdersPage'
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage'
import { AdminProductsPage } from '@/pages/admin/AdminProductsPage'
import { AdminSettingsPage } from '@/pages/admin/AdminSettingsPage'
import { AdminWilayasPage } from '@/pages/admin/AdminWilayasPage'

function StorefrontRoutesLayout() {
  return (
    <StorefrontProvider>
      <StorefrontShell>
        <Outlet />
      </StorefrontShell>
    </StorefrontProvider>
  )
}

function AdminShellRoute() {
  return (
    <AdminLayout>
      <Outlet />
    </AdminLayout>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public Storefront Routes */}
        <Route element={<StorefrontRoutesLayout />}>
          <Route path="/" element={<StorefrontHomeClient />} />
          <Route path="/produits/:slug" element={<ProductPage />} />
          <Route path="/suivi" element={<SuiviClient />} />
        </Route>

        {/* Admin Auth & Protected Dashboard */}
        <Route path="/admin/login" element={<AdminLoginPage />} />
        <Route element={<ProtectedAdminRoute />}>
          <Route path="/admin" element={<AdminShellRoute />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="wilayas" element={<AdminWilayasPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
