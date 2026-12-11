import { getBasePath } from './getBasePath.js'
import { copy } from '../../config/copy.js'
import { resolveScheduleFile } from './resolveScheduleFile.js'

const cache = new Map()
const inflight = new Map()

export function clearScheduleCache() {
  cache.clear()
}

export function peekScheduleRaw(routeId) {
  return cache.get(resolveScheduleFile(routeId)) ?? null
}

export async function loadScheduleRaw(routeId) {
  const file = resolveScheduleFile(routeId)

  if (cache.has(file)) {
    return cache.get(file)
  }

  if (inflight.has(file)) {
    return inflight.get(file)
  }

  const promise = (async () => {
    const basePath = getBasePath()
    const filePath = `${basePath}schedules/${file}.json`.replace(/\/\//g, '/')

    const response = await fetch(filePath)
    if (!response.ok) {
      throw new Error(copy.errors.scheduleFileNotFound(response.status))
    }

    const data = await response.json()
    cache.set(file, data)
    return data
  })()

  inflight.set(file, promise)

  try {
    return await promise
  } finally {
    inflight.delete(file)
  }
}

export async function loadSchedulesRaw(routeIds) {
  return Promise.all(
    routeIds.map(async (routeId) => {
      try {
        const data = await loadScheduleRaw(routeId)
        return { routeId, data }
      } catch {
        return { routeId, data: null }
      }
    }),
  )
}
