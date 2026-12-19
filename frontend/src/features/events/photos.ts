/**
 * Real photographs for the demo events, shown instead of the illustrated cover.
 * The API has no image field, so a photo is matched by the event title. Any event
 * without a match keeps the illustrated cover. Photos are from Unsplash (free licence).
 */
export interface EventPhoto {
  src: string
  /** English description; translated at render time. */
  alt: string
  /** CSS object-position so the subject stays in frame when cropped to 16:9. */
  position: string
}

const base = '/images/events/'

const PHOTOS: Record<string, EventPhoto> = {
  'symphony under the stars': { src: `${base}symphony.webp`, alt: 'Orchestra on a stage under dramatic spotlights', position: 'center 55%' },
  'neon nights music festival': { src: `${base}music-festival.webp`, alt: 'Crowd at an outdoor music festival in front of the stage', position: 'center 50%' },
  'dev summit 2027': { src: `${base}dev-summit.webp`, alt: 'Speaker presenting on stage at a technology conference', position: 'center 85%' },
  'city derby: blue vs gold': { src: `${base}football-derby.webp`, alt: 'Football match in a packed stadium at night', position: 'center 90%' },
  'hamlet at the grand theatre': { src: `${base}hamlet-theatre.webp`, alt: 'Silhouettes of three performers in front of red theatre curtains', position: 'center 50%' },
  'stand-up comedy night': { src: `${base}comedy-night.webp`, alt: 'Comedian with a microphone in front of a red curtain', position: 'center 30%' },
  'startup founders forum': { src: `${base}startup-forum.webp`, alt: 'People networking at a business event', position: 'center 45%' },
  'spring marathon and fun run': { src: `${base}spring-marathon.webp`, alt: 'Runners in a marathon race on a city street', position: 'center 60%' },
}

export function eventPhoto(title: string): EventPhoto | undefined {
  return PHOTOS[title.trim().toLowerCase()]
}
