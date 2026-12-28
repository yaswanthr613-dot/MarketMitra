import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const models = ['Dropper', 'Jar', 'Carton', 'Photo board'] as const
export type Shape = (typeof models)[number]
export type Design = {
  shape: Shape
  name: string
  brand: string
  size: string
  color: string
  photo: string
}
type CanvasPainter = (ctx: CanvasRenderingContext2D, w: number, h: number) => void
function paint(w: number, h: number, painter: CanvasPainter) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  painter(c.getContext('2d')!, w, h)
  const t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  t.anisotropy = 4
  return t
}
function noise(ctx: CanvasRenderingContext2D, w: number, h: number, amount: number) {
  let seed = 43
  const data = ctx.getImageData(0, 0, w, h)
  for (let i = 0; i < data.data.length; i += 4) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const change = amount * (seed / 4294967296 - 0.5)
    for (let j = 0; j < 3; j++) data.data[i + j] += change
  }
  ctx.putImageData(data, 0, 0)
}
function backdrop() {
  return paint(1280, 1536, (c, w, h) => {
    const sky = c.createLinearGradient(0, 0, w, h)
    sky.addColorStop(0, '#ffeed9')
    sky.addColorStop(0.46, '#ffc18c')
    sky.addColorStop(0.87, '#f38c53')
    sky.addColorStop(1, '#dd7243')
    c.fillStyle = sky
    c.fillRect(0, 0, w, h)
    c.save()
    c.filter = 'blur(17px)'
    c.translate(620, 730)
    c.rotate(-0.52)
    c.fillStyle = '#ffedd1aa'
    c.fillRect(-1800, -385, 3600, 820)
    c.fillStyle = '#ffecd266'
    c.fillRect(-1800, 490, 3600, 185)
    c.restore()
    // Out-of-focus leaf shadows across the background of the set.
    c.save()
    c.filter = 'blur(24px)'
    c.fillStyle = '#88401936'
    for (const [x, y, angle, len, thick] of [
      [85, 135, 0.6, 380, 46],
      [238, 44, 0.8, 383, 44],
      [138, 284, 0.35, 447, 48],
      [25, 442, 0.22, 410, 33],
      [45, 620, -0.13, 322, 30],
      [1193, 1340, -0.64, 530, 59],
      [1240, 1070, -0.32, 435, 37],
      [1199, 1460, -1.05, 585, 50],
    ]) {
      c.beginPath()
      c.ellipse(x, y, len, thick, angle, 0, Math.PI * 2)
      c.fill()
    }
    c.restore()
    noise(c, w, h, 6)
  })
}
function environment() {
  const tex = paint(1024, 512, (c) => {
    c.fillStyle = '#433831'
    c.fillRect(0, 0, 1024, 512)
    // Portrait softboxes, a narrow rim light and a ceiling diffuser.
    for (const [x, y, w, h] of [
      [0, 100, 95, 255],
      [175, 85, 100, 227],
      [365, 80, 27, 280],
      [639, 180, 115, 147],
      [869, 92, 90, 231],
      [0, 0, 1024, 56],
    ]) {
      c.fillStyle = 'white'
      c.fillRect(x, y, w, h)
    }
    c.fillStyle = '#ffdbb8'
    c.fillRect(0, 402, 1024, 110)
  })
  tex.mapping = T.EquirectangularReflectionMapping
  return tex
}

function labelArt(d: Design, flat = false, jar = false) {
  return paint(flat ? 960 : 2048, flat ? 1380 : jar ? 480 : 768, (c, w, h) => {
    c.fillStyle = '#fff4dc'
    c.fillRect(0, 0, w, h)
    c.translate(w / 2, 0)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const ink = '#321e17'
    const name = d.name.trim() || 'Product name'
    const mark = d.brand.trim() || (d.name.trim() ? '' : 'MarketMitra')
    const maxWidth = flat ? w * 0.8 : 610
    const radius = h * 0.055
    c.fillStyle = d.color
    c.strokeStyle = d.color
    c.beginPath()
    c.arc(0, h * 0.142, radius, Math.PI, 2 * Math.PI)
    c.fill()
    c.lineWidth = 2.4
    for (let i = 0; i <= 18; i++) {
      const angle = (i * Math.PI) / 18
      c.beginPath()
      c.moveTo(-Math.cos(angle) * radius * 1.14, h * 0.142 - Math.sin(angle) * radius * 1.14)
      c.lineTo(-Math.cos(angle) * radius * 1.69, h * 0.142 - Math.sin(angle) * radius * 1.69)
      c.stroke()
    }
    c.fillStyle = ink
    const wordmark = mark || name
    c.font = (flat ? 187 : jar ? 116 : 186) + 'px Georgia, "Times New Roman",serif'
    c.letterSpacing = '-6px'
    c.fillText(wordmark === 'Soléa' ? 'soléa' : wordmark, 0, h * 0.327, maxWidth)
    c.letterSpacing = '0px'
    c.fillStyle = d.color
    c.fillRect(-54, h * 0.489, 108, 3)
    c.fillStyle = ink
    if (mark) {
      const lines = name.length > 16 && name.includes(' ') ? splitName(name) : [name]
      const heading = lines[0].toUpperCase()
      c.font = '600 ' + (flat ? 54 : jar ? 34 : 45) + 'px Arial'
      c.letterSpacing = '4px'
      c.fillText(heading, 0, h * (lines[1] ? 0.61 : 0.66), maxWidth * 0.92)
      c.letterSpacing = '1px'
      c.font = (flat ? 60 : jar ? 32 : 46) + 'px Georgia'
      if (lines[1]) c.fillText(lines[1], 0, h * 0.714, maxWidth * 0.88)
    }
    c.font = '500 ' + (flat ? 41 : jar ? 26 : 34) + 'px Arial'
    c.letterSpacing = '3px'
    c.fillText(d.size, 0, h * 0.9, maxWidth)
  })
}
function splitName(text: string) {
  const words = text.split(/\s+/)
  let split = 1
  for (let i = 1; i < words.length; i++)
    if (
      Math.abs(words.slice(0, i).join(' ').length - text.length / 2) <
      Math.abs(words.slice(0, split).join(' ').length - text.length / 2)
    )
      split = i
  return [words.slice(0, split).join(' '), words.slice(split).join(' ')]
}
function disposeObject(root: T.Object3D) {
  const materials = new Set<T.Material>()
  root.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.geometry.dispose()
      for (const material of Array.isArray(m.material) ? m.material : [m.material])
        materials.add(material)
    }
  })
  for (const m of materials) {
    if ('map' in m && m.map instanceof T.Texture) m.map.dispose()
    m.dispose()
  }
  root.removeFromParent()
}
function buildProduct(d: Design, render: () => void) {
  const group = new T.Group()
  group.name = d.name || 'MarketMitra mockup'
  function add(geo: T.BufferGeometry, mat: T.Material, y: number, name: string) {
    const mesh = new T.Mesh(geo, mat)
    mesh.position.y = y
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  }
  function lathe(points: number[][], mat: T.Material, name: string) {
    return add(
      new T.LatheGeometry(
        points.map(([r, y]) => new T.Vector2(r, y)),
        128,
      ),
      mat,
      0,
      name,
    )
  }
  const cylinder = (r: number, h: number, y: number, mat: T.Material, name: string) =>
    add(new T.CylinderGeometry(r, r, h, 128), mat, y, name)
  const metal = new T.MeshStandardMaterial({ color: 0xffc275, metalness: 0.93, roughness: 0.21 })
  const porcelain = new T.MeshStandardMaterial({ color: 0xfff6e5, roughness: 0.32 })
  const glass = new T.MeshPhysicalMaterial({
    color: d.color,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.082,
    metalness: 0.2,
    envMapIntensity: 1.45,
  })
  const rim = new T.MeshPhysicalMaterial({
    color: new T.Color(d.color).multiplyScalar(0.34),
    roughness: 0.085,
    metalness: 0.46,
    clearcoat: 1,
  })
  if (d.shape === 'Carton' || d.shape === 'Photo board') {
    const board = d.shape === 'Photo board'
    const depth = board ? 0.14 : 1.52
    const width = board ? 3.65 : 2.3
    const height = board ? 3.1 : 3.92
    const box = add(new RoundedBoxGeometry(width, height, depth, 4, 0.048), glass, height / 2, 'Box')
    box.position.z = 0
    if (!board) {
      const line = add(
        new RoundedBoxGeometry(width + 0.004, 0.024, depth + 0.005, 2, 0.008),
        metal,
        height - 0.17,
        'Foil',
      )
      line.receiveShadow = false
    }
    const label =
      board && d.photo
        ? paint(1400, 1189, (ctx, w, h) => {
            ctx.fillStyle = '#fff9ed'
            ctx.fillRect(0, 0, w, h)
          })
        : labelArt(d, true)
    if (board && d.photo) {
      const img = new Image()
      img.onload = () => {
        const c = label.image as HTMLCanvasElement

        const ctx = c.getContext('2d')!
        ctx.fillStyle = '#fff9ed'
        ctx.fillRect(0, 0, c.width, c.height)
        const scale = Math.min(c.width / img.width, c.height / img.height)
        const w = img.width * scale,
          h = img.height * scale
        ctx.drawImage(img, (c.width - w) / 2, (c.height - h) / 2, w, h)
        label.needsUpdate = true
        render()
      }
      img.src = d.photo
    }
    const front = add(
      new T.PlaneGeometry(width - 0.14, height - (board ? 0.14 : 0.62)),
      new T.MeshStandardMaterial({ map: label, roughness: 0.64 }),
      height * 0.5,
      'Front artwork',
    )
    front.position.z = depth * 0.5 + 0.006
    return group
  }
  const jar = d.shape === 'Jar'
  const r = jar ? 1.42 : 0.84
  if (jar) {
    lathe(
      [
        [0, 0],
        [1.23, 0],
        [1.34, 0.025],
        [1.4, 0.12],
        [r, 0.24],
        [r, 1.63],
        [1.4, 1.73],
        [1.32, 1.79],
        [1.3, 1.92],
        [0, 1.92],
      ],
      glass,
      'Jar',
    )
    cylinder(1.408, 0.08, 1.873, metal, 'Gold trim')
    lathe(
      [
        [1.37, 1.9],
        [1.408, 1.93],
        [1.41, 2.32],
        [1.4, 2.37],
        [1.34, 2.41],
        [0, 2.41],
      ],
      porcelain,
      'Lid',
    )
  } else {
    lathe(
      [
        [0, 0],
        [0.67, 0],
        [0.756, 0.022],
        [0.817, 0.068],
        [0.838, 0.149],
        [r, 0.235],
        [r, 2.12],
        [0.835, 2.19],
        [0.811, 2.26],
        [0.767, 2.33],
        [0.69, 2.39],
        [0.56, 2.435],
        [0.475, 2.455],
        [0.433, 2.495],
        [0.427, 2.6],
        [0.427, 2.69],
        [0, 2.69],
      ],
      glass,
      'Bottle',
    )
    cylinder(0.43, 0.05, 2.54, rim, 'Neck')
    cylinder(0.561, 0.125, 2.64, metal, 'Collar')
    lathe(
      [
        [0.545, 2.698],
        [0.56, 2.722],
        [0.56, 3.25],
        [0.546, 3.296],
        [0.49, 3.315],
        [0, 3.315],
      ],
      porcelain,
      'Cap',
    )
    lathe(
      [
        [0.317, 3.315],
        [0.32, 3.36],
        [0.287, 3.45],
        [0.253, 3.56],
        [0.245, 3.69],
        [0.242, 3.99],
        [0.224, 4.087],
        [0.186, 4.153],
        [0.129, 4.2],
        [0.056, 4.224],
        [0, 4.228],
      ],
      new T.MeshStandardMaterial({ color: 0xfff7e8, roughness: 0.67 }),
      'Rubber bulb',
    )
    // Closely spaced cap flutes share one mesh.
    const ridges = new T.CylinderGeometry(0.567, 0.567, 0.5, 240, 1, true)
    const pos = ridges.getAttribute('position')
    for (let i = 0; i < pos.count; i += 2) {
      pos.setX(i, pos.getX(i) * 0.981)
      pos.setZ(i, pos.getZ(i) * 0.981)
    }
    ridges.computeVertexNormals()
    const flutes = ridges.toNonIndexed()
    flutes.computeVertexNormals()
    add(flutes, porcelain, 2.985, 'Knurling')
    ridges.dispose()
  }
  const base = add(new T.TorusGeometry(r - 0.029, 0.024, 12, 128), rim, 0.085, 'Foot')
  base.rotation.x = Math.PI / 2
  const paper = new T.MeshStandardMaterial({
    map: labelArt(d, false, jar),
    roughness: 0.59,
    side: T.DoubleSide,
  })
  const band = add(
    new T.CylinderGeometry(r + 0.006, r + 0.006, jar ? 1.26 : 1.72, 160, 1, true, -2.93, 5.86),
    paper,
    jar ? 0.945 : 1.22,
    'Printed label',
  )
  band.castShadow = false
  return group
}

export function createViewer(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    preserveDrawingBuffer: true,
    alpha: false,
  })
  renderer.setPixelRatio(Math.min(devicePixelRatio * 1.25, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(28, 1, 0.1, 80)
  const sky = backdrop()
  const studio = environment()
  scene.background = sky
  scene.environment = studio
  scene.environmentIntensity = 0.43
  const key = new T.DirectionalLight(0xfff8e8, 2.28)
  key.position.set(-4, 7, 3)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -4, far: 25 })
  key.shadow.normalBias = 0.017
  const back = new T.DirectionalLight(0xffcd8e, 2.1)
  back.position.set(2, 4, -3)
  scene.add(key, back, new T.HemisphereLight(0xfffaf4, 0xffbc8d, 0.64))
  const stone = paint(768, 768, (c, w, h) => {
    c.fillStyle = '#f4dfcc'
    c.fillRect(0, 0, w, h)
    noise(c, w, h, 32)
  })
  stone.wrapS = stone.wrapT = T.RepeatWrapping
  stone.repeat.set(3, 3)
  const podium = new T.Mesh(
    new T.LatheGeometry(
      [
        [0, -8],
        [2.4, -8],
        [2.4, -0.04],
        [2.39, -0.014],
        [2.35, 0],
        [0, 0],
      ].map((v) => new T.Vector2(...v)),
      192,
    ),
    new T.MeshStandardMaterial({ map: stone, roughness: 0.75 }),
  )
  podium.receiveShadow = true
  const shade = new T.Mesh(
    new T.PlaneGeometry(3.6, 3.6),
    new T.MeshBasicMaterial({
      map: paint(256, 256, (c) => {
        const gr = c.createRadialGradient(128, 128, 0, 128, 128, 128)
        gr.addColorStop(0, '#341707e8')
        gr.addColorStop(0.38, '#471a08ca')
        gr.addColorStop(0.55, '#73280c50')
        gr.addColorStop(1, '#73361100')
        c.fillStyle = gr
        c.fillRect(0, 0, 256, 256)
      }),
      transparent: true,
      depthWrite: false,
    }),
  )
  shade.rotation.x = -Math.PI / 2
  shade.position.y = 0.003
  scene.add(podium, shade)
  let model: T.Group | undefined,
    shape: Shape = 'Dropper',
    angle = 0,
    elevation = 0.139,
    zoom = 1,
    dead = false,
    frame = 0
  const fit = { Dropper: [6.65, 2.05], Carton: [6.4, 1.92], Jar: [5.3, 1.22], 'Photo board': [6, 1.52] }
  function draw() {
    if (dead || !model) return
    const [height, center] = fit[shape]
    const span = Math.max(
      height,
      (shape === 'Dropper' ? 3.65 : shape === 'Carton' ? 4.35 : 5.5) / camera.aspect,
    )
    const distance = span / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) / zoom
    camera.position.set(0, center + Math.sin(elevation) * distance, distance * Math.cos(elevation))
    camera.lookAt(0, center, 0)
    model.rotation.y = angle
    renderer.render(scene, camera)
  }
  function schedule() {
    if (!dead && !frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        draw()
      })
  }
  const resize = new ResizeObserver(() => {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    schedule()
  })
  resize.observe(canvas)
  function reset() {
    angle = shape === 'Carton' ? -0.4 : shape === 'Photo board' ? -0.22 : -0.08
    elevation = 0.139
    zoom = 1
    schedule()
  }
  return {
    update(d: Design) {
      if (model) disposeObject(model)
      model = buildProduct(d, schedule)
      scene.add(model)
      if (shape !== d.shape) {
        shape = d.shape
        reset()
      }
      const width = shape === 'Jar' ? 1.48 : shape === 'Dropper' ? 1 : 1.22
      shade.scale.set(width, shape === 'Photo board' ? 0.2 : width, 1)
      schedule()
    },
    reset,
    rotate(x: number, y: number) {
      angle += x
      elevation = T.MathUtils.clamp(elevation + y, 0.035, 0.68)
      schedule()
    },
    zoom(by: number) {
      zoom = T.MathUtils.clamp(zoom * by, 0.73, 1.75)
      schedule()
    },
    async save(type: 'glb' | 'png') {
      if (!model) return
      const file = async () => {
        if (type === 'glb') {
          const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
          const glb = await new GLTFExporter().parseAsync(model!, { binary: true })
          return new Blob([glb as ArrayBuffer], { type: 'model/gltf-binary' })
        }
        draw()
        return await new Promise<Blob>((resolve, reject) =>
          canvas.toBlob((b) => (b ? resolve(b) : reject(Error('Render failed')))),
        )
      }
      const blob = await file()
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'MarketMitra-mockup.' + type
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 5000)
    },
    dispose() {
      dead = true
      cancelAnimationFrame(frame)
      resize.disconnect()
      disposeObject(scene)
      key.shadow.dispose()
      sky.dispose()
      studio.dispose()
      renderer.dispose()
    },
  }
}
export type Viewer = ReturnType<typeof createViewer>
