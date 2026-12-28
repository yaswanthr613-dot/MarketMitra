import type { Channel, Product } from './model.ts'
export function unconfirmed(text: string, facts: string): string[] {
  const words =
    /\b(?:cloudy complexion|skin barrier|barriers?|dry patches|dullness|lightweight|smooth\w*|clear bottle|pure|single (?:use|application)|first (?:use|application)|overnight|instantly|quickly|visible results|high dose|fast results|clinically tested|effortless|award.winning|protection|fade.resistant|clear dropper|vessel|airless|translucent|shelf life|clinician|anti-aging|anti-ageing|antibacterial|degradation|absorption|residue|protects?|protecting|stability|absorbs?|non.greasy|fast.absorbing|rapid|instant|immediate|wrinkles?|irritation|sensitive skin|paraben.free|dermatologically|glass|amber|antioxidants?|clean|gentle|soft|eco[- ]friendly|comfortable|natural|effective|hydrating|sustainable|hypoallergenic|non[- ]toxic|silk|leather|cotton|certified|organic|waterproof|guaranteed?|warranty|clinically|proven|cures?|free shipping|discount|limited stock|best[- ]selling|handmade|pure silk|money[- ]back|dermatologist|vegan|chemical[- ]free)\b|गारंटी|प्रमाणित|గ్యారంటీ|ధృవీకరించబడిన|\d+(?:[.,]\d+)*%?/gi
  const tokens = (s: string) => s.toLowerCase().match(words) || []
  const allowed = new Set(tokens(facts))
  return [...new Set(tokens(text).filter((t) => !allowed.has(t)))]
}

export type CheckItem = { label: string; pass: boolean; fix?: { label: string; text: string } }

const amount = /₹\s*(\d+(?:,\d+)*(?:\.\d+)?)/g
const hashtag = /#[\p{L}\p{M}\p{N}_]+/gu
export function checkCopy(text: string, p: Product, channel: Channel) {
  const results: CheckItem[] = []
  const issues = unconfirmed(
    text.replace(amount, '').replace(hashtag, ''),
    [p.product, p.features, p.name, p.occasion].join(' '),
  )
  results.push({
    label: issues.length
      ? 'Check against your facts — ' + issues.join(', ')
      : 'No extra numbers or flagged claims found',
    pass: issues.length === 0,
  })
  const prices = [...text.matchAll(amount)].map((m) => Number(m[1].replaceAll(',', '')))
  if (p.price) {
    const correct = '₹' + Number(p.price).toLocaleString('en-IN', { maximumFractionDigits: 2 })
    const matches = prices.length > 0 && prices.every((v) => v === Number(p.price))
    results.push({
      label: matches
        ? 'Price matches ' + correct
        : prices.length
          ? 'Check the listed price against ' + correct
          : 'Missing price of ' + correct,
      pass: matches,
      fix: !prices.length
        ? { label: 'Add price', text: text.trimEnd() + '\n\n' + correct }
        : prices.length === 1
          ? { label: 'Use ' + correct, text: text.replace(amount, correct) }
          : undefined,
    })
  } else if (prices.length)
    results.push({ pass: false, label: 'Price present without a confirmed price' })
  if (channel !== 'Description') {
    const action =
      /\b(?:dm|contact|order|message|call|shop|reply|visit|buy|send|tap|click|comment)\b|ऑर्डर|संपर्क|जवाब|मैसेज|ఆర్డర్|సంప్రదించండి|మెసేజ్|రిఫ్లై/iu.test(
        text.replace(hashtag, ''),
      )
    const append = {
      English: channel === 'WhatsApp' ? 'Reply to place an order.' : 'Message us to order.',
      Hindi: 'ऑर्डर करने के लिए मैसेज करें।',
      Telugu: 'ఆర్డర్ కోసం మెసేజ్ చేయండి.',
    }[p.language]
    results.push({
      pass: action,
      label: action ? 'Call to action found' : 'Invite readers to take a next step',
      fix: { label: 'Add invitation', text: text.trimEnd() + '\n\n' + append },
    })
  }
  const tags = text.match(hashtag) || []
  const seen = new Set<string>()
  const cleaned = text
    .replace(hashtag, (t) => {
      const key = t.toLowerCase()
      if (seen.has(key)) return ''
      seen.add(key)
      return t
    })
    .replace(/[ \t]+$/gm, '')
    .trim()
  if (channel === 'Instagram' && !tags.length) {
    const term = p.product.replace(/[^\p{L}\p{M}\p{N}]/gu, '').slice(0, 36)
    results.push({
      pass: false,
      label: 'Consider a product hashtag',
      fix: term ? { label: 'Add hashtag', text: text.trimEnd() + '\n\n#' + term } : undefined,
    })
  } else if (tags.length) {
    const unique = seen.size === tags.length
    results.push({
      pass: unique,
      label: unique ? 'Hashtags are unique' : 'Repeated hashtags found',
      fix: { label: 'Remove repeats', text: cleaned },
    })
  }
  return results
}
