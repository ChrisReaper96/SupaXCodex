import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'
import CopyRoastButton from './CopyRoastButton'

type LeaderboardTab = 'survivors' | 'shame' | 'recent'

type RoastRow = {
  id: string
  url: string
  site_title: string | null
  roast: string
  score: number
  badge: string
  fixes: unknown
  vc_translation: string | null
  created_at: string
}

const tabs: { id: LeaderboardTab; label: string; column: 'score' | 'created_at'; ascending: boolean }[] = [
  { id: 'survivors', label: 'Top Survivors', column: 'score', ascending: false },
  { id: 'shame', label: 'Hall of Shame', column: 'score', ascending: true },
  { id: 'recent', label: 'Just Roasted', column: 'created_at', ascending: false },
]

function sortForTab(rows: RoastRow[], tab: LeaderboardTab): RoastRow[] {
  const sorted = [...new Map(rows.map((row) => [row.id, row])).values()]
  if (tab === 'survivors') sorted.sort((a, b) => b.score - a.score || b.created_at.localeCompare(a.created_at))
  else if (tab === 'shame') sorted.sort((a, b) => a.score - b.score || b.created_at.localeCompare(a.created_at))
  else sorted.sort((a, b) => b.created_at.localeCompare(a.created_at))
  return sorted.slice(0, 10)
}

function formatRoastCount(count: number): string {
  return `${count} ${count === 1 ? 'roast' : 'roasts'} tonight`
}

function getFixes(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string').slice(0, 2) : []
}

function siteLabel(row: RoastRow): string {
  if (row.site_title) return row.site_title
  try { return new URL(row.url).hostname } catch { return row.url }
}

function scoreClass(score: number): string {
  if (score >= 80) return 'score-high'
  if (score >= 50) return 'score-mid'
  return 'score-low'
}

function LiveLeaderboard() {
  const [activeTab, setActiveTab] = useState<LeaderboardTab>('survivors')
  const [rows, setRows] = useState<RoastRow[]>([])
  const [count, setCount] = useState(0)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [highlightedId, setHighlightedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const seenIds = useRef(new Set<string>())
  const liveRows = useRef(new Map<string, RoastRow>())
  const highlightTimer = useRef<number | undefined>(undefined)
  const tonightStart = useRef(new Date(new Date().setHours(0, 0, 0, 0)))
  const activeTabRef = useRef(activeTab)
  activeTabRef.current = activeTab

  useEffect(() => {
    let active = true
    const tab = tabs.find((item) => item.id === activeTab)!

    async function loadRows() {
      setLoading(true)
      setMessage('')
      if (!supabase) {
        if (active) {
          setRows([])
          setMessage('The live room feed is still wiring up Supabase.')
          setLoading(false)
        }
        return
      }

      const { data, error } = await supabase
        .from('roasts')
        .select('id,url,site_title,roast,score,badge,fixes,vc_translation,created_at')
        .order(tab.column, { ascending: tab.ascending })
        .limit(10)

      if (!active) return
      if (error) {
        setRows([])
        setMessage('The leaderboard is taking a quick coffee break. Try again in a moment.')
        setLoading(false)
        return
      }

      const loadedRows = (data ?? []) as unknown as RoastRow[]
      loadedRows.forEach((row) => seenIds.current.add(row.id))
      setRows(sortForTab([...loadedRows, ...liveRows.current.values()], activeTab))
      setLoading(false)
    }

    void loadRows()
    return () => { active = false }
  }, [activeTab])

  useEffect(() => {
    if (!supabase) return
    const client = supabase

    void client
      .from('roasts')
      .select('id', { count: 'exact', head: true })
      .gte('created_at', tonightStart.current.toISOString())
      .then(({ count: todayCount }) => setCount(todayCount ?? 0))

    const channel = client
      .channel('live-room-roasts')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'roasts' }, (payload) => {
        const row = payload.new as RoastRow
        if (!row?.id || seenIds.current.has(row.id)) return
        seenIds.current.add(row.id)
        liveRows.current.set(row.id, row)
        setRows((current) => sortForTab([row, ...current], activeTabRef.current))
        if (new Date(row.created_at) >= tonightStart.current) setCount((current) => current + 1)
        setHighlightedId(row.id)
        window.clearTimeout(highlightTimer.current)
        highlightTimer.current = window.setTimeout(() => setHighlightedId(null), 1_400)
      })
      .subscribe()

    return () => {
      window.clearTimeout(highlightTimer.current)
      void client.removeChannel(channel)
    }
  }, [])

  return (
    <section className="leaderboard" aria-labelledby="leaderboard-title">
      <div className="leaderboard-heading">
        <div>
          <div className="leaderboard-kicker">THE ROOM RIGHT NOW</div>
          <h2 id="leaderboard-title">Live Room Leaderboard</h2>
        </div>
        <div className="leaderboard-live" aria-live="polite"><span>🔴 LIVE</span><i>·</i>{formatRoastCount(count)}</div>
      </div>

      <div className="leaderboard-tabs" role="tablist" aria-label="Leaderboard ranking">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            id={`leaderboard-tab-${tab.id}`}
            className={activeTab === tab.id ? 'active' : ''}
            role="tab"
            type="button"
            aria-selected={activeTab === tab.id}
            aria-controls="leaderboard-panel"
            onClick={() => { setActiveTab(tab.id); setExpandedId(null) }}
          >{tab.label}</button>
        ))}
      </div>

      <div className="leaderboard-list" id="leaderboard-panel" role="tabpanel" aria-labelledby={`leaderboard-tab-${activeTab}`}>
        {loading && <p className="leaderboard-message">Loading the room…</p>}
        {!loading && message && <p className="leaderboard-message">{message}</p>}
        {!loading && !message && rows.length === 0 && <p className="leaderboard-message">No roasts yet. Drop a URL and set the bar.</p>}
        {!loading && !message && rows.map((row, index) => {
          const expanded = expandedId === row.id
          const fixes = getFixes(row.fixes)
          return (
            <div className="leaderboard-entry" key={row.id}>
              <button
                type="button"
                className={`leaderboard-row ${highlightedId === row.id ? 'is-highlighted' : ''}`}
                aria-expanded={expanded}
                onClick={() => setExpandedId(expanded ? null : row.id)}
              >
                <span className="leaderboard-rank">{String(index + 1).padStart(2, '0')}</span>
                <span className="leaderboard-site"><strong>{siteLabel(row)}</strong><small>{row.url}</small></span>
                <span className="leaderboard-badge">{row.badge}</span>
                <span className={`leaderboard-score ${scoreClass(row.score)}`}>{row.score}<small>/100</small></span>
                <span className="leaderboard-chevron" aria-hidden="true">{expanded ? '−' : '+'}</span>
              </button>
              {expanded && (
                <article className="roast-card leaderboard-detail">
                  <div className="card-topline">
                    <div className="site-identity">
                      <div className="site-mark" aria-hidden="true">{(row.site_title || row.url).slice(0, 1).toUpperCase()}</div>
                      <div className="site-meta"><strong>{siteLabel(row)}</strong><span>{row.url}</span></div>
                    </div>
                    <span className="badge">{row.badge}</span>
                  </div>
                  <div className="card-main">
                    <div className={`score-block ${scoreClass(row.score)}`}>
                      <span className="score-caption">ROOM SCORE</span>
                      <div className="score-number">{row.score}<span>/100</span></div>
                      <div className="score-track"><i style={{ width: `${row.score}%` }} /></div>
                    </div>
                    <div className="roast-copy">
                      <div className="roast-label"><span>THE ROAST</span><span className="roast-spark" aria-hidden="true">✳</span></div>
                      <p>{row.roast}</p>
                      {row.vc_translation && <p className="vc-translation">🧠 VC Translation: {row.vc_translation}</p>}
                      {fixes.length > 0 && <div className="fixes"><strong>QUICK FIXES</strong><ul>{fixes.map((fix) => <li key={fix}>{fix}</li>)}</ul></div>}
                    </div>
                  </div>
                  <CopyRoastButton score={row.score} badge={row.badge} url={row.url} />
                </article>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

export default LiveLeaderboard
