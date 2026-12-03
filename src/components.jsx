import { Fragment, useEffect, useRef, useState } from 'react'
import { useInView, useMotion } from './hooks'
import { links } from './data'

/** Any element that fades up when it scrolls into view. `as` picks the tag, `i` staggers siblings. */
export function R({ as: Tag = 'div', i = 0, className, style, children, ...rest }) {
  const [ref, seen] = useInView()
  return (
    <Tag ref={ref} data-r="" className={[className, seen && 'in'].filter(Boolean).join(' ')} style={{ '--d': i, ...style }} {...rest}>
      {children}
    </Tag>
  )
}

/** Section heading: the rule draws, the words rise one by one. */
export function Heading({ n, children }) {
  const [ref, seen] = useInView({ threshold: 0.3 })
  const text = String(children)
  return (
    <div ref={ref} className={'s-head' + (seen ? ' in' : '')}>
      <R as="span" className="n">{n}</R>
      <h2 aria-label={text}>
        {text.split(' ').map((w, i) => (
          <Fragment key={i}>
            <span className="w" aria-hidden="true"><span style={{ '--i': i }}>{w}</span></span>{' '}
          </Fragment>
        ))}
      </h2>
    </div>
  )
}

export function Curtain() {
  const motion = useMotion()
  const [c, setC] = useState(0)
  const [gone, setGone] = useState(!motion)
  useEffect(() => {
    if (!motion) return
    let raf
    const t0 = performance.now()
    const f = (t) => {
      const p = Math.min(1, (t - t0) / 950)
      setC(Math.round(100 * p))
      if (p < 1) raf = requestAnimationFrame(f)
    }
    raf = requestAnimationFrame(f)
    const done = setTimeout(() => setGone(true), 2300)
    return () => { cancelAnimationFrame(raf); clearTimeout(done) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  if (gone) return null
  return (
    <div id="curtain" aria-hidden="true">
      <span>hari<i>.</i></span>
      <span id="cnt">{c}</span>
    </div>
  )
}

export function Stat({ n, label, i }) {
  const motion = useMotion()
  const [ref, seen] = useInView({ threshold: 0.7 })
  const [v, setV] = useState(motion ? 0 : n)
  useEffect(() => {
    if (!seen) return
    if (!motion) { setV(n); return }
    let raf
    const t0 = performance.now()
    const s = (t) => {
      const p = Math.min(1, (t - t0) / 1300)
      setV(Math.round(n * (1 - Math.pow(1 - p, 3))))
      if (p < 1) raf = requestAnimationFrame(s)
    }
    raf = requestAnimationFrame(s)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen])
  return (
    <div ref={ref} data-r="" className={seen ? 'in' : ''} style={{ '--d': i }}>
      <b>{v}</b>
      <span>{label}</span>
    </div>
  )
}

/** One project card: text on one side, a step diagram on the other. */
export function Proj({ p }) {
  const [ref, seen] = useInView({ threshold: 0.35, rootMargin: '0px' })
  return (
    <article ref={ref} className={'proj' + (seen ? ' in' : '')}>
      <div className="info">
        <span className="label">{p.cat.join(' · ')}</span>
        <h3>{p.t}</h3>
        <div className="tag">{p.tag}</div>
        <p>{p.d}</p>
        <p className="limit">{p.limit}</p>
        <div className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</div>
        {(p.repo || p.live) && (
          <div className="links">
            {p.repo && <a href={p.repo} target="_blank" rel="noopener noreferrer">GitHub</a>}
            {p.live && <a href={p.live} target="_blank" rel="noopener noreferrer">Live demo</a>}
          </div>
        )}
      </div>
      <div className="schem" role="group" aria-label={`How ${p.t} works`}>
        <span className="label">How it works</span>
        <ol>
          {p.steps.map((s, i) => (
            <li key={s}><i>{i + 1}</i><span>{s}</span></li>
          ))}
        </ol>
      </div>
    </article>
  )
}

/** Draggable letters that spring back. Drag, arrow keys to pull, Esc to rest. */
export function Play() {
  const motion = useMotion()
  const mref = useRef(motion)
  mref.current = motion
  const [tension, setTension] = useState(50)
  const tref = useRef(50)
  tref.current = tension

  const chars = 'hari.'.split('')
  const els = useRef([])
  const st = useRef(chars.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 })))
  const active = useRef(-1)
  const raf = useRef(0)
  const last = useRef(0)
  const [stageRef, seen] = useInView({ threshold: 0.4 })
  const sectionRef = useRef(null)

  const draw = (i) => {
    const L = st.current[i]
    if (els.current[i]) els.current[i].style.transform = `translate(${L.x}px,${L.y}px)`
  }
  const rest = () => {
    if (raf.current) { cancelAnimationFrame(raf.current); raf.current = 0 }
    st.current.forEach((L, i) => { L.x = L.y = L.vx = L.vy = 0; draw(i) })
  }
  const step = (now) => {
    const dt = Math.min(0.032, (now - last.current) / 1000)
    last.current = now
    const k = 40 + tref.current * 14
    const damp = 2 * Math.sqrt(k) * 0.16
    let moving = false
    st.current.forEach((L, i) => {
      if (i === active.current) return
      L.vx += (-k * L.x - damp * L.vx) * dt
      L.vy += (-k * L.y - damp * L.vy) * dt
      L.x += L.vx * dt
      L.y += L.vy * dt
      if (Math.abs(L.x) < 0.15 && Math.abs(L.y) < 0.15 && Math.abs(L.vx) < 0.5 && Math.abs(L.vy) < 0.5) {
        L.x = L.y = L.vx = L.vy = 0
      } else moving = true
      draw(i)
    })
    raf.current = moving || active.current > -1 ? requestAnimationFrame(step) : 0
  }
  const kick = () => {
    if (!mref.current) { rest(); return }
    if (!raf.current) { last.current = performance.now(); raf.current = requestAnimationFrame(step) }
  }

  // letters drop in the first time the section is seen
  const dropped = useRef(false)
  useEffect(() => {
    if (!seen || dropped.current) return
    dropped.current = true
    if (!mref.current) return
    st.current.forEach((L, i) => { L.y = -380 - i * 60; L.x = (i % 2 ? 1 : -1) * 30; draw(i) })
    kick()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seen])

  // keyboard: arrows pull, Esc rests
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') { rest(); return }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      const r = sectionRef.current && sectionRef.current.getBoundingClientRect()
      if (!d || !r || r.bottom < 0 || r.top > window.innerHeight) return
      if (/INPUT|TEXTAREA/.test(document.activeElement.tagName)) return
      e.preventDefault()
      st.current.forEach((L, i) => { const f = 70 + i * 12; L.x += d[0] * f; L.y += d[1] * f; draw(i) })
      kick()
    }
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('keydown', onKey); cancelAnimationFrame(raf.current) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { if (!motion) rest() }, [motion])

  const down = (i) => (e) => {
    const L = st.current[i]
    active.current = i
    L.sx = e.clientX - L.x
    L.sy = e.clientY - L.y
    L.vx = L.vy = 0
    e.currentTarget.classList.add('drag')
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (i) => (e) => {
    if (active.current !== i) return
    const L = st.current[i]
    L.x = e.clientX - L.sx
    L.y = e.clientY - L.sy
    draw(i)
  }
  const up = (i) => (e) => {
    if (active.current !== i) return
    active.current = -1
    e.currentTarget.classList.remove('drag')
    kick()
  }

  return (
    <section className="s" id="play" ref={sectionRef}>
      <div className="wrap">
        <Heading n="06">Play</Heading>
        <div className="play">
          <span className="label">Grab a letter and let go</span>
          <div className="stage" ref={stageRef} role="group" aria-label="Draggable letters spelling hari.">
            {chars.map((c, i) => (
              <span
                key={i}
                className="ltr"
                role="img"
                aria-label={c}
                ref={(el) => (els.current[i] = el)}
                onPointerDown={down(i)}
                onPointerMove={move(i)}
                onPointerUp={up(i)}
                onPointerCancel={up(i)}
              >{c}</span>
            ))}
          </div>
          <div className="ctrls">
            <label>
              Word tension
              <input type="range" min="10" max="100" value={tension} onChange={(e) => setTension(+e.target.value)} />
              <output>{tension}%</output>
            </label>
            <button className="btn" type="button" onClick={() => { setTension(50); rest() }}>Reset</button>
            <span className="hint">Drag with mouse or finger · arrow keys pull · Esc rests</span>
          </div>
        </div>
      </div>
    </section>
  )
}

/** Contact form. Posts to the Node function at /api/contact and falls back to copying the message. */
export function Contact() {
  const [f, setF] = useState({ name: '', email: '', message: '', company: '' })
  const [status, setStatus] = useState('')
  const [out, setOut] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    setOut('')
    if (!f.name.trim() || !f.message.trim()) { setStatus('Add your name and your idea first.'); return }
    setBusy(true)
    setStatus('Sending…')
    try {
      const r = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(f),
      })
      if (r.ok) {
        setStatus("Sent. Thanks, I'll reply soon.")
        setF({ name: '', email: '', message: '', company: '' })
      } else if (r.status === 400) {
        const j = await r.json().catch(() => ({}))
        setStatus(j.error || 'Check the form and try again.')
      } else {
        throw new Error('send failed')
      }
    } catch {
      const txt = `Hi Hari,\n\n${f.message.trim()}\n\n${f.name.trim()}${f.email ? '\n' + f.email.trim() : ''}`
      setOut(txt)
      try {
        await navigator.clipboard.writeText(txt)
        setStatus(`Couldn't send from here, so I copied your message. Paste it into an email to ${links.email}.`)
      } catch {
        setStatus(`Couldn't send from here. Copy the message below and email it to ${links.email}.`)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate>
      <label>Name<input value={f.name} onChange={set('name')} autoComplete="name" maxLength={80} /></label>
      <label>Email<input type="email" value={f.email} onChange={set('email')} autoComplete="email" maxLength={120} /></label>
      <label>Your idea<textarea value={f.message} onChange={set('message')} maxLength={2000} /></label>
      {/* honeypot: real people never see or fill this */}
      <input value={f.company} onChange={set('company')} tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', width: 1, height: 1, opacity: 0 }} />
      <button className="submit" type="submit" disabled={busy}>{busy ? 'Sending…' : 'Send message'}</button>
      <div id="status" role="status">{status}</div>
      {out && <div id="out" style={{ display: 'block' }}>{out}</div>}
    </form>
  )
}
