import { channels, type Entry, type Product } from './model.ts'

const greetings = {
  Diwali: ['Light up your Diwali', 'दीवाली की रौनक बढ़ाएँ', 'ఈ దీపావళికి మరింత వెలుగు'],
  Sankranti: ['Celebrate Sankranti with us', 'हमारे संग मनाएँ संक्रांति', 'ఈ సంక్రాంతిని మాతో జరుపుకోండి'],
  Ugadi: ['A fresh start for Ugadi', 'उगादी पर नई शुरुआत', 'ఉగాదితో కొత్త ఆరంభం'],
  Holi: ['Add a little colour to Holi', 'होली में भरें नए रंग', 'ఈ హోలీకి కొత్త రంగులు'],
  Eid: ['Celebrate Eid with us', 'हमारे साथ ईद मनाएँ', 'ఈ ఈద్‌ను మాతో జరుపుకోండి'],
  Christmas: ['A little Christmas cheer', 'क्रिसमस की खुशियाँ', 'క్రిస్మస్ సంబరాలు'],
  'New Year': ['Welcome the New Year', 'नए साल का स्वागत करें', 'కొత్త సంవత్సరానికి స్వాగతం'],
}
export const occasions = Object.keys(greetings)
export function greeting(p: Product) {
  const key = occasions.find((k) => k.toLowerCase() === p.occasion?.toLowerCase()) as
    keyof typeof greetings | undefined
  if (!key) return p.occasion || ''
  return greetings[key][{ English: 0, Hindi: 1, Telugu: 2 }[p.language]]
}

export function exportCopy(entry: Entry) {
  const { product, occasion, language } = entry.product
  return [
    [product, occasion, language].filter(Boolean).join(' · '),
    ...channels.map((channel) => channel + '\n' + entry.content[channel]),
  ].join('\n\n————\n\n')
}
export function downloadText(filename: string, text: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)
}
