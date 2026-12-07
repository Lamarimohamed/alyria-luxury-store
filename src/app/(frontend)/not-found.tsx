import React from "react"
import Link from "next/link"

/**
 * Custom not-found page for the frontend.
 * This renders when `notFound()` is called from any page in the (frontend) route group.
 *
 * Customize this component to match your app's design and provide helpful navigation.
 */
export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-ivory px-6 py-24 text-center text-charcoal">
      <p className="text-[10px] font-medium uppercase tracking-[0.28em] text-gold">
        ALYRIA — WOMEN&apos;S WORLD
      </p>
      <h1 className="mt-4 font-serif text-5xl font-light tracking-wide text-charcoal">
        Page introuvable
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-taupe">
        Le modèle ou la page que vous recherchez n&apos;est plus disponible dans notre collection actuelle.
      </p>
      <Link
        className="mt-8 border border-charcoal bg-charcoal px-8 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white transition-colors hover:bg-charcoal/90"
        href="/"
      >
        Retour à la boutique
      </Link>
    </main>
  )
}
