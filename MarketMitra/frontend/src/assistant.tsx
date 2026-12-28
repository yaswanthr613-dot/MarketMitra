import { useState } from 'react'
import { Send, Undo2, Download, RefreshCw, History, WandSparkles } from 'lucide-react'
import type { Entry, Channel } from './model'
import { downloadText } from './campaign'

export function Assistant({
  entry,
  channel,
  apply,
  busy,
  online,
  locked,
}: {
  entry: Entry
  channel: Channel
  busy: boolean
  online: boolean
  locked: boolean
  apply: (op: string, params?: Record<string, unknown>) => Promise<boolean>
}) {
  const [input, write] = useState('')
  const s = entry.studio?.channels[channel]
  const current = entry.content[channel]
  const selected = s?.selected ?? 0
  const version = s?.options[selected]
  const versions = s?.versions ?? []
  const submit = async () => {
    if (input.trim() && (await apply('refine', { instruction: input.trim() }))) write('')
  }
  return (
    <div className="assistant">
      <div className="row">
        <strong>
          {channel} · {version?.angle || 'Original'}
        </strong>
        <button
          className="link"
          onClick={() => downloadText('MarketMitra-' + channel + '.txt', current)}
        >
          <Download /> Download
        </button>
      </div>
      <div className="assistant-copy" aria-live="polite">
        {current}
      </div>
      {s?.chat.map((turn, index) => (
        <details key={index}>
          <summary>{turn.instruction}</summary>
          <p>{turn.answer}</p>
        </details>
      ))}
      {locked ? (
        <p>Finishing the current batch. You can refine when generation pauses.</p>
      ) : !online ? (
        <p>Set GROQ_API_KEY in .env and check the Groq connection to refine this draft.</p>
      ) : (
        <>
          <div className="suggestions">
            {[
              'Make it longer',
              'More storytelling',
              'Use a luxury brand voice',
              'Translate into Telugu',
              'Strengthen the call to action',
              'Generate five completely different captions',
            ].map((v) => (
              <button key={v} onClick={() => write(v)}>
                {v}
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void submit()
            }}
          >
            <label>
              Refine this {channel === 'Description' ? 'description' : 'caption'}
              <textarea
                rows={3}
                placeholder="What would you like to change?"
                value={input}
                maxLength={700}
                onChange={(e) => write(e.target.value)}
              />
            </label>
            <div className="row">
              <button type="button" className="link" disabled={busy} onClick={() => apply('regenerate')}>
                <RefreshCw />
                Regenerate this version
              </button>
              <button className="primary" disabled={!input.trim() || busy}>
                <Send />
                Send
              </button>
            </div>
          </form>
        </>
      )}
      {versions.length > 0 && (
        <>
          <div className="row">
            <strong>
              <History /> Previous versions
            </strong>
            <button
              className="link"
              disabled={busy || locked}
              onClick={() => apply('restore', { index: 0 })}
            >
              <Undo2 />
              Undo
            </button>
          </div>
          {versions.map((item, index) => (
            <details key={item.at}>
              <summary>
                Before {item.reason} · {new Date(item.at).toLocaleTimeString()}
              </summary>
              <p>{item.options[item.selected].text}</p>
              <button
                className="link"
                disabled={busy || locked}
                onClick={() => apply('restore', { index })}
              >
                Restore this version
              </button>
            </details>
          ))}
        </>
      )}
    </div>
  )
}
export function VariationBar({
  entry,
  channel,
  open,
  select,
  busy,
}: {
  entry: Entry
  channel: Channel
  open: () => void
  select: (i: number) => void
  busy: boolean
}) {
  const state = entry.studio?.channels[channel]
  return (
    <div className="variation-row">
      <div aria-label="Caption variations" role="group">
        {state?.options.map((o, i) => (
          <button
            key={i}
            disabled={busy}
            title={o.angle}
            aria-label={'Variation ' + (i + 1) + ' ' + o.angle}
            aria-pressed={state.selected === i}
            onClick={() => select(i)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <button onClick={open}>
        <WandSparkles /> AI assistant
      </button>
    </div>
  )
}
