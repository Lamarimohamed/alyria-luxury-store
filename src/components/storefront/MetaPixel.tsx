import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { isValidMetaPixelId, trackMetaPageView } from '@/lib/meta-pixel'

interface MetaPixelProps {
  pixelId: string | null | undefined
}

export function MetaPixel({ pixelId }: MetaPixelProps) {
  const location = useLocation()
  const initializedIdRef = useRef<string | null>(null)
  const validId = isValidMetaPixelId(pixelId) ? pixelId.trim() : null

  useEffect(() => {
    if (!validId) return
    if (initializedIdRef.current === validId) return

    const scriptId = 'alyria-meta-pixel-script'
    if (!document.getElementById(scriptId)) {
      const script = document.createElement('script')
      script.id = scriptId
      script.async = true
      script.text = `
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
`
      document.head.appendChild(script)
    } else if (typeof window.fbq === 'function') {
      window.fbq('init', validId)
      window.fbq('track', 'PageView')
    }

    initializedIdRef.current = validId
  }, [validId])

  useEffect(() => {
    if (!validId || !initializedIdRef.current) return
    trackMetaPageView()
  }, [location.pathname, validId])

  return null
}
