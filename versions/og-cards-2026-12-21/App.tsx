import { useState, type ChangeEvent, type ReactNode } from 'react'

/* ================= Types ================= */
interface DimCheck {
  key: string
  label: string
  status: 'confirmed' | 'unclear' | 'missing'
  evidence?: string
  question: string
  priority: number
}
type Archetype = 'saas' | 'editorial' | 'portfolio' | 'shop' | 'menu' | 'corporate'
interface PreviewModel {
  siteName: string
  archetype: Archetype
  theme: 'light' | 'dark'
  accentName: string
  nav: string[]
  heroTitle: string
  heroSub: string
  tagline: string
  sections: { title: string; desc: string; price?: string; hue: string; badge?: string }[]
  ctaLabel: string
  marquee: boolean
}
interface RefItem { id: string; name: string; type: 'image' | 'link'; data: string }
interface Brief {
  originalRequest: string
  dims: DimCheck[]
  vagueWords: string[]
  typoWords: { word: string; fix: string }[]
  questions: string[]
  clientMessage: string
  correctedPrompt: string
  score: number
  preview: PreviewModel
}

/* ================= Dictionaries (expanded detection range) ================= */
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

function detectBrand(req: string): string {
  const lead = req.match(/(?:named|brand|called|agency|studio|site|for|from|by|our)\s+['"]?([A-Z][A-Za-z0-9&]*(?:\s+[A-Z][A-Za-z0-9&]*)?)/)
  if (lead) return lead[1].replace(/\s+(of|the|and|with|page|site|app|web|website)\s*$/i, '').trim()
  const caps = req.match(/[A-Z][a-z0-9]*(?:\s+[A-Z][a-z0-9]*){0,2}/)
  const stop = /^(Build|Make|Create|Need|Launch|Add|Design|Host|Include|Ensure|Provide|Budget|The|A|An|Some|Maybe|Our|We|I|You)$/i
  if (caps && !stop.test(caps[0].split(/\s/)[0])) return caps[0]
  return 'Your Brand'
}

/* ================= Generative preview engine (6 archetypes) ================= */
function buildPreview(req: string): PreviewModel {
  const low = req.toLowerCase()
  const brand = detectBrand(req)
  let archetype: Archetype = 'corporate'
  if (/menu|restaurant|cafe|café|bakery|food|dining|kitchen|bistro|pizza|burger/.test(low)) archetype = 'menu'
  else if (/shop|store|ecommerce|e-commerce|product|cart|buy|sell|boutique|catalog/.test(low)) archetype = 'shop'
  else if (/saas|dashboard|analytics|platform|software|metrics|crm|admin panel|web app/.test(low)) archetype = 'saas'
  else if (/editorial|blog|magazine|article|story|news|journal|podcast/.test(low)) archetype = 'editorial'
  else if (/portfolio|creative|agency|designer|photog|showcase|studio|artist/.test(low)) archetype = 'portfolio'

  const theme: 'light' | 'dark' = /dark mode|black|noir|midnight|dark theme/.test(low) ? 'dark' : 'light'
  let accentName = 'Your accent'
  const hex = find(/#[0-9a-f]{3,8}\b/i, req)
  const colorHit = COLORS.find((c) => new RegExp('\\b' + c + '\\b', 'i').test(low))
  if (hex) accentName = hex
  else if (colorHit) accentName = colorHit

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
    tagline = 'PLATFROM — LIVE PREVIEW'
    ctaLabel = 'Start free trial'
    sections = [
      { title: 'Instant Metrics', desc: 'Sub-second queries across events.', hue: 'linear-gradient(135deg,#10b981,#059669)', badge: 'LIVE' },
      { title: 'Team Sync', desc: 'Roles, seats and audit logs.', hue: 'linear-gradient(135deg,#6366f1,#8b5cf6)', badge: 'SECURE' },
      { title: 'Automations', desc: 'Alerts when thresholds are crossed.', hue: 'linear-gradient(135deg,#f59e0b,#f97316)', badge: 'API' },
    ]
  } else if (archetype === 'editorial') {
    nav = ['Stories', 'Opinion', 'Culture', 'Subscribe']
    heroTitle = `The Journal of ${brand}`
    heroSub = 'Long-form stories, interviews and field notes.'
    tagline = 'FEATURED ESSAY'
    ctaLabel = 'Read the latest'
    sections = [
      { title: 'The Architecture of Silence', desc: 'Why whitespace is the hardest tool in design.', hue: 'linear-gradient(135deg,#a8a29e,#78716c)' },
      { title: 'Complexity vs Clarity', desc: 'Refactoring a decade of software debt.', hue: 'linear-gradient(135deg,#d6d3d1,#a8a29e)' },
    ]
  } else if (archetype === 'portfolio') {
    nav = ['Work', 'Studio', 'Clients', 'Contact']
    heroTitle = `${brand} — selected work`
    heroSub = 'An award-led practice for brands that want to be seen, not just visited.'
    tagline = 'AVAILABLE FOR COMMISSIONS'
    ctaLabel = 'View the work'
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
    const items = foundFood.length ? foundFood : ['pizza','burger','pasta']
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
    tagline = 'FREE SHIPPING OVER ' + (money(req) || '$150')
    ctaLabel = 'Shop the drop'
    const found = SHOPITEMS.filter((f) => low.includes(f))
    const items = found.length ? found : ['Everyday carry','Studio essential']
    sections = items.slice(0, 4).map((f, i) => ({
      title: f.charAt(0).toUpperCase() + f.slice(1),
      desc: 'Product copy and final price to be confirmed with the client.',
      price: 'to confirm',
      hue: ['linear-gradient(135deg,#14b8a6,#0d9488)','linear-gradient(135deg,#6366f1,#4338ca)','linear-gradient(135deg,#f59e0b,#d97706)','linear-gradient(135deg,#64748b,#334155)'][i % 4],
    }))
  }

  return { siteName: brand, archetype, theme, accentName, nav, heroTitle, heroSub, tagline, sections, ctaLabel, marquee }
}

/* ================= Prerequisite checklist engine ================= */
function analyze(req: string, refCount: number): Brief {
  const low = req.toLowerCase()
  const dims: DimCheck[] = []
  const isCatalog = /menu|restaurant|cafe|bakery|shop|store|ecommerce|e-commerce|catalog|food|ordering|delivery/.test(low)
  const isFood = /menu|restaurant|cafe|bakery|food|dining|kitchen|order|delivery/.test(low)

  const add = (key: string, label: string, status: DimCheck['status'], evidence: string | undefined, question: string, priority: number) =>
    dims.push({ key, label, status, evidence, question, priority })

  // Pages
  const foundPages = PAGES.filter((p) => new RegExp('\\b' + p + '\\b', 'i').test(req))
  const pageCount = find(/\d+\s*(pages?|screens?|sections?)/i, req)
  if (foundPages.length >= 2 || pageCount) add('pages','Pages / sections','confirmed', pageCount || foundPages.slice(0,4).join(', '), '', 1)
  else if (has(/a few pages|some pages|few screens|multiple pages/i, req)) add('pages','Pages / sections','unclear','a few pages','Exactly how many pages (or screens) should this be? A quick list is perfect.', 1)
  else add('pages','Pages / sections','missing',undefined,'Could you share a quick list of pages you expect (for example: Home, About, Services, Contact)?', 1)

  // Functionality
  const foundFeat = FEATURES.filter((f) => new RegExp('\\b' + f + '\\b', 'i').test(req))
  if (foundFeat.length >= 1) add('features','Features & functionality','confirmed', foundFeat.slice(0,4).join(', '), '', 2)
  else if (has(/features|functionality|interactive/i, req)) add('features','Features & functionality','unclear', find(/features?|interactive/i, req), 'Which specific features matter most for v1?', 2)
  else add('features','Features & functionality','missing',undefined,'Are there any must-have features for launch — like a contact form, login, search, or online orders?', 2)

  // Catalog data prerequisites (only when relevant)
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

  // Colors
  const hex = find(/#[0-9a-f]{3,8}\b/i, req)
  const colorHits = COLORS.filter((c) => new RegExp('\\b' + c + '\\b', 'i').test(req))
  if (hex) add('color','Colour palette','confirmed', hex, '', 3)
  else if (colorHits.length >= 1 && has(/color|colour|palette|theme|background/i, req)) add('color','Colour palette','confirmed', colorHits.slice(0,3).join(', '), '', 3)
  else if (has(/nice colou?rs?|good colou?rs?|colou?rful|bright colou?rs?|pleasant colou?rs?/i, req)) add('color','Colour palette','unclear', find(/nice colou?rs?|good colou?rs?|colou?rful|bright colou?rs?/i, req), 'Any specific brand colours (or hex codes), or should I propose a palette for you to approve?', 3)
  else add('color','Colour palette','missing',undefined,'Do you have brand colours or a palette in mind, or shall I propose 2 options for you to pick from?', 3)

  // Theme dark/light
  if (has(/dark mode|light mode|dark theme|light theme/i, req)) add('theme','Light / dark mode','confirmed', find(/dark mode|light mode|dark theme|light theme/i, req), '', 6)
  else add('theme','Light / dark mode','missing',undefined,'Should the site support both light and dark mode, or stick to one look?', 6)

  // Animations
  if (has(/parallax|marquee|scroll-trigger|on scroll|hover effect|lottie|3d|three\.js|video background|carousel|slider transitions?|fade.?in on scroll|smooth scroll/i, req))
    add('motion','Animations & motion','confirmed', find(/parallax|marquee|on scroll|hover effect|lottie|3d|video background|carousel|smooth scroll/i, req), '', 4)
  else if (has(/animation|animated|interactive|engaging|smooth|dynamic|wow factor|moving elements/i, req))
    add('motion','Animations & motion','unclear', find(/animation|animated|interactive|smooth|engaging|dynamic/i, req), 'When you say smooth/interactive, are you imagining subtle fade-ins on scroll, or bolder effects like parallax/video?', 4)
  else add('motion','Animations & motion','missing',undefined,'Any animation style you love (like scroll reveals or hover effects), or should we keep movement minimal?', 4)

  // Responsive approach
  if (has(/mobile.?first/i, req)) add('responsive','Responsive approach','confirmed','mobile-first','', 5)
  else if (has(/desktop.?first/i, req)) add('responsive','Responsive approach','confirmed','desktop-first','', 5)
  else if (has(/responsive|mobile.?friendly|works on (mobile|phone|tablet)|both mobile/i, req)) add('responsive','Responsive approach','confirmed', find(/responsive|mobile.?friendly/i, req), '', 5)
  else add('responsive','Responsive approach','missing',undefined,'Will most visitors come from phones or computers, or should we design mobile-first and adapt up?', 5)

  // Typography
  if (has(/font|typography|serif|sans|inter|roboto|poppins|montserrat|playfair|lato|open sans/i, req)) add('type','Typography / fonts','confirmed', find(/serif|sans|inter|roboto|poppins|montserrat|playfair|font/i, req), '', 7)
  else if (has(/modern font|nice font|readable|stylish type/i, req)) add('type','Typography / fonts','unclear', find(/modern font|nice font/i, req), 'Any font you already use in your branding, or shall I pick a pairing that matches the vibe?', 7)
  else add('type','Typography / fonts','missing',undefined,'Do you have a preferred font (or brand font), or should I choose one that fits?', 7)

  // References
  const linkInText = find(/https?:\/\/[^\s)]+/i, req)
  if (refCount > 0 || linkInText) add('refs','Reference / inspiration','confirmed', linkInText || refCount + ' attachment' + (refCount > 1 ? 's' : ''), '', 3)
  else if (has(/like (this|that|others|apple|nike|airbnb|stripe|dribbble|behance|awwwards)|similar to/i, req)) add('refs','Reference / inspiration','unclear', find(/similar to|like/i, req), 'Could you drop 1-2 website links you like? Even a screenshot helps me match the feel.', 3)
  else add('refs','Reference / inspiration','missing',undefined,'Any sites you admire (links or screenshots)? That makes it much easier to match the look you want.', 3)

  // Assets / images / logo
  if (has(/we (will|can|have).{0,30}(provide|send|share).{0,30}(image|photo|logo|content|copy)/i, req) || has(/logo (ready|provided|attached)|our (images?|photos?|logo) (are )?(ready|attached)/i, req))
    add('assets','Images, logo & assets','confirmed', find(/provide.{0,20}(image|photo|logo|content)|logo (ready|provided)/i, req), '', 4)
  else if (has(/need (a|new) logo|stock (photo|image)|add images|nice images|good images/i, req))
    add('assets','Images, logo & assets','unclear', find(/need (a|new) logo|stock|nice images|good images/i, req), 'Do you already have a logo and photos ready to share, or should I source stock images and design a logo?', 4)
  else add('assets','Images, logo & assets','missing',undefined,'Could you share your logo and any photos you want used? If not, should I use stock images?', 4)

  // Content / copy
  if (has(/(will|can|have).{0,40}(provide|send|share|write).{0,30}(copy|content|text|writing)/i, req) || has(/we('| wi)ll provide the copy/i, req))
    add('copy','Content / copywriting','confirmed', find(/provide.{0,20}(copy|content|text)/i, req), '', 5)
  else if (has(/help (with|writing).{0,20}(copy|content)|write (something|the content)/i, req))
    add('copy','Content / copywriting','unclear', find(/help.{0,20}(copy|content)/i, req), 'Happy to help write it — do you have bullet points or an old website I can base the copy on?', 5)
  else add('copy','Content / copywriting','missing',undefined,'Who will write the website text — you, or would you like me to draft it for your approval?', 5)

  // Budget
  const amt = money(req)
  if (amt) add('budget','Budget','confirmed', amt, '', 3)
  else if (has(/flexible budget|affordable|cheap|reasonable budget|low budget|budget is flexible/i, req)) add('budget','Budget','unclear', find(/flexible budget|affordable|cheap|reasonable budget/i, req), 'Roughly what range should I plan for, so I can prioritize the right features?', 3)
  else add('budget','Budget','missing',undefined,'What budget range are you working with? A rough range helps me suggest the right scope.', 3)

  // Timeline
  if (has(/by (january|february|march|april|may|june|july|august|september|october|november|december|\d{1,2}(st|nd|rd|th)?\s|the end of|next (week|month)|\d+\s?(days?|weeks?|months?))/i, req))
    add('timeline','Timeline','confirmed', find(/by [^.,;]+|\d+\s?(days?|weeks?|months?)/i, req), '', 3)
  else if (has(/quickly|asap|urgent|soon|sometime|as soon as possible|fast/i, req))
    add('timeline','Timeline','unclear', find(/quickly|asap|urgent|soon|sometime/i, req), 'You mentioned "quickly" — is there a hard launch date I should work backwards from?', 3)
  else add('timeline','Timeline','missing',undefined,'Is there a target launch date, or any event this needs to be ready for?', 3)

  // Hosting / domain
  if (has(/vercel|netlify|aws|hostinger|godaddy|cloudflare|hosting|domain|server/i, req))
    add('hosting','Hosting & domain','confirmed', find(/vercel|netlify|aws|hostinger|domain|hosting/i, req), '', 7)
  else add('hosting','Hosting & domain','missing',undefined,'Who will host the site and own the domain — do you already have accounts set up?', 7)

  // Brand name
  const brand = detectBrand(req)
  if (has(/called|named|brand is|our name is/i, req)) add('brand','Brand name','confirmed', brand, '', 2)
  else add('brand','Brand name','missing',undefined,'What should the site be called (brand/business name) exactly as it should appear?', 2)

  // ---- X-ray: vague + typo words actually present ----
  const words = req.match(/[A-Za-z]+(?:-[A-Za-z]+)?/g) || []
  const vagueWords = [...new Set(words.filter((w) => VAGUE.includes(w.toLowerCase())))]
  const typoWords = words.filter((w) => TYPO_MAP[w.toLowerCase()]).map((w) => ({ word: w, fix: TYPO_MAP[w.toLowerCase()] }))
  const uniqTypo = typoWords.filter((t, i, a) => a.findIndex((x) => x.word === t.word) === i)

  // ---- Human-like, copy-paste questions (priority order) ----
  const ordered = [...dims].filter((d) => d.status !== 'confirmed').sort((a, b) => a.priority - b.priority)
  const questions = ordered.map((d) => d.question).filter(Boolean).slice(0, 8)
  const clientMessage =
    'Hi, thanks so much for sharing the details — really helpful!\n' +
    'I have gone through your brief carefully. So I can plan and quote this accurately (and avoid any surprises later), could you help me with a few quick questions?\n\n' +
    questions.map((q, i) => (i + 1) + '. ' + q).join('\n') +
    '\n\nNo rush at all — even short answers are perfect. Once I have these, I will share a clear plan and timeline.\nThank you!'

  // ---- Corrected prompt (structured, blanks not guesses) ----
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

  // ---- Readiness score (brief score: confirmed = 1, unclear = 0.4, missing = 0) ----
  const total = dims.length || 1
  const pts = dims.reduce((s, d) => s + (d.status === 'confirmed' ? 1 : d.status === 'unclear' ? 0.4 : 0), 0)
  const score = Math.round((pts / total) * 100)

  return {
    originalRequest: req,
    dims,
    vagueWords,
    typoWords: uniqTypo,
    questions,
    clientMessage,
    correctedPrompt,
    score,
    preview: buildPreview(req),
  }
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
const SAMPLE = [
  'Build a modern website quickly for our marketing site refresh.',
  'We need a home page, an about page, a services page and a contact form.',
  'Maybe a few case studies too, and a login for the team so we can update content ourselves.',
  'It should be clean, responsive and look premium.',
  'Budget is around $5,000. Need it live by end of next month.',
  'We host on our own Vercel account and we will provide the copy and logos.',
].join('\n')
const SAMPLE_ANSWERS = 'It is mobile-first. Colours: navy #1e3a8a and white. Font: Inter. Animations: subtle fade-in on scroll only. Pages: Home, About, Services, Case Studies (exactly 3) and Contact. Must-haves for v1: contact form and login. Timeline is fixed — live by the 28th. We have photos and logos ready to share. No dark mode needed.'

const STATUS_STYLE: Record<DimCheck['status'], { chip: string; dot: string }> = {
  confirmed: { chip: 'background:rgba(16,185,129,.15);color:#059669', dot: '#10b981' },
  unclear: { chip: 'background:rgba(245,158,11,.16);color:#b45309', dot: '#f59e0b' },
  missing: { chip: 'background:rgba(244,63,94,.14);color:#e11d48', dot: '#f43f5e' },
}
function parseChip(s: string): Record<string, string> {
  const o: Record<string, string> = {}
  s.split(';').forEach((p) => { const [k, v] = p.split(':'); if (k && v) o[k.trim()] = v.trim() })
  return o
}

export default function App() {
  const [theme, setTheme] = useState(() => { try { return localStorage.getItem('br_theme') || 'ink' } catch { return 'ink' } })
  const [request, setRequest] = useState('')
  const [answers, setAnswers] = useState('')
  const [brief, setBrief] = useState<Brief | null>(null)
  const [loading, setLoading] = useState(false)
  const [tab, setTab] = useState<DimCheck['status'] | 'all'>('all')
  const [refs, setRefs] = useState<RefItem[]>([])
  const [link, setLink] = useState('')
  const [checked, setChecked] = useState<Record<string, boolean>>({})
  const [copied, setCopied] = useState('')

  const applyTheme = (id: string) => { setTheme(id); try { localStorage.setItem('br_theme', id) } catch { /* ignore */ } }

  const runAnalysis = (withAnswers = false) => {
    const combined = withAnswers && answers.trim() ? request + '\n' + answers : request
    if (!combined.trim()) return
    setLoading(true)
    setTimeout(() => {
      setBrief(analyze(combined, refs.length || (link ? 1 : 0)))
      setChecked({})
      setTab('all')
      setLoading(false)
    }, 450)
  }

  const copy = (label: string, text: string) => {
    navigator.clipboard?.writeText(text)
    setCopied(label)
    setTimeout(() => setCopied(''), 1800)
  }

  const handleUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return
    Array.from(e.target.files).forEach((f) => {
      const reader = new FileReader()
      reader.onload = () => setRefs((prev) => [...prev, { id: 'i' + Date.now() + Math.random(), name: f.name, type: 'image', data: reader.result as string }])
      reader.readAsDataURL(f)
    })
    e.target.value = ''
  }
  const addLink = () => {
    if (!link.trim()) return
    setRefs((prev) => [...prev, { id: 'l' + Date.now(), name: link.trim(), type: 'link', data: link.trim() }])
    setLink('')
  }

  /* X-ray renderer: colour vague (amber) / typo (rose) / specific-confirmed (emerald) words */
  const renderXray = (text: string) => {
    const tokens = text.split(/(\s+)/)
    return tokens.map((tok, i) => {
      const w = tok.toLowerCase().replace(/[^a-z-]/g, '')
      if (!w.trim()) return <span key={i}>{tok}</span>
      if (TYPO_MAP[w]) return <mark key={i} title={'Did you mean: ' + TYPO_MAP[w] + '?'} className="rounded px-0.5 font-semibold underline decoration-wavy" style={{ background: 'rgba(244,63,94,.22)', color: '#be123c' }}>{tok}</mark>
      if (VAGUE.includes(w)) return <mark key={i} className="rounded px-0.5 font-medium" style={{ background: 'rgba(245,158,11,.3)', color: '#92400e' }}>{tok}</mark>
      const specific = COLORS.includes(w) || FEATURES.includes(w) || PAGES.includes(w) || /^\$|^\d+$|^#/.test(tok)
      if (specific) return <mark key={i} className="rounded px-0.5 font-medium" style={{ background: 'rgba(16,185,129,.2)', color: '#065f46' }}>{tok}</mark>
      return <span key={i}>{tok}</span>
    })
  }

  const counts = brief
    ? {
        confirmed: brief.dims.filter((d) => d.status === 'confirmed').length,
        unclear: brief.dims.filter((d) => d.status === 'unclear').length,
        missing: brief.dims.filter((d) => d.status === 'missing').length,
      }
    : { confirmed: 0, unclear: 0, missing: 0 }
  const visibleDims = brief ? (tab === 'all' ? brief.dims : brief.dims.filter((d) => d.status === tab)) : []
  const scoreLabel = !brief ? '' : brief.score >= 80 ? 'Ready to build' : brief.score >= 50 ? 'Clarify a little more' : 'Do not start yet — ask first'
  const pv = brief?.preview

  const Panel = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
    <div className={`lift surface rounded-3xl p-5 shadow-sm relative z-10 ${className}`}>{children}</div>
  )
  const PanelHead = ({ step, title, sub, right }: { step?: string; title: string; sub?: string; right?: ReactNode }) => (
    <div className="mb-3 flex items-start gap-2.5">
      {step && <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-lg text-xs font-black" style={{ background: 'var(--accent)', color: 'var(--accent-ink)' }}>{step}</span>}
      <div className="min-w-0 flex-1">
        <h3 className="font-display text-sm font-bold tracking-tight">{title}</h3>
        {sub && <p className="text-[11px] text-[var(--muted)]">{sub}</p>}
      </div>
      {right}
    </div>
  )

  return (
    <div data-theme={theme} className="min-h-screen text-[var(--ink)] overflow-x-hidden" style={{ background: 'var(--bg)' }}>
      <div className="scene-bg" aria-hidden="true" />

      {/* ---------- Header ---------- */}
      <header className="sticky top-0 z-50 border-b border-[var(--line)] backdrop-blur-xl" style={{ background: 'color-mix(in srgb, var(--surface) 82%, transparent)' }}>
        <div className="mx-auto flex max-w-[1500px] items-center justify-between px-5 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--accent-ink)]" style={{ background: 'var(--accent)', boxShadow: '0 8px 22px -8px var(--glow)' }}>
              <SparkLogo />
            </div>
            <div>
              <h1 className="font-display text-base font-extrabold leading-none tracking-tight">BriefReady</h1>
              <p className="text-[10px] uppercase tracking-widest font-semibold mt-0.5" style={{ color: 'var(--muted)' }}>Paste · Attach · Check · Ask · Approve</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {brief && (
              <span className="hidden items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold sm:flex" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                Brief score {brief.score}/100 — {scoreLabel}
              </span>
            )}
            <div className="flex items-center gap-1.5 rounded-full border p-1.5 shadow-sm" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
              {THEMES.map((t) => (
                <button key={t.id} title={t.label} aria-label={t.label + ' theme'} onClick={() => applyTheme(t.id)}
                  className="h-4 w-4 rounded-full transition-transform hover:scale-125"
                  style={{ background: t.color, outline: theme === t.id ? '2px solid var(--ink)' : 'none', outlineOffset: '2px' }} />
              ))}
            </div>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-[1500px] px-5 py-4">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-extrabold tracking-tight">
              Paste. <span className="glow-word">Attach.</span> Check. Ask. Approve.
            </h2>
            <p className="mt-1 max-w-2xl text-sm" style={{ color: 'var(--muted)' }}>
              Paste the client&rsquo;s raw request and inspiration, and BriefReady X-rays every word — separating what was
              said, what is unclear, and what is still missing — then builds a matching live preview.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)' }}>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(16,185,129,.45)' }} />said</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(245,158,11,.5)' }} />vague</span>
            <span className="inline-flex items-center gap-1"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: 'rgba(244,63,94,.45)' }} />possible typo</span>
          </div>
        </div>

        {/* ================= Dashboard grid ================= */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">

          {/* ROW 1 LEFT — Paste + Attach + X-ray */}
          <Panel>
            <PanelHead step="1" title="Paste + attach references" sub="for inspiration — then X-ray every word" right={
              <button onClick={() => { setRequest(SAMPLE); if (!answers) setAnswers('') }} className="text-xs font-bold hover:opacity-70" style={{ color: 'var(--accent)' }}>Load sample</button>
            } />
            <textarea
              className="w-full resize-none rounded-2xl border p-3.5 text-sm leading-relaxed outline-none transition-all focus:ring-4"
              style={{ borderColor: 'var(--line)', background: 'var(--bg)', color: 'var(--ink)', caretColor: 'var(--accent)' }}
              rows={5}
              placeholder={'Paste the client\'s raw request from email, WhatsApp or Slack…\nTip: load the sample, then try a shop / menu / blog request to see different previews.'}
              value={request}
              onChange={(e) => setRequest(e.target.value)}
              aria-label="Paste the project request"
            />

            {/* References: link + images */}
            <div className="mt-3 rounded-2xl border border-dashed p-3" style={{ borderColor: 'var(--line)' }}>
              <p className="mb-2 flex items-center gap-1.5 text-xs font-bold">
                <Icon d="M15.172 7.5l-1.5-1.5m0 0l7.5 7.5a4.5 4.5 0 01-6.364 6.364L9 14.25m5.586-5.586L10.5 4.5m0 0l-7.5 7.5a4.5 4.5 0 006.364 6.364l1.06-1.06" />
                Inspiration — link or images
                <span className="font-normal" style={{ color: 'var(--muted)' }}>attachments ground vague words like &ldquo;modern&rdquo;</span>
              </p>
              <div className="flex gap-2">
                <input className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-sm outline-none" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
                  placeholder="Paste a reference site link…" value={link} onChange={(e) => setLink(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && addLink()} aria-label="Reference site link" />
                <button onClick={addLink} className="btn-ghost rounded-xl px-3.5 py-2 text-sm font-bold">Add link</button>
                <label className="btn-ghost flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-bold">
                  <Icon d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  Images
                  <input type="file" accept="image/*" multiple className="hidden" onChange={handleUpload} />
                </label>
              </div>
              {refs.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {refs.map((r) => (
                    <span key={r.id} className="group relative flex max-w-[220px] items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-medium" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}>
                      {r.type === 'image' ? <img src={r.data} alt={r.name} className="h-6 w-6 rounded object-cover" /> : <Icon d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" cls="h-3.5 w-3.5 flex-shrink-0" />}
                      <span className="truncate">{r.name}</span>
                      <button onClick={() => setRefs((prev) => prev.filter((x) => x.id !== r.id))} className="opacity-40 hover:opacity-100" aria-label={'Remove ' + r.name}>✕</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* X-ray */}
            {request.trim() && (
              <div className="mt-3 rounded-2xl border p-3.5" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--accent)' }}>
                  <Icon d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 11-13 0 6.5 6.5 0 0113 0z" cls="h-3.5 w-3.5" />
                  X-ray — every word checked
                </p>
                <p className="max-h-28 overflow-auto whitespace-pre-wrap text-[13px] leading-relaxed">{renderXray(request)}</p>
                <p className="mt-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                  {brief ? `${counts.confirmed} said · ${counts.unclear} unclear · ${counts.missing} missing — score ${brief.score}/100` : 'Press Generate to score this brief.'}
                </p>
              </div>
            )}

            <div className="mt-3 flex gap-2">
              <button onClick={() => runAnalysis(false)} disabled={loading || !request.trim()}
                className="btn-primary flex flex-1 items-center justify-center gap-2 rounded-2xl py-3 font-display text-sm font-extrabold uppercase tracking-wide disabled:opacity-50">
                {loading ? 'X-raying…' : <><CheckIcon /> Generate Brief</>}
              </button>
              {brief && (
                <button onClick={() => runAnalysis(true)} disabled={loading || !answers.trim()}
                  className="btn-ghost flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50" title="Re-analyse combining the original request and the client answers">
                  <Icon d="M4 4v5h5M20 20v-5h-5M4 9a8 8 0 0114.5-3M20 15a8 8 0 01-14.5 3" /> Rebuild from answers
                </button>
              )}
            </div>

            {/* Answers (stage 2) */}
            <div className="mt-3 rounded-2xl border p-3" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}>
              <p className="mb-1.5 text-xs font-bold">3 · Paste the client&rsquo;s answers</p>
              <textarea rows={3} value={answers} onChange={(e) => setAnswers(e.target.value)}
                className="w-full resize-none rounded-xl border p-3 text-sm outline-none" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}
                placeholder="After you send the questions, paste what the client replies here (colours, pages, menu prices…) then press “Rebuild from answers”." aria-label="Client answers" />
              <button onClick={() => setAnswers(SAMPLE_ANSWERS)} className="mt-1 text-[11px] font-bold hover:opacity-70" style={{ color: 'var(--accent)' }}>Load sample answers</button>
            </div>
          </Panel>

          {/* ROW 1 RIGHT — Generative preview */}
          <Panel className="overflow-hidden">
            <PanelHead step="2" title={brief ? `Preview — ${pv?.archetype.toUpperCase()} layout` : 'Preview'} sub="a different structure for every kind of request — only what is true"
              right={brief ? <span className="rounded-full px-2.5 py-1 text-[11px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>{pv?.siteName}</span> : undefined} />
            {brief && pv ? (
              <div className="overflow-hidden rounded-2xl border shadow-inner" style={{ borderColor: 'var(--line)' }}>
                <div className="flex items-center gap-1.5 border-b px-3 py-2" style={{ background: 'var(--bg-2)', borderColor: 'var(--line)' }}>
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400" /><span className="h-2.5 w-2.5 rounded-full bg-amber-400" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                  <span className="ml-2 flex-1 truncate rounded-md bg-[var(--surface)] px-2.5 py-1 font-mono text-[10px]" style={{ color: 'var(--muted)' }}>
                    https://{pv.siteName.toLowerCase().replace(/[^a-z0-9]+/g, '')}.com
                  </span>
                </div>

                {pv.archetype === 'saas' && (
                  <div className="bg-slate-950 p-4 text-white">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="flex items-center gap-2 text-xs font-bold"><span className="flex h-6 w-6 items-center justify-center rounded-md text-[11px] text-white" style={{ background: 'var(--accent)' }}>{pv.siteName[0]}</span>{pv.siteName}</span>
                      <span className="flex gap-3 text-[10px] text-slate-400">{pv.nav.join('  ')}</span>
                    </div>
                    <div className="rounded-xl bg-slate-900 p-4 ring-1 ring-slate-800">
                      <p className="font-mono text-[10px] tracking-widest text-emerald-400">● SYSTEMS ACTIVE</p>
                      <h4 className="font-display mt-1 text-lg font-bold leading-tight">{pv.heroTitle}</h4>
                      <p className="mt-1 text-[11px] text-slate-400">{pv.heroSub}</p>
                      <span className="mt-3 inline-block rounded-lg px-3 py-1.5 text-[11px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      {pv.sections.map((s, i) => (
                        <div key={i} className="lift rounded-xl bg-slate-900 p-2.5 ring-1 ring-slate-800">
                          <p className="text-[9px] font-bold tracking-wider" style={{ color: 'var(--accent)' }}>{s.badge}</p>
                          <p className="mt-0.5 truncate text-[11px] font-semibold">{s.title}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pv.archetype === 'editorial' && (
                  <div className="bg-[#fdfbf7] p-5 text-[#1a1712]">
                    <div className="flex items-center justify-between border-b pb-3" style={{ borderColor: '#e2dcd0' }}>
                      <span className="font-display text-sm font-extrabold tracking-tight">{pv.siteName}</span>
                      <span className="text-[10px] uppercase tracking-widest opacity-50">Issue No. 04 · {pv.nav.join(' · ')}</span>
                    </div>
                    <p className="mt-4 text-[10px] font-bold uppercase tracking-widest" style={{ color: 'var(--accent)' }}>{pv.tagline}</p>
                    <h4 className="font-serif mt-1 text-2xl font-black leading-tight">{pv.heroTitle}</h4>
                    <p className="mt-1 font-serif text-sm italic opacity-70">{pv.heroSub}</p>
                    <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-3" style={{ borderColor: '#e2dcd0' }}>
                      {pv.sections.map((s, i) => (
                        <article key={i} className="lift rounded-lg p-1">
                          <div className="mb-1.5 h-14 rounded-md" style={{ background: s.hue }} />
                          <p className="font-serif text-xs font-bold leading-snug">{s.title}</p>
                          <p className="text-[10px] opacity-60">{s.desc}</p>
                        </article>
                      ))}
                    </div>
                  </div>
                )}

                {pv.archetype === 'portfolio' && (
                  <div className="bg-zinc-950 p-5 text-zinc-100">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-widest text-zinc-500">
                      <span>Studio // {pv.siteName}</span><span style={{ color: 'var(--accent)' }}>[ Available ]</span>
                    </div>
                    <h4 className="font-display mt-6 text-3xl font-black leading-[0.95] tracking-tighter">{pv.heroTitle}</h4>
                    <p className="mt-2 max-w-[85%] text-xs text-zinc-400">{pv.heroSub}</p>
                    <div className="mt-4 grid grid-cols-2 gap-2">
                      {pv.sections.map((s, i) => (
                        <div key={i} className="lift group overflow-hidden rounded-xl">
                          <div className="flex h-16 items-end p-2.5 transition-transform duration-500 group-hover:scale-105" style={{ background: s.hue }}>
                            <span className="text-[10px] font-bold text-white drop-shadow">{s.title}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(pv.archetype === 'shop' || pv.archetype === 'menu') && (
                  <div className="bg-[#f4f3ef] p-4 text-stone-900">
                    <div className="mb-3 flex items-center justify-between">
                      <span className="font-display text-sm font-extrabold">{pv.siteName}</span>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold shadow-sm">{pv.nav.join(' · ')}</span>
                    </div>
                    <div className="rounded-2xl p-4 text-white" style={{ background: 'linear-gradient(120deg,var(--accent),var(--accent-2))' }}>
                      <p className="text-[9px] font-black uppercase tracking-widest opacity-80">{pv.tagline}</p>
                      <h4 className="font-display mt-1 text-lg font-bold leading-tight">{pv.heroTitle}</h4>
                      <p className="mt-1 text-[11px] opacity-85">{pv.heroSub}</p>
                      <span className="mt-3 inline-block rounded-full bg-white px-3 py-1.5 text-[11px] font-black text-stone-900">{pv.ctaLabel}</span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {pv.sections.map((s, i) => (
                        <div key={i} className="lift overflow-hidden rounded-xl bg-white shadow-sm">
                          <div className="h-14" style={{ background: s.hue }} />
                          <div className="p-2.5">
                            <p className="truncate text-[11px] font-bold">{s.title}</p>
                            <p className="truncate text-[10px] text-stone-500">{s.desc}</p>
                            <p className="mt-1 text-[11px] font-extrabold" style={{ color: 'var(--accent)' }}>{s.price}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pv.archetype === 'corporate' && (
                  <div className="bg-white p-5 text-slate-900">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-sm font-extrabold"><span className="h-5 w-5 rounded" style={{ background: 'var(--accent)' }} />{pv.siteName}</span>
                      <span className="flex gap-3 text-[10px] font-medium text-slate-500">{pv.nav.join('  ')}</span>
                    </div>
                    <h4 className="font-display mt-5 max-w-[90%] text-2xl font-extrabold leading-tight">{pv.heroTitle}</h4>
                    <p className="mt-1.5 max-w-[85%] text-xs leading-relaxed text-slate-500">{pv.heroSub}</p>
                    <span className="mt-4 inline-block rounded-full px-4 py-2 text-[11px] font-bold text-white" style={{ background: 'var(--accent)' }}>{pv.ctaLabel}</span>
                    <div className="mt-5 grid grid-cols-2 gap-2 border-t pt-3">
                      {pv.sections.map((s, i) => (
                        <div key={i} className="lift rounded-lg border p-2.5" style={{ borderColor: 'var(--line)' }}>
                          <p className="text-[11px] font-bold">{s.title}</p>
                          <p className="text-[10px] text-slate-500">{s.desc}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {pv.marquee && (
                  <div className="overflow-hidden border-t py-1.5" style={{ borderColor: 'var(--line)', background: 'var(--surface)' }}>
                    <div className="animate-marquee flex w-max gap-8 whitespace-nowrap text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--accent)' }}>
                      {[0, 1].map((n) => <span key={n}>{pv.siteName} — Featured Work — {pv.ctaLabel} —&nbsp;</span>)}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center" style={{ borderColor: 'var(--line)' }}>
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent)' }}>
                  <Icon d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" cls="h-6 w-6" />
                </div>
                <p className="max-w-xs text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>
                  The preview mirrors the request: try &ldquo;SaaS dashboard&rdquo;, &ldquo;restaurant menu with prices&rdquo;, &ldquo;online shop&rdquo;, &ldquo;editorial blog&rdquo; or &ldquo;photography portfolio&rdquo; — each builds a different layout, colours and structure.
                </p>
              </div>
            )}
            {brief && (
              <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]" style={{ color: 'var(--muted)' }}>
                <span>Layout: <b style={{ color: 'var(--ink)' }}>{pv?.archetype}</b></span>·
                <span>Mode: <b style={{ color: 'var(--ink)' }}>{pv?.theme}</b></span>·
                <span>Accent: <b style={{ color: 'var(--ink)' }}>{pv?.accentName}</b></span>·
                <span>References attached: <b style={{ color: 'var(--ink)' }}>{refs.length}</b></span>
              </div>
            )}
          </Panel>

          {/* ROW 2 LEFT — Evidence / Said */}
          <Panel>
            <PanelHead step="3" title="Said · unclear · missing" sub={brief ? `${counts.confirmed} said · ${counts.unclear} unclear · ${counts.missing} missing` : 'evidence linked to the client’s own words'} />
            {brief ? (
              <ul className="max-h-[260px] space-y-1.5 overflow-auto pr-1">
                {brief.dims.map((d) => (
                  <li key={d.key} className="lift flex items-start gap-2.5 rounded-xl border p-2.5" style={{ borderColor: 'var(--line)' }}>
                    <span className="mt-0.5 h-2.5 w-2.5 flex-shrink-0 rounded-full" style={{ background: STATUS_STYLE[d.status].dot }} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold leading-tight">{d.label} <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold" style={parseChip(STATUS_STYLE[d.status].chip)}>{d.status}</span></p>
                      <p className="mt-0.5 truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                        {d.status === 'confirmed' ? `Evidence: “${d.evidence}”` : d.status === 'unclear' ? `Vague: “${d.evidence}” — ${d.question}` : d.question}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed p-5 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>Every requirement will link back to the exact phrase the client used.</p>
            )}
            {brief && brief.typoWords.length > 0 && (
              <p className="mt-2.5 rounded-xl p-2.5 text-[11px]" style={{ background: 'rgba(244,63,94,.1)', color: '#be123c' }}>
                Possible typos to fix before sending: {brief.typoWords.map((t) => `${t.word} → ${t.fix}`).join(' · ')}
              </p>
            )}
          </Panel>

          {/* ROW 2 RIGHT — Checklist tabs */}
          <Panel>
            <PanelHead step="4" title="Prerequisite checklist" sub="what a builder still needs before starting" right={
              brief ? <span className="text-[11px] font-bold" style={{ color: 'var(--muted)' }}>{brief.score}/100 · {scoreLabel}</span> : undefined
            } />
            <div className="mb-3 flex flex-wrap gap-1.5 rounded-xl border p-1" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }}>
              {(['all', 'confirmed', 'unclear', 'missing'] as const).map((t) => (
                <button key={t} onClick={() => setTab(t)}
                  className="rounded-lg px-3 py-1.5 text-xs font-bold capitalize transition-all"
                  style={tab === t ? { background: 'var(--accent)', color: 'var(--accent-ink)' } : { color: 'var(--muted)' }}>
                  {t === 'all' ? 'All' : t} {brief ? (t === 'all' ? brief.dims.length : counts[t]) : ''}
                </button>
              ))}
            </div>
            {brief ? (
              <ul className="max-h-[248px] space-y-1.5 overflow-auto pr-1">
                {visibleDims.map((d) => (
                  <li key={d.key}>
                    <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border p-2.5 transition-colors" style={{ borderColor: 'var(--line)' }}>
                      <input type="checkbox" checked={!!checked[d.key]} onChange={(e) => setChecked((c) => ({ ...c, [d.key]: e.target.checked }))}
                        className="mt-0.5 h-4 w-4 flex-shrink-0 cursor-pointer rounded" style={{ accentColor: 'var(--accent)' }} />
                      <span className="min-w-0 flex-1">
                        <span className={`block text-xs font-bold leading-tight ${checked[d.key] ? 'line-through opacity-50' : ''}`}>{d.label}</span>
                        <span className="block truncate text-[11px]" style={{ color: 'var(--muted)' }}>
                          {d.status === 'confirmed' ? '✓ ' + (d.evidence || 'confirmed in brief') : d.status === 'unclear' ? '“' + d.evidence + '” — ' + d.question : d.question}
                        </span>
                      </span>
                      <span className="rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize flex-shrink-0" style={parseChip(STATUS_STYLE[d.status].chip)}>{d.status}</span>
                    </label>
                  </li>
                ))}
                {visibleDims.length === 0 && <li className="text-xs" style={{ color: 'var(--muted)' }}>Nothing here — everything in this category is covered.</li>}
              </ul>
            ) : (
              <p className="rounded-xl border border-dashed p-5 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
                Colour? Motion? Mobile-first or desktop-first? Menu prices and photos? Each prerequisite lands in its own tab once you generate.
              </p>
            )}
            <div className="mt-3 h-2 overflow-hidden rounded-full" style={{ background: 'var(--line)' }}>
              <div className="h-full rounded-full transition-all duration-500" style={{ width: (brief ? brief.score : 0) + '%', background: 'linear-gradient(90deg,var(--accent),var(--accent-2))' }} />
            </div>
            <p className="mt-1 text-[11px]" style={{ color: 'var(--muted)' }}>{brief ? `Readiness ${brief.score}/100 — ${scoreLabel}. Build starts only after the client approves.` : 'Readiness appears after analysis.'}</p>
          </Panel>

          {/* ROW 3 — Points to note: questions + corrected prompt */}
          <div className="grid gap-3 lg:col-span-2 lg:grid-cols-2">
            <Panel>
              <PanelHead step="5" title="Copy-paste questions for the client" sub="human, ready to send — no editing needed" right={
                brief ? <button onClick={() => copy('msg', brief.clientMessage)} className="btn-ghost rounded-lg px-2.5 py-1.5 text-[11px] font-bold">{copied === 'msg' ? 'Copied ✓' : 'Copy message'}</button> : undefined
              } />
              {brief ? (
                <>
                  <ul className="max-h-[190px] space-y-1.5 overflow-auto pr-1">
                    {brief.dims.filter((d) => d.status !== 'confirmed').slice(0, 8).map((_, i) => {
                      const q = brief.questions[i]
                      return q ? (
                        <li key={i} className="flex items-start gap-2 rounded-lg border p-2 text-[11px] leading-snug" style={{ borderColor: 'var(--line)' }}>
                          <span className="mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded-full text-[9px] font-black text-white" style={{ background: 'var(--accent)' }}>{i + 1}</span>{q}
                        </li>
                      ) : null
                    })}
                    {brief.questions.length === 0 && <li className="text-xs" style={{ color: 'var(--muted)' }}>Nothing left to ask — the brief is complete.</li>}
                  </ul>
                  <textarea readOnly value={brief.clientMessage} rows={5} className="mt-2.5 w-full resize-none rounded-xl border p-3 text-[12px] leading-relaxed" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }} aria-label="Message to send to the client" />
                </>
              ) : (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>After analysis, you get a polite, human message you can paste straight to the client — then paste their reply into step 3 and rebuild.</p>
              )}
            </Panel>

            <Panel>
              <PanelHead step="6" title="Corrected prompt" sub="blanks, not guesses — send this back for approval" right={
                brief ? <button onClick={() => copy('prompt', brief.correctedPrompt)} className="btn-ghost rounded-lg px-2.5 py-1.5 text-[11px] font-bold">{copied === 'prompt' ? 'Copied ✓' : 'Copy prompt'}</button> : undefined
              } />
              {brief ? (
                <textarea readOnly value={brief.correctedPrompt} rows={11} className="w-full resize-none rounded-xl border p-3 font-mono text-[11.5px] leading-relaxed" style={{ borderColor: 'var(--line)', background: 'var(--bg-2)' }} aria-label="Corrected prompt" />
              ) : (
                <p className="text-xs leading-relaxed" style={{ color: 'var(--muted)' }}>A clean, structured version of the request appears here: confirmed facts stay, vague words become [CLARIFY], and unknowns become [TO BE CONFIRMED] until the client answers.</p>
              )}
            </Panel>
          </div>

          {/* ROW 4 — Actions */}
          <div className="flex flex-wrap items-center gap-3 lg:col-span-2">
            <button onClick={() => brief && copy('md', '# BriefReady — Corrected Prompt\n\n' + brief.correctedPrompt + '\n\n---\nQuestions:\n' + brief.questions.map((q, i) => `${i + 1}. ${q}`).join('\n'))}
              disabled={!brief} className="btn-primary flex min-w-[200px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 font-display text-sm font-extrabold uppercase tracking-wide disabled:opacity-50">
              {copied === 'md' ? 'Copied ✓' : 'Copy full brief + questions'}
            </button>
            <button onClick={() => brief && copy('orig', brief.originalRequest)} disabled={!brief}
              className="btn-ghost flex min-w-[180px] flex-1 items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold disabled:opacity-50">
              <Icon d="M8 5H6a2 2 0 00-2 2v12a2 2 0 00 2 2h10a2 2 0 00 2-2v-1M8 5a2 2 0 002 2h2a2 2 0 002-2M8 5a2 2 0 012-2h2a2 2 0 012 2m0 0h2a2 2 0 012 2v3m2 4H10m0 0l3-3m-3 3l3 3" />
              Copy original request
            </button>
            <span className="text-[11px]" style={{ color: 'var(--muted)' }}>Flow: paste → check → ask → paste answers → rebuild → approve → build.</span>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t py-4 text-center text-xs" style={{ borderColor: 'var(--line)', color: 'var(--muted)' }}>
        BriefReady — Project Scoping, Made Honest · Built from your deck: Paste. Attach. Check. Ask. Approve.
      </footer>
    </div>
  )
}
