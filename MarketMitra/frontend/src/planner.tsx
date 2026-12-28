import { useState } from 'react'
import { CalendarPlus, Copy, Download } from 'lucide-react'
import { planFor, type Entry } from './model'
import { downloadText } from './campaign'
import type { Recent } from './studio-tools'
import { api } from './ui'

const iso = (d: Date) =>
  [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-')
const escapeICS = (s: string) =>
  s
    .replaceAll('\\', '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/[,;]/g, (c) => '\\' + c)
function fold(s: string) {
  let str = '',
    size = 0
  const encoder = new TextEncoder()
  for (const c of s) {
    const n = encoder.encode(c).length
    if (size + n > 74) {
      str += '\r\n '
      size = 1
    }
    str += c
    size += n
  }
  return str
}
export function Planner({
  item,
  items,
  copy,
  task,
}: {
  item: Entry | null
  items: Recent[]
  copy: (s: string) => Promise<void>
  task: (label: string, fn: () => Promise<void>) => void
}) {
  const [selected, setSelected] = useState(item)
  const [start, date] = useState(iso(new Date()))
  const day = (i: number) => {
    const d = new Date((start || iso(new Date())) + 'T12:00:00')
    d.setDate(d.getDate() + i)
    return d
  }
  const plan = selected ? planFor(selected) : []
  function calendar() {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
    const events = plan.flatMap(([topic, channel, post], i) => [
      'BEGIN:VEVENT',
      'UID:' + crypto.randomUUID() + '@marketmitra.local',
      'DTSTAMP:' + stamp,
      'DTSTART;VALUE=DATE:' + iso(day(i)).replaceAll('-', ''),
      'DTEND;VALUE=DATE:' + iso(day(i + 1)).replaceAll('-', ''),
      'SUMMARY:' + escapeICS(channel + ' · ' + selected?.product.product + ' · ' + topic),
      'DESCRIPTION:' + escapeICS(post),
      'END:VEVENT',
    ])
    downloadText(
      'MarketMitra-plan.ics',
      [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//MarketMitra//Weekly Planner//EN',
        ...events,
        'END:VCALENDAR',
        '',
      ]
        .map(fold)
        .join('\r\n'),
    )
  }
  if (!selected && !items.length) return <p>Generate content in Studio to plan your first week.</p>
  return (
    <>
      <div className="pair">
        <label>
          Campaign
          <select
            aria-label="Campaign"
            value={selected?.id ?? 'choose'}
            onChange={(e) => {
              const id = e.target.value
              if (id === item?.id) setSelected(item)
              else task('Opening draft', async () => setSelected(await api<Entry>('history/' + id)))
            }}
          >
            {!item && (
              <option disabled value="choose">
                Select a draft
              </option>
            )}
            {item && <option value={item.id}>{item.product.product} · Current</option>}
            {items
              .filter((r) => r.id !== item?.id)
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} · {r.language} · {new Date(r.created).toLocaleString()}
                </option>
              ))}
          </select>
        </label>
        <label>
          Start date
          <input
            type="date"
            value={start}
            min="1900-01-01"
            max="9998-12-31"
            onChange={(e) => date(e.target.value)}
          />
        </label>
      </div>
      {selected && Object.values(selected.content).some((v) => !v) ? (
        <p>Open this campaign in History and continue generation to finish the missing channels.</p>
      ) : (
        selected && (
          <>
            <div className="plan">
              {plan.map(([topic, where, text], i) => (
                <details key={i}>
                  <summary>
                    {day(i).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} · {topic}
                    <small>{where}</small>
                  </summary>
                  <div className="caption">{text}</div>
                  <button className="link" onClick={() => copy(text)}>
                    <Copy />
                    Copy text
                  </button>
                </details>
              ))}
            </div>
            <div className="pair">
              <button
                disabled={!start}
                className="outline"
                onClick={() =>
                  downloadText(
                    'MarketMitra-week.txt',
                    plan
                      .map(([a, b, c], i) => iso(day(i)) + ' · ' + a + ' · ' + b + '\n\n' + c)
                      .join('\n\n————\n\n'),
                  )
                }
              >
                <Download />
                Download plan
              </button>
              <button disabled={!start} className="primary" onClick={calendar}>
                <CalendarPlus />
                Export calendar
              </button>
            </div>
            <small>
              Import the .ics file into your calendar for all-day reminders. Posts are never published
              automatically.
            </small>
          </>
        )
      )}
    </>
  )
}
