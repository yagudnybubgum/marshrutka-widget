import { scheduleVersions } from '../../data/scheduleVersions.js'

const toDateKey = (date) => {
  const d = new Date(date)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** Name of the schedules/<name>.json file in effect for the route on the given date. */
export function resolveScheduleFile(routeId, date = new Date()) {
  const key = toDateKey(date)
  const active = (scheduleVersions[routeId] || [])
    .filter((v) => v.from <= key)
    .sort((a, b) => (a.from < b.from ? 1 : -1))[0]
  return active ? active.file : routeId
}
