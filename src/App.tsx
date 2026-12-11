import { useEffect, useState, type FormEvent } from 'react'
import { supabase } from './lib/supabase'

type Roast = {
  id?: string
  site_title: string
  url: string
  roast: string
  vc_translation?: string | null
  score: number
  badge: string
  fixes: string[]
}

const samples: Roast[] = [
  {
    site_title: 'Another AI Todo App', url: 'another-ai-todo.app', score: 42,
    badge: 'Wrapper in a Trench Coat',
    roast: 'The AI made a todo list for your todo list, then asked for a seed round. The gradient is doing more work than the product. At least the checkbox has a clear roadmap.',
    fixes: ['Show one task AI completes end to end.', 'Trade the pitch deck copy for a real user result.'],
  },
  {
    site_title: 'Crypto for Local Coffee', url: 'beans-on-chain.xyz', score: 76,
    badge: 'YC Interview Bait',
    roast: 'You put loyalty points on a blockchain, because a punch card apparently needed consensus. The coffee shop flow is weirdly smooth. Now convince one barista before decentralizing the oat milk.',
    fixes: ['Lead with the cafe owner’s savings.', 'Make wallet setup optional for first-time customers.'],
  },
  {
    site_title: 'MeetCute for Founders', url: 'pitch-perfect.social', score: 91,
    badge: 'Actually Ships',
    roast: 'Finally, a matching algorithm for people who say “we should grab coffee” and mean “I need distribution.” The landing page gets to the point faster than a partner meeting. This one might actually leave the group chat.',
    fixes: ['Add a sample match so the value clicks instantly.', 'Let users book the intro without leaving the page.'],
  },
]

const loadingMessages = [
  'Reading your landing page...',
  'Counting your AI wrappers...',
  'Consulting the VCs...',
]

function normalizeInput(value: string): string | null {
  try {
    const trimmed = value.trim()
    const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    const url = new URL(candidate)
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname.includes('.')) return null
    return url.toString()
  } catch {
    return null
  }
}

function getErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message.toLowerCase() : ''
  if (message.includes('fetch') || message.includes('network')) {
    return 'The room lost the connection. Give it another shot in a moment.'
  }
  return 'The roast machine hit a tiny deployment gremlin. Try again in a sec.'
}

function asRoast(value: unknown, url: string): Roast | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const row = value as Record<string, unknown>
  if (typeof row.roast !== 'string' || typeof row.score !== 'number') return null
  return {
    id: typeof row.id === 'string' ? row.id : undefined,
    site_title: typeof row.site_title === 'string' ? row.site_title : new URL(url).hostname,
    url: typeof row.url === 'string' ? row.url : url,
    roast: row.roast,
    vc_translation: typeof row.vc_translation === 'string' ? row.vc_translation : null,
    score: Math.max(1, Math.min(100, Math.round(row.score))),
    badge: typeof row.badge === 'string' ? row.badge : 'Freshly Roasted',
    fixes: Array.isArray(row.fixes)
      ? row.fixes.filter((item): item is string => typeof item === 'string').slice(0, 2)
      : [],
  }
}

function App() {
  const [url, setUrl] = useState('')
  const [roast, setRoast] = useState<Roast | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [sampleIndex, setSampleIndex] = useState(0)
  const [loadingIndex, setLoadingIndex] = useState(0)
  const [displayScore, setDisplayScore] = useState(0)

  useEffect(() => {
    if (roast || loading) return
    const timer = window.setInterval(() => setSampleIndex((current) => (current + 1) % samples.length), 5_200)
    return () => window.clearInterval(timer)
  }, [roast, loading])

  useEffect(() => {
    if (!loading) return
    const timer = window.setInterval(() => setLoadingIndex((current) => (current + 1) % loadingMessages.length), 1_650)
    return () => window.clearInterval(timer)
  }, [loading])

  useEffect(() => {
    if (!roast) {
      setDisplayScore(0)
      return
    }
    const start = performance.now()
    const duration = 1_000
    let frame = 0
    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1)
      const eased = 1 - (1 - progress) ** 3
      setDisplayScore(Math.round(roast.score * eased))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [roast])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setRoast(null)

    const normalizedUrl = normalizeInput(url)
    if (!normalizedUrl) {
      setError('That URL needs a little more launch energy. Try something like https://yourproject.com.')
      return
    }
    if (!supabase) {
      setError('The roast booth is still wiring up Supabase. Check the project environment and try again.')
      return
    }

    setLoading(true)
    setLoadingIndex(0)
    try {
      const { data, error: invokeError } = await supabase.functions.invoke('roast-url', {
        body: { url: normalizedUrl },
      })
      if (invokeError) throw invokeError
      const result = asRoast(data, normalizedUrl)
      if (!result) throw new Error('invalid_response')
      setRoast(result)
      setUrl(normalizedUrl)
    } catch (caught) {
      setError(getErrorMessage(caught))
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setRoast(null)
    setError('')
    setUrl('')
    setDisplayScore(0)
  }

  const visibleRoast = roast ?? samples[sampleIndex]

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Roast the Room home"><span aria-hidden="true">🔥</span> ROAST THE ROOM</a>
        <span className="event-tag"><i /> LIVE AT BUILDER DAY SF</span>
      </header>

      <section className="hero" id="top">
        <div className="eyebrow"><span>01</span> THE HACKATHON HOT SEAT</div>
        <h1>Drop your Builder Day URL.<br />Get <span className="roasted-word">roasted</span> in front<br className="mobile-break" /> of the room<span className="period">.</span></h1>
        <p className="subline">Built with <span>Supabase</span> at Builder Day SF.</p>

        {!roast && (
          <form className="roast-form" onSubmit={handleSubmit} noValidate>
            <label className="sr-only" htmlFor="project-url">Project URL</label>
            <span className="input-icon" aria-hidden="true">↗</span>
            <input
              id="project-url"
              type="text"
              inputMode="url"
              autoComplete="url"
              placeholder="your-project.com"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              disabled={loading}
            />
            <button type="submit" disabled={loading || !url.trim()}>
              {loading ? 'ON THE GRILL…' : <>Roast This Project <span aria-hidden="true">🔥</span></>}
            </button>
          </form>
        )}

        {error && <p className="error-message" role="alert">{error}</p>}

        {loading ? (
          <div className="loading-state" role="status" aria-live="polite">
            <span className="loading-flame" aria-hidden="true">🔥</span>
            <span key={loadingIndex} className="loading-copy">{loadingMessages[loadingIndex]}</span>
            <span className="loading-dots" aria-hidden="true"><i /><i /><i /></span>
          </div>
        ) : (
          <div className="sample-label"><span className="sample-pulse" /> {roast ? 'YOUR VERDICT IS IN' : 'THE ROOM IS WARMING UP'}</div>
        )}
      </section>

      {!loading && (
        <section className="result-wrap" aria-label={roast ? 'Your roast result' : 'Example roast'}>
          {roast && roast.score < 50 && <div className="fire-burst" aria-hidden="true">🔥　🔥　🔥</div>}
          <article key={roast ? roast.id ?? roast.url : sampleIndex} className={`roast-card ${roast ? 'is-result' : 'is-sample'} ${visibleRoast.score >= 80 ? 'is-hot' : ''}`}>
            <div className="card-topline">
              <div className="site-identity">
                <div className="site-mark" aria-hidden="true">{visibleRoast.site_title.slice(0, 1).toUpperCase()}</div>
                <div className="site-meta"><strong>{visibleRoast.site_title}</strong><span>{visibleRoast.url}</span></div>
              </div>
              <span className="badge">{visibleRoast.badge}</span>
            </div>

            <div className="card-main">
              <div className={`score-block ${visibleRoast.score < 50 ? 'score-low' : ''}`}>
                <span className="score-caption">ROOM SCORE</span>
                <div className="score-number">{roast ? displayScore : visibleRoast.score}<span>/100</span></div>
                <div className="score-track"><i style={{ width: `${roast ? displayScore : visibleRoast.score}%` }} /></div>
              </div>
              <div className="roast-copy">
                <div className="roast-label"><span>THE ROAST</span><span className="roast-spark" aria-hidden="true">✳</span></div>
                <p>{visibleRoast.roast}</p>
                {roast?.vc_translation && <p className="vc-translation">🧠 VC Translation: {roast.vc_translation}</p>}
                <div className="fixes">
                  <strong>QUICK FIXES</strong>
                  <ul>{visibleRoast.fixes.map((fix) => <li key={fix}>{fix}</li>)}</ul>
                </div>
              </div>
            </div>
            {!roast && <div className="sample-watermark">EXAMPLE ROAST</div>}
          </article>
          {roast && <button className="another-button" onClick={reset}>← Roast another project</button>}
        </section>
      )}

      <footer className="footer">
        <a href="https://www.linkedin.com/in/christodoulos-karapatakis-38111a29b" target="_blank" rel="noreferrer">Built by Christodoulos at Supabase Builder Day SF</a>
        <a href="https://github.com/ChrisReaper96/SupaXCodexHack" target="_blank" rel="noreferrer">GitHub repo</a>
      </footer>
    </main>
  )
}

export default App
