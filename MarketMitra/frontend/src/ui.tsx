import { useEffect, useRef, type ReactNode } from 'react'
import { ChevronDown, Smile, Globe2, X, FileText, Instagram, Phone, MessageCircle } from 'lucide-react'
import { occasions } from './campaign'
import { languages, tones, type Brand, type Channel } from './model'

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfter?: number,
  ) {
    super(message)
  }
}
export async function api<T>(route: string, body?: unknown): Promise<T> {
  const response = await fetch(
    '/api/' + route,
    body === undefined
      ? {}
      : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) },
  ).catch(() => {
    throw Error('MarketMitra is unreachable. Check the local Python server and try again.')
  })
  const data = await response.json().catch(() => {
    throw Error('The server returned an unreadable response. Please try again.')
  })
  if (!response.ok)
    throw new ApiError(
      data.error || 'The request failed. Please retry.',
      response.status,
      data.retryAfter,
    )
  return data
}
export async function resize(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 12 * 1024 * 1024)
    throw Error('Choose a JPG, PNG or WebP up to 12 MB.')
  const img = await createImageBitmap(file)
  const scale = Math.min(1, 1200 / Math.max(img.width, img.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(img.width * scale))
  canvas.height = Math.max(1, Math.round(img.height * scale))
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = 'white'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  img.close()
  const url = canvas.toDataURL('image/jpeg', 0.85)
  if (url.length >= 1700000) throw Error('Choose a smaller photo.')
  return url
}
export function Modal({
  title,
  children,
  close,
  locked = false,
}: {
  title: string
  children: ReactNode
  close: () => void
  locked?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby="dialog-title"
      onCancel={(e) => {
        e.preventDefault()
        if (!locked) close()
      }}
      onClick={(e) => {
        if (!locked && e.target === ref.current) close()
      }}
    >
      <div className="modal">
        <div className="row">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon" disabled={locked} aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Preferences({
  value,
  update,
  occasion,
  onOccasion,
}: {
  value: Brand
  update: (b: Partial<Brand>) => void
  occasion?: string
  onOccasion?: (s: string) => void
}) {
  return (
    <>
      <div className={onOccasion ? 'pair audience' : undefined}>
        <label>
          Target audience
          <input
            maxLength={120}
            placeholder="e.g. Young professionals"
            value={value.audience}
            onChange={(e) => update({ audience: e.target.value })}
          />
        </label>
        {onOccasion && (
          <label>
            Occasion <small>(optional)</small>
            <input
              list="occasion-list"
              placeholder="e.g. Diwali"
              maxLength={60}
              value={occasion || ''}
              onChange={(e) => onOccasion(e.target.value)}
            />
            <datalist id="occasion-list">
              {occasions.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </label>
        )}
      </div>
      <div className="pair">
        {(['tone', 'language'] as const).map((k) => (
          <label key={k}>
            {k === 'tone' ? 'Tone of voice' : 'Language'}
            <span className="select">
              {k === 'tone' ? <Smile /> : <Globe2 />}
              <select value={value[k]} onChange={(e) => update({ [k]: e.target.value })}>
                {(k === 'tone' ? tones : languages).map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
              <ChevronDown />
            </span>
          </label>
        ))}
      </div>
    </>
  )
}
export function ChannelIcon({ channel }: { channel: Channel }) {
  switch (channel) {
    case 'Instagram':
      return <Instagram className="insta" />
    case 'Facebook':
      return (
        <svg viewBox="0 0 24 24" fill="#1877f2">
          <circle cx="12" cy="12" r="12" />
          <path fill="white" d="M10 24V14H7v-4h3V8q0-5 5-5l3 .3V7h-2q-2 0-2 2v1h4l-.7 4H14v10Z" />
        </svg>
      )
    case 'WhatsApp':
      return (
        <span className="whatsapp">
          <MessageCircle fill="currentColor" />
          <Phone size={10} color="white" fill="white" />
        </span>
      )
    case 'LinkedIn':
      return (
        <svg viewBox="0 0 24 24">
          <rect width="24" height="24" rx="3" fill="#0a77b8" />
          <path
            fill="white"
            d="M4 9h3.4v11H4zM9.5 9h3.3v1.6Q14 8.7 16.3 8.7q4 0 4 4.7V20h-3.5v-6q0-2.2-1.8-2.2-2.1 0-2.1 2.5V20H9.5Z"
          />
          <circle fill="white" cx="5.7" cy="5.5" r="2" />
        </svg>
      )
    case 'Description':
      return <FileText />
  }
}
