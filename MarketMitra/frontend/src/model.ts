export const channels = ['Instagram', 'Facebook', 'WhatsApp', 'LinkedIn', 'Description'] as const
export const languages = ['English', 'Hindi', 'Telugu'] as const
export const tones = ['Friendly', 'Professional', 'Playful', 'Elegant'] as const
export type Channel = (typeof channels)[number]
export type Content = Record<Channel, string>
export const goals = [
  'Product introduction',
  'Highlight details',
  'Invite questions',
  'Drive orders',
] as const
export type Brand = {
  voice?: string
  cta?: string
  avoid?: string
  name: string
  audience: string
  tone: (typeof tones)[number]
  language: (typeof languages)[number]
}
export type Product = Brand & {
  product: string
  category?: string
  occasion?: string
  goal?: (typeof goals)[number]
  price: string
  features: string
  photo: string
  filename: string
}
export const lengths = {
  Short: '30–60',
  Medium: '80–120',
  Long: '150–220',
  Detailed: '250–350',
} as const
export type Length = keyof typeof lengths
export type Variation = { text: string; angle: string; language: Brand['language']; size: Length }
export type StudioChannel = {
  options: Variation[]
  selected: number
  versions: { at: number; reason: string; options: Variation[]; selected: number }[]
  chat: { instruction: string; answer: string }[]
}
export type Entry = {
  partial?: Channel
  revision?: number
  studio?: { size: Length; count: number; channels: Partial<Record<Channel, StudioChannel>> }
  id: string
  created: number
  product: Product
  content: Content
  mode: 'ai' | 'template' | 'example'
}
export type Profile = { email: string | null; brand: Brand }
export const emptyBrand: Brand = { name: '', audience: '', tone: 'Professional', language: 'English' }
export const blank = (brand: Brand): Product => ({
  ...brand,
  product: '',
  occasion: '',
  goal: 'Product introduction',
  price: '',
  features: '',
  photo: '',
  filename: '',
})
export const sample: Entry = {
  id: '',
  created: 0,
  mode: 'example',
  product: {
    ...blank(emptyBrand),
    name: 'Soléa',
    product: 'Vitamin C Glow Serum',
    price: '799',
    features: '10% Vitamin C, lightweight formula, brightens dull skin, 30 ml, dropper bottle',
    audience: 'Skincare enthusiasts',
    photo: '/solea-serum.jpg',
    filename: 'solea-serum.jpg',
  },
  content: {
    Instagram: `What makes a serum earn a spot on your shelf?

If you look for Vitamin C but prefer a lighter texture, take a closer look at Soléa Vitamin C Glow Serum. It pairs 10% Vitamin C with a lightweight formula to help brighten dull skin.

Then there’s the detail you’ll notice each time you open the bottle. The dropper lets you dispense the serum one drop at a time, so you can choose how much to use.

Curious about the formula? Send us your questions.

30 ml · ₹799  |  Message us to order.

#SoleaSkin #VitaminCSerum #GlowingSkin #SkincareRoutine`,
    Facebook: `What’s the one step you always make time for in your skincare routine? 🍊

If dull skin is on your mind, meet Soléa Vitamin C Glow Serum. Its lightweight formula features 10% Vitamin C for a brighter look.

₹799 for 30 ml. Send us a message to order or ask us a question!`,
    WhatsApp: `🍊 Soléa Vitamin C Glow Serum
10% Vitamin C • Lightweight formula
30 ml for ₹799

Reply here to order!`,
    LinkedIn: `At Soléa, we’re putting the spotlight on a familiar skincare ingredient, Vitamin C.

Our Vitamin C Glow Serum pairs a 10% concentration with a lightweight texture to brighten dull skin. Available in a 30 ml bottle for ₹799.

Contact us for product details.
#Solea #Skincare #VitaminC`,
    Description: `Soléa Vitamin C Glow Serum · 30 ml

A lightweight serum with 10% Vitamin C to brighten dull skin.

Soléa pairs a light texture with a measured approach to application. The 30 ml bottle comes with a dropper, so you can dispense the serum one drop at a time.

• 10% Vitamin C
• Lightweight formula
• Brightens dull skin
• 30 ml

₹799

Keywords
Vitamin C serum, lightweight facial serum, dull skin, Soléa`,
  },
}
export const factsOf = (value: string) =>
  value
    .split(/[,;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean)
export function planFor(entry: Entry) {
  const c = entry.content
  const p = entry.product
  const question = {
    English: 'What would you like to know about',
    Hindi: 'आप इसके बारे में क्या जानना चाहेंगे',
    Telugu: 'దీని గురించి మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు',
  }[p.language]
  const highlights = factsOf(p.features)
    .map((f) => '• ' + f)
    .join('\n')
  return [
    ['Introduce the product', 'Instagram', c.Instagram],
    [
      'Spotlight the details',
      'Facebook',
      p.product + '\n' + (highlights || c.Description.split('\n')[2] || c.Facebook),
    ],
    [
      'Start a conversation',
      'WhatsApp',
      p.language === 'English' ? question + ' ' + p.product + '?' : p.product + '\n' + question + '?',
    ],
    ['Share the brand story', 'LinkedIn', c.LinkedIn],
    ['Showcase the product', 'Facebook', c.Facebook],
    ['Share a closer look', 'Product listing', c.Description],
    ['Invite orders', 'WhatsApp', c.WhatsApp],
  ]
}
