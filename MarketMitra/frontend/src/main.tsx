import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Sparkles,
  History,
  Palette,
  Plus,
  SlidersHorizontal,
  ChevronRight,
  PanelRight,
  Copy,
  RotateCw,
  PencilLine,
  CalendarDays,
  Trash2,
  ChevronDown,
  Check,
  Upload,
  ImagePlus,
  WandSparkles,
  Star,
  LoaderCircle,
  LogOut,
  Target,
  LayoutGrid,
  ScanLine,
  FileText,
  CircleCheck,
  Download,
  CircleAlert,
  ListChecks,
} from 'lucide-react'
import '@fontsource-variable/inter'
import './style.css'
import './studio.css'
import '@fontsource-variable/manrope'
import '@fontsource/instrument-serif/latin-italic.css'
import './theme.css'
import './workbench.css'
import './writing.css'
import { Assistant, VariationBar } from './assistant'
import { lengths, type Length } from './model'
import { ProductStage } from './product-stage'
import { Landing, Access, Logo, type Page } from './welcome'
import { Planner } from './planner'
import { CopyChecks, Library, SlidingLine, scrollBehavior, type Recent } from './studio-tools'
import { exportCopy, downloadText } from './campaign'
import {
  blank,
  channels,
  emptyBrand,
  factsOf,
  goals,
  sample,
  type Brand,
  type Channel,
  type Entry,
  type Profile,
  type Product,
} from './model'
import { api, ApiError, resize, Modal, Preferences, ChannelIcon } from './ui'

type Screen =
  | 'brand'
  | 'history'
  | 'account'
  | 'review'
  | 'plan'
  | 'edit'
  | 'photo'
  | 'inspect'
  | 'ai'
  | 'new'
  | 'assistant'
  | 'checks'

type Observation = {
  product: string
  features: string
  uncertain?: string
  category?: string
  composition?: string
}

function App() {
  const [user, setUser] = useState<Profile>({ email: null, brand: emptyBrand })
  const [brand, setBrand] = useState(emptyBrand)
  const [p, setP] = useState(sample.product)
  const [entry, setEntry] = useState<Entry | null>(sample)
  const [channel, select] = useState<Channel>('Instagram')
  const [online, setOnline] = useState<boolean | null>(null)
  const [screen, setScreen] = useState<Screen>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  const [copied, setCopied] = useState('')
  const copyTimer = useRef(0)
  const [edit, setEdit] = useState('')
  const [recent, setRecent] = useState<Recent[]>([])
  const [remove, setRemove] = useState('')
  const [page, setPage] = useState<Page>(window.location.pathname as Page)
  const [modelName, setModel] = useState('')
  const [visionName, setVision] = useState('')
  const [connection, setConnection] = useState('')
  const go = (route: Page, replace = false) => {
    if (route !== location.pathname)
      window.history[replace ? 'replaceState' : 'pushState']({}, '', route)
    pause.current = true
    setPage(route)
    setScreen(undefined)
    setError('')
    window.scrollTo({ top: 0 })
  }
  useEffect(() => {
    const pop = () => {
      pause.current = true
      setPage(location.pathname as Page)
      setScreen(undefined)
      setError('')
    }
    window.addEventListener('popstate', pop)
    return () => window.removeEventListener('popstate', pop)
  }, [])
  useEffect(() => {
    const title = {
      '/': 'Product descriptions and social captions',
      '/sign-in': 'Sign in',
      '/sign-up': 'Create account',
      '/studio': 'Content studio',
    }[page]
    document.title = 'MarketMitra · ' + title
    if (user.email && page.startsWith('/sign-')) go('/studio', true)
  }, [page, user.email])
  const [viewPhoto, setViewPhoto] = useState('')
  const enlarge = (src: string) => {
    setViewPhoto(src)
    show('photo')
  }
  const [seen, setSeen] = useState<Observation>({ product: '', features: '' })
  const [fromImage, setFromImage] = useState<string[]>([])
  const [approved, setApproved] = useState<string[]>([])
  const [review, setReview] = useState(p)
  const [variation, setVariation] = useState(0)
  const [size, setSize] = useState<Length>('Medium')
  const [count, setCount] = useState(3)
  const [progress, setProgress] = useState('')
  const pause = useRef(false)
  const [drag, setDrag] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const output = useRef<HTMLElement>(null)
  const timer = useRef<number>(0)
  const status = async (verify = false) => {
    setConnection('')
    try {
      const s = await api<{
        online: boolean
        model: string
        vision: string
        verified?: boolean
        visionAvailable?: boolean
      }>(verify ? 'check-groq' : 'status', verify ? {} : undefined)
      setOnline(s.online)
      setModel(s.model)
      setVision(s.vision)
      if (s.verified)
        setConnection(
          s.visionAvailable
            ? 'Groq verified both models for this key.'
            : 'Writing is available. Check access to the photo model.',
        )
      else if (verify) setConnection('No Groq key found. Save .env and try again.')
    } catch (e) {
      if (verify) throw e
      setOnline(false)
    }
  }
  useEffect(() => {
    api<Profile>('me')
      .then(async (data) => {
        setUser(data)
        if (
          data.email ||
          data.brand.name ||
          data.brand.audience ||
          data.brand.voice ||
          data.brand.cta ||
          data.brand.avoid ||
          data.brand.language !== emptyBrand.language ||
          data.brand.tone !== emptyBrand.tone
        ) {
          setP((prev) => (prev === sample.product ? blank(data.brand) : prev))
          setEntry((prev) => (prev === sample ? null : prev))
        }
        return status()
      })
      .catch(() => setError('Could not connect to MarketMitra. Reload to retry.'))
    const refresh = () => {
      if (!document.hidden) void status()
    }
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  const show = (s?: Screen) => {
    setError('')
    setScreen(s)
    setRemove('')
  }
  const close = () => show()
  const notice = (text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = window.setTimeout(() => setMessage(''), 2400)
  }
  async function task(label: string, fn: () => Promise<void>) {
    if (busy) return
    setBusy(label)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      setBusy('')
    }
  }
  const update = (patch: Partial<Product>) =>
    setP((prev) => ({
      ...prev,
      ...(patch.product !== undefined && patch.product !== prev.product ? { category: '' } : {}),
      ...(prev.name === sample.product.name && patch.product !== undefined
        ? { name: user.brand.name }
        : {}),
      ...patch,
    }))
  const reset = (defaults = user.brand) => {
    pause.current = true
    setP(blank(defaults))
    setEntry(null)
    setFromImage([])
    select('Instagram')
    setVariation(0)
    close()
  }
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      clearTimeout(copyTimer.current)
      setCopied(text)
      copyTimer.current = window.setTimeout(() => setCopied(''), 1500)
      notice('Copied to clipboard')
    } catch {
      setError('Allow clipboard access or select the text to copy it.')
    }
  }
  const loadHistory = async () => setRecent(await api<Recent[]>('history'))
  const browse = () => {
    show('history')
    setRecent([])
    void task('Loading history', loadHistory)
  }
  const restore = (item: Entry, preferred: Channel = 'Instagram') => {
    setEntry(item)
    pause.current = true
    setP(item.product)
    setSize(item.studio?.size ?? 'Medium')
    setCount(item.mode === 'ai' ? (item.studio?.count ?? 3) : 3)
    setFromImage([])
    close()
    select(preferred)
  }
  const inspect = async (photo: string, hasProduct = !!p.product) => {
    show('inspect')
    setSeen({ product: '', features: '' })
    const info = await api<Observation>('analyze', { photo })
    setSeen(info)
    setApproved(hasProduct ? [] : [info.product.slice(0, 100)])
  }
  const upload = (file?: File) => {
    if (file)
      void task('Reading photo', async () => {
        const photo = await resize(file)
        const clearSample = entry?.mode === 'example' && p.product === sample.product.product
        setP({
          ...(clearSample ? { ...blank(user.brand), tone: p.tone, language: p.language } : p),
          photo,
          category: '',
          filename: file.name.slice(0, 255),
        })
        if (clearSample) setEntry(null)
        setFromImage([])
        notice(
          online
            ? 'Photo added. Choose Analyze to send it to Groq.'
            : 'Photo added. Enter the details manually.',
        )
      })
  }
  const reviewProduct = (product: Product, again = false) => {
    setReview(product)
    setApproved([...factsOf(product.features), ...(product.category ? [product.category] : [])])
    setVariation((v) => (again ? v + 1 : 0))
    show('review')
  }
  // Only retry an explicit rate-limit response. A timeout might already have saved a draft.
  const groqRequest = async (route: string, data: unknown, background = false) => {
    try {
      return await api<Entry>(route, data)
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 429 || !e.retryAfter || e.retryAfter > 30) throw e
      const label = busy
      for (let sec = e.retryAfter; sec > 0; sec--) {
        if (background && pause.current) throw e
        const next = 'Groq limit · retrying in ' + sec + 's'
        if (background) setProgress(next)
        else setBusy(next)
        await new Promise((resolve) => window.setTimeout(resolve, 1000))
      }
      if (background && pause.current) throw e
      if (background) setProgress('Resuming generation…')
      else setBusy(label || 'Writing with Groq')
      return api<Entry>(route, data)
    }
  }
  const complete = async (first: Entry, initial = false, skipped?: Channel) => {
    if (!first.studio || progress) return
    pause.current = false
    let item = first
    const order = [channel, ...channels.filter((c) => c !== channel)]
    const desired = first.studio.count
    try {
      setError('')
      for (const c of order) {
        if (initial && (first.partial === c || skipped === c)) continue
        let i = item.studio?.channels[c]?.options.length ?? (item.content[c] ? 1 : 0)
        while (i < desired) {
          if (pause.current) return
          setProgress(
            'Writing ' + c + ' · ' + (order.indexOf(c) + 1) + ' of ' + order.length + ' channels',
          )
          try {
            item = await groqRequest(
              'extend',
              {
                id: item.id,
                revision: item.revision,
                channel: c,
                index: i,
                batch: true,
              },
              true,
            )
          } catch (err) {
            // A copy review failure belongs to one channel. Keep the rest of the queue moving.
            if (err instanceof ApiError && err.status === 422) break
            throw err
          }
          const completed = item.studio?.channels[c]?.options.length ?? 0
          if (completed <= i) throw Error('No new versions arrived. Please try again.')
          i = completed
          const result = item
          setEntry((prev) =>
            prev?.id === result.id && (prev.revision ?? 0) <= (result.revision ?? 0) ? result : prev,
          )
          if (result.partial === c) break
        }
      }
    } catch (e) {
      if (!pause.current) setError(e instanceof Error ? e.message : 'Writing paused. Try again.')
    } finally {
      setProgress('')
    }
  }
  const apply = async (op: string, params: Record<string, unknown> = {}) => {
    if (!entry?.id || busy || (progress && op !== 'select')) return false
    let ok = false
    await task(op === 'refine' || op === 'regenerate' ? 'Writing with Groq' : 'Saving', async () => {
      const result = await groqRequest(op, {
        id: entry.id,
        revision: entry.revision,
        channel,
        ...params,
      })
      setEntry((prev) =>
        prev?.id === result.id && (prev.revision ?? 0) <= (result.revision ?? 0) ? result : prev,
      )
      if (result.partial) notice('Saved the versions that passed review.')
      ok = true
    })
    return ok
  }
  const generate = (mode: 'ai' | 'template') =>
    void task(mode === 'ai' ? 'Writing with Groq' : 'Creating draft', async () => {
      const selected = factsOf(review.features).filter((f) => approved.includes(f))
      const product = {
        ...review,
        category: review.category && approved.includes(review.category) ? review.category : '',
        features: selected.join(', ').length <= 500 ? selected.join(', ') : selected.join(','),
      }
      const request = {
        batch: true,
        product,
        mode,
        variant: variation,
        approved: true,
        size,
        count,
        channel,
        progressive: true,
      }
      let item: Entry
      let skipped: Channel | undefined
      try {
        item = await groqRequest('generate', request)
      } catch (err) {
        // If the whole first channel fails review, start with the next one.
        // Never save an empty campaign or repeat a request after an ambiguous failure.
        if (mode !== 'ai' || !(err instanceof ApiError) || err.status !== 422) throw err
        skipped = channel
        const next = channels.find((c) => c !== channel)!
        setBusy('Checking ' + next + ' drafts')
        item = await groqRequest('generate', { ...request, channel: next })
        select(next)
      }
      setEntry(item)
      setP(item.product)
      close()
      notice(
        skipped
          ? skipped + ' needs another attempt. Other drafts are saved.'
          : item.partial
            ? 'Saved the versions that passed review.'
            : 'Saved to history',
      )
      if (mode === 'ai') void complete(item, true, skipped)
      if (window.innerWidth < 880)
        window.setTimeout(
          () => output.current?.scrollIntoView({ behavior: scrollBehavior(), block: 'start' }),
          100,
        )
    })
  const toggle = (value: string) =>
    setApproved((arr) => (arr.includes(value) ? arr.filter((x) => x !== value) : [...arr, value]))
  const checkRow = (value: string, source: string) => (
    <label className="checkrow" key={value}>
      <input type="checkbox" checked={approved.includes(value)} onChange={() => toggle(value)} />
      <span>{value}</span>
      <small>{source}</small>
    </label>
  )
  const option = entry?.studio?.channels[channel]
  const selected = option?.options[option.selected]
  const missing =
    entry?.mode === 'ai' && entry.studio
      ? channels.reduce(
          (total, c) =>
            total +
            Math.max(
              0,
              (entry.studio?.count ?? 1) -
                (entry.studio?.channels[c]?.options.length ?? (entry.content[c] ? 1 : 0)),
            ),
          0,
        )
      : 0
  const current = entry?.content[channel] || ''
  const tagBlock = current.match(/(?:\s*#[\p{L}\p{N}\p{M}_]+)+\s*$/u)?.[0].trim()
  const initials = user.email ? user.email[0].toUpperCase() : 'G'
  const dirty =
    entry && Object.keys(p).some((k) => entry.product[k as keyof Product] !== p[k as keyof Product])
  const planner = () => {
    show('plan')
    setRecent([])
    void task('Loading campaigns', loadHistory)
  }
  const activeNav = screen === 'history' || screen === 'brand' || screen === 'plan' ? screen : 'studio'
  const title = {
    assistant: 'AI assistant',
    checks: 'Check ' + channel + ' copy',
    brand: 'Brand kit',
    account: 'Your account',
    review: 'Review product facts',
    history: 'History',
    edit: 'Edit ' + (channel === 'Description' ? 'description' : channel + ' caption'),
    photo: 'Product photo',
    plan: '7-day content plan',
    ai: 'Groq Cloud',
    inspect: 'Photo suggestions',
    new: 'Start a new product?',
  }
  const errorBox = error && (
    <div className="error" role="alert">
      <CircleAlert />
      {error}
    </div>
  )
  const loading = busy && (
    <div className="loading" role="status">
      <span className="working">
        <LoaderCircle className="spin" />
        <Sparkles />
      </span>
      {busy}…
    </div>
  )
  if (page === '/') return <Landing go={go} signedIn={!!user.email} />
  if (page === '/sign-in' || page === '/sign-up') {
    const signup = page === '/sign-up'
    return (
      <Access
        key={page}
        go={go}
        signup={signup}
        busy={!!busy}
        error={error}
        submit={(fields) =>
          void task('Connecting', async () => {
            const profile = await api<Profile>(signup ? 'register' : 'login', Object.fromEntries(fields))
            setUser(profile)
            reset(profile.brand)
            go('/studio', true)
            notice(signup ? 'Account created' : 'Signed in')
          })
        }
      />
    )
  }
  return (
    <>
      <header className="work-header">
        <div className="shell top">
          <Logo go={go} />
          <nav aria-label="Main">
            <SlidingLine active={activeNav} hover />
            <button
              className={activeNav === 'studio' ? 'active' : ''}
              onClick={() => window.scrollTo({ top: 0, behavior: scrollBehavior() })}
            >
              <LayoutGrid />
              Studio
            </button>
            <button className={activeNav === 'history' ? 'active' : ''} onClick={browse}>
              <History />
              History
            </button>
            <button
              className={activeNav === 'brand' ? 'active' : ''}
              onClick={() => {
                setBrand(user.brand)
                show('brand')
              }}
            >
              <Palette />
              Brand kit
            </button>
            <button className={activeNav === 'plan' ? 'active' : ''} onClick={planner}>
              <CalendarDays />
              Planner
            </button>
          </nav>
          <div className="account">
            <button
              className="status"
              onClick={() => {
                show('ai')
                void status()
              }}
            >
              <i className={online ? 'green' : ''} />
              {online === false ? 'Set up Groq' : 'Groq Cloud'}
            </button>
            <button
              className="avatar"
              aria-label="Account"
              onClick={() => {
                if (user.email) show('account')
                else go('/sign-in')
              }}
            >
              <span>{initials}</span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="shell workbench">
        <div className="intro row">
          <div className="project-crumb">
            <h1>Product studio</h1>
            <ChevronRight />
            <span>{p.product || 'New product'}</span>
          </div>
          <button
            className="outline"
            onClick={() => {
              if (
                (entry?.mode === 'example' && p === sample.product) ||
                (!dirty && entry) ||
                (!entry && !p.product && !p.photo && !p.features && !p.price)
              )
                reset()
              else show('new')
            }}
          >
            <Plus />
            New product
          </button>
        </div>
        {!screen && errorBox}
        <div className="workspace">
          <form
            className="panel details"
            onSubmit={(e) => {
              e.preventDefault()
              if (!p.product.trim()) return setError('Enter a product name.')
              reviewProduct(p)
            }}
          >
            <div className="row">
              <h2>
                <SlidersHorizontal />
                Product details
              </h2>
              {p.name && (
                <button
                  type="button"
                  className="brandname"
                  title="Brand kit"
                  onClick={() => {
                    setBrand({ ...user.brand, name: p.name })
                    show('brand')
                  }}
                >
                  <Palette />
                  {p.name}
                </button>
              )}
            </div>
            <input
              hidden
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              aria-label="Choose product photo"
              onChange={(e) => {
                upload(e.target.files?.[0])
                e.target.value = ''
              }}
            />
            <div
              className={'photo' + (drag ? ' drag' : '') + (!p.photo ? ' empty' : '')}
              onDragOver={(e) => {
                e.preventDefault()
                setDrag(true)
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDrag(false)
                upload(e.dataTransfer.files[0])
              }}
            >
              {p.photo ? (
                <>
                  <button
                    className="thumb"
                    type="button"
                    aria-label="View product photo"
                    onClick={() => enlarge(p.photo)}
                  >
                    <img src={p.photo} alt="" />
                  </button>
                  <div className="filename">
                    <strong>{p.filename}</strong>
                    <div>
                      <button type="button" onClick={() => input.current?.click()}>
                        <Upload />
                        Change photo
                      </button>
                      {p.photo.startsWith('data:') && online && (
                        <button
                          type="button"
                          title="Send this photo to Groq for analysis"
                          onClick={() => task('Analyzing with Groq', () => inspect(p.photo))}
                        >
                          <ScanLine />
                          Analyze with Groq
                        </button>
                      )}
                    </div>
                  </div>
                  <button
                    className="icon remove"
                    aria-label="Remove photo"
                    type="button"
                    onClick={() => {
                      update({ photo: '', filename: '', category: '' })
                      setFromImage([])
                    }}
                  >
                    <Trash2 />
                  </button>
                </>
              ) : (
                <button type="button" onClick={() => input.current?.click()}>
                  <ImagePlus />
                  <span>
                    Upload product photo<small>JPG, PNG or WebP up to 12 MB</small>
                  </span>
                </button>
              )}
            </div>
            <div className="pair nameprice">
              <label>
                Product name <span className="required">*</span>
                <input
                  required
                  maxLength={100}
                  value={p.product}
                  onChange={(e) => update({ product: e.target.value })}
                  placeholder="e.g. Cotton saree"
                />
              </label>
              <label>
                Price{' '}
                <span className="money">
                  <span>₹</span>
                  <input
                    aria-label="Price"
                    inputMode="decimal"
                    maxLength={12}
                    pattern="[0-9]{1,9}([.][0-9]{1,2})?"
                    title="Use up to 9 digits and 2 decimals"
                    value={p.price}
                    onChange={(e) => update({ price: e.target.value })}
                    placeholder="0.00"
                  />
                </span>
              </label>
            </div>
            <label>
              Key features
              <textarea
                maxLength={500}
                rows={3}
                placeholder="Add features separated by commas"
                value={p.features}
                onChange={(e) => update({ features: e.target.value })}
              />
            </label>
            <Preferences
              value={p}
              update={update}
              occasion={p.occasion}
              onOccasion={(occasion) => update({ occasion })}
            />
            <div className="pair generation-settings">
              <label>
                Caption length
                <select value={size} onChange={(e) => setSize(e.target.value as Length)}>
                  {Object.entries(lengths).map(([k, v]) => (
                    <option key={k} value={k}>
                      {k} · {v}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Variations
                <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <option key={i}>{i}</option>
                  ))}
                </select>
              </label>
            </div>
            <button disabled={!!busy || !!progress} className="primary generate">
              <WandSparkles />
              Generate content
            </button>
          </form>
          <ProductStage key={p.filename + p.photo.length} product={p} notify={notice} />
          <section className="panel result" ref={output}>
            <div className="row">
              <h2>
                <PanelRight />
                Generated copy
              </h2>
              {entry && (
                <div className="preview-tools">
                  <button
                    className="outline small"
                    disabled={Object.values(entry.content).some((v) => !v)}
                    title="7-day plan"
                    aria-label="7-day plan"
                    onClick={planner}
                  >
                    <CalendarDays />
                    <span>7-day plan</span>
                  </button>
                  <button
                    className="outline small export"
                    disabled={Object.values(entry.content).some((v) => !v)}
                    aria-label="Download all content"
                    title="Download all content"
                    onClick={() => {
                      downloadText('MarketMitra-content.txt', exportCopy(entry))
                      notice('Download started')
                    }}
                  >
                    <Download />
                  </button>
                </div>
              )}
            </div>
            <div className="tabs" role="tablist" aria-label="Content type">
              <SlidingLine active={channel} />
              {channels.map((c) => (
                <button
                  role="tab"
                  aria-label={c}
                  aria-selected={c === channel}
                  tabIndex={channel === c ? 0 : -1}
                  onKeyDown={(e) => {
                    const i = channels.indexOf(c)
                    const target = {
                      ArrowLeft: (i + channels.length - 1) % channels.length,
                      ArrowRight: (i + 1) % channels.length,
                      Home: 0,
                      End: channels.length - 1,
                    }[e.key as 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End']
                    if (target === undefined) return
                    e.preventDefault()
                    const next = e.currentTarget.parentElement?.querySelectorAll('button')[target]
                    next?.focus()
                    next?.click()
                  }}
                  key={c}
                  onClick={(e) => {
                    select(c)
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' })
                  }}
                >
                  <ChannelIcon channel={c} />
                  <span>{c}</span>
                </button>
              ))}
            </div>
            {entry && (progress || missing > 0) && (
              <div className="job" role="status">
                {progress ||
                  (missing === 1 ? '1 variation remaining' : missing + ' variations remaining')}
                {progress ? (
                  <button
                    onClick={() => {
                      pause.current = true
                      setProgress('Finishing this batch…')
                    }}
                  >
                    Pause
                  </button>
                ) : (
                  <button disabled={!!busy} onClick={() => complete(entry)}>
                    Finish remaining
                  </button>
                )}
              </div>
            )}
            {entry && !current ? (
              <div className="placeholder">
                <h3>{channel} is in the queue</h3>
                <p>
                  {progress
                    ? 'You can read and copy completed drafts now.'
                    : 'Choose Finish remaining to write this draft first.'}
                </p>
              </div>
            ) : entry ? (
              <>
                {entry.id && (
                  <VariationBar
                    entry={entry}
                    channel={channel}
                    busy={!!busy}
                    open={() => {
                      if (progress) {
                        pause.current = true
                        setProgress('Finishing this batch…')
                      }
                      show('assistant')
                    }}
                    select={(index) => apply('select', { index })}
                  />
                )}
                {dirty && (
                  <small className="changed">
                    Showing your previous result. Generate to apply changes.
                  </small>
                )}
                <div className="copybody" key={entry.id + channel + option?.selected} role="tabpanel">
                  <div className="copy-title">
                    <strong>
                      {selected
                        ? selected.angle + ' · ' + selected.size
                        : channel === 'Description'
                          ? 'Product listing'
                          : channel + ' caption'}
                    </strong>
                    <small>
                      {
                        current
                          .split(/\n\n(?:Keywords|కీలక పదాలు|मुख्य शब्द)\n/)[0]
                          .split(/\s+/)
                          .filter((w) => !w.startsWith('#') && /[\p{L}\p{N}]/u.test(w)).length
                      }{' '}
                      words
                    </small>
                  </div>
                  <div
                    className="caption"
                    lang={
                      { English: 'en', Telugu: 'te', Hindi: 'hi' }[
                        selected?.language ?? entry.product.language
                      ]
                    }
                  >
                    {current
                      .replace(/(?:\s*#[\p{L}\p{N}\p{M}_]+)+\s*$/u, '')
                      .split(/\n\n+/)
                      .map((paragraph, n) => (
                        <div key={n}>
                          {paragraph
                            .split(/(#[\p{L}\p{N}\p{M}_]+)/gu)
                            .map((s, i) => (s.startsWith('#') ? <span key={i}>{s}</span> : s))}
                        </div>
                      ))}
                  </div>
                  {tagBlock && (
                    <div className="tag-panel">
                      <div className="copy-title">
                        <strong>Hashtags</strong>
                        <button onClick={() => copy(tagBlock)} aria-label="Copy hashtags">
                          <Copy />
                          Copy tags
                        </button>
                      </div>
                      <div className="hashtags">
                        {tagBlock.split(/\s+/).map((tag, i) => (
                          <button key={i} title={'Copy ' + tag} onClick={() => copy(tag)}>
                            {tag}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
                <div className="actions">
                  <button
                    disabled={!!progress || !!busy}
                    onClick={() => {
                      if (online && entry.mode === 'ai' && !dirty) {
                        show('assistant')
                        void apply('regenerate')
                      } else reviewProduct(p.product.trim() ? p : entry.product, true)
                    }}
                  >
                    <RotateCw />
                    Regenerate
                  </button>
                  <button
                    disabled={!!progress || !!busy}
                    onClick={() => {
                      setEdit(current)
                      show('edit')
                    }}
                  >
                    <PencilLine />
                    Edit
                  </button>
                  <button
                    disabled={!!progress || !!busy}
                    aria-label="Check copy"
                    title="Check copy"
                    className="open-checks"
                    onClick={() => {
                      setEdit(current)
                      show('checks')
                    }}
                  >
                    <ListChecks />
                    <span>Check copy</span>
                  </button>
                  <button
                    className={'copy' + (copied === current ? ' success' : '')}
                    aria-label={channel === 'Description' ? 'Copy description' : 'Copy caption'}
                    onClick={() => copy(current)}
                  >
                    {copied === current ? (
                      <>
                        <Check />
                        Copied!
                      </>
                    ) : (
                      <>
                        <Copy />
                        {channel === 'Description' ? 'Copy description' : 'Copy caption'}
                      </>
                    )}
                  </button>
                </div>
              </>
            ) : (
              <div className="placeholder">
                <div>
                  <WandSparkles />
                </div>
                <h3>Your preview will appear here</h3>
                <p>Enter a product name and generate content to see your captions and description.</p>
              </div>
            )}
          </section>
        </div>
      </main>
      {message && (
        <div className="toast" role="status">
          <CircleCheck />
          {message}
        </div>
      )}

      {screen && (
        <Modal close={close} title={title[screen]} locked={!!busy}>
          {screen === 'assistant' && entry && (
            <Assistant
              entry={entry}
              channel={channel}
              busy={!!busy}
              online={!!online}
              locked={!!progress}
              apply={apply}
            />
          )}
          {screen === 'new' && (
            <>
              <p>Starting over clears the current form. Generated drafts stay in History.</p>
              <button className="primary" onClick={() => reset()}>
                New product
              </button>
            </>
          )}
          {screen === 'photo' && <img className="full" src={viewPhoto} alt="Product" />}
          {screen === 'review' && (
            <>
              <p>Check the details to include. Remove anything you can’t confirm.</p>
              <label className="goal">
                Campaign goal
                <span className="select">
                  <Target />
                  <select
                    value={review.goal ?? goals[0]}
                    onChange={(e) => setReview({ ...review, goal: e.target.value as Product['goal'] })}
                  >
                    {goals.map((g) => (
                      <option key={g}>{g}</option>
                    ))}
                  </select>
                  <ChevronDown />
                </span>
              </label>
              <div className="facts">
                <div className="checkrow">
                  <Check />
                  <strong>{review.product}</strong>
                  <small>{fromImage.includes(review.product) ? 'Photo' : 'Product'}</small>
                </div>
                {review.category && (
                  <label className="checkrow">
                    <input
                      type="checkbox"
                      checked={approved.includes(review.category)}
                      onChange={() => toggle(review.category!)}
                    />
                    <span>{review.category}</span>
                    <small>Category</small>
                  </label>
                )}
                {review.occasion && (
                  <div className="checkrow">
                    <Check />
                    <span>{review.occasion}</span>
                    <small>Occasion</small>
                  </div>
                )}
                {review.price && (
                  <div className="checkrow">
                    <Check />
                    <span>₹{review.price}</span>
                    <small>Price</small>
                  </div>
                )}
                {review.cta && (
                  <div className="checkrow">
                    <Check />
                    <span>{review.cta}</span>
                    <small>Invitation</small>
                  </div>
                )}
                {review.name && (
                  <div className="checkrow">
                    <Check />
                    <span>{review.name}</span>
                    <small>Brand</small>
                  </div>
                )}
                {Array.from(new Set(factsOf(review.features))).map((f) =>
                  checkRow(f, fromImage.includes(f) ? 'Photo' : 'Product details'),
                )}
              </div>
              <small>
                {[review.tone, review.language, review.audience].filter(Boolean).join(' · ')}
              </small>
              {online && (
                <small>
                  Groq receives the approved details for writing. {size} · {lengths[size]} words ·{' '}
                  {count} per channel. {channel} first.{' '}
                  {['Long', 'Detailed'].includes(size) && 'WhatsApp stays at 80–120 words.'} Quick draft
                  uses one short template per channel.
                </small>
              )}
              {!online && (
                <p>
                  Add GROQ_API_KEY to the project .env file to enable AI. Quick drafts use a short
                  offline template.
                </p>
              )}
              {!busy && (
                <div className="buttons">
                  {online && (
                    <button className="primary" onClick={() => generate('ai')}>
                      <Sparkles />
                      Confirm & generate
                    </button>
                  )}
                  <button className={online ? 'link' : 'primary'} onClick={() => generate('template')}>
                    Use quick draft
                  </button>
                </div>
              )}
              {busy && (
                <small>Preparing {channel} first. The other channels will continue in Studio.</small>
              )}
            </>
          )}
          {screen === 'inspect' && (
            <>
              <p>
                Check each observation against your photo. Select only details you can verify.
                {p.product && seen.product && p.product !== seen.product
                  ? ' Choosing the suggested product name replaces your current price and features.'
                  : ''}
              </p>
              <div className={busy ? 'photo-scan' : 'photo-review'}>
                <img className="inspect" alt="Uploaded product" src={p.photo} />
              </div>
              {seen.composition && <small>Scene · {seen.composition}</small>}
              {seen.uncertain && <small>Uncertain, excluded from copy · {seen.uncertain}</small>}
              {seen.product || seen.features || seen.category ? (
                <div className="facts">
                  {seen.product && checkRow(seen.product, 'Suggested name')}
                  {seen.category &&
                    seen.category !== seen.product &&
                    checkRow(seen.category, 'Possible category')}
                  {Array.from(new Set(factsOf(seen.features))).map((f) => checkRow(f, 'Photo'))}
                </div>
              ) : (
                !busy && <small>Enter the product details manually.</small>
              )}
              {!busy && (
                <div className="buttons">
                  {(seen.product || seen.features || seen.category) && (
                    <button
                      className="primary"
                      onClick={() => {
                        const name =
                          approved.includes(seen.product) && seen.product ? seen.product : p.product
                        const replaceProduct = !!p.product && p.product !== name
                        const selected = factsOf(seen.features).filter((f) => approved.includes(f))
                        const features = [
                          ...new Set([...(replaceProduct ? [] : factsOf(p.features)), ...selected]),
                        ].join(', ')
                        if (features.length > 500)
                          return setError('Choose fewer details to fit 500 characters.')
                        update({
                          product: name,
                          features,
                          category:
                            seen.category && approved.includes(seen.category) ? seen.category : '',
                          ...(replaceProduct ? { price: '' } : {}),
                        })
                        setFromImage(approved)
                        close()
                      }}
                    >
                      Apply selected details
                    </button>
                  )}
                  <button className="link" onClick={close}>
                    Enter manually
                  </button>
                </div>
              )}
            </>
          )}
          {(screen === 'edit' || screen === 'checks') && entry && (
            <>
              <textarea
                aria-label="Edit text"
                maxLength={12000}
                rows={12}
                value={edit}
                onChange={(e) => setEdit(e.target.value)}
              />
              {screen === 'checks' ? (
                <CopyChecks entry={entry} value={edit} channel={channel} update={setEdit} />
              ) : (
                <div className="row">
                  <small>{Array.from(edit).length} characters</small>
                  <button className="link" onClick={() => show('checks')}>
                    <ListChecks />
                    Check copy
                  </button>
                </div>
              )}
              {!entry.id && (
                <small>Edits to the example last until you reload or switch products.</small>
              )}
              <button
                className="primary"
                disabled={!edit.trim() || !!busy}
                onClick={() =>
                  task('Saving', async () => {
                    const content = { ...entry.content, [channel]: edit.trim() }
                    setEntry(
                      entry.id
                        ? await api<Entry>('edit', {
                            id: entry.id,
                            revision: entry.revision,
                            channel,
                            text: edit.trim(),
                          })
                        : { ...entry, content },
                    )
                    close()
                    notice('Changes saved')
                  })
                }
              >
                Save changes
              </button>
            </>
          )}
          {screen === 'history' && (
            <>
              <Library
                items={recent}
                busy={busy}
                task={task}
                copy={copy}
                open={restore}
                renderRow={(r) => (
                  <div key={r.id} className="history row">
                    <button
                      disabled={!!busy}
                      onClick={() =>
                        task('Opening', async () => restore(await api<Entry>('history/' + r.id)))
                      }
                    >
                      <FileText />
                      <span>
                        {r.title}
                        <small>
                          {new Date(r.created).toLocaleString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit',
                          })}{' '}
                          · {r.language} {r.occasion && ' · ' + r.occasion} ·{' '}
                          {r.mode === 'ai' ? 'AI draft' : 'Quick draft'}
                        </small>
                      </span>
                    </button>
                    <button
                      className={'icon favorite' + (r.favorite ? ' starred' : '')}
                      aria-label={(r.favorite ? 'Unstar ' : 'Star ') + r.title}
                      aria-pressed={!!r.favorite}
                      onClick={() =>
                        task('Updating favorite', async () => {
                          await api('favorite', { id: r.id, favorite: !r.favorite })
                          setRecent((prev) =>
                            prev.map((it) => (it.id === r.id ? { ...it, favorite: !it.favorite } : it)),
                          )
                        })
                      }
                    >
                      <Star fill={r.favorite ? 'currentColor' : 'none'} />
                    </button>
                    {remove === r.id ? (
                      <button
                        className="danger"
                        onClick={() =>
                          task('Deleting', async () => {
                            await api('delete', { id: r.id })
                            setRecent((prev) => prev.filter((v) => v.id !== r.id))
                            setRemove('')
                            if (entry?.id === r.id) {
                              setEntry(null)
                              setP(blank(user.brand))
                              setFromImage([])
                              select('Instagram')
                            }
                          })
                        }
                      >
                        Delete?
                      </button>
                    ) : (
                      <button
                        className="icon remove"
                        aria-label={'Delete ' + r.title}
                        onClick={() => setRemove(r.id)}
                      >
                        <Trash2 />
                      </button>
                    )}
                  </div>
                )}
              />
              {!user.email && (
                <small>
                  Guest history is linked to this browser session. Create an account to keep it across
                  sign-ins.
                </small>
              )}
            </>
          )}
          {screen === 'brand' && (
            <>
              <p>Set your brand and preferred writing style for this product and future drafts.</p>
              <label>
                Business name
                <input
                  value={brand.name}
                  maxLength={70}
                  onChange={(e) => setBrand({ ...brand, name: e.target.value })}
                  placeholder="Your brand"
                />
              </label>
              <label>
                Writing style
                <textarea
                  maxLength={240}
                  value={brand.voice ?? ''}
                  onChange={(e) => setBrand({ ...brand, voice: e.target.value })}
                  placeholder="Use short sentences and lead with a design detail."
                />
              </label>
              <label>
                Preferred call to action
                <input
                  value={brand.cta ?? ''}
                  maxLength={100}
                  onChange={(e) => setBrand({ ...brand, cta: e.target.value })}
                  placeholder="Message us for available colours."
                />
              </label>
              <label>
                Words to avoid
                <input
                  value={brand.avoid ?? ''}
                  maxLength={150}
                  onChange={(e) => setBrand({ ...brand, avoid: e.target.value })}
                  placeholder="luxury, exclusive, must-have"
                />
              </label>
              <Preferences value={brand} update={(change) => setBrand({ ...brand, ...change })} />
              <button
                className="primary"
                disabled={!!busy}
                onClick={() =>
                  task('Saving', async () => {
                    const saved = await api<Brand>('brand', brand)
                    setUser({ ...user, brand: saved })
                    update({ ...saved, audience: saved.audience || p.audience })
                    close()
                    notice('Brand kit saved')
                  })
                }
              >
                Save brand kit
              </button>
            </>
          )}
          {screen === 'plan' && <Planner item={entry} items={recent} copy={copy} task={task} />}
          {screen === 'ai' && (
            <>
              {online ? (
                <p>Groq key configured. Check the connection to verify model access.</p>
              ) : (
                <p>
                  Add your{' '}
                  <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">
                    Groq API key
                  </a>{' '}
                  as <code>GROQ_API_KEY</code> in the project’s <code>.env</code> file. Save it, then
                  check the connection.
                </p>
              )}
              <small>
                Writing · {modelName}
                <br />
                Photo analysis · {visionName}
              </small>
              <p>
                Groq receives approved details for writing and relevant draft history for revisions. Only
                Analyze with Groq sends a photo. Quick drafts stay on this computer.
              </p>
              {connection && <small role="status">{connection}</small>}
              <button
                className="outline"
                disabled={!!busy}
                onClick={() => task('Checking', () => status(true))}
              >
                <RotateCw />
                Check connection
              </button>
            </>
          )}
          {screen === 'account' && (
            <>
              <p>{user.email}</p>
              <button
                className="outline"
                onClick={() =>
                  task('Signing out', async () => {
                    const data = await api<Profile>('logout', {})
                    setUser(data)
                    reset(data.brand)
                    go('/')
                  })
                }
              >
                <LogOut />
                Sign out
              </button>
            </>
          )}
          {loading}
          {errorBox}
          {(screen === 'plan' || screen === 'history') && message && (
            <small role="status">{message}</small>
          )}
        </Modal>
      )}
    </>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
