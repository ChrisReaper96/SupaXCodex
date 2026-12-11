import { useEffect, useRef, useState } from 'react'

type CopyRoastButtonProps = {
  score: number
  badge: string
  url: string
}

function CopyRoastButton({ score, badge, url }: CopyRoastButtonProps) {
  const [toast, setToast] = useState('')
  const timer = useRef<number | undefined>(undefined)

  useEffect(() => () => window.clearTimeout(timer.current), [])

  async function copyRoast() {
    const message = `My project scored ${score}/100 on Roast the Room: ${badge} — ${url} 🔥 ${window.location.origin}`
    try {
      await navigator.clipboard.writeText(message)
      setToast('Copied!')
    } catch {
      setToast('Copy unavailable')
    }
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(''), 1800)
  }

  return (
    <div className="copy-roast-wrap">
      <button className="copy-roast-button" type="button" onClick={() => void copyRoast()}>
        Copy Roast &amp; Link
      </button>
      {toast && <span className="copy-toast" role="status">{toast}</span>}
    </div>
  )
}

export default CopyRoastButton
