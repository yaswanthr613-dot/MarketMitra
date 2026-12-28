import { useEffect, useRef } from 'react'

// Parametric strips twist around a rising 3D centreline. The surface is projected
// in camera space, then shaded across the folds with translucent strands.
export function Silk({ compact = false }: { compact?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')
    if (!ctx) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let width = 0,
      height = 0,
      time = 0,
      last = 0,
      raf = 0,
      visible = true,
      x = 0,
      y = 0,
      dx = 0,
      dy = 0
    function pointer(e: PointerEvent) {
      dx = e.clientX / innerWidth - 0.5
      dy = e.clientY / innerHeight - 0.5
    }
    function render() {
      if (!ctx || width < 1 || height < 1) return
      ctx.clearRect(0, 0, width, height)
      const mobile = width < 680
      const count = mobile ? 78 : 132
      const steps = mobile ? 35 : 64
      for (const side of [-1, 1]) {
        const right = side === 1
        ctx.save()
        if (right) {
          ctx.translate(width, 0)
          ctx.scale(-1, 1)
        }
        const length = width * (compact ? 0.84 : mobile ? 0.56 : 0.49)
        const depth = height * (compact ? 0.155 : mobile ? 0.09 : 0.14)
        for (let layer = 0; layer < 3; layer++) {
          const offset = layer === 0 ? -0.082 : layer === 1 ? 0.04 : 0.095
          const phase = time * 0.55 + side * 1.15 + layer * 0.6
          const coords = []
          for (let j = 0; j <= steps; j++) {
            const t = j / steps,
              u = t * 1.49 - 0.32
            const angle =
              0.8 + 5.1 * u + Math.sin(phase + u * 4) * 0.52 + layer * 0.89 + side * 0.16 + x * 0.28
            const heightAtEdge = compact ? 0.37 : mobile ? 0.49 : 0.29
            const pathY =
              heightAtEdge +
              offset +
              0.45 * u +
              0.065 * Math.sin(7 * u + phase * 0.12 + side) +
              0.047 * Math.sin(phase + u * 4) +
              y * 0.05
            coords.push({
              u,
              cy: height * pathY,
              z: Math.sin(u * 6 + phase) * depth * 0.5,
              cos: Math.cos(angle),
              sin: Math.sin(angle),
            })
          }
          for (let i = 0; i <= count; i++) {
            const f = i / count,
              v = f * 2 - 1
            const wave = Math.sin(f * 12 + phase)
            const shine = Math.pow(Math.max(0, Math.cos(f * 12 + phase * 0.62 + layer)), 4)
            const light = layer === 0 ? 80 + 9 * shine : layer === 1 ? 59 + 26 * shine : 74 + 13 * shine
            const hue = (right ? 9 : 24) + (right ? 20 : 16) * f - layer * 1.5 + wave * 4
            const alpha =
              (layer === 0 ? 0.16 : layer === 1 ? 0.47 : 0.21) * Math.pow(Math.sin(Math.PI * f), 0.48)
            const gradient = ctx.createLinearGradient(0, 0, length, 0)
            const color = (h: number, l: number, a: number) => 'hsla(' + h + ',99%,' + l + '%,' + a + ')'
            gradient.addColorStop(0, color(hue, light, alpha))
            gradient.addColorStop(0.32, color(hue + (right ? 4 : -6), light + 6, alpha * 0.97))
            gradient.addColorStop(0.65, color(hue + (right ? 6 : 6), light + 6, alpha * 0.34))
            gradient.addColorStop(1, color(hue, 92, 0))
            ctx.strokeStyle = gradient
            ctx.lineWidth = (depth * 3) / count + 1.5
            ctx.beginPath()
            for (const point of coords) {
              const { u, cy, z, cos, sin } = point
              const across = v * depth
              const bend = across * 0.21 * wave
              const worldZ = z + across * sin - bend * cos
              const scale = (height * 2) / (height * 2 - worldZ)
              const px = (u - 0.45) * length * scale + length * 0.45
              const py = (cy + across * cos + bend * sin - height * 0.5) * scale + height * 0.5
              ctx.lineTo(px, py)
            }
            ctx.stroke()
            if (i % 5 === 0) {
              ctx.strokeStyle = 'rgba(255,255,255,' + alpha * 0.62 + ')'
              ctx.lineWidth = 0.72
              ctx.stroke()
            }
          }
        }
        ctx.restore()
      }
    }
    function tick(now: number) {
      if (!visible || reduced.matches) return
      if (now - last > 1000 / 25) {
        time += Math.min(66, now - last) / 1000
        last = now
        x += (dx - x) * 0.09
        y += (dy - y) * 0.09
        render()
      }
      raf = requestAnimationFrame(tick)
    }
    function start() {
      cancelAnimationFrame(raf)
      render()
      if (visible && !reduced.matches) raf = requestAnimationFrame(tick)
    }
    const observer = new ResizeObserver(() => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      const ratio = Math.min(devicePixelRatio, 1.5)
      canvas.width = width * ratio
      canvas.height = height * ratio
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      start()
    })
    observer.observe(canvas)
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      start()
    })
    intersection.observe(canvas)
    reduced.addEventListener('change', start)
    window.addEventListener('pointermove', pointer, { passive: true })
    return () => {
      observer.disconnect()
      intersection.disconnect()
      reduced.removeEventListener('change', start)
      window.removeEventListener('pointermove', pointer)
      cancelAnimationFrame(raf)
    }
  }, [compact])
  return <canvas ref={ref} className="silk" aria-hidden="true" />
}
