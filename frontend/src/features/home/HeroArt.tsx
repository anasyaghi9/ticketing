import { useEffect, useRef, type CSSProperties, type RefObject } from 'react'
import { useT } from '@/i18n'

/**
 * Original vector illustrations for the hero. Everything here is decorative
 * (aria-hidden); the real content of the page is the text and the live events list.
 */

const sp = (align = 'xMidYMid') => ({ viewBox: '0 0 300 420', preserveAspectRatio: `${align} slice`, 'aria-hidden': true, focusable: false }) as const

export function ConcertScene({ align = 'xMidYMid' }: { align?: string }) {
  return (
    <svg {...sp(align)}>
      <defs>
        <linearGradient id="hc-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b0b5e" /><stop offset=".55" stopColor="#6a24e0" /><stop offset="1" stopColor="#0c0f45" /></linearGradient>
        <linearGradient id="hc-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#8fe3ff" stopOpacity=".75" /><stop offset="1" stopColor="#8fe3ff" stopOpacity="0" /></linearGradient>
        <linearGradient id="hc-beam2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ff9bf0" stopOpacity=".7" /><stop offset="1" stopColor="#ff9bf0" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="300" height="420" fill="url(#hc-bg)" />
      <g>
        <path d="M60 0 L20 280 L110 280 Z" fill="url(#hc-beam)" />
        <path d="M150 0 L95 300 L215 300 Z" fill="url(#hc-beam2)" />
        <path d="M240 0 L190 280 L285 280 Z" fill="url(#hc-beam)" />
      </g>
      <g fill="#fff">
        {[40, 90, 150, 210, 262].map((x, i) => <circle key={x} cx={x} cy={14 + (i % 2) * 8} r="5" opacity=".95" />)}
      </g>
      <ellipse cx="150" cy="300" rx="150" ry="40" fill="#c15bff" opacity=".25" />
      <g stroke="#0a0630" strokeWidth="7" strokeLinecap="round">
        <path d="M40 330 L24 270" /><path d="M96 340 L108 280" /><path d="M170 335 L158 262" /><path d="M232 338 L248 286" /><path d="M280 345 L268 300" />
      </g>
      <g fill="#0a0630">
        <path d="M0 420V345c20-12 36-8 52 4 14-16 38-18 54-2 16-14 40-12 52 4 16-12 40-12 54 4 16-14 40-12 54 2 14-10 26-8 34 0V420Z" />
        {[28, 62, 100, 138, 176, 214, 252, 286].map((x, i) => <circle key={x} cx={x} cy={344 + (i % 3) * 6} r="14" />)}
        {[24, 108, 158, 248, 268].map((x, i) => <circle key={x} cx={x} cy={[262, 274, 254, 280, 292][i]} r="9" />)}
      </g>
    </svg>
  )
}

export function StadiumScene({ align = 'xMidYMax' }: { align?: string }) {
  return (
    <svg {...sp(align)}>
      <defs>
        <linearGradient id="hs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0a1a4d" /><stop offset="1" stopColor="#163a8f" /></linearGradient>
        <linearGradient id="hs-pitch" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#1b8a3a" /><stop offset="1" stopColor="#0d5a24" /></linearGradient>
        <radialGradient id="hs-flood"><stop offset="0" stopColor="#fff" /><stop offset=".4" stopColor="#bfe6ff" stopOpacity=".7" /><stop offset="1" stopColor="#bfe6ff" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="300" height="420" fill="url(#hs-sky)" />
      <path d="M0 150 L300 110 L300 210 L0 230Z" fill="#0a1740" />
      <path d="M0 175 L300 140 L300 150 L0 188Z" fill="#2a5fc4" opacity=".55" />
      <g fill="#cfe9ff" opacity=".8">
        {Array.from({ length: 22 }, (_, i) => <circle key={i} cx={8 + i * 13.5} cy={186 - i * 2.3 + (i % 2) * 6} r="1.6" />)}
        {Array.from({ length: 22 }, (_, i) => <circle key={`b${i}`} cx={8 + i * 13.5} cy={205 - i * 2.4 + (i % 2) * 5} r="1.4" />)}
      </g>
      {[[40, 60], [105, 40], [175, 34], [245, 52]].map(([x, y]) => (
        <g key={x}>
          <circle cx={x} cy={y} r="46" fill="url(#hs-flood)" />
          <g fill="#fff">{[-10, 0, 10].map((dx) => [0, 9].map((dy) => <circle key={`${dx}${dy}`} cx={x + dx} cy={y + dy} r="3.2" />))}</g>
        </g>
      ))}
      <path d="M0 232 L300 205 L300 420 L0 420Z" fill="url(#hs-pitch)" />
      <g stroke="#e9ffe9" strokeOpacity=".45" strokeWidth="2" fill="none">
        <path d="M0 300 L300 280" /><path d="M0 360 L300 350" /><ellipse cx="150" cy="330" rx="120" ry="30" />
      </g>
      <g>
        <ellipse cx="150" cy="372" rx="38" ry="8" fill="#000" opacity=".3" />
        <circle cx="150" cy="335" r="38" fill="#f6f8ff" />
        <g fill="#14203a">
          <path d="M150 316 l14 10 -5 16 h-18 l-5-16Z" />
          <path d="M120 322 l8 -6 6 12 -9 7Z" /><path d="M180 322 l-8 -6 -6 12 9 7Z" />
          <path d="M138 365 l12 -8 12 8 -4 9 h-16Z" opacity=".9" />
        </g>
      </g>
    </svg>
  )
}

function Mask({ x, y, rot, mood }: { x: number; y: number; rot: number; mood: 'happy' | 'sad' }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <path d="M-44 -48 C-20 -62 20 -62 44 -48 C54 -10 40 46 0 62 C-40 46 -54 -10 -44 -48Z" fill="url(#ht-gold)" stroke="#8a5a0a" strokeWidth="2.5" />
      <path d="M-30 -22 q12 -12 24 0 q-12 8 -24 0Z M30 -22 q-12 -12 -24 0 q12 8 24 0Z" fill="#3a1204" />
      {mood === 'happy'
        ? <path d="M-22 18 q22 28 44 0 q-22 10 -44 0Z" fill="#3a1204" />
        : <path d="M-22 34 q22 -26 44 0 q-22 -8 -44 0Z" fill="#3a1204" />}
    </g>
  )
}

export function TheaterScene({ align = 'xMidYMid' }: { align?: string }) {
  return (
    <svg {...sp(align)}>
      <defs>
        <linearGradient id="ht-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a0710" /><stop offset=".6" stopColor="#b3162c" /><stop offset="1" stopColor="#3d0912" /></linearGradient>
        <linearGradient id="ht-cur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#5b0b18" /><stop offset=".5" stopColor="#d12236" /><stop offset="1" stopColor="#6a0d1c" /></linearGradient>
        <linearGradient id="ht-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffe08a" /><stop offset=".55" stopColor="#e8a92a" /><stop offset="1" stopColor="#b97410" /></linearGradient>
        <radialGradient id="ht-spot" cx=".5" cy=".45" r=".6"><stop offset="0" stopColor="#ffd9a0" stopOpacity=".75" /><stop offset="1" stopColor="#ffd9a0" stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="300" height="420" fill="url(#ht-bg)" />
      <rect width="300" height="420" fill="url(#ht-spot)" />
      <path d="M0 0 H92 C70 110 78 250 52 420 H0Z" fill="url(#ht-cur)" />
      <path d="M300 0 H208 C230 110 222 250 248 420 H300Z" fill="url(#ht-cur)" />
      <g stroke="#2e050c" strokeOpacity=".5" strokeWidth="3" fill="none">
        <path d="M22 0 C14 120 20 260 8 420" /><path d="M48 0 C36 120 44 260 26 420" /><path d="M72 0 C58 120 66 260 40 420" />
        <path d="M278 0 C286 120 280 260 292 420" /><path d="M252 0 C264 120 256 260 274 420" /><path d="M228 0 C242 120 234 260 260 420" />
      </g>
      <path d="M0 0 H300 V34 C230 52 70 52 0 34Z" fill="#7a0e1f" />
      <Mask x={105} y={235} rot={-10} mood="happy" />
      <Mask x={192} y={290} rot={12} mood="sad" />
    </svg>
  )
}

export function ConferenceScene({ align = 'xMidYMax' }: { align?: string }) {
  return (
    <svg {...sp(align)}>
      <defs>
        <linearGradient id="hf-bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#06194f" /><stop offset=".6" stopColor="#1456e0" /><stop offset="1" stopColor="#0a2a78" /></linearGradient>
        <linearGradient id="hf-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#9fe4ff" stopOpacity=".8" /><stop offset="1" stopColor="#9fe4ff" stopOpacity="0" /></linearGradient>
      </defs>
      <rect width="300" height="420" fill="url(#hf-bg)" />
      <rect x="40" y="70" width="220" height="130" rx="8" fill="#0a2a78" stroke="#4fa8ff" strokeOpacity=".6" strokeWidth="2" />
      <g stroke="#6fc0ff" strokeOpacity=".5" strokeWidth="2" strokeLinecap="round" fill="none">
        <path d="M62 104 H170" /><path d="M62 128 H210" /><path d="M62 152 H140" /><path d="M200 172 l16 -22 14 12 18 -26" />
      </g>
      <path d="M80 0 L30 300 H150Z" fill="url(#hf-beam)" opacity=".8" />
      <path d="M225 0 L160 300 H280Z" fill="url(#hf-beam)" opacity=".7" />
      <g fill="#dff6ff">{[30, 85, 150, 218, 270].map((x) => <circle key={x} cx={x} cy="10" r="5" />)}</g>
      <ellipse cx="150" cy="330" rx="130" ry="26" fill="#52b6ff" opacity=".35" />
      <path d="M108 250 H192 L204 370 H96Z" fill="#101c3e" stroke="#4fa8ff" strokeOpacity=".7" strokeWidth="2" />
      <path d="M150 250 V218" stroke="#cfd8ea" strokeWidth="4" strokeLinecap="round" />
      <circle cx="150" cy="212" r="7" fill="#cfd8ea" />
      <rect x="86" y="368" width="128" height="10" rx="5" fill="#0a1233" />
    </svg>
  )
}

export function Sparkle({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 24 24" className={className} style={style} aria-hidden focusable="false">
      <path d="M12 1 L14 10 L23 12 L14 14 L12 23 L10 14 L1 12 L10 10Z" fill="none" stroke="#7b8cff" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

function MiniTicket({ className, style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg viewBox="0 0 64 44" className={className} style={style} aria-hidden focusable="false">
      <path d="M8 6h48a4 4 0 0 1 4 4v6a6 6 0 0 0 0 12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4v-6a6 6 0 0 0 0-12v-6a4 4 0 0 1 4-4Z" fill="rgba(22,60,150,.35)" stroke="#5c7dff" strokeWidth="2.2" />
      <path d="M26 22h12" stroke="#7b9bff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

const TICKET_PATH = 'M151 105H749a34 34 0 0 1 34 34v61a28 28 0 0 0 0 56v61a34 34 0 0 1-34 34H151a34 34 0 0 1-34-34v-61a28 28 0 0 0 0-56v-61a34 34 0 0 1 34-34Z'

function TicketArt() {
  const { t, rtl } = useT()
  return (
    <svg viewBox="60 40 780 450" className="h-auto w-full overflow-visible" aria-hidden focusable="false">
      <defs>
        <linearGradient id="hk-fill" x1="120" y1="80" x2="760" y2="460" gradientUnits="userSpaceOnUse"><stop stopColor="#1a4aa0" /><stop offset=".55" stopColor="#0d2a66" /><stop offset="1" stopColor="#081a43" /></linearGradient>
        <linearGradient id="hk-stroke" x1="110" y1="60" x2="790" y2="470" gradientUnits="userSpaceOnUse"><stop stopColor="#38c7ff" /><stop offset=".52" stopColor="#4b8bff" /><stop offset="1" stopColor="#b34cff" /></linearGradient>
        <linearGradient id="hk-shine" x1="180" y1="130" x2="710" y2="390" gradientUnits="userSpaceOnUse"><stop stopColor="#2abeff" stopOpacity=".25" /><stop offset="1" stopColor="#8c3dff" stopOpacity=".08" /></linearGradient>
        <filter id="hk-shadow" x="-20%" y="-30%" width="140%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="16" /><feOffset dy="18" /><feComponentTransfer><feFuncA type="linear" slope=".55" /></feComponentTransfer><feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <g transform="rotate(-14 450 260)" filter="url(#hk-shadow)">
        <path d={TICKET_PATH} fill="url(#hk-fill)" stroke="url(#hk-stroke)" strokeWidth="6" />
        <path d={TICKET_PATH} fill="url(#hk-shine)" />
        <path d="M620 120v210" stroke="#5d8eff" strokeOpacity=".7" strokeWidth="3" strokeDasharray="7 10" />
        <path d="M700 205l18 0 6-17 6 17 18 0-14 11 5 17-15-11-15 11 5-17-14-11Z" fill="#b6d8ff" transform="translate(-24 6) scale(1.2) translate(-110 -30)" />
        <text x="190" y="228" fill="#f8faff" fontFamily="Inter, Arial, sans-serif" fontSize="76" fontWeight="800" letterSpacing={rtl ? 0 : 2}>{t('TICKET')}</text>
        <text x="197" y="282" fill="#35bfff" fontFamily="Inter, Arial, sans-serif" fontSize="25" fontWeight="700" letterSpacing={rtl ? 0 : 3}>{t('YOUR EVENT AWAITS')}</text>
        <path d="M195 308h360" stroke="#4c8dff" strokeOpacity=".35" strokeWidth="2" />
        <circle cx="700" cy="168" r="5" fill="#5bd6ff" /><circle cx="700" cy="296" r="5" fill="#a66bff" />
      </g>
    </svg>
  )
}

function OrbitArt() {
  return (
    <svg viewBox="0 0 1000 520" fill="none" className="h-full w-full" aria-hidden focusable="false">
      <defs>
        <linearGradient id="ho-grad" x1="60" y1="420" x2="900" y2="70" gradientUnits="userSpaceOnUse"><stop stopColor="#35bfff" /><stop offset=".55" stopColor="#536cff" /><stop offset="1" stopColor="#a14bff" /></linearGradient>
        <filter id="ho-glow" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="7" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
      </defs>
      <path d="M85 365C190 105 630 30 890 175C1040 260 805 450 480 425C260 408 110 500 85 365Z" stroke="url(#ho-grad)" strokeWidth="6" strokeLinecap="round" filter="url(#ho-glow)" />
      <path d="M85 365C190 105 630 30 890 175" stroke="#d7f7ff" strokeOpacity=".6" strokeWidth="2" />
      <circle cx="85" cy="365" r="7" fill="#b7f5ff" /><circle cx="890" cy="175" r="7" fill="#d7b5ff" />
    </svg>
  )
}

/** Moves the layers a little with the pointer. Off for reduced motion and touch screens. */
function usePointerParallax(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || typeof window.matchMedia !== 'function') return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !window.matchMedia('(hover: hover)').matches) return
    let raf = 0
    const onMove = (e: PointerEvent) => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        el.style.setProperty('--px', String(Math.max(-1, Math.min(1, (e.clientX / window.innerWidth - 0.5) * 2))))
        el.style.setProperty('--py', String(Math.max(-1, Math.min(1, (e.clientY / window.innerHeight - 0.5) * 2))))
      })
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => { window.removeEventListener('pointermove', onMove); cancelAnimationFrame(raf) }
  }, [ref])
}

const layer = (k: number, z: number): { className: string; style: CSSProperties } => ({ className: 'hero-par absolute inset-0', style: { ['--k' as string]: k, zIndex: z } })

/** The right-hand visual cluster: four category cards behind a floating ticket on a glowing platform. */
export function HeroVisual() {
  const ref = useRef<HTMLDivElement>(null)
  usePointerParallax(ref)
  const back = layer(6, 1), cards = layer(12, 2), orbit = layer(18, 4), ticket = layer(30, 10), front = layer(40, 11)
  return (
    <div ref={ref} dir="ltr" className="relative mx-auto aspect-[1.12/1] w-full max-w-[640px]" aria-hidden>
      <div className="hero-glow hero-glow--blue hero-glow-motion left-[8%] top-[18%] h-[70%] w-[90%]" />
      <div className="hero-glow hero-glow--purple hero-glow-motion right-[-6%] top-[0%] h-[60%] w-[60%]" />

      <div {...back}>
        <MiniTicket className="absolute left-[1%] top-[5%] w-[9%] -rotate-[32deg]" />
        <MiniTicket className="absolute right-[1%] top-[12%] w-[8%] rotate-[28deg]" />
        <Sparkle className="twinkle absolute left-[44%] top-[0%] w-[5%]" />
        <Sparkle className="twinkle absolute right-[6%] top-[22%] w-[3.5%]" style={{ ['--td' as string]: '-1.5s' }} />
      </div>

      <div {...cards}>
        <div className="hero-card hero-card-motion absolute left-[3%] top-[22%] z-[2] aspect-[300/420] w-[25%] -rotate-[13deg]" style={{ ['--in' as string]: '.35s', ['--fl' as string]: '-1.2s' }}><ConcertScene /></div>
        <div className="hero-card hero-card-motion absolute left-[28%] top-[4%] z-[3] aspect-[300/420] w-[29%] -rotate-[5deg]" style={{ ['--in' as string]: '.5s' }}><StadiumScene /></div>
        <div className="hero-card hero-card-motion absolute left-[57.5%] top-[11%] z-[2] aspect-[300/420] w-[22.5%] rotate-[6deg]" style={{ ['--in' as string]: '.65s', ['--fl' as string]: '-2.4s' }}><TheaterScene /></div>
        <div className="hero-card hero-card-motion absolute left-[76%] top-[25%] z-[1] aspect-[300/420] w-[21%] rotate-[13deg]" style={{ ['--in' as string]: '.8s', ['--fl' as string]: '-3.4s' }}><ConferenceScene /></div>
      </div>

      <div {...orbit}><div className="absolute inset-x-[-3%] top-[26%] h-[52%] -rotate-[8deg] opacity-90"><OrbitArt /></div></div>

      <div {...ticket}>
        <div className="absolute bottom-[0%] left-[16%] z-[5] h-[11%] w-[72%] rounded-[50%] hero-platform-base" />
        <div className="absolute bottom-[4.5%] left-[20%] z-[6] h-[9.5%] w-[64%] rounded-[50%] hero-platform-top" />
        <div className="hero-ticket-motion absolute bottom-[9%] left-[12%] z-10 w-[80%]"><TicketArt /></div>
      </div>

      <div {...front}>
        <MiniTicket className="absolute bottom-[15%] right-[4%] w-[9%] -rotate-[30deg]" />
        <Sparkle className="twinkle absolute left-[2%] top-[58%] w-[4%]" style={{ ['--td' as string]: '-0.7s' }} />
        <Sparkle className="twinkle absolute bottom-[3%] right-[2%] w-[5%]" style={{ ['--td' as string]: '-2s' }} />
        <Sparkle className="twinkle absolute bottom-[28%] left-[14%] w-[3%]" style={{ ['--td' as string]: '-1s' }} />
      </div>
    </div>
  )
}

/** Faint crowd silhouette at the bottom-left of the hero. */
export function CrowdSilhouette({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 160" className={className} preserveAspectRatio="xMinYMax slice" aria-hidden focusable="false">
      <g fill="#050f2b" opacity=".75">
        <path d="M0 160V96c26-10 44-4 60 10 18-20 46-22 66-4 20-16 50-14 64 6 20-14 48-10 60 8 20-16 54-12 68 6 22-12 50-6 62 10 24-14 54-8 70 8 18-10 44-8 60 6 20-14 46-10 62 6 14-8 36-6 52 6 20-8 36-2 46 8V160Z" />
        {[24, 70, 128, 190, 250, 316, 380, 444, 510, 576, 640].map((x, i) => <circle key={x} cx={x} cy={88 + (i % 3) * 8} r="13" />)}
      </g>
      <g stroke="#050f2b" strokeWidth="5" strokeLinecap="round" opacity=".75">
        <path d="M50 96 L42 62" /><path d="M170 92 L180 58" /><path d="M300 100 L294 68" /><path d="M420 92 L430 60" /><path d="M560 98 L554 70" />
      </g>
      <g fill="#050f2b" opacity=".75"><circle cx="42" cy="58" r="6" /><circle cx="180" cy="54" r="6" /><circle cx="294" cy="64" r="6" /><circle cx="430" cy="56" r="6" /><circle cx="554" cy="66" r="6" /></g>
    </svg>
  )
}
