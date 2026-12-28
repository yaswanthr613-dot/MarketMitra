import { useState, useLayoutEffect, useRef } from 'react'
import { CircleCheck, CircleAlert, Columns2, Search, Copy, ArrowLeft, ArrowRight } from 'lucide-react'
import { channels, type Entry, type Channel } from './model'
import { checkCopy } from './checks'
import { api } from './ui'

export function CopyChecks({
  entry,
  channel,
  value,
  update,
}: {
  entry: Entry
  channel: Channel
  value: string
  update: (s: string) => void
}) {
  const checks = checkCopy(value, entry.product, channel)
  const passed = checks.filter((c) => c.pass).length
  const complete = passed === checks.length
  return (
    <section className="checklist">
      <div className="check-heading">
        <svg className="meter" viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r="18" />
          <circle
            cx="22"
            cy="22"
            r="18"
            pathLength="100"
            strokeDasharray="100"
            strokeDashoffset={100 - (100 * passed) / checks.length}
          />
        </svg>
        <div aria-live="polite">
          <strong>
            {passed} of {checks.length} checks passed
          </strong>
          <small>
            {Array.from(value).length} characters · {value.trim().split(/\s+/).filter(Boolean).length}{' '}
            words
          </small>
        </div>
      </div>
      {checks.map(({ label, pass, fix }, i) => (
        <div key={i} className={'check-item ' + (pass ? 'pass' : 'attention')}>
          {pass ? <CircleCheck /> : <CircleAlert />}
          <span>{label}</span>
          {!pass && fix && fix.text.length <= 5000 && (
            <button className="link" onClick={() => update(fix.text)}>
              {fix.label}
            </button>
          )}
        </div>
      ))}
      <small>
        {complete ? 'Review the wording before posting. ' : ''}These checks look for common phrases and
        numbers. They can miss unsupported claims.
      </small>
    </section>
  )
}

export type Recent = Pick<Entry, 'created' | 'id' | 'mode'> & {
  title: string
  favorite?: boolean
  language: string
  occasion?: string
}
type LibraryProps = {
  items: Recent[]
  busy: string
  open: (item: Entry, preferred: Channel) => void
  task: (label: string, fn: () => Promise<void>) => void
  copy: (value: string) => Promise<void>
  renderRow: (r: Recent) => React.ReactNode
}
export function Library({ items, busy, open, task, copy, renderRow }: LibraryProps) {
  const [onlyStars, setOnlyStars] = useState(false)
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<string[] | null>(null)
  const [pair, setPair] = useState<Entry[]>([])
  const [channel, select] = useState<Channel>('Instagram')
  const visible = items
    .filter((item) => !onlyStars || item.favorite)
    .filter((item) =>
      [item.title, item.language, item.occasion]
        .join(' ')
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
    )
  if (pair.length === 2)
    return (
      <div className="comparison">
        <div className="row">
          <button className="link" onClick={() => setPair([])}>
            <ArrowLeft />
            Back to drafts
          </button>
          <select
            aria-label="Compare channel"
            value={channel}
            onChange={(e) => select(e.target.value as Channel)}
          >
            {channels.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div className="versions">
          {pair.map((e, i) => (
            <article key={e.id}>
              <small>
                Version {i + 1} · {e.product.tone} · {e.product.language}
              </small>
              <strong>{e.product.product}</strong>
              <small>
                {e.product.occasion && e.product.occasion + ' · '}
                {new Date(e.created).toLocaleString()}
              </small>
              <div className="caption" key={channel}>
                {e.content[channel]}
              </div>
              <div className="row">
                <button className="link" onClick={() => copy(e.content[channel])}>
                  <Copy />
                  Copy
                </button>
                <button className="outline small" onClick={() => open(e, channel)}>
                  Open draft <ArrowRight />
                </button>
              </div>
            </article>
          ))}
        </div>
      </div>
    )
  return (
    <>
      {items.length > 0 && (
        <div className="library-search row">
          <div>
            <Search />
            <input
              type="search"
              aria-label="Search history"
              placeholder="Product, language or occasion"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {items.length >= 2 && (
            <button className="outline small" onClick={() => setSelection(selection ? null : [])}>
              <Columns2 />
              {selection ? 'Cancel' : 'Compare'}
            </button>
          )}
        </div>
      )}
      {items.length > 0 && (
        <div className="history-filters">
          <button aria-pressed={!onlyStars} onClick={() => setOnlyStars(false)}>
            All drafts · {items.length}
          </button>
          <button aria-pressed={onlyStars} onClick={() => setOnlyStars(true)}>
            Starred · {items.filter((i) => i.favorite).length}
          </button>
        </div>
      )}
      {selection && (
        <div className="row">
          <small>Select two drafts · {selection.length}/2</small>
          <button
            className="link"
            disabled={selection.length !== 2 || !!busy}
            onClick={() =>
              task('Loading versions', async () => {
                setPair(await Promise.all(selection.map((id) => api<Entry>('history/' + id))))
              })
            }
          >
            View side by side
            <ArrowRight />
          </button>
        </div>
      )}
      {!busy && !visible.length && (
        <p>
          {items.length
            ? 'No matching drafts. Try a different search.'
            : 'Your generated content will appear here.'}
        </p>
      )}
      <div className="history-list">
        {visible.map((r) =>
          selection ? (
            <label key={r.id} className="pick-draft">
              <input
                type="checkbox"
                checked={selection.includes(r.id)}
                disabled={!selection.includes(r.id) && selection.length === 2}
                onChange={() =>
                  setSelection(
                    selection.includes(r.id)
                      ? selection.filter((id) => id !== r.id)
                      : [...selection, r.id],
                  )
                }
              />
              <span>
                {r.title}
                <small>
                  {[r.language, r.occasion, new Date(r.created).toLocaleString()]
                    .filter(Boolean)
                    .join(' · ')}
                </small>
              </span>
            </label>
          ) : (
            renderRow(r)
          ),
        )}
      </div>
    </>
  )
}

// Measure the actual button widths, including compact mobile tabs and loaded fonts.
export function SlidingLine({ active, hover = false }: { active: string; hover?: boolean }) {
  const line = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const node = line.current!
    const nav = node.parentElement!
    const current = () => nav.querySelector<HTMLElement>('.active,[aria-selected="true"]')
    function place(button: HTMLElement | null) {
      if (!button) return
      node.style.transform = 'translateX(' + button.offsetLeft + 'px)'
      node.style.width = button.offsetWidth + 'px'
    }
    function reset() {
      place(current())
    }
    function preview(event: Event) {
      if (event.target instanceof Element) place(event.target.closest('button'))
    }
    const resize = new ResizeObserver(reset)
    resize.observe(nav)
    nav.querySelectorAll('button').forEach((button) => resize.observe(button))
    reset()
    if (hover) {
      nav.addEventListener('pointerover', preview)
      nav.addEventListener('focusin', preview)
      nav.addEventListener('pointerleave', reset)
      nav.addEventListener('focusout', reset)
    }
    return () => {
      resize.disconnect()
      nav.removeEventListener('pointerover', preview)
      nav.removeEventListener('pointerleave', reset)
      nav.removeEventListener('focusin', preview)
      nav.removeEventListener('focusout', reset)
    }
  }, [active, hover])
  return <span aria-hidden="true" ref={line} className="sliding-line" />
}
export const scrollBehavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
