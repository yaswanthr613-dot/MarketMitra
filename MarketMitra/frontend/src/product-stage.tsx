import { useEffect, useRef, useState } from 'react'
import {
  Box,
  Image as ImageIcon,
  Minus,
  Plus,
  RotateCcw,
  ChevronDown,
  Maximize2,
  Minimize2,
  Camera,
  Download,
  Move3d,
  LoaderCircle,
} from 'lucide-react'
import type { Product } from './model'
import type { Shape, Viewer } from './render-product'
import { sample } from './model'

const palette = [
  ['Tangerine', '#df520b'],
  ['Plum', '#81344c'],
  ['Sage', '#567c63'],
  ['Cobalt', '#244f99'],
  ['Graphite', '#262529'],
]
export function ProductStage({
  product,
  notify,
}: {
  product: Product
  notify: (message: string) => void
}) {
  const photo = product.photo
  const [mode, setMode] = useState<'3D' | 'Photo'>(photo.startsWith('data:') ? 'Photo' : '3D')
  const [shape, choose] = useState<Shape>(
    photo === sample.product.photo ? 'Dropper' : photo ? 'Photo board' : 'Carton',
  )
  const [color, tint] = useState(palette[0][1])
  const [expanded, expand] = useState(false)
  const [failed, fail] = useState(false)
  const [saving, save] = useState(false)
  const [ready, loaded] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null)
  const renderer = useRef<Viewer | null>(null)
  const last = useRef<{ x: number; y: number; id: number } | null>(null)
  const size = product.features.match(/\b\d+(?:\.\d+)?\s*(?:ml|l|kg|g|oz)\b/i)?.[0] || ''
  const { name: brand, product: name } = product
  useEffect(() => {
    if (mode === 'Photo') return
    let cancelled = false
    const target = canvas.current!
    import('./render-product')
      .then(({ createViewer }) => {
        if (cancelled) return
        const view = createViewer(target)
        renderer.current = view
        view.reset()
        loaded(true)
      })
      .catch(() => {
        if (!cancelled) fail(true)
      })
    return () => {
      cancelled = true
      renderer.current?.dispose()
      renderer.current = null
      loaded(false)
    }
  }, [mode])
  useEffect(() => {
    if (ready) renderer.current?.update({ shape, color, brand, name, size, photo })
  }, [ready, shape, color, brand, name, size, photo])
  useEffect(() => {
    if (!expanded) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape') expand(false)
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [expanded])
  async function exportFile(type: 'glb' | 'png') {
    if (!renderer.current) return
    save(true)
    try {
      await renderer.current.save(type)
      notify(type === 'png' ? 'Image downloaded' : '3D model downloaded')
    } catch {
      notify('Export failed. Try again.')
    } finally {
      save(false)
    }
  }
  const toggle = mode === '3D'
  const adjust = (x: number, y: number) => renderer.current?.rotate(x, y)
  return (
    <section className={'product-stage' + (expanded ? ' enlarged' : '')} aria-label="Product mockup">
      <div className="studio-view">
        <div className="stage-bar">
          <div className="switch-view">
            <button aria-pressed={toggle} onClick={() => setMode('3D')}>
              <Box />
              3D mockup
            </button>
            <button aria-pressed={!toggle} disabled={!photo} onClick={() => setMode('Photo')}>
              <ImageIcon />
              Photo
            </button>
          </div>
          <button
            className="stage-icon"
            aria-label={expanded ? 'Exit enlarged view' : 'Enlarge view'}
            title={expanded ? 'Exit enlarged view' : 'Enlarge view'}
            onClick={() => expand(!expanded)}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </button>
        </div>
        {toggle && !failed ? (
          <>
            <canvas
              aria-label="3D product. Drag or use arrow keys to rotate. Use plus and minus to zoom."
              tabIndex={0}
              ref={canvas}
              onPointerDown={(e) => {
                last.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
                e.currentTarget.setPointerCapture(e.pointerId)
              }}
              onPointerMove={(e) => {
                const prev = last.current
                if (!prev || prev.id !== e.pointerId) return
                adjust((e.clientX - prev.x) * 0.013, (e.clientY - prev.y) * 0.006)
                last.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
              }}
              onLostPointerCapture={() => {
                last.current = null
              }}
              onDoubleClick={() => renderer.current?.reset()}
              onKeyDown={(e) => {
                if (
                  !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', '+', '=', '-', 'Home'].includes(
                    e.key,
                  )
                )
                  return
                e.preventDefault()
                if (e.key === 'Home') renderer.current?.reset()
                else if (['+', '=', '-'].includes(e.key))
                  renderer.current?.zoom(e.key === '-' ? 1 / 1.12 : 1.12)
                else
                  adjust(
                    e.key === 'ArrowLeft' ? -0.2 : e.key === 'ArrowRight' ? 0.2 : 0,
                    e.key === 'ArrowUp' ? 0.08 : e.key === 'ArrowDown' ? -0.08 : 0,
                  )
              }}
            />
            {!ready && (
              <div className="model-wait">
                <LoaderCircle />
                Preparing model…
              </div>
            )}
            <div className="view-controls">
              <button title="Zoom in" aria-label="Zoom in" onClick={() => renderer.current?.zoom(1.12)}>
                <Plus />
              </button>
              <button
                title="Zoom out"
                aria-label="Zoom out"
                onClick={() => renderer.current?.zoom(1 / 1.12)}
              >
                <Minus />
              </button>
              <button
                title="Reset view"
                aria-label="Reset view"
                onClick={() => renderer.current?.reset()}
              >
                <RotateCcw />
              </button>
            </div>
            <div className="rotate-guide">
              <Move3d />
              Drag to rotate
            </div>
          </>
        ) : (
          <>
            {photo && <img className="stage-photo" src={photo} alt={name || 'Original product'} />}
            {failed && toggle && (
              <div className="webgl-missing">
                3D preview needs WebGL 2. Enable hardware acceleration or view the original photo.
              </div>
            )}
          </>
        )}
      </div>
      {toggle && !failed ? (
        <div className="stage-kit">
          <label className="geometry">
            <Box />
            <select
              aria-label="Mockup shape"
              disabled={saving}
              value={shape}
              onChange={(e) => choose(e.target.value as Shape)}
            >
              <option>Dropper</option>
              <option>Jar</option>
              <option>Carton</option>
              {photo && <option>Photo board</option>}
            </select>
            <ChevronDown />
          </label>
          <div className="swatches" aria-label="Packaging colour">
            {palette.map(([label, c]) => (
              <button
                key={c}
                title={label}
                aria-label={label}
                aria-pressed={color === c}
                style={{ background: c }}
                onClick={() => tint(c)}
              />
            ))}
          </div>
          <div className="export-tools">
            <button
              title="Save PNG image"
              aria-label="Save PNG image"
              onClick={() => exportFile('png')}
              disabled={!ready || saving}
            >
              <Camera />
            </button>
            <button
              title="Export 3D model (.glb)"
              aria-label="Export 3D model"
              onClick={() => exportFile('glb')}
              disabled={!ready || saving}
            >
              <Download />
              <span>GLB</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="original-note">Original photo · Switch to 3D to design a mockup</div>
      )}
    </section>
  )
}
