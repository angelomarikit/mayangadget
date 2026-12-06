import { useEffect, useState } from 'react'
import { paymentProofDisplayUrl } from '../../lib/supabase/media'

export function PaymentProofImage({ proof }: { proof: string }) {
  const [src, setSrc] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    setFailed(false)
    setSrc('')
    void paymentProofDisplayUrl(proof).then((url) => {
      if (!active) return
      setSrc(url)
    })
    return () => {
      active = false
    }
  }, [proof])

  if (!src && !failed) {
    return <p className="mt-2 text-xs text-muted">Loading payment screenshot…</p>
  }
  if (failed || !src) {
    return <p className="mt-2 text-xs text-muted">Payment screenshot is unavailable. The file may not have uploaded during checkout.</p>
  }
  return (
    <a href={src} target="_blank" rel="noreferrer" className="mt-2 inline-block">
      <img
        src={src}
        alt="Payment screenshot"
        className="h-28 w-28 rounded-md border border-line object-cover"
        onError={() => setFailed(true)}
      />
    </a>
  )
}