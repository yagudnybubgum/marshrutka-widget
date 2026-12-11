/**
 * Timetables that take effect on a future date.
 * Each entry points at public/schedule-<file>.xlsx (converted to schedules/<file>.json).
 * Before the first `from` date the plain public/schedule-<routeId>.xlsx is used.
 */
export const scheduleVersions = {
  '605': [{ from: '2026-12-14', file: '605.2026-12-14' }],
}
