import { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useNow } from '../context/TimeContext'
import { usesWeekendSchedule } from '../utils/holidays'
import { loadScheduleRaw } from '../utils/schedule/loadSchedule'
import { processScheduleForFull } from '../utils/schedule/processSchedule'
import { formatTime, getCurrentTimeInMinutes } from '../utils/schedule/formatTime'
import { Alert, BackLink, Chip, EmptyState } from './ui'
import { copy } from '../config/copy'

const HEADER_HIDE_AFTER = 50
const HEADER_DELTA = 12
const HEADER_BOTTOM_GUARD = 50

const FullSchedule = ({ routeNumber = '533', onBack }) => {
  const [rawData, setRawData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [headerVisible, setHeaderVisible] = useState(true)
  const [searchParams] = useSearchParams()
  const lastScrollTopRef = useRef(0)
  const headerVisibleRef = useRef(true)
  const scrollContainerRef = useRef(null)
  const focusCellRef = useRef(null)
  const hasScrolledToFocusRef = useRef(false)
  const now = useNow()

  const focusDir = searchParams.get('dir')
  const focusTimeParam = searchParams.get('t')
  const focusTime = focusTimeParam !== null && focusTimeParam !== ''
    ? Number(focusTimeParam)
    : null

  const isWeekend = usesWeekendSchedule(now, routeNumber)
  const [activeTab, setActiveTab] = useState(isWeekend ? 'weekend' : 'weekday')

  useEffect(() => {
    setActiveTab(isWeekend ? 'weekend' : 'weekday')
  }, [isWeekend])

  useEffect(() => {
    hasScrolledToFocusRef.current = false
  }, [routeNumber, focusDir, focusTime])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      setError(null)

      try {
        const data = await loadScheduleRaw(routeNumber)
        if (cancelled) return

        setRawData(data)
        setLoading(false)
      } catch {
        if (cancelled) return
        setRawData(null)
        setError(copy.errors.scheduleFile)
        setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [routeNumber])

  const scheduleData = useMemo(() => {
    if (!rawData) return null
    return processScheduleForFull(rawData, {
      routeId: routeNumber,
      date: now,
    })
  }, [rawData, routeNumber, now])

  useEffect(() => {
    if (!scheduleData) return

    const scrollContainer = scrollContainerRef.current
    if (!scrollContainer) return

    const setVisible = (visible) => {
      if (headerVisibleRef.current === visible) return
      headerVisibleRef.current = visible
      setHeaderVisible(visible)
    }

    const handleScroll = () => {
      const currentScrollTop = scrollContainer.scrollTop
      const lastScrollTop = lastScrollTopRef.current
      const delta = currentScrollTop - lastScrollTop
      const scrollHeight = scrollContainer.scrollHeight
      const clientHeight = scrollContainer.clientHeight

      if (currentScrollTop <= 0) {
        setVisible(true)
        lastScrollTopRef.current = 0
        return
      }

      const distanceFromBottom = scrollHeight - currentScrollTop - clientHeight
      if (distanceFromBottom < HEADER_BOTTOM_GUARD) {
        lastScrollTopRef.current = currentScrollTop
        return
      }

      if (delta > HEADER_DELTA && currentScrollTop > HEADER_HIDE_AFTER) {
        setVisible(false)
      } else if (delta < -HEADER_DELTA) {
        setVisible(true)
      }

      lastScrollTopRef.current = currentScrollTop
    }

    scrollContainer.addEventListener('scroll', handleScroll, { passive: true })
    return () => scrollContainer.removeEventListener('scroll', handleScroll)
  }, [scheduleData])

  const activeColumns = useMemo(() => {
    if (!scheduleData) return []

    if (!scheduleData.hasPeriodInfo) {
      return scheduleData.columns
    }

    const targetPeriod = activeTab === 'weekday' ? copy.period.weekday : copy.period.weekend
    return scheduleData.columns.filter((col) => col.period === targetPeriod)
  }, [scheduleData, activeTab])

  const currentTime = getCurrentTimeInMinutes(now)

  const nearestTimeIdxByCol = useMemo(() => {
    return activeColumns.map((col) => {
      const nextIdx = col.times.findIndex((t) => t >= currentTime)
      return nextIdx === -1 ? 0 : nextIdx
    })
  }, [activeColumns, currentTime])

  const focusedSlot = useMemo(() => {
    if (!focusDir || focusTime === null || Number.isNaN(focusTime)) return null

    const colIdx = activeColumns.findIndex((col) => col.name === focusDir)
    if (colIdx === -1) return null

    const timeIdx = activeColumns[colIdx].times.findIndex((time) => time === focusTime)
    if (timeIdx === -1) return null

    return { colIdx, timeIdx }
  }, [activeColumns, focusDir, focusTime])

  useEffect(() => {
    if (!focusedSlot || loading || hasScrolledToFocusRef.current) return

    let cancelled = false

    const tryScroll = () => {
      const el = focusCellRef.current
      const container = scrollContainerRef.current
      if (!el || !container) return false

      const elRect = el.getBoundingClientRect()
      const containerRect = container.getBoundingClientRect()
      const offset = elRect.top - containerRect.top + container.scrollTop
      container.scrollTo({
        top: Math.max(0, offset - container.clientHeight / 3),
        behavior: 'smooth',
      })
      hasScrolledToFocusRef.current = true
      return true
    }

    const frame = requestAnimationFrame(() => {
      if (cancelled) return
      if (tryScroll()) return
      requestAnimationFrame(() => {
        if (!cancelled) tryScroll()
      })
    })

    return () => {
      cancelled = true
      cancelAnimationFrame(frame)
    }
  }, [focusedSlot, loading, activeColumns])

  if (loading) {
    return (
      <div className="h-[100dvh] bg-surface-muted flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-ink/70">
          <span className="loading loading-spinner loading-lg text-ink" />
          <p className="text-sm font-normal">{copy.fullSchedule.loading}</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="h-[100dvh] bg-surface-muted flex items-center justify-center">
        <Alert>{error}</Alert>
      </div>
    )
  }

  if (!scheduleData || scheduleData.columns.length === 0) {
    return (
      <div className="h-[100dvh] bg-surface-muted flex items-center justify-center">
        <EmptyState>{copy.fullSchedule.empty}</EmptyState>
      </div>
    )
  }

  const sourceUrl =
    copy.fullSchedule.sourceUrlByRoute[routeNumber] ?? copy.fullSchedule.sourceUrl

  return (
    <div className="h-[100dvh] bg-surface-muted flex flex-col relative overflow-hidden">
      <div
        className={`absolute top-0 left-0 right-0 z-30 bg-surface-muted px-4 pt-6 pb-4 transition-transform duration-200 ease-out will-change-transform ${
          headerVisible ? 'translate-y-0' : '-translate-y-full'
        }`}
      >
        <div className="max-w-7xl mx-auto flex items-center">
          <BackLink onClick={onBack} />
          <h1 className="text-xl font-normal text-ink flex-1 text-center">
            {copy.fullSchedule.title(routeNumber)}
          </h1>
          <div className="w-16" />
        </div>
      </div>

      {/*
        Dual transform: pt stays put (no layout jump). On hide, shell grows by header
        height (extends into overflow:hidden — invisible) and translates up in lockstep
        with the header, freeing the same space as the old pt-20 ↔ pt-0 toggle.
      */}
      <div className="flex-1 min-h-0 overflow-hidden">
        <div
          className={`max-w-7xl mx-auto pt-20 transition-transform duration-200 ease-out will-change-transform ${
            headerVisible
              ? 'h-full translate-y-0'
              : 'h-[calc(100%+5rem)] -translate-y-20'
          }`}
        >
          <div ref={scrollContainerRef} className="h-full overflow-y-auto pb-4 px-4">
            <div className="sticky top-0 bg-surface-muted z-20">
              {scheduleData?.hasPeriodInfo && (
                <div className="flex gap-2 mb-4 pt-1">
                  <Chip
                    variant="ghost"
                    className="flex-1"
                    active={activeTab === 'weekday'}
                    onClick={() => setActiveTab('weekday')}
                  >
                    {copy.period.weekday}
                  </Chip>
                  <Chip
                    variant="ghost"
                    className="flex-1"
                    active={activeTab === 'weekend'}
                    onClick={() => setActiveTab('weekend')}
                  >
                    {copy.period.weekend}
                  </Chip>
                </div>
              )}

              <div className="flex">
                {activeColumns.map((col, idx) => (
                  <div
                    key={idx}
                    className="flex-1 text-left px-3 py-3 text-sm font-normal text-ink/70 border-b border-ink/20"
                  >
                    {col.name}
                  </div>
                ))}
              </div>
            </div>

            <div className="flex">
              {activeColumns.map((col, colIdx) => (
                <div key={colIdx} className="flex-1">
                  {col.times.map((time, timeIdx) => {
                    const isFocused =
                      focusedSlot?.colIdx === colIdx && focusedSlot?.timeIdx === timeIdx
                    const isNearestUpcoming =
                      !focusedSlot && nearestTimeIdxByCol[colIdx] === timeIdx
                    const isHighlighted = isFocused || isNearestUpcoming

                    return (
                      <div
                        key={timeIdx}
                        ref={isFocused ? focusCellRef : undefined}
                        className={`px-3 py-3 text-sm border-b border-ink/10 ${
                          isHighlighted ? 'bg-highlight text-accent-ink font-semibold' : 'text-ink'
                        }`}
                      >
                        {formatTime(time)}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>

            <div className="mt-8 pb-8 flex justify-center">
              <div className="flex flex-col items-center gap-2">
                <p className="text-xs text-ink/70">{copy.fullSchedule.sourceLabel}</p>
                <a
                  href={sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-ink/70 hover:text-ink transition-colors"
                >
                  {sourceUrl}
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default FullSchedule
