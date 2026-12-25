const DAY_MS = 86_400_000
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const utc = (date: string): number => {
  const [y, m, d] = date.slice(0, 10).split('-').map(Number)
  return Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}

export const datePart = (s: string): string => s.slice(0, 10)
export const hourOf = (s: string): number => Number(s.slice(11, 13)) + Number(s.slice(14, 16)) / 60
export const weekdayOf = (s: string): number => new Date(utc(s)).getUTCDay()
export const daysBetween = (a: string, b: string): number => Math.round((utc(b) - utc(a)) / DAY_MS)

export function addDays(date: string, n: number): string {
  return new Date(utc(date) + n * DAY_MS).toISOString().slice(0, 10)
}

export function mondayOf(date: string): string {
  const wd = weekdayOf(date)
  return addDays(datePart(date), wd === 0 ? -6 : 1 - wd)
}

export function makeStart(date: string, hour: number): string {
  const h = Math.floor(hour)
  const m = Math.round((hour - h) * 60)
  return `${datePart(date)}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
}

export function addMinutes(s: string, minutes: number): string {
  const total = Math.round(hourOf(s) * 60) + minutes
  const shift = Math.floor(total / 1440)
  const rest = ((total % 1440) + 1440) % 1440
  return makeStart(addDays(datePart(s), shift), rest / 60)
}

export function fmtTime(s: string): string {
  const h = Math.floor(hourOf(s))
  const m = s.slice(14, 16)
  const suffix = h >= 12 ? 'PM' : 'AM'
  return `${h % 12 === 0 ? 12 : h % 12}:${m} ${suffix}`
}

export function fmtDay(s: string): string {
  const d = new Date(utc(s))
  return `${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

export const dayName = (wd: number): string => DAY_NAMES[wd] ?? '?'
