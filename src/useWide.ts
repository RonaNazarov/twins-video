import { useEffect, useState } from 'react'

/** האם המסך רחב לפחות כמו minWidth (למשל '64rem'). מתעדכן כשמשנים את גודל החלון */
export function useWide(minWidth: string) {
  const query = `(min-width: ${minWidth})`
  const [wide, setWide] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const media = window.matchMedia(query)
    const update = () => setWide(media.matches)
    update()
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [query])
  return wide
}
