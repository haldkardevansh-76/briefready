import { useEffect, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type ReactNode } from 'react'
import { toBlob, toPng } from 'html-to-image'

/* ================= Types ================= */
interface DimCheck { key: string; label: string; status: 'confirmed' | 'unclear' | 'missing'; evidence?: string; question: string; priority: number }

type Archetype = 'saas' | 'editorial' | 'portfolio' | 'shop' | 'menu' | 'corporate' | 'booking' | 'learn' | 'landing'
interface PreviewModel {
  siteName: string; archetype: Archetype; variant: number; theme: 'light' | 'dark'; accentName: string; nav: string[]
  heroTitle: string; heroSub: string; tagline: string
  sections: { title: string; desc: string; price?: string; hue: string; badge?: string }[]
  ctaLabel: string; marquee: boolean; accentHex?: string; inspiredBy?: string
}
interface ImageHint {
  palette: string[]
  dark: boolean
  layout: 'sidebar' | 'hero' | 'grid' | 'list' | 'centered'
  sidebar: boolean; centered: boolean; grid: boolean; hero: boolean; list: boolean
  label: string
  archetype?: Archetype | null
}
interface RefItem { id: string; name: string; type: 'image' | 'link'; data: string; note?: string }
interface Brief {
  originalRequest: string; dims: DimCheck[]; vagueWords: string[]
  typoWords: { word: string; fix: string }[]; questions: string[]
  clientMessage: string; correctedPrompt: string; score: number; preview: PreviewModel
}

/* ================= Dictionaries ================= */
const COLORS = ['red','crimson','maroon','orange','amber','yellow','gold','green','emerald','mint','teal','cyan','sky','blue','navy','indigo','violet','purple','lavender','pink','rose','magenta','brown','beige','cream','white','black','grey','gray','silver','dark','light']
const VAGUE = ['modern','clean','simple','quickly','quick','soon','asap','urgent','fast','few','some','maybe','probably','nice','good','great','premium','professional','elegant','sleek','attractive','beautiful','stunning','amazing','interactive','engaging','smooth','dynamic','user-friendly','user friendly','intuitive','seamless','robust','scalable','affordable','cheap','flexible','later','eventually','sometime','etc','stuff','things','ish']
const TYPO_MAP: Record<string, string> = {
  teh:'the', recieve:'receive', seperate:'separate', occured:'occurred', adress:'address', enviroment:'environment',
  goverment:'government', tommorow:'tomorrow', webaite:'website', wbsite:'website', desgin:'design', desing:'design',
  modren:'modern', priceing:'pricing', calendr:'calendar', funtionality:'functionality', formt:'format', langauge:'language',
  platfrom:'platform', databse:'database', funtion:'function', amout:'amount', qestion:'question', experince:'experience',
  requirment:'requirement', delivarable:'deliverable', conect:'connect', moblie:'mobile', resposive:'responsive',
}
const FOOD = ['pizza','burger','pasta','sushi','tacos','salad','cake','coffee','tea','biryani','sandwich','noodles','dessert','ice cream','fries','steak','curry','wrap','muffin','croissant']
const SHOPITEMS = ['shoes','shirt','dress','watch','bag','hat','jacket','sunglasses','perfume','headphones','lamp','chair','vase','candle']
const FEATURES = ['login','sign up','signup','dashboard','admin','search','filter','cart','checkout','booking','calendar','payment','chat','map','form','newsletter','blog','gallery','portfolio','download','upload','profile','settings','notification','review','rating','wishlist','coupon']
const PAGES = ['home','about','services','service','pricing','price','plans','contact','team','blog','faq','careers','gallery','portfolio','menu','shop','product','products','checkout','cart','login','signup','dashboard','booking','testimonials','reviews','features','solutions','resources','docs','support','legal','privacy','terms']
/* ================= Helpers ================= */
const has = (re: RegExp, t: string) => re.test(t)
const find = (re: RegExp, t: string) => (t.match(re) || [''])[0]
const money = (t: string) => find(/[$₹€£]\s?[\d,]+(?:\.\d+)?[kK]?(?:\s?(?:usd|inr|rs\.?|lakh|dollars?))?/i, t)

/* Minimum-detail gate: one letter / a few stray words are NOT a client brief.
   Analysis only runs on a real message (a sentence or two about the site).
   Gibberish fails the recognized-word check: most words must be real English
   (or web vocabulary, numbers, or capitalized brand/proper nouns). */
const REAL_WORDS = new Set([
  // Common articles & prepositions
  'the', 'a', 'an', 'and', 'or', 'for', 'with', 'to', 'of', 'in', 'on', 'by', 'at', 'from',
  'as', 'but', 'not', 'so', 'yet', 'than', 'too', 'very', 's', 't', 'can', 'will', 'just',
  'should', 'now', 'during', 'above', 'below', 'both', 'each', 'few', 'more', 'other',
  'some', 'such', 'no', 'nor', 'only', 'own', 'same', 'so', 'either', 'neither', 'does',
  'did', 'doing', 'don', 'ain', 'aren', 'isn', 'wasn', 'weren', 'hasn', 'hadn', 'won',
  'would', 'should', 'could', 'might', 'must', 'here', 'there', 'when', 'where', 'why',
  'all', 'any', 'both', 'each', 'few', 'many', 'more', 'most', 'other', 'several', 'such',
  'no', 'nor', 'not', 'only', 'own', 'same', 'so', 'than', 'too', 'very', 's', 't', 'can',
  'will', 'just', 'don', 'should', 'now',

  // Pronouns
  'i', 'me', 'my', 'myself', 'we', 'our', 'ours', 'ourselves', 'you', 'your', 'yours',
  'yourself', 'yourselves', 'he', 'him', 'his', 'himself', 'she', 'her', 'hers', 'herself',
  'it', 'its', 'itself', 'they', 'them', 'their', 'theirs', 'themselves', 'what', 'which',
  'who', 'whom', 'this', 'that', 'these', 'those',

  // Verbs & verb forms
  'be', 'been', 'being', 'have', 'has', 'had', 'having', 'do', 'does', 'did', 'doing',
  'say', 'says', 'said', 'get', 'gets', 'got', 'getting', 'make', 'makes', 'made', 'making',
  'go', 'goes', 'went', 'going', 'know', 'knows', 'knew', 'known', 'knowing', 'take',
  'takes', 'took', 'taken', 'taking', 'see', 'sees', 'saw', 'seen', 'seeing', 'come',
  'comes', 'came', 'coming', 'think', 'thinks', 'thought', 'thinking', 'look', 'looks',
  'looked', 'looking', 'want', 'wants', 'wanted', 'wanting', 'give', 'gives', 'gave', 'given',
  'use', 'uses', 'used', 'using', 'find', 'finds', 'found', 'finding', 'tell', 'tells', 'told',
  'ask', 'asks', 'asked', 'asking', 'work', 'works', 'worked', 'working', 'seem', 'seems',
  'seemed', 'seeming', 'try', 'tries', 'tried', 'trying', 'leave', 'leaves', 'left', 'leaving',
  'call', 'calls', 'called', 'calling', 'need', 'needs', 'needed', 'needing',

  // Nouns (common)
  'person', 'people', 'year', 'time', 'way', 'day', 'thing', 'man', 'men', 'woman', 'women',
  'child', 'children', 'book', 'paper', 'page', 'world', 'life', 'hand', 'part', 'child',
  'eye', 'woman', 'place', 'work', 'week', 'case', 'point', 'government', 'company', 'system',
  'moment', 'string', 'open', 'account', 'questions', 'issue', 'minutes', 'seconds',

  // Web & business vocab
  'website', 'web', 'page', 'pages', 'home', 'about', 'services', 'service', 'contact',
  'form', ' forms', 'menu', 'shop', 'store', 'ecommerce', 'e-commerce', 'cart', 'cart',
  'order', 'orders', 'buy', 'sell', 'product', 'products', 'price', 'prices', 'payment',
  'checkout', 'shipping', 'delivery', 'landing', 'waitlist', 'signup', 'sign up', 'login',
  'dashboard', 'analytics', 'crm', 'admin', 'platform', 'software', 'app', 'application',

  // Adjectives & descriptions
  'good', 'bad', 'big', 'small', 'new', 'old', 'high', 'low', 'true', 'false', 'real',
  'fake', 'beautiful', 'ugly', 'modern', 'classic', 'minimal', 'branded', 'minimalist',

  // Numbers & money
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'hundred', 'thousand', 'million', 'billion', 'dollar', 'dollars', 'price', 'cost', 'budget',

  // COLORS, FEATURES, PAGES, VAGUE, FOOD, SHOPITEMS from original code
  ...['red','crimson','maroon','orange','amber','yellow','gold','green','emerald','mint','teal','cyan','sky','blue','navy','indigo','violet','purple','lavender','pink','rose','magenta','brown','beige','cream','white','black','grey','gray','silver','dark','light'],
  ...['login','sign up','signup','dashboard','admin','search','filter','cart','checkout','booking','calendar','payment','chat','map','form','newsletter','blog','gallery','portfolio','download','upload','profile','settings','notification','review','rating','wishlist','coupon'],
  ...['home','about','services','service','pricing','price','plans','contact','team','blog','faq','careers','gallery','portfolio','menu','shop','product','products','checkout','cart','login','signup','dashboard','booking','testimonials','reviews','features','solutions','resources','docs','support','legal','privacy','terms'],
  ...['modern','clean','simple','quickly','quick','soon','asap','urgent','fast','few','some','maybe','probably','nice','good','great','premium','professional','elegant','sleek','attractive','beautiful','stunning','amazing','interactive','engaging','smooth','dynamic','user-friendly','user friendly','intuitive','seamless','robust','scalable','affordable','cheap','flexible','later','eventually','sometime','etc','stuff','things','ish'],
  ...['pizza','burger','pasta','sushi','tacos','salad','cake','coffee','tea','biryani','sandwich','noodles','dessert','ice cream','fries','steak','curry','wrap','muffin','croissant'],
  ...['shoes','shirt','dress','watch','bag','hat','jacket','sunglasses','perfume','headphones','lamp','chair','vase','candle'],
])

function isUsableRequest(text: string): boolean {
  const trimmed = text.trim()
  const words = trimmed.split(/\s+/).filter(Boolean)
  if (trimmed.length < 10 || words.length < 3) return false
  let recognized = 0
  let meaningful = 0
  words.forEach((raw, idx) => {
    const w = raw.toLowerCase().replace(/[^a-z'-]/g, '')
    if (w.length >= 3) meaningful++
    const proper = /^[A-Z]/.test(raw) && idx > 0 && !/[.!?]\s*$/.test(words[idx - 1] || '')
    if (REAL_WORDS.has(w) || /^\$?\d/.test(raw) || proper) recognized++
  })
  // Pass if at least half the words are recognized, and at least 4 meaningful words
  return meaningful >= 4 && recognized >= Math.max(4, Math.ceil(words.length * 0.5))
}
const TOO_SHORT_MSG = 'That looks too short or garbled to analyse — the preview would just be guessing. Paste the client\'s actual message: what the site is for, a few pages or features, and budget or timeline if they mentioned them.'

function detectBrand(req: string): string {
  const lead = req.match(/(?:named|brand|called|agency|studio|site|for|from|by|our)\s+['"]?([A-Z][A-Za-z0-9&]*(?:\s+[A-Z][A-Za-z0-9&]*)?)/)
  if (lead) return lead[1].replace(/\s+(of|the|and|with|page|site|app|web|website)\s*$/i, '').trim()
  const caps = req.match(/[A-Z][a-z0-9]*(?:\s+[A-Z][a-z0-9]*){0,2}/)
  const stop = /^(Build|Make|Create|Need|Launch|Add|Design|Host|Include|Ensure|Provide|Budget|The|A|An|Some|Maybe|Our|We|I|You)$/i
  if (caps && !stop.test(caps[0].split(/\s/)[0])) return caps[0]
  return 'Your Brand'
}

/* Extract an explicit colour from the request: a hex code (#RGB, #RRGGBB,
   #RRGGBBAA) or a named colour from the COLORS list. Returns null when the
   request mentions no colour at all. */
function extractAccentFromReq(req: string): { hex?: string; name?: string } | null {
  const hexMatch = req.match(/#([0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/gi)
  if (hexMatch && hexMatch.length) return { hex: '#' + hexMatch[0].slice(1).toLowerCase() }
  for (const c of COLORS) {
    if (new RegExp('\\b' + c + '\\b', 'i').test(req)) return { name: c }
  }
  return null
}

/* ================= Generative preview (6 archetypes) ================= */
function buildPreview(req: string, hint?: ImageHint | null): PreviewModel {
  const low = req.toLowerCase()
  const brand = detectBrand(req)
  let archetype: Archetype = 'corporate'
  if (/menu|restaurant|cafe|café|bakery|food|dining|kitchen|bistro|pizza|burger/.test(low)) archetype = 'menu'
  else if (/shop|store|ecommerce|e-commerce|product|cart|buy|sell|boutique|catalog/.test(low)) archetype = 'shop'
  else if (/saas|dashboard|analytics|platform|software|metrics|crm|admin panel|web app/.test(low)) archetype = 'saas'
  else if (/editorial|blog|magazine|article|story|news|journal|podcast/.test(low)) archetype = 'editorial'
  else if (/portfolio|creative|agency|designer|photog|showcase|studio|artist/.test(low)) archetype = 'portfolio'
  else if (/salon|spa|clinic|gym|fitness|appointment|booking|book a|yoga|dentist|consultation|barber/.test(low)) archetype = 'booking'
  else if (/course|e-learning|elearning|academy|coaching|tutor|lesson|curriculum|training programme|training program/.test(low)) archetype = 'learn'
  else if (/landing page|waitlist|coming soon|product launch|launch page|preorder|beta signup|early access/.test(low)) archetype = 'landing'

  if (hint?.archetype && archetype === 'corporate') archetype = hint.archetype
  let theme: 'light' | 'dark' = /dark mode|black|noir|midnight|dark theme/.test(low) ? 'dark' : 'light'
  let accentName = 'Your accent'
  const acc = extractAccentFromReq(req)
  if (acc?.hex) accentName = acc.hex; else if (acc?.name) accentName = acc.name
  const marquee = /marquee|ticker|scrolling text|infinite scroll/.test(low) || archetype === 'portfolio' || archetype === 'shop'

  let nav = ['Home', 'About', 'Services', 'Contact']
  let heroTitle = `Welcome to ${brand}`
  let heroSub = 'A clear starting point, built only from what you have shared.'
  let tagline = 'START HERE'
  let ctaLabel = 'Get started'
  let sections: PreviewModel['sections'] = [
    { title: 'What we do', desc: 'Services confirmed in your brief.', hue: 'linear-gradient(135deg,#f59e0b,#ef4444)' },
    { title: 'Why choose us', desc: 'Proof points and social trust.', hue: 'linear-gradient(135deg,#0ea5e9,#6366f1)' },
  ]
  if (archetype === 'saas') {
    nav = ['Overview', 'Analytics', 'Reports', 'Settings']
    heroTitle = `Accelerate decisions with ${brand}`
    heroSub = has(/real.?time/i, low) ? 'Live metrics streaming in real time, no refresh needed.' : 'Real-time intelligence for growing teams.'
    tagline = 'PLATFORM — LIVE PREVIEW'; ctaLabel = 'Start free trial'
    sections = [
      { title: 'Instant Metrics', desc: 'Sub-second queries across events.', hue: 'linear-gradient(135deg,#10b981,#059669)', badge: 'LIVE' },
      { title: 'Team Sync', desc: 'Roles, seats and audit logs.', hue: 'linear-gradient(135deg,#6366f1,#8b5cf6)', badge: 'SECURE' },
      { title: 'Automations', desc: 'Alerts when thresholds are crossed.', hue: 'linear-gradient(135deg,#f59e0b,#f97316)', badge: 'API' },
    ]
  } else if (archetype === 'editorial') {
    nav = ['Stories', 'Opinion', 'Culture', 'Subscribe']
    heroTitle = `The Journal of ${brand}`
    heroSub = 'Long-form stories, interviews and field notes.'
    tagline = 'FEATURED ESSAY'; ctaLabel = 'Read the latest'
    sections = [
      { title: 'The Architecture of Silence', desc: 'Why whitespace is the hardest tool in design.', hue: 'linear-gradient(135deg,#a8a29e,#78716c)' },
      { title: 'Complexity vs Clarity', desc: 'Refactoring a decade of software debt.', hue: 'linear-gradient(135deg,#d6d3d1,#a8a29e)' },
    ]
  } else if (archetype === 'portfolio') {
    nav = ['Work', 'Studio', 'Clients', 'Contact']
    heroTitle = `${brand} — selected work`
    heroSub = 'An award-led practice for brands that want to be seen, not just visited.'
    tagline = 'AVAILABLE FOR COMMISSIONS'; ctaLabel = 'View the work'
    sections = [
      { title: 'Kinetic Identity', desc: 'Generative branding for a music festival.', hue: 'linear-gradient(135deg,#ec4899,#8b5cf6)' },
      { title: 'Spatial Commerce', desc: 'A 3D configurator with zero latency.', hue: 'linear-gradient(135deg,#06b6d4,#3b82f6)' },
      { title: 'Editorial System', desc: 'A publishing engine for 2M readers.', hue: 'linear-gradient(135deg,#f97316,#ef4444)' },
    ]
  } else if (archetype === 'menu') {
    nav = ['Menu', 'About', 'Reserve', 'Contact']
    heroTitle = `Taste ${brand}`
    heroSub = has(/order|delivery|takeaway/i, low) ? 'Order online for pickup or delivery — fresh from our kitchen.' : 'Seasonal plates, made to order in our kitchen.'
    tagline = 'OPEN TODAY · KITCHEN UNTIL LATE'
    ctaLabel = has(/order|delivery/i, low) ? 'Start an order' : 'Book a table'
    const foundFood = FOOD.filter((f) => low.includes(f))
    const items = foundFood.length ? foundFood : ['pizza', 'burger', 'pasta']
    const price = money(req)
    sections = items.slice(0, 4).map((f, i) => ({
      title: f.charAt(0).toUpperCase() + f.slice(1) + ' — house special',
      desc: has(/spicy/i, low) ? 'Signature plate, served hot. Dietary tags to be confirmed.' : 'Signature plate, freshly prepared to order.',
      price: price || (i === 0 ? '₹— / $—' : 'to confirm'),
      hue: ['linear-gradient(135deg,#f97316,#dc2626)','linear-gradient(135deg,#84cc16,#16a34a)','linear-gradient(135deg,#eab308,#f97316)','linear-gradient(135deg,#ec4899,#f43f5e)'][i % 4],
    }))
  } else if (archetype === 'shop') {
    nav = ['Shop', 'Collections', 'About', 'Bag']
    heroTitle = `Shop ${brand}`
    heroSub = 'Thoughtfully made essentials, shipped worldwide.'
    tagline = 'FREE SHIPPING OVER ' + (money(req) || '$150'); ctaLabel = 'Shop the drop'
    const found = SHOPITEMS.filter((f) => low.includes(f))
    const items = found.length ? found : ['Everyday carry', 'Studio essential']
    sections = items.slice(0, 4).map((f, i) => ({
      title: f.charAt(0).toUpperCase() + f.slice(1),
      desc: 'Product copy and final price to be confirmed with the client.',
      price: 'to confirm',
      hue: ['linear-gradient(135deg,#14b8a6,#0d9488)','linear-gradient(135deg,#6366f1,#4338ca)','linear-gradient(135deg,#f59e0b,#d97706)','linear-gradient(135deg,#64748b,#334155)'][i % 4],
    }))
  }
  if (archetype === 'booking') {
    nav = ['Services', 'Pricing', 'Reviews', 'Book now']
    heroTitle = `Book your visit to ${brand}`
    heroSub = 'Real availability, honest prices, and confirmation in under a minute.'
    tagline = 'NOW BOOKING THIS WEEK'
    ctaLabel = 'Book an appointment'
    sections = [
      { title: 'Signature Session', desc: '60 min · with senior specialist', price: 'to confirm', hue: 'linear-gradient(135deg,#f59e0b,#f97316)' },
      { title: 'Express Refresh', desc: '30 min · perfect mid-week reset', price: 'to confirm', hue: 'linear-gradient(135deg,#14b8a6,#0d9488)' },
      { title: 'Full Ritual Package', desc: '120 min · consultation included', price: 'to confirm', hue: 'linear-gradient(135deg,#ec4899,#f43f5e)' },
    ]
  } else if (archetype === 'learn') {
    nav = ['Courses', 'Mentors', 'Pricing', 'Start learning']
    heroTitle = `Learn with ${brand}`
    heroSub = 'Practical, project-based courses taught by people who ship real products.'
    tagline = 'NEW COHORTS OPEN'
    ctaLabel = 'Start learning'
    sections = [
      { title: 'Foundations Track', desc: 'Beginner · 24 lessons · projects included', hue: 'linear-gradient(135deg,#0ea5e9,#6366f1)', badge: 'Beginner' },
      { title: 'Advanced Systems', desc: 'Advanced · 18 lessons · live reviews', hue: 'linear-gradient(135deg,#8b5cf6,#ec4899)', badge: 'Advanced' },
    ]
  } else if (archetype === 'landing') {
    nav = ['Product', 'Features', 'FAQ', 'Join waitlist']
    heroTitle = `${brand} is coming soon`
    heroSub = 'Be first in line. Early members get founding pricing and beta access.'
    tagline = 'NOW ACCEPTING EARLY ACCESS'
    ctaLabel = 'Join the waitlist'
    sections = [
      { title: 'Built for speed', desc: 'No setup, no bloat — value in the first minute.', hue: 'linear-gradient(135deg,#f59e0b,#ef4444)' },
      { title: 'Private by default', desc: 'Your data stays yours. Cancel anytime.', hue: 'linear-gradient(135deg,#0ea5e9,#6366f1)' },
      { title: 'Founding pricing', desc: 'Lock today’s rate forever, even after launch.', hue: 'linear-gradient(135deg,#10b981,#059669)' },
    ]
  }
  // Variant A/B/C from the request text itself — rewording a dashboard prompt can land on a different structure.
  // Keyword overrides: charts/reports bias the SaaS variant toward the donut dashboard.
  let variant = [...req].reduce((a, c) => a + c.charCodeAt(0), 0) % 3
  if (archetype === 'saas' && /pie|donut|chart|graph|report|visual/i.test(low)) variant = 1
  if (archetype === 'saas' && /table|spreadsheet|grid view|data table/i.test(low)) variant = 2
  if (archetype === 'menu' && /fine.?din|tasting|chef/i.test(low)) variant = 2
  if (archetype === 'menu' && /modern cafe|cafe menu|brunch/i.test(low)) variant = 1

  let accentHex: string | undefined
  let inspiredBy: string | undefined
  if (hint) {
    if (hint.dark) theme = 'dark'
    if (!acc && hint.palette[0]) { accentHex = hint.palette[0]; accentName = hint.palette[0] }
    inspiredBy = hint.label
    if (hint.layout === 'sidebar') { archetype = 'saas'; variant = 0 }
    else if (archetype === 'saas') { if (hint.layout === 'grid') variant = 2; else if (hint.layout === 'hero') variant = 1 }
    else if (archetype === 'shop') { if (hint.layout === 'grid') variant = 1; else if (hint.layout === 'hero') variant = 2; else if (hint.layout === 'list') variant = 0 }
    else if (archetype === 'menu') { if (hint.dark) variant = 2; else if (hint.layout === 'grid') variant = 1 }
    else if (archetype === 'portfolio') { if (hint.layout === 'grid') variant = 1; else if (hint.layout === 'list') variant = 2 }
    else if (archetype === 'editorial') { if (hint.centered) variant = 2; else if (hint.hero) variant = 1 }
    else if (archetype === 'corporate' && hint.hero) variant = 1
    else if (archetype === 'corporate' && hint.centered) variant = 2
  }
  return { siteName: brand, archetype, variant, theme, accentName, nav, heroTitle, heroSub, tagline, sections, ctaLabel, marquee, accentHex, inspiredBy }
}

/* ================= Reference analysis (image pixels + link cues) ================= */
function hexOf(r: number, g: number, b: number): string {
  const h = (n: number) => Math.round(n).toString(16).padStart(2, '0')
  return '#' + h(r) + h(g) + h(b)
}

async function analyzeImageDataUrl(dataUrl: string): Promise<ImageHint> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const im = new Image()
    im.onload = () => resolve(im)
    im.onerror = reject
    im.src = dataUrl
  })
  const W = 96, H = 64
  const c = document.createElement('canvas')
  c.width = W; c.height = H
  const ctx = c.getContext('2d')
  const fallback: ImageHint = { palette: [], dark: false, layout: 'list', sidebar: false, centered: false, grid: false, hero: false, list: true, label: 'reference image' }
  if (!ctx) return fallback
  ctx.drawImage(img, 0, 0, W, H)
  const d = ctx.getImageData(0, 0, W, H).data
  const px = (x: number, y: number) => { const i = (y * W + x) * 4; return [d[i], d[i + 1], d[i + 2]] }
  const lum = (x: number, y: number) => { const [r, g, b] = px(x, y); return 0.299 * r + 0.587 * g + 0.114 * b }
  const sat = (x: number, y: number) => { const [r, g, b] = px(x, y); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); return mx === 0 ? 0 : (mx - mn) / mx }

  let total = 0
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) total += lum(x, y)
  const dark = total / (W * H) < 115

  // Dominant saturated colours (quantised buckets)
  const buckets = new Map<string, { k: string; n: number; r: number; g: number; b: number; s: number }>()
  const allCounts = new Map<string, number>()
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    const [r, g, b] = px(x, y)
    const k = (r >> 5) + ',' + (g >> 5) + ',' + (b >> 5)
    allCounts.set(k, (allCounts.get(k) || 0) + 1)
    if (sat(x, y) < 0.28) continue
    const cur = buckets.get(k) || { k, n: 0, r: 0, g: 0, b: 0, s: 0 }
    cur.n++; cur.r += r; cur.g += g; cur.b += b; cur.s += sat(x, y)
    buckets.set(k, cur)
  }
  // Accent = most vibrant colour that is NOT the dominant background colour.
  let modalKey = ''
  let modalN = -1
  allCounts.forEach((n, k) => { if (n > modalN) { modalN = n; modalKey = k } })
  const palette = [...buckets.values()]
    .filter((b2) => b2.k !== modalKey)
    .sort((a, b2) => b2.n * (b2.s / b2.n) ** 2 - a.n * (a.s / a.n) ** 2)
    .slice(0, 3)
    .map((b2) => hexOf(b2.r / b2.n, b2.g / b2.n, b2.b / b2.n))

  // Cell grid 12x8: average colour per cell
  const CW = 12, CH = 8
  const cell: [number, number, number][][] = []
  for (let cy = 0; cy < CH; cy++) {
    cell.push([])
    for (let cx = 0; cx < CW; cx++) {
      let r = 0, g = 0, b = 0, n = 0
      for (let y = Math.floor(cy * H / CH); y < Math.floor((cy + 1) * H / CH); y++)
        for (let x = Math.floor(cx * W / CW); x < Math.floor((cx + 1) * W / CW); x++) { const q = px(x, y); r += q[0]; g += q[1]; b += q[2]; n++ }
      cell[cy].push([r / n, g / n, b / n])
    }
  }
  const cellLum = (cx: number, cy: number) => { const q = cell[cy][cx]; return 0.299 * q[0] + 0.587 * q[1] + 0.114 * q[2] }
  const dist = (a: number[], b2: number[]) => Math.abs(a[0] - b2[0]) + Math.abs(a[1] - b2[1]) + Math.abs(a[2] - b2[2])

  // Sidebar: left column consistently different from neighbouring column
  let side = 0
  for (let cy = 0; cy < CH; cy++) side += dist(cell[cy][0], cell[cy][6]) > 38 ? 1 : 0
  const sidebar = side >= CH - 2

  // Hero band: top rows uniform and distinct from the row below
  const rowMean = (cy: number) => { let s = 0; for (let cx = 0; cx < CW; cx++) s += cellLum(cx, cy); return s / CW }
  const rowStd = (cy: number) => { const m = rowMean(cy); let s = 0; for (let cx = 0; cx < CW; cx++) s += (cellLum(cx, cy) - m) ** 2; return Math.sqrt(s / CW) }
  const hero = rowStd(0) < 16 && rowStd(1) < 22 && Math.abs(rowMean(1) - rowMean(3)) > 22

  // List rows: several horizontal bands with low internal variance
  let listRows = 0
  for (let cy = 2; cy < CH; cy++) if (rowStd(cy) < 18 && Math.abs(rowMean(cy) - rowMean(cy - 1)) > 14) listRows++
  const list = listRows >= 3

  // Colourful blocks spread over the canvas -> grid/gallery feel
  let colourCells = 0
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) {
    const q = cell[cy][cx]; const mx = Math.max(...q), mn = Math.min(...q)
    if (mx > 0 && (mx - mn) / mx > 0.3) colourCells++
  }
  const grid = colourCells >= 30

  // Centred content: non-background cells centred horizontally
  const bg = cellLum(0, 0)
  let minX = CW, maxX = -1
  for (let cy = 0; cy < CH; cy++) for (let cx = 0; cx < CW; cx++) if (Math.abs(cellLum(cx, cy) - bg) > 28) { minX = Math.min(minX, cx); maxX = Math.max(maxX, cx) }
  const centered = maxX >= 0 && (maxX - minX + 1) <= 8 && Math.abs((minX + maxX) / 2 - 5.5) < 1.5

  const layout: ImageHint['layout'] = sidebar ? 'sidebar' : hero ? 'hero' : grid ? 'grid' : list ? 'list' : 'centered'
  const label = 'screenshot: ' + (dark ? 'dark' : 'light') + ' · ' + (palette[0] || 'neutral') + ' accent · ' + layout + ' layout'
  return { palette, dark, layout, sidebar, centered, grid, hero, list, label }
}

function linkArchetype(url: string): Archetype | null {
  const u = ' ' + url.toLowerCase() + ' '
  if (/dribbble|behance|awwwards|artstation|portfolio|photography/.test(u)) return 'portfolio'
  if (/shopify|amazon|etsy|ebay|store|shop|boutique|cart/.test(u)) return 'shop'
  if (/medium|substack|blog|magazine|journal|news/.test(u)) return 'editorial'
  if (/menu|restaurant|cafe|bakery|food|dining/.test(u)) return 'menu'
  if (/dashboard|analytics|app\.|platform|saas|admin/.test(u)) return 'saas'
  if (/salon|booking|spa|clinic|gym/.test(u)) return 'booking'
  if (/coursera|udemy|learn|academy|course/.test(u)) return 'learn'
  return null
}

async function analyzeLink(urlRaw: string): Promise<ImageHint> {
  const url = /^https?:\/\//i.test(urlRaw) ? urlRaw : 'https://' + urlRaw
  let host = urlRaw
  try { host = new URL(url).hostname.replace(/^www\./, '') } catch { /* keep raw */ }
  const arch = linkArchetype(urlRaw)
  let palette: string[] = []
  try {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), 2500)
    const res = await fetch(url, { signal: ctrl.signal })
    clearTimeout(timer)
    if (res.ok) {
      const htmlText = await res.text()
      const m = htmlText.match(/theme-color"[^>]*content="([^"]+)"/i) || htmlText.match(/content="([^"]+)"[^>]*theme-color/i)
      if (m && /^#[0-9a-f]{3,8}$/i.test(m[1].trim())) palette = [m[1].trim()]
    }
  } catch { /* most sites block scraping (CORS) — keyword cues still apply */ }
  const label = host + (arch ? ' · ' + arch + ' cues' : ' · reference') + (palette[0] ? ' · theme ' + palette[0] : '')
  return { palette, dark: false, layout: 'centered', sidebar: false, centered: false, grid: false, hero: false, list: false, label, archetype: arch }
}

/* ================= Prerequisite checklist engine ================= */
function analyze(req: string, refCount: number, hint?: ImageHint | null): Brief {
  const low = req.toLowerCase()
  const dims: DimCheck[] = []
  const isCatalog = /menu|restaurant|cafe|bakery|shop|store|ecommerce|e-commerce|catalog|food|ordering|delivery/.test(low)
  const isFood = /menu|restaurant|cafe|bakery|food|dining|kitchen|order|delivery/.test(low)
  const add = (key: string, label: string, status: DimCheck['status'], evidence: string | undefined, question: string, priority: number) =>
    dims.push({ key, label, status, evidence, question, priority })

  const foundPages = PAGES.filter((p) => new RegExp('\\b' + p + '\\b', 'i').test(req))
  const pageCount = find(/\d+\s*(pages?|screens?|sections?)/i, req)
  if (foundPages.length >= 2 || pageCount) add('pages','Pages / sections','confirmed', pageCount || foundPages.slice(0,4).join(', '), '', 1)
  else if (has(/a few pages|some pages|few screens|multiple pages/i, req)) add('pages','Pages / sections','unclear','a few pages','Exactly how many pages (or screens) should this be? A quick list is perfect.', 1)
  else add('pages','Pages / sections','missing',undefined,'Could you share a quick list of pages you expect (for example: Home, About, Services, Contact)?', 1)

  const foundFeat = FEATURES.filter((f) => new RegExp('\\b' + f + '\\b', 'i').test(req))
  if (foundFeat.length >= 1) add('features','Features & functionality','confirmed', foundFeat.slice(0,4).join(', '), '', 2)
  else if (has(/features|functionality|interactive/i, req)) add('features','Features & functionality','unclear', find(/features?|interactive/i, req), 'Which specific features matter most for v1?', 2)
  else add('features','Features & functionality','missing',undefined,'Are there any must-have features for launch — like a contact form, login, search, or online orders?', 2)

  if (isCatalog) {
    const priced = /[$₹€]\s?\d/.test(req)
    add('catalogItems', isFood ? 'Menu items list' : 'Product list', has(/menu|items? list|products? include|we sell|dishes/i, req) || priced ? 'confirmed' : 'missing',
      priced ? money(req) : undefined,
      isFood ? 'Could you send the full menu with item names and prices? A photo of the printed menu works too.' : 'Could you list the products with names and prices you want shown?', 1)
    add('catalogPrices', 'Prices for each item', priced ? 'confirmed' : 'missing', priced ? money(req) : undefined,
      'Do you have a final price list (including any offers or combos I should show)?', 1)
    add('catalogImages', 'Photos for each item', has(/photos? (of|for)|images? (of|for)|food photos/i, req) ? 'confirmed' : 'missing', undefined,
      'Do you have clear photos for each item, or should I use stock/placeholder images for now?', 2)
    if (isFood) {
      add('ordering', 'Ordering / delivery setup', has(/order|delivery|pickup|takeaway|cart|checkout|pay online|upi|card payment/i, req) ? 'confirmed' : 'missing',
        find(/order|delivery|pickup|takeaway|upi/i, req) || undefined,
        'How should ordering work — pickup only, home delivery, or both? And which payments do you accept?', 2)
    }
  }

  const acc = extractAccentFromReq(req)
  if (acc?.hex) add('color','Colour palette','confirmed', acc.hex, '', 3)
  else if (acc?.name) add('color','Colour palette','confirmed', acc.name, '', 3)
  else if (has(/color|colour|palette|theme|background/i, req)) add('color','Colour palette','unclear', find(/color|colour|palette|theme|background/i, req), 'Any specific hex codes or colour names, or should I propose a palette for you to approve?', 3)
  else if (has(/nice colou?rs?|good colou?rs?|colou?rful|bright colou?rs?|pleasant colou?rs?/i, req)) add('color','Colour palette','unclear', find(/nice colou?rs?|good colou?rs?|colou?rful|bright colou?rs?/i, req), 'Any specific brand colours (or hex codes), or should I propose a palette for you to approve?', 3)
  else add('color','Colour palette','missing',undefined,'Do you have brand colours or a palette in mind, or shall I propose 2 options for you to pick from?', 3)

  if (has(/dark mode|light mode|dark theme|light theme/i, req)) add('theme','Light / dark mode','confirmed', find(/dark mode|light mode|dark theme|light theme/i, req), '', 6)
  else add('theme','Light / dark mode','missing',undefined,'Should the site support both light and dark mode, or stick to one look?', 6)

  if (has(/parallax|marquee|scroll-trigger|on scroll|hover effect|lottie|3d|three\.js|video background|carousel|slider transitions?|fade.?in on scroll|smooth scroll/i, req))
    add('motion','Animations & motion','confirmed', find(/parallax|marquee|on scroll|hover effect|lottie|3d|video background|carousel|smooth scroll/i, req), '', 4)
  else if (has(/animation|animated|interactive|engaging|smooth|dynamic|wow factor|moving elements/i, req))
    add('motion','Animations & motion','unclear', find(/animation|animated|interactive|smooth|engaging|dynamic/i, req), 'When you say smooth/interactive, are you imagining subtle fade-ins on scroll, or bolder effects like parallax/video?', 4)
  else add('motion','Animations & motion','missing',undefined,'Any animation style you love (like scroll reveals or hover effects), or should we keep movement minimal?', 4)

  if (has(/mobile.?first/i, req)) add('responsive','Responsive approach','confirmed','mobile-first','', 5)
  else if (has(/desktop.?first/i, req)) add('responsive','Responsive approach','confirmed','desktop-first','', 5)
  else if (has(/responsive|mobile.?friendly|works on (mobile|phone|tablet)|both mobile/i, req)) add('responsive','Responsive approach','confirmed', find(/responsive|mobile.?friendly/i, req), '', 5)
  else add('responsive','Responsive approach','missing',undefined,'Will most visitors come from phones or computers, or should we design mobile-first and adapt up?', 5)

  if (has(/font|typography|serif|sans|inter|roboto|poppins|montserrat|playfair|lato|open sans/i, req)) add('type','Typography / fonts','confirmed', find(/serif|sans|inter|roboto|poppins|montserrat|playfair|font/i, req), '', 7)
  else if (has(/modern font|nice font|readable|stylish type/i, req)) add('type','Typography / fonts','unclear', find(/modern font|nice font/i, req), 'Any font you already use in your branding, or shall I pick a pairing that matches the vibe?', 7)
  else add('type','Typography / fonts','missing',undefined,'Do you have a preferred font (or brand font), or should I choose one that fits?', 7)

  const linkInText = find(/https?:\/\/[^\s)]+/i, req)
  if (refCount > 0 || linkInText) add('refs','Reference / inspiration','confirmed', linkInText || refCount + ' attachment' + (refCount > 1 ? 's' : ''), '', 3)
  else if (has(/like (this|that|others|apple|nike|airbnb|stripe|dribbble|behance|awwwards)|similar to/i, req)) add('refs','Reference / inspiration','unclear', find(/similar to|like/i, req), 'Could you drop 1-2 website links you like? Even a screenshot helps me match the feel.', 3)
  else add('refs','Reference / inspiration','missing',undefined,'Any sites you admire (links or screenshots)? That makes it much easier to match the look you want.', 3)

  if (has(/we (will|can|have).{0,30}(provide|send|share).{0,30}(image|photo|logo|content|copy)/i, req) || has(/logo (ready|provided|attached)|our (images?|photos?|logo) (are )?(ready|attached)/i, req))
    add('assets','Images, logo & assets','confirmed', find(/provide.{0,20}(image|photo|logo|content)|logo (ready|provided)/i, req), '', 4)
  else if (has(/need (a|new) logo|stock (photo|image)|add images|nice images|good images/i, req))
    add('assets','Images, logo & assets','unclear', find(/need (a|new) logo|stock|nice images|good images/i, req), 'Do you already have a logo and photos ready to share, or should I source stock images and design a logo?', 4)
  else add('assets','Images, logo & assets','missing',undefined,'Could you share your logo and any photos you want used? If not, should I use stock images?', 4)

  if (has(/(will|can|have).{0,40}(provide|send|share|write).{0,30}(copy|content|text|writing)/i, req) || has(/we('| wi)ll provide the copy/i, req))
    add('copy','Content / copywriting','confirmed', find(/provide.{0,20}(copy|content|text)/i, req), '', 5)
  else if (has(/help (with|writing).{0,20}(copy|content)|write (something|the content)/i, req))
    add('copy','Content / copywriting','unclear', find(/help.{0,20}(copy|content)/i, req), 'Happy to help write it — do you have bullet points or an old website I can base the copy on?', 5)
  else add('copy','Content / copywriting','missing',undefined,'Who will write the website text — you, or would you like me to draft it for your approval?', 5)

  const amt = money(req)
  if (amt) add('budget','Budget','confirmed', amt, '', 3)
  else if (has(/flexible budget|affordable|cheap|reasonable budget|low budget|budget is flexible/i, req)) add('budget','Budget','unclear', find(/flexible budget|affordable|cheap|reasonable budget/i, req), 'Roughly what range should I plan for, so I can prioritize the right features?', 3)
  else add('budget','Budget','missing',undefined,'What budget range are you working with? A rough range helps me suggest the right scope.', 3)

  if (has(/by (january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}(st|nd|rd|th)?\s|the end of|next (week|month)|\d+\s?(days?|weeks?|months?))/i, req))
    add('timeline','Timeline','confirmed', find(/by [^.,;]+|\d+\s?(days?|weeks?|months?)/i, req), '', 3)
  else if (has(/quickly|asap|urgent|soon|sometime|as soon as possible|fast/i, req))
    add('timeline','Timeline','unclear', find(/quickly|asap|urgent|soon|sometime/i, req), 'You mentioned "quickly" — is there a hard launch date I should work backwards from?', 3)
  else add('timeline','Timeline','missing',undefined,'Is there a target launch date, or any event this needs to be ready for?', 3)

  if (has(/vercel|netlify|aws|hostinger|godaddy|cloudflare|hosting|domain|server/i, req))
    add('hosting','Hosting & domain','confirmed', find(/vercel|netlify|aws|hostinger|domain|hosting/i, req), '', 7)
  else add('hosting','Hosting & domain','missing',undefined,'Who will host the site and own the domain — do you already have accounts set up?', 7)

  const brand = detectBrand(req)
  if (has(/called|named|brand is|our name is/i, req)) add('brand','Brand name','confirmed', brand, '', 2)
  else add('brand','Brand name','missing',undefined,'What should the site be called (brand/business name) exactly as it should appear?', 2)

  const words = req.match(/[A-Za-z]+(?:-[A-Za-z]+)?/g) || []
  const vagueWords = [...new Set(words.filter((w) => VAGUE.includes(w.toLowerCase())))]
  const typoWords = words.filter((w) => TYPO_MAP[w.toLowerCase()]).map((w) => ({ word: w, fix: TYPO_MAP[w.toLowerCase()] }))
  const uniqTypo = typoWords.filter((t, i, a) => a.findIndex((x) => x.word === t.word) === i)

  const ordered = [...dims].filter((d) => d.status !== 'confirmed').sort((a, b) => a.priority - b.priority)
  const questions = ordered.map((d) => d.question).filter(Boolean).slice(0, 8)
  const clientMessage =
    'Hi, thanks so much for sharing the details — really helpful!\n' +
    'I have gone through your brief carefully. So I can plan and quote this accurately (and avoid any surprises later), could you help me with a few quick questions?\n\n' +
    questions.map((q, i) => (i + 1) + '. ' + q).join('\n') +
    '\n\nNo rush at all — even short answers are perfect. Once I have these, I will share a clear plan and timeline.\nThank you!'

  const dim = (k: string) => dims.find((d) => d.key === k)
  const field = (k: string, label: string) => {
    const d = dim(k)
    if (!d) return label + ': —'
    if (d.status === 'confirmed') return label + ': ' + (d.evidence || 'confirmed')
    if (d.status === 'unclear') return label + ': [CLARIFY — ' + (d.evidence || 'vague wording') + '] ' + d.question
    return label + ': [TO BE CONFIRMED] ' + d.question
  }
  const correctedPrompt = [
    'BUILD: ' + (foundPages.length ? 'website with ' + [...new Set(foundPages)].slice(0, 6).join(', ') + ' sections' : 'website — sections [TO BE CONFIRMED]'),
    'BRAND: ' + brand,
    field('color', 'COLOURS'), field('theme', 'MODE (light/dark)'), field('type', 'TYPOGRAPHY'),
    field('motion', 'ANIMATIONS'), field('responsive', 'APPROACH (mobile/desktop)'),
    field('pages', 'PAGES'), field('features', 'FEATURES'), field('assets', 'IMAGES/LOGO'), field('copy', 'CONTENT'),
    ...(isCatalog ? [field('catalogItems', isFood ? 'MENU ITEMS' : 'PRODUCTS'), field('catalogPrices', 'PRICES'), field('catalogImages', 'ITEM PHOTOS')] : []),
    field('refs', 'REFERENCES'), field('budget', 'BUDGET'), field('timeline', 'TIMELINE'), field('hosting', 'HOSTING'),
    '',
    'OPEN QUESTIONS FOR CLIENT:',
    ...(questions.length ? questions.map((q, i) => '  ' + (i + 1) + '. ' + q) : ['  (none — ready to build)']),
  ].join('\n')

  const total = dims.length || 1
  const pts = dims.reduce((s, d) => s + (d.status === 'confirmed' ? 1 : d.status === 'unclear' ? 0.4 : 0), 0)
  const score = Math.round((pts / total) * 100)

  return { originalRequest: req, dims, vagueWords, typoWords: uniqTypo, questions, clientMessage, correctedPrompt, score, preview: buildPreview(req, hint) }
}

/* ================= Icons ================= */
const Icon = ({ d, cls = 'h-4 w-4' }: { d: string; cls?: string }) => (
  <svg className={cls} fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d={d} /></svg>
)
const SparkLogo = () => (
  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 1.6c.7 5.1 2.7 7.1 7.8 7.8-5.1.7-7.1 2.7-7.8 7.8-.7-5.1-2.7-7.1-7.8-7.8 5.1-.7 7.1-2.7 7.8-7.8Z" />
    <path d="M18.6 14.6c.35 2 1.1 2.75 3.1 3.1-2 .35-2.75 1.1-3.1 3.1-.35-2-1.1-2.75-3.1-3.1 2-.35 2.75-1.1 3.1-3.1Z" opacity=".8" />
  </svg>
)
const CheckIcon = () => (<svg className="h-3.5 w-3.5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}><polyline points="20 6 9 17 4 12" /></svg>)

/* ================= App ================= */
const THEMES = [
  { id: 'ink', label: 'Ink', color: '#f0421f' },
  { id: 'nocturne', label: 'Nocturne', color: '#8b7cff' },
  { id: 'meadow', label: 'Meadow', color: '#1f9e6f' },
  { id: 'ember', label: 'Ember', color: '#ff7a4d' },
  { id: 'ultramarine', label: 'Ultramarine', color: '#3b5bdb' },
]
/* Demo samples — one per preview archetype, for judging/demoing */
const SAMPLES: { label: string; kind: string; text: string }[] = [
  {
    label: 'SaaS dashboard',
    kind: 'SAAS',
    text: "Build a SaaS analytics dashboard called MetricFlow with real-time metrics, dark mode, a pricing table and team seats. Add fade-in on scroll animations. Budget $8,000, deadline in 3 weeks. Colours navy #1e3a8a.",
  },
  {
    label: 'Editorial blog',
    kind: 'EDITORIAL',
    text: 'Launch an editorial magazine blog for The Design Review with long-form stories, author profiles and a newsletter signup. Serif headlines, calm reading layout. Budget $2,500, launch date the 15th.',
  },
  {
    label: 'Creative portfolio',
    kind: 'PORTFOLIO',
    text: 'Creative photography portfolio for Lumen Studio — dark theme, showcase of selected works, marquee hero text and an enquiry form. Budget around $4k, deadline end of next month.',
  },
  {
    label: 'Online shop',
    kind: 'SHOP',
    text: 'Online shop for Urban Thread selling jackets, bags and sunglasses with cart, checkout and UPI payments. Budget $6,000, need product pages with prices and photos.',
  },
  {
    label: 'Café menu + ordering',
    kind: 'MENU',
    text: 'Build a modren website for our cafe named Harvest Table. We need a online menu and ordering, nice clean design, mobile friendly. Launch quickly soon. Budget flexible.',
  },
  {
    label: 'Corporate site',
    kind: 'CORPORATE',
    text: [
      'Build a modern website quickly for our marketing site refresh.',
      'We need a home page, an about page, a services page and a contact form.',
      'Maybe a few case studies too, and a login for the team so we can update content ourselves.',
      'It should be clean, responsive and look premium.',
      'Budget is around $5,000. Need it live by end of next month.',
      'We host on our own Vercel account and we will provide the copy and logos.',
    ].join('\n'),
  },
  {
    label: 'Salon booking',
    kind: 'BOOKING',
    text: 'Website for Glow Studio salon with online booking, services with prices, stylist profiles and reviews. Mobile-first, budget $2,000, deadline in 2 weeks.',
  },
  {
    label: 'Online courses',
    kind: 'LEARN',
    text: 'E-learning platform called SkillForge with course catalogues, beginner and advanced tracks, mentor bios and pricing plans. Budget $7,500.',
  },
  {
    label: 'Landing / waitlist',
    kind: 'LANDING',
    text: 'Landing page for a new product launch called NovaLoop with a waitlist signup, feature highlights and early-access pricing. Launching soon next month.',
  },
  {
    label: 'SaaS pie-chart dashboard',
    kind: 'SAAS-PIE',
    text: 'Analytics dashboard for PulseBoard with a pie chart breakdown, donut report, weekly charts, dark mode and team seats. Budget $9,000.',
  },
]
const SAMPLE_ANSWERS = 'It is mobile-first. Colours: navy #1e3a8a and white. Font: Inter. Animations: subtle fade-in on scroll only. Pages: Home, About, Services, Case Studies (exactly 3) and Contact. Must-haves for v1: contact form and login. Timeline is fixed — live by the 28th. We have photos and logos ready to share. No dark mode needed.'

const STATUS_COLOR: Record<DimCheck['status'], string> = { confirmed: '#10b981', unclear: '#f59e0b', missing: '#f43f5e' }
const STATUS_BG: Record<DimCheck['status'], string> = { confirmed: 'rgba(16,185,129,.14)', unclear: 'rgba(245,158,11,.18)', missing: 'rgba(244,63,94,.14)' }
const STATUS_TX: Record<DimCheck['status'], string> = { confirmed: '#047857', unclear: '#b45309', missing: '#be123c' }

export default function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('br_theme') || 'ink' } catch { return 'ink' } })
  const [request, setRequest] = useState('')
  const [answers, setAnswers] = useState('')
  const [brief, setBrief] = useState<Brief | null>(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<DimCheck['status'] | 'all'>('all')
  const [refs, setRefs] = useState<RefItem[]>([])
  const [imageHint, setImageHint] = useState<ImageHint | null>(null)
  const [linkHint, setLinkHint] = useState<ImageHint | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const dragDepth = useRef(0)
  const [link, setLink] = useState('')
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState('')
  const [inputError, setInputError] = useState('')
  const [copyFailReason, setCopyFailReason] = useState('')

  const applyTheme = (id: string) => { setTheme(id); try { localStorage.setItem('br_theme', id) } catch { /* ignore */ } }

  const previewRef = useRef<HTMLDivElement>(null)
  const previewBlobRef = useRef<Blob | null>(null)

  /* Pre-render the preview image as soon as a brief exists (and on theme change),
     so “Copy preview image” can write it synchronously inside the click gesture —
     awaiting a fresh render first loses the browser's user-activation window. */
  useEffect(() => {
    if (!brief || !previewRef.current) return
    let live = true
    toBlob(previewRef.current, { pixelRatio: 2, cacheBust: true })
      .then((b) => { if (live && b) previewBlobRef.current = b })
      .catch(() => { /* download path will render on demand */ })
    return () => { live = false }
  }, [brief, theme])

  /* Minimum-detail gate: one letter / a few stray words are NOT a client brief.
   Analysis only runs on a real message (a sentence or two about the site).
   Gibberish fails the recognized-word check: most words must be real English
   (or web vocabulary, numbers, or capitalized brand/proper nouns). */
const runAnalysis = (withAnswers = false) => {
    const combined = withAnswers && answers.trim() ? request + '\n' + answers : request
    if (!combined.trim()) return
    if (!isUsableRequest(combined)) { setInputError(TOO_SHORT_MSG); setBrief(null); return }
    setInputError('')
    setLoading(true)
    // 3-4 second analyzing delay for better UX (makes it feel like AI is thinking)
    setTimeout(() => { /* 3-4 second analyzing delay for better UX */
      setBrief(analyze(combined, refs.length || (link ? 1 : 0), imageHint || linkHint))
      setChecked({}); setTab('all'); setLoading(false)
    }, 3000)
  }

  const copy = (label: string, text: string) => { navigator.clipboard?.writeText(text); setCopied(label); setTimeout(() => setCopied(''), 1800) }
  /* Mark the button state without touching the clipboard text — used for image
     copies, where writing text after would overwrite the image we just put there. */
  const markCopied = (label: string, ms = 2000) => { setCopied(label); setTimeout(() => setCopied(''), ms) }

  /* Demo chip: only paste the sample into the box — never auto-analyse.
     Nothing runs until the user presses Generate Brief. */
  const loadSample = (text: string) => { setRequest(text) }

  /* Export the live preview as an attachable image (PNG download / clipboard paste) */
  const previewFileName = () =>
    ((brief?.preview.siteName || 'briefready').toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'briefready') + '-preview.png'
  const downloadPreview = async () => {
    if (!previewRef.current) return
    try {
      const url = await toPng(previewRef.current, { pixelRatio: 2, cacheBust: true })
      const a = document.createElement('a')
      a.download = previewFileName()
      a.href = url
      a.click()
      copy('png', previewFileName())
    } catch { /* preview not ready yet */ }
  }
  /* Best-effort legacy image copy: render to <img>, select it, execCommand('copy').
     Unreliable across browsers, only used when the modern async API is unavailable. */
  const legacyCopyImage = async (node: HTMLElement): Promise<boolean> => {
    try {
      const url = await toPng(node, { pixelRatio: 2, cacheBust: true })
      const img = document.createElement('img')
      img.src = url
      img.style.cssText = 'position:fixed;opacity:0;pointer-events:none;left:0;top:0'
      document.body.appendChild(img)
      const sel = window.getSelection()
      const range = document.createRange()
      range.selectNode(img)
      sel?.removeAllRanges()
      sel?.addRange(range)
      const ok = document.execCommand('copy')
      sel?.removeAllRanges()
      img.remove()
      return ok
    } catch { return false }
  }

  /* Clipboard copy is only truly reliable via the async ClipboardItem API, and that
     API must be *invoked* (not awaited-to-completion) inside the click so the
     browser's user-activation is preserved. We prefer the pre-rendered blob so the
     write has nothing to wait on; we mark the button WITHOUT writing text so the
     image we just copied is not clobbered. When everything is blocked (embedded
     webviews, denied permissions, non-secure contexts) we say so, say WHY, and
     download as the guaranteed fallback. */
  const failCopy = (reason?: string) => {
    markCopied('fail', 3200)
    setCopyFailReason(reason || 'Clipboard image writes are blocked here.')
    downloadPreview()
  }
  const copyPreviewImage = () => {
    const node = previewRef.current
    if (!node) return
    const blob = previewBlobRef.current
    if ('ClipboardItem' in window && navigator.clipboard?.write) {
      const pngSource = blob
        ? Promise.resolve(blob)
        : toBlob(node, { pixelRatio: 2, cacheBust: true }).then((b) => {
            if (!b) throw new Error('render failed')
            previewBlobRef.current = b
            return b
          })
      navigator.clipboard.write([new ClipboardItem({ 'image/png': pngSource })])
        .then(() => { setCopyFailReason(''); markCopied('img') })
        .catch((err: unknown) => {
          const msg = err instanceof DOMException ? err.message : String(err)
          console.warn('[BriefReady] clipboard image write failed:', err)
          legacyCopyImage(node).then((ok) => {
            if (ok) { setCopyFailReason(''); markCopied('img') }
            else failCopy('Browser refused the image write' + (msg ? ` (${msg})` : ''))
          })
        })
      return
    }
    legacyCopyImage(node).then((ok) => {
      if (ok) { setCopyFailReason(''); markCopied('img') }
      else failCopy('This browser has no image-clipboard API')
    })
  }

  const processImageFiles = (files: File[] | FileList) => {
    Array.from(files).forEach((f) => {
      const reader = new FileReader()
      reader.onload = async () => {
        const dataUrl = reader.result as string
        const id = 'i' + Date.now() + Math.random()
        setRefs((prev) => [...prev, { id, name: f.name, type: 'image', data: dataUrl }])
        try {
          const hint = await analyzeImageDataUrl(dataUrl)
          setImageHint(hint)
          setRefs((prev) => prev.map((r) => (r.id === id ? { ...r, note: hint.label } : r)))
        } catch { /* image unreadable — thumbnail still kept */ }
      }
      reader.readAsDataURL(f)
    })
  }

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) processImageFiles(e.target.files)
    e.target.value = ''
  }

  /* Drag & drop: images -> inspiration analysis; links -> reference cues; plain text -> request/answers box */
  const handleDroppedText = (rawText: string) => {
    const text = rawText.trim()
    if (!text) return
    const urls = text.match(/https?:\/\/[^\s)]+|www\.[^\s)]+/gi) || []
    if (urls.length) { urls.slice(0, 3).forEach((u) => { void addLinkUrl(u) }); return }
    if (!request.trim()) setRequest(text)
    else if (!answers.trim()) setAnswers(text)
    else setAnswers((a) => a + '\n' + text)
  }

  const onDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault()
    dragDepth.current = 0
    setDragActive(false)
    const files = Array.from(e.dataTransfer.files || [])
    const images = files.filter((f) => f.type.startsWith('image/'))
    if (images.length) processImageFiles(images)
    files.filter((f) => !f.type.startsWith('image/') && (f.type.startsWith('text/') || /\.(txt|md)$/i.test(f.name)))
      .forEach((f) => { const r = new FileReader(); r.onload = () => handleDroppedText(String(r.result || '')); r.readAsText(f) })
    if (!files.length) {
      const dt = e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')
      if (dt) handleDroppedText(dt)
    }
  }
  const onDragEnter = (e: DragEvent<HTMLDivElement>) => { e.preventDefault(); dragDepth.current++; setDragActive(true) }
  const onDragLeave = () => { dragDepth.current--; if (dragDepth.current <= 0) { dragDepth.current = 0; setDragActive(false) } }
  const addLinkUrl = async (rawRaw: string) => {
    const raw = rawRaw.trim()
    if (!raw) return
    const id = 'l' + Date.now() + Math.random().toString(36).slice(2)
    setRefs((prev) => [...prev, { id, name: raw, type: 'link', data: raw, note: 'reading…' }])
    try {
      const hint = await analyzeLink(raw)
      setLinkHint(hint)
      setRefs((prev) => prev.map((r) => (r.id === id ? { ...r, note: hint.label } : r)))
    } catch {
      setRefs((prev) => prev.map((r) => (r.id === id ? { ...r, note: 'reference saved' } : r)))
    }
  }
  const addLink = () => {
    const raw = link.trim()
    if (!raw) return
    setLink('')
    void addLinkUrl(raw)
  }

  /* X-ray: vague (amber) / typo (rose, wavy) / specific-confirmed (emerald) */
  const renderXray = (text: string) =>
    text.split(/(\s+)/).map((tok, i) => {
      const w = tok.toLowerCase().replace(/[^a-z-]/g, '')
      if (!w.trim()) return <span key={i}>{tok}</span>
      if (TYPO_MAP[w]) return <mark key={i} title={'Did you mean: ' + TYPO_MAP[w] + '?'} className="rounded px-0.5 font-semibold underline decoration-wavy" style={{ background: 'rgba(244,63,94,.22)', color: 'var(--accent)' }}>{tok}</mark>
      if (VAGUE.includes(w)) return <mark key={i} className="rounded px-0.5 font-medium" style={{ background: 'rgba(245,158,11,.3)', color: '#92400e' }}>{tok}</mark>
      const specific = COLORS.includes(w) || FEATURES.includes(w) || PAGES.includes(w) || /^\$|^\d+$|^#/.test(tok)
      if (specific) return <mark key={i} className="rounded px-0.5 font-medium" style={{ background: 'rgba(16,185,129,.2)', color: '#065f46' }}>{tok}</mark>
      return <span key={i}>{tok}</span>
    })

  /* If the text drops below a real brief, clear any stale generated output */
  useEffect(() => {
    if (brief && !isUsableRequest(request)) setBrief(null)
  }, [request, brief])

  const counts = brief
    ? { confirmed: brief.dims.filter((d) => d.status === 'confirmed').length, unclear: brief.dims.filter((d) => d.status === 'unclear').length, missing: brief.dims.filter((d) => d.status === 'missing').length }
    : { confirmed: 0, unclear: 0, missing: 0 }
  const visibleDims = brief ? (tab === 'all' ? brief.dims : brief.dims.filter((d) => d.status === tab)) : []
  const scoreLabel = !brief ? '' : brief.score >= 80 ? 'Ready to build' : brief.score >= 50 ? 'Clarify a little more' : 'Do not start yet — ask first'
  const pv = brief?.preview
  const doneCount = Object.values(checked).filter(Boolean).length

  /* --- Non-card section heading: ruled editorial block --- */
  const SectionHead = ({ n, title, sub, right }: { n: string; title: string; sub?: string; right?: ReactNode }) => (
    <div className="mb-3 flex items-end justify-between gap-3 border-t-2 pt-3" style={{ borderColor: 'var(--ink)' }}>
      <div>
        <p className="text-[11px] font-black uppercase tracking-[0.18em]" style={{ color: 'var(--accent)' }}>{n}</p>
        <h3 className="font-display text-lg font-extrabold tracking-tight leading-none mt-0.5">{title}</h3>
        {sub && <p className="mt-1 text-xs" style={{ color: 'var(--muted)' }}>{sub}</p>}
      </div>
      {right}
    </div>
  )

  const STEPS = [
    { n: '1', t: 'Paste + attach', s: 'for inspiration' },
    { n: '2', t: 'Said · unclear · missing', s: 'X-ray every word' },
    { n: '3', t: 'Preview', s: 'only what’s true' },
    { n: '4', t: 'Checklist questions', s: 'ask, then approve' },
    { n: '5', t: 'Corrected prompt', s: 'blanks, not guesses' },
  ]

  return (
    <div data-theme={theme} className="min-h-screen text-[var(--ink)] overflow-x-hidden" style={{ background: 'var(--bg)' }} onDragEnter={onDragEnter} onDragOver={(e) => e.preventDefault()} onDragLeave={onDragLeave} onDrop={onDrop}>
      <div className="scene-bg" aria-hidden="true" />
      {dragActive && (
        <div className="pointer-events-none fixed inset-0 z-[100] flex items-center justify-center" style={{ background: 'color-mix(in srgb, var(--bg) 72%, transparent)' }}>
          <div className="rounded-3xl border-2 border-dashed px-10 py-8 text-center backdrop-blur-sm" style={{ borderColor: 'var(--accent)', background: 'var(--surface)' }}>
            <p className="font-display text-xl font-extrabold" style={{ color: 'var(--accent)' }}>Drop to inspire the preview</p>
            <p className="mt-1 text-sm" style={{ color: 'var(--muted)' }}>Images are read for colour + layout · links become references · text fills the request box</p>
          </div>
        </div>
      )}

      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-50 border-b backdrop-blur-xl" style={{ borderColor: 'var(--line)', background: 'color-mix(in srgb, var(--surface) 82%, transparent)' }}>
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--accent-ink)]" style={{ background: 'var(--accent)', boxShadow: '0 8px 22px -8px var(--glow)' }}><SparkLogo /></div>
            <div>
              <h1 className="font-display text-base font-extrabold leading-none tracking-tight">BriefReady</h1>
              <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-widest" style={{ color: 'var(--muted)' }}>Project Scoping, Made Honest</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {brief && <span className="hidden rounded-full px-3 py-1.5 text-xs font-bold sm:block" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>Score {brief.score}/100 · {scoreLabel}</span>}
            <button
              onClick={() => applyTheme(theme === 'nocturne' || theme === 'ember' ? 'ink' : 'nocturne')}
              aria-label="Toggle dark mode" title={theme === 'nocturne' || theme === 'ember' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-full border transition-transform hover:scale-110 active:scale-95"
              style={{ borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--ink)' }}
            >
              {theme === 'nocturne' || theme === 'ember' ? (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" /></svg>
              ) : (
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
              )}
            </button>
            <div className="flex items-center gap-1.5 rounded-full border p-1.5" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
              {THEMES.map((t) => (
                <button key={t.id} title={t.label} aria-label={t.label + ' theme'} onClick={() => applyTheme(t.id)}
                  className="flex items-center gap-1.5 rounded-full px-2.5 py-1.5 transition-transform hover:scale-105"
                  style={{ background: theme === t.id ? 'var(--accent-soft)' : 'transparent', outline: theme === t.id ? '2px solid var(--accent)' : 'none', outlineOffset: '2px' }}>
                  <span className="h-4 w-4 rounded-full flex-shrink-0" style={{ background: t.color }} />
                  <span className="text-[11px] font-bold" style={{ color: 'var(--ink)' }}>{t.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1500px] px-5 pb-6">
        {/* ---------- Workflow strip (from the deck) ---------- */}
        <div className="mt-4 grid grid-cols-2 gap-y-3 border-y py-3 sm:grid-cols-5" style={{ borderColor: 'var(--line)' }}>
          {STEPS.map((s, i) => {
            const active = i === 0 || !!brief
            return (
              <div key={s.n} className="flex items-center gap-2.5 pr-3" style={{ opacity: active ? 1 : 0.45 }}>
                <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border-2 text-xs font-black" style={active ? { borderColor: 'var(--accent)', background: 'var(--accent)', color: 'var(--accent-ink)' } : { borderColor: 'var(--line)', color: 'var(--muted)' }}>{s.n}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xs font-extrabold leading-tight">{s.t}</span>
                  <span className="block truncate text-[11px]" style={{ color: 'var(--muted)' }}>{s.s}</span>
                </span>
                {i < STEPS.length - 1 && <span className="ml-auto hidden text-xs sm:block" style={{ color: 'var(--muted)' }}>→</span>}
              </div>
            )
          })}
        </div>

        <div className="mt-4 mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">Paste. <span className="glow-word">Attach.</span> Check. Ask. Approve.</h2>
            <p className="mt-1 max-w-2xl text-sm" style={{ color: 'var(--muted)' }}>Paste the client&rsquo;s raw request, attach inspiration, and BriefReady marks up every word — then builds a matching preview before you write a line of code.</p>
          </div>
          <div className="flex items-center gap-3 text-[12px]" style={{ color: 'var(--muted)' }}>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(16,185,129,.45)' }} />said</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(245,158,11,.5)' }} />vague</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(244,63,94,.45)' }} />possible typo</span>
          </div>
        </div>

        {/* ================= ROW 1 — Paste (left) / Preview canvas (right) ================= */}
        <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
          <section>
            <SectionHead n="Step 1 · Input" title="Paste + attach references" sub="for inspiration — then X-ray every word" />
            <textarea
              className="w-full resize-none border-0 border-b-2 bg-transparent px-1 py-2 text-[15px] leading-relaxed outline-none"
              style={{ borderColor: 'var(--line)', color: 'var(--ink)', caretColor: 'var(--accent)' }}
              rows={5}
              placeholder={'Paste the client\'s raw request from email, WhatsApp or Slack…\nTip: try a restaurant menu, SaaS dashboard, editorial blog or portfolio request.'}
              value={request} onChange={(e) => { setRequest(e.target.value); if (inputError) setInputError('') }} aria-label="Paste the project request"
            />
            {request.trim() && !isUsableRequest(request) && (
              <p className="mt-2 text-xs font-medium" role="status" style={{ color: '#e11d48' }}>
                Add a bit more detail before analysing — at least a sentence or two about the website (what it is, pages/features, budget or timeline).
              </p>
            )}
            {inputError && (
              <p className="mt-2 rounded-xl border px-3 py-2 text-xs font-semibold" role="alert" style={{ borderColor: 'rgba(244,63,94,.4)', background: 'rgba(244,63,94,.1)', color: 'var(--accent)' }}>{inputError}</p>
            )}

            {/* Demo samples — one click pastes the prompt only; analysis waits for Generate */}
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: 'var(--muted)' }}>Judge demos:</span>
              {SAMPLES.map((s) => (
                <button key={s.kind} onClick={() => loadSample(s.text)} title={s.text}
                  className="rounded-full border px-3 py-1.5 text-[12px] font-bold transition-all hover:-translate-y-0.5"
                  style={request === s.text ? { borderColor: 'var(--accent)', background: 'var(--accent)', color: 'var(--accent-ink)' } : { borderColor: 'var(--line)', background: 'var(--surface)', color: 'var(--muted)' }}>
                  {s.label}
                </button>
              ))}
            </div>

            {/* references: inline row, no box */}
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input className="min-w-[180px] flex-1 rounded-full border px-3.5 py-2 text-sm outline-none" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
                placeholder="Paste a reference site link…" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addLink()} aria-label="Reference site link" />
              <button onClick={addLink} className="rounded-full border px-3.5 py-2 text-sm font-bold transition-colors" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>Add link</button>
              <label className="flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-bold" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                <Icon d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                Images
                <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} />
              </label>
            </div>
            {refs.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {refs.map((r) => (
                  <span key={r.id} className="flex max-w-[240px] items-center gap-2 rounded-full border px-2.5 py-1 text-[12px] font-medium" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                    {r.type === 'image' ? <img src={r.data} alt={r.name} className="h-5 w-5 rounded-full object-cover" /> : <Icon d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" cls="h-3.5 w-3.5 flex-shrink-0" />}
                    <span className="truncate">{r.name}</span>{r.note && <span className="flex-shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{r.note}</span>}
                    <button onClick={() => setRefs((prev) => prev.filter((x) => x.id !== r.id))} className="opacity-40 hover:opacity-100" aria-label={'Remove ' + r.name}>✕</button>
                  </span>
                ))}
              </div>
            )}

            {/* X-ray as a marked-up document sheet (single sheet, not a card grid) */}
            {request.trim() && (
              <div className="mt-5 shadow-md" style={{ background: 'var(--surface)', borderLeft: '4px solid var(--accent)', padding: '14px 16px 12px 20px' }}>
                <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-[0.16em]" style={{ color: 'var(--accent)' }}>
                  <Icon d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" cls="h-3.5 w-3.5" /> X-ray — every word checked
                </p>
                <p className="max-h-28 overflow-auto whitespace-pre-wrap text-[13px] leading-[1.7]">{renderXray(request)}</p>
                <p className="mt-2 border-t pt-2 text-[12px]" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                  {brief ? `${counts.confirmed} said · ${counts.unclear} unclear · ${counts.missing} missing — score ${brief.score}/100` : 'Press Generate to score this brief.'}
                </p>
              </div>
            )}

            <div className="mt-4 flex flex-wrap gap-2">
              <button onClick={() => runAnalysis(false)} disabled={loading || !isUsableRequest(request)} title={isUsableRequest(request) ? undefined : 'Paste a fuller client message first — at least a sentence or two'}
                className="btn-primary relative flex items-center gap-2 rounded-full px-6 py-3 font-display text-sm font-extrabold uppercase tracking-wide disabled:opacity-50">
                {loading ? (
                  <div className="flex items-center gap-2">
                    <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round">
                      <path d="M12 2v5m0 16v-5M4.93 4.93l5.06 5.06M4.93 19.07l5.06-5.06" />
                      <path d="M12 12a2 2 0 00-2-2 2 2 0 012-2 2 2 0 011.45.54" />
                    </svg>
                    <span className="font-display text-sm font-extrabold">Analysing…</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <CheckIcon />
                    <span>Generate Brief</span>
                  </div>
                )}
              </button>
              {brief && (
                <button onClick={() => runAnalysis(true)} disabled={loading || !answers.trim() || !isUsableRequest(request + ' ' + answers)}
                  className="flex items-center gap-2 rounded-full border px-5 py-3 text-sm font-bold disabled:opacity-50" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }} title="Re-analyse combining the original request and the client answers">
                  <Icon d="M4 4v5h5M20 20v-5h-5M4 9a8 8 0 0114.5-3M20 15a8 8 0 01-14.5 3" /> Rebuild from answers
                </button>
              )}
            </div>

            {/* Answers */}
            <div className="mt-6 border-t border-dashed pt-4" style={{ borderColor: 'var(--line)' }}>
              <p className="mb-1.5 text-xs font-extrabold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>Then paste the client&rsquo;s answers</p>
              <textarea rows={3} value={answers} onChange={(e) => setAnswers(e.target.value)}
                className="w-full resize-none rounded-xl border p-3 text-sm outline-none" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}
                placeholder="After you send the questions, paste what the client replies here (colours, pages, menu prices…) then press “Rebuild from answers”." aria-label="Client answers" />
              <button onClick={() => setAnswers(SAMPLE_ANSWERS)} className="mt-1 text-[12px] font-bold hover:opacity-70" style={{ color: 'var(--accent)' }}>Load sample answers</button>
            </div>
          </section>

          {/* Preview — full-bleed canvas, no surrounding card */}
          <section>
            <SectionHead n="Step 3 · Preview" title={brief ? `Preview — ${pv?.archetype.toUpperCase()} layout` : 'Preview'} sub="a different structure for every kind of request — only what’s true" right={
              brief ? <span className="flex-shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{pv?.siteName}</span> : undefined
            } />
            {brief && pv ? (
              <>
                <div ref={previewRef} className="overflow-hidden rounded-xl border shadow-lg" style={{ borderColor: 'var(--line)', ...(pv.accentHex ? { '--accent': pv.accentHex } : {}) } as CSSProperties}>
                  <div className="flex items-center gap-1.5 border-b px-3 py-2" style={{ background: 'var(--bg-2)', borderColor: 'var(--line)' }}>
                    <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" /><span className="h-2.5 w-2.5 rounded-full bg-[var(--accent-2)]" /><span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
                    <span className="ml-2 flex-1 truncate rounded-md px-2.5 py-1 font-mono text-[11px]" style={{ background: 'var(--surface)', color: 'var(--muted)' }}>https://{pv.siteName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com</span>
                  </div>

                  {pv.archetype === 'saas' && pv.variant === 0 && (
                  <div className="flex bg-[var(--bg)] text-white">
                    <aside className="flex w-28 flex-shrink-0 flex-col border-r p-3" style={{ borderColor: 'var(--line)' }}>
                      <div className="mb-4 flex items-center gap-1.5">
                        <span className="flex h-6 w-6 items-center justify-center rounded-md text-[12px] font-black text-white" style={{ background: 'var(--accent)' }}>{pv.siteName[0]}</span>
                        <span className="truncate text-[12px] font-bold">{pv.siteName}</span>
                      </div>
                      {['Overview', 'Analytics', 'Reports', 'Settings'].map((n, i) => (
                        <span key={n} className="mb-0.5 rounded-md px-2 py-1.5 text-[11px] font-semibold" style={i === 0 ? { background: 'var(--accent)', color: '#fff' } : { color: 'var(--muted)' }}>{n}</span>
                      ))}
                      <span className="mt-auto truncate text-[10px] text-[var(--muted)]">admin@{pv.siteName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com</span>
                    </aside>
                    <div className="min-w-0 flex-1 p-4">
                      <div className="mb-3 flex items-center justify-between">
                        <div>
                          <p className="text-[10px] font-mono tracking-widest text-[var(--accent)]">● SYSTEMS ACTIVE</p>
                          <h4 className="font-display text-base font-bold leading-tight">{pv.heroTitle}</h4>
                        </div>
                        <span className="rounded-full px-2.5 py-1 text-[11px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                      </div>
                      <div className="grid grid-cols-3 divide-x border-y py-3" style={{ borderColor: 'var(--line)' }}>
                        {pv.sections.map((s, i) => (
                          <div key={i} className="px-3 first:pl-0">
                            <p className="font-display text-lg font-extrabold leading-none">{['24,810', '98.2%', '3.2s'][i] || '—'}</p>
                            <p className="mt-1 truncate text-[11px] text-[var(--muted)]">{s.title} · <span style={{ color: 'var(--accent)' }}>{s.badge}</span></p>
                          </div>
                        ))}
                      </div>
                      <div className="mt-3 flex h-16 items-end gap-1.5" aria-hidden="true">
                        {[38, 62, 48, 78, 54, 88, 66, 95].map((h, i) => (
                          <div key={i} className="flex-1 rounded-t-sm transition-all duration-300 hover:opacity-70" style={{ height: h + '%', background: i === 7 ? 'var(--accent)' : 'var(--muted)' }} />
                        ))}
                      </div>
                      <ul className="mt-3 divide-y">
                        {pv.sections.map((s, i) => (
                          <li key={i} className="flex items-center gap-2 py-1.5 text-[11px]">
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: 'var(--accent)' }} />
                            <span className="font-semibold">{s.title}</span>
                            <span className="truncate text-[var(--muted)]">{s.desc}</span>
                            <span className="ml-auto font-mono text-[10px] uppercase text-[var(--muted)]">{s.badge}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {pv.archetype === 'editorial' && pv.variant === 0 && (
                  <div className="bg-[#fdfbf7] px-6 py-5 text-[#1a1712]">
                    <div className="text-center">
                      <p className="text-[10px] font-bold uppercase tracking-[0.3em]" style={{ color: 'var(--accent)' }}>Est. 2026 · Independent publishing</p>
                      <h4 className="font-serif mt-1 text-3xl font-black tracking-tight">{pv.siteName}</h4>
                      <div className="mt-2 border-y-4 border-double py-1" style={{ borderColor: '#1a1712' }}>
                        <p className="flex items-center justify-between text-[10px] uppercase tracking-widest opacity-60">
                          <span>Vol. IV · No. 04</span><span>{pv.tagline}</span><span>{pv.nav.join(' · ')}</span>
                        </p>
                      </div>
                    </div>
                    <div className="mt-4">
                      <h3 className="font-serif text-2xl font-black leading-tight">{pv.heroTitle}</h3>
                      <p className="mt-1 text-[11px] uppercase tracking-widest opacity-50">By the Editors · 6 min read</p>
                      <p className="mt-2 columns-2 gap-5 font-serif text-[12px] italic leading-relaxed opacity-75">{pv.heroSub} Our correspondents spent the season inside studios and newsrooms to bring you this issue.</p>
                    </div>
                    <ul className="mt-4 divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-center gap-3 py-2.5">
                          <span className="h-11 w-16 flex-shrink-0 rounded-sm transition-transform duration-300 group-hover:scale-[1.03]" style={{ background: s.hue }} />
                          <span className="min-w-0">
                            <span className="block font-serif text-[13px] font-bold leading-snug">{s.title}</span>
                            <span className="block truncate text-[11px] opacity-60">{s.desc}</span>
                          </span>
                          <span className="ml-auto font-serif text-lg leading-none opacity-30">→</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-3 text-center text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.ctaLabel}</p>
                  </div>
                )}

                {pv.archetype === 'portfolio' && pv.variant === 0 && (
                  <div className="bg-[var(--bg)] px-5 py-5 text-[var(--ink)]">
                    <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-widest text-[var(--muted)]">
                      <span>Studio // {pv.siteName}</span><span style={{ color: 'var(--accent)' }}>[ Available for hire ]</span>
                    </div>
                    <h4 className="font-display mt-5 text-3xl font-black leading-[0.95] tracking-tighter">{pv.heroTitle}</h4>
                    <p className="mt-2 max-w-[80%] text-xs leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="relative mt-4 h-32 overflow-hidden rounded-md" style={{ background: 'linear-gradient(120deg,var(--bg) 0%,var(--bg-2) 55%,var(--accent) 130%)' }}>
                      <span className="absolute bottom-3 left-3 font-mono text-[11px] uppercase tracking-widest text-white/80">{pv.tagline}</span>
                      <span className="absolute right-3 top-3 font-display text-5xl font-black text-white/10">01</span>
                    </div>
                    <ul className="mt-3 divide-y">
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-baseline gap-3 py-2">
                          <span className="font-mono text-[11px] font-bold" style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                          <span className="text-xs font-bold transition-transform duration-300 group-hover:translate-x-1">{s.title}</span>
                          <span className="ml-auto truncate text-[11px] text-[var(--muted)]">{s.desc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {pv.archetype === 'shop' && pv.variant === 0 && (
                  <div className="bg-[var(--surface)] px-5 py-4 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--line)' }}>
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="flex items-center gap-3 text-[11px] font-semibold text-[var(--muted)]">{pv.nav.join('  ')}<span className="rounded-full px-2 py-0.5 text-white" style={{ background: 'var(--accent)' }}>Bag · 0</span></span>
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.tagline}</p>
                        <h4 className="font-display mt-1 text-xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                        <p className="mt-1 text-[12px] text-[var(--muted)]">{pv.heroSub}</p>
                      </div>
                      <span className="flex-shrink-0 rounded-full px-3.5 py-2 text-[11px] font-black uppercase tracking-wider text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    </div>
                    <ul className="mt-3 divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-center gap-3 py-2.5">
                          <span className="h-11 w-11 flex-shrink-0 rounded-md transition-transform duration-300 group-hover:scale-105" style={{ background: s.hue }} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold">{s.title}</span>
                            <span className="block truncate text-[11px] text-[var(--muted)]">{s.desc}</span>
                          </span>
                          <span className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>{s.price}</span>
                          <button type="button" className="rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors" style={{ borderColor: 'var(--line)' }}>Add +</button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-center text-[10px] uppercase tracking-widest text-[var(--muted)]">Free returns · Secure checkout · 2-year warranty</p>
                  </div>
                )}

                {pv.archetype === 'menu' && pv.variant === 0 && (
                  <div className="bg-[#fdfaf3] px-7 py-6 text-[var(--ink)]">
                    <div className="text-center">
                      <h4 className="font-serif text-2xl font-black tracking-tight">{pv.siteName}</h4>
                      <p className="mt-1 text-[10px] font-bold uppercase tracking-[0.35em]" style={{ color: 'var(--accent)' }}>— Menu —</p>
                      <div className="mx-auto mt-2 h-px w-12" style={{ background: 'var(--accent)' }} />
                      <p className="mt-2 text-[11px] uppercase tracking-widest text-[var(--muted)]">{pv.tagline}</p>
                    </div>
                    <p className="mt-3 text-center font-serif text-sm italic text-[var(--muted)]">{pv.heroSub}</p>
                    <ul className="mt-4">
                      {pv.sections.map((s, i) => (
                        <li key={i} className="py-2">
                          <div className="flex items-baseline gap-2">
                            <span className="font-serif text-[13px] font-bold">{s.title}</span>
                            <span className="flex-1 border-b border-dotted" style={{ borderColor: 'var(--muted)' }} />
                            <span className="font-mono text-xs font-bold" style={{ color: 'var(--accent)' }}>{s.price}</span>
                          </div>
                          <p className="mt-0.5 font-serif text-[11px] italic text-[var(--muted)]">{s.desc}</p>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-3 border-t pt-3 text-center" style={{ borderColor: 'var(--line)' }}>
                      <span className="inline-block rounded-full px-5 py-2 text-[12px] font-black uppercase tracking-wider text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                      <p className="mt-2 text-[10px] uppercase tracking-widest text-[var(--muted)]">{pv.nav.join(' · ')}</p>
                    </div>
                  </div>
                )}

                {pv.archetype === 'corporate' && pv.variant === 0 && (
                  <div className="bg-[var(--surface)] px-6 py-5 text-[var(--ink)]">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-extrabold"><span className="h-5 w-5 rounded" style={{ background: 'var(--accent)' }} />{pv.siteName}</span>
                      <span className="flex gap-3 text-[11px] font-medium text-[var(--muted)]">{pv.nav.join('  ')}</span>
                    </div>
                    <h4 className="font-display mt-6 max-w-[92%] text-2xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="mt-1.5 max-w-[85%] text-xs leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="mt-4 flex gap-2">
                      <span className="rounded-full px-4 py-2 text-[12px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                      <span className="rounded-full border px-4 py-2 text-[12px] font-bold" style={{ borderColor: 'var(--line)' }}>Book a call</span>
                    </div>
                    <div className="mt-5 grid grid-cols-3 divide-x border-y py-3" style={{ borderColor: 'var(--line)' }}>
                      {[['12+', 'Years in business'], ['400+', 'Projects shipped'], ['98%', 'Clients who return']].map(([v, l]) => (
                        <div key={l} className="px-3 text-center first:pl-0">
                          <p className="font-display text-base font-extrabold" style={{ color: 'var(--accent)' }}>{v}</p>
                          <p className="text-[10px] uppercase tracking-wider text-[var(--muted)]">{l}</p>
                        </div>
                      ))}
                    </div>
                    <ul className="mt-2 divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-start gap-3 py-2.5">
                          <span className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full font-mono text-[11px] font-bold transition-transform duration-300 group-hover:scale-110" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                          <span>
                            <span className="block text-xs font-bold">{s.title}</span>
                            <span className="block text-[11px] leading-relaxed text-[var(--muted)]">{s.desc}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                
                {/* ===== SAAS B — donut / pie-chart dashboard ===== */}
                {pv.archetype === 'saas' && pv.variant === 1 && (
                  <div className="bg-[var(--bg)] p-5 text-white">
                    <div className="mb-4 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-md text-[12px] text-white" style={{ background: 'var(--accent)' }}>{pv.siteName[0]}</span>{pv.siteName}</span>
                      <span className="flex gap-3 text-[11px] text-[var(--muted)]">{pv.nav.join('  ')}</span>
                    </div>
                    <h4 className="font-display text-lg font-bold leading-tight">{pv.heroTitle}</h4>
                    <div className="mt-4 flex items-center gap-5">
                      <div className="relative h-32 w-32 flex-shrink-0 rounded-full" style={{ background: 'conic-gradient(var(--accent) 0 38%, var(--accent-2) 38% 68%, var(--muted) 68% 100%)' }}>
                        <div className="absolute inset-[18%] flex flex-col items-center justify-center rounded-full bg-[var(--bg)]">
                          <span className="font-display text-lg font-extrabold leading-none">38%</span>
                          <span className="text-[8px] uppercase tracking-widest text-[var(--muted)]">Top source</span>
                        </div>
                      </div>
                      <ul className="min-w-0 flex-1 divide-y">
                        {pv.sections.map((s, i) => (
                          <li key={i} className="flex items-center gap-2 py-1.5 text-[11px]">
                            <span className="h-2 w-2 rounded-full flex-shrink-0" style={{ background: ['var(--accent)', 'var(--accent-2)', 'var(--muted)'][i] || 'var(--muted)' }} />
                            <span className="font-semibold">{s.title}</span>
                            <span className="truncate text-[var(--muted)]">{s.desc}</span>
                            <span className="ml-auto font-mono font-bold" style={{ color: 'var(--accent)' }}>{['38%', '30%', '32%'][i] || '—'}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                    <p className="mt-3 text-[11px] text-[var(--muted)]">{pv.heroSub} <span className="font-bold text-white">{pv.ctaLabel} →</span></p>
                  </div>
                )}

                {/* ===== SAAS C — table-first dashboard ===== */}
                {pv.archetype === 'saas' && pv.variant === 2 && (
                  <div className="bg-[var(--bg)] p-5 text-white">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-md text-[12px] text-white" style={{ background: 'var(--accent)' }}>{pv.siteName[0]}</span>{pv.siteName}</span>
                      <span className="font-mono text-[10px] uppercase tracking-widest text-[var(--accent)]">● Live data</span>
                    </div>
                    <h4 className="font-display text-base font-bold">{pv.heroTitle}</h4>
                    <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-x-4 border-b pb-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]" style={{ borderColor: 'var(--line)' }}>
                      <span>Metric</span><span className="w-20 text-right">Current</span><span className="w-16">Trend</span>
                    </div>
                    <ul className="divide-y">
                      {pv.sections.map((s, i) => (
                        <li key={i} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-4 py-2 text-[11px]">
                          <span><span className="font-semibold">{s.title}</span> <span className="text-[var(--muted)]">— {s.desc}</span></span>
                          <span className="w-20 text-right font-mono font-bold">{['24,810', '98.2%', '3.2s'][i] || '—'}</span>
                          <span className="flex w-16 items-center gap-1"><span className="h-1.5 flex-1 rounded-full bg-[var(--bg-2)]"><span className="block h-full rounded-full" style={{ width: ['76%', '92%', '58%'][i] || '50%', background: 'var(--accent)' }} /></span><span className="font-mono text-[10px] text-[var(--accent)]">↑</span></span>
                        </li>
                      ))}
                    </ul>
                    <span className="mt-3 inline-block rounded-lg px-3 py-1.5 text-[11px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                  </div>
                )}

                {/* ===== EDITORIAL B — magazine cover split ===== */}
                {pv.archetype === 'editorial' && pv.variant === 1 && (
                  <div className="bg-[#fdfbf7] p-5 text-[#1a1712]">
                    <div className="flex items-center justify-between border-b pb-2" style={{ borderColor: 'var(--line)' }}>
                      <span className="text-[10px] font-bold uppercase tracking-[0.25em]" style={{ color: 'var(--accent)' }}>{pv.tagline}</span>
                      <span className="text-[10px] uppercase tracking-widest opacity-50">{pv.nav.join(' · ')}</span>
                    </div>
                    <div className="mt-4 grid grid-cols-5 gap-4">
                      <div className="col-span-3">
                        <h4 className="font-serif text-2xl font-black leading-[1.05]">{pv.heroTitle}</h4>
                        <p className="mt-2 font-serif text-[12px] italic leading-relaxed opacity-70">{pv.heroSub}</p>
                        <p className="mt-3 text-[11px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.ctaLabel} →</p>
                      </div>
                      <div className="col-span-2 h-36 rounded-sm" style={{ background: 'linear-gradient(160deg,var(--muted),var(--muted) 60%,var(--bg-2))' }} />
                    </div>
                    <ul className="mt-4 divide-y border-t pt-1" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="flex items-baseline gap-3 py-2">
                          <span className="font-serif text-sm font-black" style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>
                          <span className="font-serif text-xs font-bold">{s.title}</span>
                          <span className="truncate text-[11px] opacity-60">{s.desc}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* ===== EDITORIAL C — newsletter digest ===== */}
                {pv.archetype === 'editorial' && pv.variant === 2 && (
                  <div className="bg-[var(--surface)] px-10 py-8 text-[var(--ink)]">
                    <p className="text-center font-mono text-[10px] uppercase tracking-[0.3em]" style={{ color: 'var(--accent)' }}>— The digest —</p>
                    <h4 className="font-serif mt-2 text-center text-2xl font-black leading-tight">{pv.heroTitle}</h4>
                    <p className="mx-auto mt-2 max-w-md text-center font-serif text-[12px] italic leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="mx-auto mt-4 h-px w-16" style={{ background: 'var(--accent)' }} />
                    <ul className="mx-auto mt-4 max-w-md space-y-3">
                      {pv.sections.map((s, i) => (
                        <li key={i} className="text-center">
                          <p className="font-serif text-sm font-bold">{s.title}</p>
                          <p className="text-[11px] italic text-[var(--muted)]">{s.desc}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-5 text-center text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.ctaLabel}</p>
                  </div>
                )}

                {/* ===== PORTFOLIO B — light gallery split ===== */}
                {pv.archetype === 'portfolio' && pv.variant === 1 && (
                  <div className="bg-[var(--surface)] p-5 text-[var(--ink)]">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[var(--muted)]">
                      <span>{pv.siteName}</span><span style={{ color: 'var(--accent)' }}>{pv.tagline}</span>
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div className="relative col-span-2 h-44 overflow-hidden rounded-md" style={{ background: pv.sections[0]?.hue || 'linear-gradient(135deg,#111,#444)' }}>
                        <span className="absolute bottom-2.5 left-3 text-xs font-black text-white drop-shadow">{pv.sections[0]?.title}</span>
                        <span className="absolute right-3 top-2.5 font-display text-4xl font-black text-white/20">01</span>
                      </div>
                      <div className="grid gap-2">
                        {pv.sections.slice(1, 3).map((s, i) => (
                          <div key={i} className="relative flex items-end overflow-hidden rounded-md p-2.5" style={{ background: s.hue, minHeight: 84 }}>
                            <span className="text-[11px] font-bold text-white drop-shadow">{s.title}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3 flex items-end justify-between gap-4">
                      <p className="max-w-[70%] text-[12px] leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                      <span className="flex-shrink-0 text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.ctaLabel} →</span>
                    </div>
                  </div>
                )}

                {/* ===== PORTFOLIO C — typographic index only ===== */}
                {pv.archetype === 'portfolio' && pv.variant === 2 && (
                  <div className="bg-[var(--bg)] px-6 py-6 text-[var(--ink)]">
                    <p className="font-mono text-[11px] uppercase tracking-widest text-[var(--muted)]">{pv.siteName} — Index · {pv.tagline}</p>
                    <h4 className="font-display mt-3 text-3xl font-black leading-[0.95] tracking-tighter">{pv.heroTitle}</h4>
                    <ul className="mt-5 divide-y border-t" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-baseline gap-3 py-3">
                          <span className="font-mono text-[11px]" style={{ color: 'var(--accent)' }}>({i + 1})</span>
                          <span className="font-display text-lg font-extrabold tracking-tight transition-transform duration-300 group-hover:translate-x-1">{s.title}</span>
                          <span className="ml-auto truncate text-[11px] text-[var(--muted)]">{s.desc}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="font-mono mt-3 text-[11px] uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.ctaLabel}</p>
                  </div>
                )}

                {/* ===== SHOP B — catalogue table ===== */}
                {pv.archetype === 'shop' && pv.variant === 1 && (
                  <div className="bg-[var(--surface)] px-5 py-4 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--line)' }}>
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="text-[11px] uppercase tracking-widest text-[var(--muted)]">{pv.tagline}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-[1fr_auto_auto_auto] gap-x-4 border-b pb-1.5 text-[10px] font-bold uppercase tracking-widest text-[var(--muted)]" style={{ borderColor: 'var(--line)' }}>
                      <span>Item</span><span className="w-14 text-right">Price</span><span className="w-16 text-right">Stock</span><span className="w-14" />
                    </div>
                    <ul className="divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="grid grid-cols-[1fr_auto_auto_auto] items-center gap-x-4 py-2">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="h-8 w-8 flex-shrink-0 rounded-sm" style={{ background: s.hue }} />
                            <span className="min-w-0"><span className="block truncate text-xs font-bold">{s.title}</span><span className="block truncate text-[11px] text-[var(--muted)]">{s.desc}</span></span>
                          </span>
                          <span className="w-14 text-right text-xs font-extrabold" style={{ color: 'var(--accent)' }}>{s.price}</span>
                          <span className="flex w-16 items-center justify-end gap-1 text-[11px] text-[var(--muted)]"><span className="h-1.5 w-1.5 rounded-full bg-[var(--accent)]" />In stock</span>
                          <button type="button" className="w-14 rounded-full border py-1 text-[11px] font-bold" style={{ borderColor: 'var(--line)' }}>Add +</button>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-[10px] uppercase tracking-widest text-[var(--muted)]">{pv.heroSub} · {pv.ctaLabel}</p>
                  </div>
                )}

                {/* ===== SHOP C — featured drop ===== */}
                {pv.archetype === 'shop' && pv.variant === 2 && (
                  <div className="bg-[#111110] text-white">
                    <div className="flex items-center justify-between px-5 pt-4 text-[11px] font-bold uppercase tracking-widest text-white/60">
                      <span>{pv.siteName}</span><span>{pv.nav.join(' · ')}</span>
                    </div>
                    <div className="px-5 pb-5 pt-6">
                      <p className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: 'var(--accent)' }}>{pv.tagline}</p>
                      <h4 className="font-display mt-1 max-w-[85%] text-3xl font-black leading-[0.95] tracking-tighter">{pv.heroTitle}</h4>
                      <p className="mt-2 max-w-[75%] text-[12px] text-white/60">{pv.heroSub}</p>
                      <div className="mt-4 flex h-28 items-end rounded-md p-3" style={{ background: pv.sections[0]?.hue || 'linear-gradient(135deg,#333,#111)' }}>
                        <span className="text-[11px] font-bold text-white drop-shadow">Featured — {pv.sections[0]?.title} · {pv.sections[0]?.price}</span>
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-white/60">
                        {pv.sections.slice(1).map((s, i) => <li key={i}><b className="text-white">{s.title}</b> · {s.price}</li>)}
                      </ul>
                      <span className="mt-4 inline-block rounded-full px-4 py-2 text-[11px] font-black uppercase tracking-widest text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    </div>
                  </div>
                )}

                {/* ===== MENU B — modern cafe two-column ===== */}
                {pv.archetype === 'menu' && pv.variant === 1 && (
                  <div className="bg-[#fdfaf3] px-5 py-4 text-[var(--ink)]">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="flex gap-1.5">{['All', 'Mains', 'Drinks'].map((c, i) => <span key={c} className="rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider" style={i === 0 ? { background: 'var(--accent)', color: '#fff' } : { border: '1px solid var(--line)', color: 'var(--muted)' }}>{c}</span>)}</span>
                    </div>
                    <h4 className="font-display mt-3 text-xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="text-[12px] text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3">
                      {pv.sections.map((s, i) => (
                        <div key={i} className="flex gap-2.5">
                          <span className="h-11 w-11 flex-shrink-0 rounded-lg" style={{ background: s.hue }} />
                          <span className="min-w-0">
                            <span className="block truncate text-[12px] font-bold">{s.title}</span>
                            <span className="block truncate text-[10px] text-[var(--muted)]">{s.desc}</span>
                            <span className="text-[12px] font-extrabold" style={{ color: 'var(--accent)' }}>{s.price}</span>
                          </span>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 border-t pt-2 text-center text-[10px] uppercase tracking-widest text-[var(--muted)]" style={{ borderColor: 'var(--line)' }}>{pv.tagline} · {pv.ctaLabel}</p>
                  </div>
                )}

                {/* ===== MENU C — dark fine dining ===== */}
                {pv.archetype === 'menu' && pv.variant === 2 && (
                  <div className="bg-[var(--bg)] px-8 py-7 text-center text-[var(--ink)]">
                    <p className="text-[10px] uppercase tracking-[0.4em] text-[var(--muted)]">{pv.tagline}</p>
                    <h4 className="font-serif mt-2 text-2xl font-black tracking-wide">{pv.siteName}</h4>
                    <div className="mx-auto mt-3 h-px w-14 bg-[var(--line)]" />
                    <p className="mt-3 font-serif text-[12px] italic text-[var(--muted)]">{pv.heroSub}</p>
                    <ul className="mx-auto mt-5 max-w-sm space-y-4">
                      {pv.sections.map((s, i) => (
                        <li key={i}>
                          <p className="font-serif text-sm font-bold tracking-wide">{s.title}</p>
                          <p className="mt-0.5 font-serif text-[11px] italic text-[var(--muted)]">{s.desc}</p>
                          <p className="mt-1 font-mono text-[12px] font-bold" style={{ color: 'var(--accent)' }}>{s.price}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-5 text-[10px] uppercase tracking-[0.3em] text-[var(--muted)]">{pv.ctaLabel} · {pv.nav.join(' · ')}</p>
                  </div>
                )}

                {/* ===== CORPORATE B — split hero ===== */}
                {pv.archetype === 'corporate' && pv.variant === 1 && (
                  <div className="grid grid-cols-5 bg-[var(--surface)] text-[var(--ink)]">
                    <div className="col-span-3 p-6">
                      <p className="text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: 'var(--accent)' }}>{pv.tagline} · {pv.siteName}</p>
                      <h4 className="font-display mt-2 text-2xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                      <p className="mt-2 text-[12px] leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                      <div className="mt-4 flex gap-2">
                        <span className="rounded-full px-4 py-2 text-[12px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                        <span className="rounded-full border px-4 py-2 text-[12px] font-bold" style={{ borderColor: 'var(--line)' }}>Our work</span>
                      </div>
                      <p className="mt-4 text-[10px] uppercase tracking-widest text-[var(--muted)]">{pv.nav.join(' · ')}</p>
                    </div>
                    <div className="relative col-span-2 flex items-end p-4" style={{ background: pv.sections[0]?.hue || 'linear-gradient(135deg,#0ea5e9,#6366f1)' }}>
                      <span className="text-[11px] font-bold text-white drop-shadow">{pv.sections[0]?.title}<br /><span className="font-normal opacity-80">{pv.sections[0]?.desc}</span></span>
                    </div>
                  </div>
                )}

                {/* ===== CORPORATE C — centred landing + FAQ rows ===== */}
                {pv.archetype === 'corporate' && pv.variant === 2 && (
                  <div className="bg-[var(--surface)] px-8 py-6 text-center text-[var(--ink)]">
                    <span className="text-[11px] font-black uppercase tracking-[0.25em]" style={{ color: 'var(--accent)' }}>{pv.siteName}</span>
                    <h4 className="font-display mx-auto mt-2 max-w-md text-2xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="mx-auto mt-2 max-w-md text-[12px] leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                    <span className="mt-4 inline-block rounded-full px-5 py-2 text-[12px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    <ul className="mx-auto mt-5 max-w-md divide-y text-left" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="flex items-center justify-between py-2 text-[12px]">
                          <span className="font-bold">{s.title} <span className="font-normal text-[var(--muted)]">— {s.desc}</span></span>
                          <span style={{ color: 'var(--accent)' }}>+</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* ===== BOOKING — services + day picker ===== */}
                {pv.archetype === 'booking' && (
                  <div className="bg-[var(--surface)] px-5 py-4 text-[var(--ink)]">
                    <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: 'var(--line)' }}>
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-wider text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    </div>
                    <h4 className="font-display mt-3 text-xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="mt-3 flex gap-1.5">
                      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => (
                        <span key={d} className="flex-1 rounded-lg border py-1.5 text-center text-[10px] font-bold" style={i === 2 ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : { borderColor: 'var(--line)', color: 'var(--muted)' }}>{d}</span>
                      ))}
                    </div>
                    <ul className="mt-2 divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="flex items-center gap-3 py-2.5">
                          <span className="h-9 w-9 flex-shrink-0 rounded-full" style={{ background: s.hue }} />
                          <span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold">{s.title}</span><span className="block truncate text-[11px] text-[var(--muted)]">{s.desc}</span></span>
                          <span className="text-xs font-extrabold" style={{ color: 'var(--accent)' }}>{s.price}</span>
                          <button type="button" className="rounded-full border px-2.5 py-1 text-[11px] font-bold" style={{ borderColor: 'var(--line)' }}>Book</button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* ===== LEARN — course catalogue ===== */}
                {pv.archetype === 'learn' && (
                  <div className="bg-[var(--bg-2)] px-5 py-4 text-[var(--ink)]">
                    <div className="flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="text-[11px] font-semibold text-[var(--muted)]">{pv.nav.join('  ')}</span>
                    </div>
                    <p className="mt-3 text-[10px] font-black uppercase tracking-[0.25em]" style={{ color: 'var(--accent)' }}>{pv.tagline}</p>
                    <h4 className="font-display mt-1 text-xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="mt-1 text-[12px] text-[var(--muted)]">{pv.heroSub}</p>
                    <ul className="mt-3 divide-y" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="group flex items-center gap-3 py-2.5">
                          <span className="flex h-11 w-16 flex-shrink-0 items-center justify-center rounded-md text-white transition-transform duration-300 group-hover:scale-105" style={{ background: s.hue }}>
                            <span className="text-sm">▶</span>
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold">{s.title}</span>
                            <span className="block truncate text-[11px] text-[var(--muted)]">{s.desc}</span>
                            <span className="mt-1 block h-1 w-24 rounded-full bg-[var(--line)]"><span className="block h-full rounded-full" style={{ width: (30 + i * 25) + '%', background: 'var(--accent)' }} /></span>
                          </span>
                          <span className="rounded-full px-2 py-0.5 text-[10px] font-black uppercase" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{s.badge}</span>
                        </li>
                      ))}
                    </ul>
                    <span className="mt-2 inline-block rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                  </div>
                )}

                {/* ===== LANDING — waitlist hero ===== */}
                {pv.archetype === 'landing' && (
                  <div className="bg-[var(--surface)] px-8 py-8 text-center text-[var(--ink)]">
                    <span className="inline-block rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-widest" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>{pv.tagline}</span>
                    <h4 className="font-display mx-auto mt-3 max-w-md text-3xl font-black leading-[1.02] tracking-tight">{pv.heroTitle}</h4>
                    <p className="mx-auto mt-2 max-w-sm text-[12px] leading-relaxed text-[var(--muted)]">{pv.heroSub}</p>
                    <div className="mx-auto mt-4 flex max-w-sm items-center gap-2 rounded-full border p-1" style={{ borderColor: 'var(--line)' }}>
                      <span className="flex-1 truncate px-3 text-left text-[11px] text-[var(--muted)]">you@company.com</span>
                      <span className="rounded-full px-4 py-1.5 text-[11px] font-black uppercase tracking-wider text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    </div>
                    <ul className="mx-auto mt-5 grid max-w-md grid-cols-3 divide-x text-left" style={{ borderColor: 'var(--line)' }}>
                      {pv.sections.map((s, i) => (
                        <li key={i} className="px-3 first:pl-0">
                          <p className="text-[11px] font-bold leading-tight">{s.title}</p>
                          <p className="mt-0.5 text-[10px] leading-relaxed text-[var(--muted)]">{s.desc}</p>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-4 text-[10px] uppercase tracking-widest text-[var(--muted)]">{pv.nav.join(' · ')}</p>
                  </div>
                )}

{pv.marquee && (
                    <div className="overflow-hidden border-t py-1.5" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                      <div className="animate-marquee flex w-max gap-8 whitespace-nowrap text-[11px] font-black uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
                        {[0, 1].map((n) => <span key={n}>{pv.siteName} — Featured — {pv.ctaLabel} —&nbsp;</span>)}
                      </div>
                    </div>
                  )}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]" style={{ color: 'var(--muted)' }}>
                  <span>Layout: <b style={{ color: 'var(--ink)' }}>{pv.archetype}</b> · Variant <b style={{ color: 'var(--ink)' }}>{'ABC'[pv.variant] || 'A'}</b></span>·
                  <span>Mode: <b style={{ color: 'var(--ink)' }}>{pv.theme}</b></span>·
                  <span>Accent: <b style={{ color: 'var(--ink)' }}>{pv.accentName}</b></span>·
                  <span>References: <b style={{ color: 'var(--ink)' }}>{refs.length}</b></span>{pv.inspiredBy && <span>· Inspired by <b style={{ color: 'var(--ink)' }}>{pv.inspiredBy}</b></span>}
                </div>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button onClick={downloadPreview} className="btn-primary flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-extrabold uppercase tracking-wide">
                    <Icon d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" cls="h-3.5 w-3.5" />
                    {copied === 'png' ? 'Saved ✓' : 'Download preview PNG'}
                  </button>
                  <button onClick={copyPreviewImage} title={copied === 'fail' ? copyFailReason : 'Copy the preview to your clipboard'}
                    className="flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold" style={{ borderColor: copied === 'fail' ? '#f59e0b' : 'var(--line)', background: 'var(--surface)' }}>
                    <Icon d="M8 5H6a2 2 0 00-2 2v12a2 2 0 00 2 2h10a2 2 0 00 2-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" cls="h-3.5 w-3.5" />
                    {copied === 'img' ? 'Copied ✓ — paste it anywhere' : copied === 'fail' ? 'Clipboard blocked — PNG downloaded' : 'Copy preview image'}
                  </button>
                  {copied === 'fail' ? (
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--accent)' }}>{copyFailReason} A PNG was downloaded instead — attach that file.</span>
                  ) : (
                    <span className="text-[12px]" style={{ color: 'var(--muted)' }}>Attach the image to your questions / confirmation message to the client.</span>
                  )}
                </div>
              </>
            ) : (
              <div className="flex h-[300px] flex-col items-center justify-center border-y border-dashed p-6 text-center" style={{ borderColor: 'var(--line)' }}>
                <p className="max-w-sm text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  The preview mirrors the request — try &ldquo;SaaS dashboard&rdquo;, &ldquo;restaurant menu with prices&rdquo;, &ldquo;online shop&rdquo;, &ldquo;editorial blog&rdquo; or &ldquo;photography portfolio&rdquo;. Each builds a different layout.
                </p>
              </div>
            )}
          </section>
        </div>

        {/* ================= ROW 2 — Evidence rows (left) / Checklist table (right) ================= */}
        <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
          <section>
            <SectionHead n="Step 2 · Evidence" title="Said · unclear · missing" sub={brief ? `${counts.confirmed} said · ${counts.unclear} unclear · ${counts.missing} missing` : 'each requirement links to the client’s exact words'} />
            {brief ? (
              <>
                <ul className="max-h-[280px] divide-y overflow-auto" style={{ borderColor: 'var(--line)' }}>
                  {brief.dims.map((d) => (
                    <li key={d.key} className="flex items-start gap-3 py-2.5" style={{ borderColor: 'var(--line)' }}>
                      <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full" style={{ background: STATUS_COLOR[d.status] }} />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold leading-tight">
                          {d.label}{' '}
                          <span className="rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize" style={{ background: STATUS_BG[d.status], color: STATUS_TX[d.status] }}>{d.status}</span>
                        </p>
                        <p className="mt-0.5 truncate text-[12px]" style={{ color: 'var(--muted)' }}>
                          {d.status === 'confirmed' ? `Evidence: “${d.evidence || 'mentioned in brief'}”` : d.status === 'unclear' ? `Vague: “${d.evidence || 'unclear wording'}” — ${d.question}` : d.question}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
                {brief.typoWords.length > 0 && (
                  <p className="mt-3 border-l-4 py-1 pl-3 text-[12px] font-medium" style={{ borderColor: 'var(--accent)', color: 'var(--accent)' }}>
                    Possible typos to fix before sending: {brief.typoWords.map((t) => `${t.word} → ${t.fix}`).join(' · ')}
                  </p>
                )}
              </>
            ) : (
              <p className="border-y border-dashed py-6 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>Generate a brief to see the evidence trail.</p>
            )}
          </section>

          <section>
            <SectionHead n="Step 4 · Checklist" title="Prerequisite checklist" sub="what a builder still needs before starting" right={
              brief ? <span className="flex-shrink-0 text-[12px] font-bold" style={{ color: 'var(--muted)' }}>{brief.score}/100 · {scoreLabel}</span> : undefined
            } />
            {/* text tabs, no pills */}
            <div className="mb-1 flex flex-wrap gap-x-5 border-b" style={{ borderColor: 'var(--line)' }}>
              {(['all', 'confirmed', 'unclear', 'missing'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)} className="relative pb-2 text-xs font-extrabold capitalize tracking-wide"
                  style={{ color: tab === t ? 'var(--accent)' : 'var(--muted)' }}>
                  {t === 'all' ? 'All' : t}{brief ? ` ${t === 'all' ? brief.dims.length : counts[t]}` : ''}
                  {tab === t && <span className="absolute inset-x-0 -bottom-px h-0.5" style={{ background: 'var(--accent)' }} />}
                </button>
              ))}
              {brief && <span className="ml-auto pb-2 text-[12px]" style={{ color: 'var(--muted)' }}>{doneCount} ticked</span>}
            </div>
            {brief ? (
              <ul className="max-h-[262px] divide-y overflow-auto">
                {visibleDims.map((d) => (
                  <li key={d.key}>
                    <label className="flex cursor-pointer items-start gap-3 py-2.5" style={{ borderColor: 'var(--line)' }}>
                      <input type="checkbox" checked={!!checked[d.key]} onChange={(e) => setChecked((c) => ({ ...c, [d.key]: e.target.checked }))}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 cursor-pointer rounded" style={{ accentColor: 'var(--accent)' }} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-xs font-bold leading-tight ${checked[d.key] ? 'line-through opacity-50' : ''}`}>{d.label}</span>
                        <span className="block truncate text-[12px]" style={{ color: 'var(--muted)' }}>
                          {d.status === 'confirmed' ? '✓ ' + (d.evidence || 'confirmed in brief') : d.status === 'unclear' ? `“${d.evidence}” — ${d.question}` : d.question}
                        </span>
                      </span>
                      <span className="flex-shrink-0 text-[11px] font-black uppercase tracking-wider" style={{ color: STATUS_TX[d.status] }}>{d.status}</span>
                    </label>
                  </li>
                ))}
                {visibleDims.length === 0 && <li className="py-3 text-xs" style={{ color: 'var(--muted)' }}>Nothing here — everything in this category is covered.</li>}
              </ul>
            ) : (
              <p className="border-b border-dashed py-6 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                Colour? Motion? Mobile-first or desktop-first? Menu prices and photos? Each prerequisite lands in its own tab once you generate.
              </p>
            )}
            <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: (brief ? brief.score : 0) + '%', background: 'linear-gradient(90deg,var(--accent),var(--accent-2))' }} />
            </div>
            <p className="mt-1.5 text-[12px]" style={{ color: 'var(--muted)' }}>{brief ? `Readiness ${brief.score}/100 — ${scoreLabel}. Build starts only after the client approves.` : 'Readiness appears after analysis.'}</p>
          </section>
        </div>

        {/* ================= ROW 3 — Questions (letter) / Corrected prompt (file) ================= */}
        <div className="mt-10 grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-2">
          <section>
            <SectionHead n="Step 4 · Ask" title="Questions for the client" sub="a ready-to-send message — paste, don’t rewrite" right={
              brief ? <button onClick={() => copy('msg', brief.clientMessage)} className="flex-shrink-0 text-xs font-bold hover:opacity-70" style={{ color: 'var(--accent)' }}>{copied === 'msg' ? 'Copied ✓' : 'Copy message'}</button> : undefined
            } />
            {brief ? (
              <>
                <ol className="divide-y" style={{ borderColor: 'var(--line)' }}>
                  {brief.questions.map((q, i) => (
                    <li key={i} className="flex items-start gap-3 py-2 text-[13px] leading-snug" style={{ borderColor: 'var(--line)' }}>
                      <span className="font-display mt-0.5 text-xs font-black" style={{ color: 'var(--accent)' }}>{String(i + 1).padStart(2, '0')}</span>{q}
                    </li>
                  ))}
                  {brief.questions.length === 0 && <li className="py-3 text-xs" style={{ color: 'var(--muted)' }}>Nothing left to ask — the brief is complete.</li>}
                </ol>
                <div className="mt-4 border-l-2 pl-4 font-serif text-[13px] italic leading-relaxed" style={{ borderColor: 'var(--accent)', color: 'var(--muted)' }}>
                  {brief.clientMessage.split('\n').slice(0, 3).map((l, i) => <p key={i}>{l}</p>)}
                  <p className="mt-1 not-italic">…full message is one click away ↑</p>
                </div>
              </>
            ) : (
              <p className="border-y border-dashed py-6 text-xs leading-relaxed" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                After analysis you get a polite, human message to paste straight to the client — then paste their reply into step 1 and rebuild.
              </p>
            )}
          </section>

          <section>
            <SectionHead n="Step 5 · Approve" title="Corrected prompt" sub="blanks, not guesses — send back for sign-off" right={
              brief ? <button onClick={() => copy('prompt', brief.correctedPrompt)} className="flex-shrink-0 text-xs font-bold hover:opacity-70" style={{ color: 'var(--accent)' }}>{copied === 'prompt' ? 'Copied ✓' : 'Copy prompt'}</button> : undefined
            } />
            {brief ? (
              <pre className="max-h-[300px] overflow-auto whitespace-pre-wrap border-t-2 pt-3 font-mono text-[11.5px] leading-relaxed" style={{ borderColor: 'var(--ink)', color: 'var(--ink)' }}>{brief.correctedPrompt}</pre>
            ) : (
              <p className="border-y border-dashed py-6 text-xs leading-relaxed" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                A clean, structured version of the request: confirmed facts stay, vague words become [CLARIFY], unknowns become [TO BE CONFIRMED] until the client answers.
              </p>
            )}
          </section>
        </div>

        {/* ================= Actions ================= */}
        <div className="mt-10 flex flex-wrap items-center gap-3 border-t pt-5" style={{ borderColor: 'var(--line)' }}>
          <button onClick={() => brief && copy('md', '# BriefReady — Corrected Prompt\n\n' + brief.correctedPrompt + '\n\n---\nQuestions:\n' + brief.questions.map((q, i) => `${i + 1}. ${q}`).join('\n') + '\n\n[Attach the concept preview image — use “Download preview PNG” above and attach it to this message.]')}
            disabled={!brief} className="btn-primary flex min-w-[220px] flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 font-display text-sm font-extrabold uppercase tracking-wide disabled:opacity-50">
            {copied === 'md' ? 'Copied ✓' : 'Copy full brief + questions'}
          </button>
          <button onClick={() => brief && copy('orig', brief.originalRequest)} disabled={!brief}
            className="flex min-w-[190px] flex-1 items-center justify-center gap-2 rounded-full border px-5 py-3 text-sm font-bold disabled:opacity-50" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
            <Icon d="M8 5H6a2 2 0 00-2 2v12a2 2 0 00 2 2h10a2 2 0 00 2-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
            Copy original request
          </button>
          <span className="text-[12px]" style={{ color: 'var(--muted)' }}>Paste → check → ask → paste answers → rebuild → approve → build.</span>
        </div>
      </main>

      <footer className="relative z-10 border-t py-4 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
        BriefReady — Project Scoping, Made Honest · OG card design saved in <span className="font-mono">versions/og-cards-2026-12-21/</span>
      </footer>
    </div>
  )
}
