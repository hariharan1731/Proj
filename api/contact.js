// Vercel Node.js serverless function: POST /api/contact
// Sends the message to your inbox through Resend (https://resend.com).
// Set these in Vercel -> Project -> Settings -> Environment Variables:
//   RESEND_API_KEY   (required)  your Resend API key
//   CONTACT_TO       (optional)  where messages go, defaults to the email below
//   CONTACT_FROM     (optional)  a sender on a domain you verified in Resend.
//                                Default is Resend's test sender, which only delivers to the
//                                email you signed up to Resend with.

const DEFAULT_TO = 'hariharanb953@gmail.com'
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Very small in-memory throttle (per warm instance): 5 messages / 10 min / IP.
const hits = new Map()
function tooMany(ip) {
  const now = Date.now()
  const recent = (hits.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000)
  recent.push(now)
  hits.set(ip, recent)
  return recent.length > 5
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Use POST.' })
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {}
  const name = String(body.name || '').trim().slice(0, 80)
  const email = String(body.email || '').trim().slice(0, 120)
  const message = String(body.message || '').trim().slice(0, 2000)

  // Honeypot: bots fill the hidden "company" field. Pretend it worked.
  if (body.company) return res.status(200).json({ ok: true })

  if (!name || !message) return res.status(400).json({ error: 'Add your name and your message.' })
  if (email && !EMAIL_RE.test(email)) return res.status(400).json({ error: 'That email address looks off.' })

  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown'
  if (tooMany(ip)) return res.status(429).json({ error: 'Too many messages. Try again in a few minutes.' })

  const key = process.env.RESEND_API_KEY
  if (!key) return res.status(503).json({ error: 'Email is not set up on this site yet.' })

  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.CONTACT_FROM || 'Portfolio <onboarding@resend.dev>',
        to: [process.env.CONTACT_TO || DEFAULT_TO],
        ...(email ? { reply_to: email } : {}),
        subject: `Portfolio message from ${name}`,
        text: `${message}\n\n— ${name}${email ? ` <${email}>` : ''}`,
      }),
    })
    if (!r.ok) {
      console.error('Resend error', r.status, await r.text())
      return res.status(502).json({ error: 'Could not send the message.' })
    }
    return res.status(200).json({ ok: true })
  } catch (err) {
    console.error('Contact function failed', err)
    return res.status(502).json({ error: 'Could not send the message.' })
  }
}
