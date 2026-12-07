'use client'

import React, { useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import Script from 'next/script'
import { isValidMetaPixelId, trackMetaPageView } from '@/lib/meta-pixel'

interface MetaPixelProps {
  pixelId: string | null | undefined
}

export function MetaPixel({ pixelId }: MetaPixelProps) {
  const pathname = usePathname()
  const hasTrackedInitial = useRef(false)

  const validId = isValidMetaPixelId(pixelId) ? pixelId.trim() : null

  useEffect(() => {
    if (!validId) return
    // Initial PageView is fired by the inline bootstrap snippet below;
    // subsequent client-side navigations fire PageView here.
    if (!hasTrackedInitial.current) {
      hasTrackedInitial.current = true
      return
    }
    trackMetaPageView()
  }, [pathname, validId])

  if (!validId) return null

  return (
    <Script id="alyria-meta-pixel" strategy="afterInteractive">
      {`
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', ${JSON.stringify(validId)});
fbq('track', 'PageView');
`}
    </Script>
  )
}
