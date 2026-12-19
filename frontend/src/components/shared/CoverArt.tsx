import { useState } from 'react'
import type { EventSummary } from '@/types/api'
import { eventPhoto } from '@/features/events/photos'
import { useT } from '@/i18n'
import { ConcertScene, ConferenceScene, StadiumScene, TheaterScene, Sparkle } from '@/features/home/HeroArt'

type Kind = 'concert' | 'stadium' | 'theater' | 'conference'
const KINDS: Kind[] = ['concert', 'stadium', 'theater', 'conference']

/** Picks an illustration from the event's own words, falling back to a stable choice by id. */
export function coverKind(e: Pick<EventSummary, 'id' | 'title' | 'description'>): Kind {
  const t = `${e.title} ${e.description}`.toLowerCase()
  if (/(conference|summit|expo|workshop|tech|meetup|forum|keynote)/.test(t)) return 'conference'
  if (/(theat|play|drama|opera|ballet|comedy|stand-?up|musical)/.test(t)) return 'theater'
  if (/(match|game|cup|final|league|stadium|derby|marathon|race)/.test(t)) return 'stadium'
  if (/(concert|live|festival|band|dj|tour|music|night)/.test(t)) return 'concert'
  return KINDS[Math.abs(e.id) % KINDS.length]
}

const HUES = [0, -22, 28, 52]
/** Which horizontal band (percent of the portrait scene) is the most recognisable when cropped to a wide cover. */
const FOCUS: Record<Kind, number> = { concert: 60, stadium: 72, theater: 46, conference: 38 }

/** Decorative event cover. Original vector art, hidden from assistive tech. */
export function CoverArt({ event, className = '' }: { event: Pick<EventSummary, 'id' | 'title' | 'description'>; className?: string }) {
  const { t } = useT()
  const [photoFailed, setPhotoFailed] = useState(false)
  const photo = eventPhoto(event.title)
  if (photo && !photoFailed) {
    return (
      <div className={`cover-art cover-photo relative aspect-video overflow-hidden bg-[#061638] ${className}`} data-kind="photo">
        <img
          src={photo.src}
          alt={t(photo.alt)}
          loading="lazy"
          decoding="async"
          onError={() => setPhotoFailed(true)}
          className="absolute inset-0 size-full object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          style={{ objectPosition: photo.position }}
        />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(6,22,56,.55),transparent_45%)]" />
      </div>
    )
  }
  const kind = coverKind(event)
  const hue = HUES[Math.abs(event.id) % HUES.length]
  const Scene = { concert: ConcertScene, stadium: StadiumScene, theater: TheaterScene, conference: ConferenceScene }[kind]
  return (
    <div className={`cover-art relative aspect-video overflow-hidden bg-[#061638] ${className}`} aria-hidden data-kind={kind}>
      <div className="cover-scene absolute inset-0" style={{ filter: `hue-rotate(${hue}deg) saturate(1.1)` }}>
        <div className="absolute left-0 top-1/2 aspect-[300/420] w-full" style={{ transform: `translateY(-${FOCUS[kind]}%)` }}><Scene /></div>
      </div>
      <div className="absolute inset-0 bg-[linear-gradient(to_top,rgba(6,22,56,.7),transparent_42%)]" />
      <div className="cover-sheen absolute inset-0" />
      <Sparkle className="twinkle absolute right-[10%] top-[14%] w-5" style={{ ['--td' as string]: '0s' }} />
      <Sparkle className="twinkle absolute left-[12%] top-[30%] w-3" style={{ ['--td' as string]: '-1.2s' }} />
    </div>
  )
}
