import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowRight, ChevronLeft, ChevronRight, Hash } from 'lucide-react'
import AppShell from '../components/layout/AppShell'
import Badge from '../components/ui/Badge'
import WordFormatToolbar from '../components/word/WordFormatToolbar'
import apiClient from '../api/client'
import { fromBanglaNumeral, toBanglaNumeral } from '../utils/numerals'
import { arabicWordStyle } from '../utils/wordFormat'

const TARGET_WORDS_PER_PAGE = 130

const GLOSS_FONT_SIZE = 13
const TRANSLATION_FONT_SIZE = 15.333

const STATUS_BADGE = {
  final: { variant: 'success', label: 'Final' },
  draft: { variant: 'warning', label: 'Draft' },
}

function paginateAyahs(ayahs, targetWords) {
  const pages = []
  let current = []
  let currentWords = 0

  for (const ayah of ayahs) {
    const wordCount = ayah.word_occurrences.length
    if (current.length > 0 && currentWords + wordCount > targetWords) {
      pages.push(current)
      current = []
      currentWords = 0
    }
    current.push(ayah)
    currentWords += wordCount
  }
  if (current.length > 0) pages.push(current)

  return pages
}

function AyahNumberBadge({ number }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9.333px] bg-brand-dark text-[15.333px] font-semibold text-white">
      {toBanglaNumeral(number)}
    </span>
  )
}

function AyahJumpForm({ totalAyah, onJump }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState('')

  function handleSubmit(event) {
    event.preventDefault()
    const number = parseInt(fromBanglaNumeral(value.trim()), 10)
    if (!number || number < 1 || number > totalAyah) {
      setError(`১ থেকে ${toBanglaNumeral(totalAyah)} এর মধ্যে লিখুন`)
      return
    }
    setError('')
    onJump(number)
  }

  return (
    <form onSubmit={handleSubmit} className="relative">
      <div
        className={`flex h-10 items-center overflow-hidden rounded-[9.333px] border bg-white transition-colors focus-within:ring-1 ${
          error
            ? 'border-red-500 focus-within:ring-red-500'
            : 'border-border-subtle focus-within:border-brand-dark focus-within:ring-brand-dark'
        }`}
      >
        <Hash className="ml-3 h-4 w-4 shrink-0 text-muted-2" />
        <input
          type="text"
          inputMode="numeric"
          value={value}
          onChange={(event) => {
            setValue(event.target.value)
            setError('')
          }}
          placeholder={`আয়াত নং (১–${toBanglaNumeral(totalAyah)})`}
          aria-label="আয়াত নম্বর"
          className="h-full w-40 bg-transparent px-2 text-[14.667px] text-heading placeholder:text-muted-2 focus:outline-none"
        />
        <button
          type="submit"
          className="flex h-full items-center gap-1 border-l border-border-subtle bg-brand-dark px-3.5 text-[14.667px] font-medium text-white transition-opacity hover:opacity-90"
        >
          যান
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
      {error && (
        <span className="absolute left-0 top-full z-10 mt-1.5 whitespace-nowrap rounded-md bg-red-50 px-2.5 py-1 text-[12.667px] text-red-600 shadow-sm ring-1 ring-red-200">
          {error}
        </span>
      )}
    </form>
  )
}

// The whole card opens the ayah's workspace on a plain click (handled by
// the page's mouseup handler, which also tells clicks from drag-selections).
function AyahCard({ ayah, highlighted, selectedIds, onOpen }) {
  const badge = STATUS_BADGE[ayah.status]

  return (
    <div
      id={`ayah-card-${ayah.ayah_number}`}
      data-ayah-number={ayah.ayah_number}
      role="link"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter') onOpen(ayah.ayah_number)
      }}
      className={`cursor-pointer scroll-mt-20 rounded-2xl border bg-white p-8 transition-colors hover:border-brand-dark/30 ${
        highlighted ? 'border-gold ring-2 ring-gold' : 'border-header-line'
      }`}
    >
      <div className="flex items-center gap-3">
        <AyahNumberBadge number={ayah.ayah_number} />
        <Badge variant={badge.variant}>{badge.label}</Badge>
      </div>

      <div dir="rtl" className="mt-6 flex flex-wrap items-end gap-x-8 gap-y-5">
        {ayah.word_occurrences.map((occurrence) => (
          <div key={occurrence.id} className="flex flex-col items-center gap-1.5">
            <span
              data-occ-id={occurrence.id}
              className={`rounded-[3px] px-1 font-arabic text-heading ${
                selectedIds.has(occurrence.id)
                  ? 'outline-2 outline-offset-2 outline-[#2B7CD3]'
                  : 'hover:outline-1 hover:outline-offset-2 hover:outline-[#2B7CD3]/40'
              }`}
              style={arabicWordStyle(occurrence)}
            >
              {occurrence.raw_text}
            </span>
            <span className="text-muted-2" style={{ fontSize: `${GLOSS_FONT_SIZE}px` }}>
              {occurrence.meaning_text || '—'}
            </span>
          </div>
        ))}
      </div>

      {ayah.translation_text && (
        <p
          className="mt-7 break-words leading-relaxed text-heading"
          style={{ fontSize: `${TRANSLATION_FONT_SIZE}px` }}
        >
          <span className="font-semibold text-link">অনুবাদ: </span>
          {ayah.translation_text}
        </p>
      )}
    </div>
  )
}

export default function SurahAyahPage() {
  const { surahNumber } = useParams()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const [surah, setSurah] = useState(null)
  const [ayahs, setAyahs] = useState([])
  const [loading, setLoading] = useState(true)
  const navigate = useNavigate()
  const [selectedIds, setSelectedIds] = useState(() => new Set())
  const [saveStatus, setSaveStatus] = useState('idle')
  const [highlightedAyah, setHighlightedAyah] = useState(null)
  const topRef = useRef(null)

  const pageIndex = Math.max(0, (parseInt(searchParams.get('page'), 10) || 1) - 1)

  useEffect(() => {
    setLoading(true)
    Promise.all([
      apiClient.get(`/surahs/${surahNumber}/`),
      apiClient.get(`/surahs/${surahNumber}/ayahs/`),
    ])
      .then(([surahRes, ayahsRes]) => {
        setSurah(surahRes.data)
        setAyahs(ayahsRes.data)
      })
      .finally(() => setLoading(false))
  }, [surahNumber])

  const pages = useMemo(() => paginateAyahs(ayahs, TARGET_WORDS_PER_PAGE), [ayahs])
  const currentAyahs = pages[pageIndex] || []
  const totalPages = pages.length

  const occurrenceById = useMemo(() => {
    const map = new Map()
    for (const ayah of ayahs) for (const o of ayah.word_occurrences) map.set(o.id, o)
    return map
  }, [ayahs])

  const selectedOccurrences = useMemo(
    () => [...selectedIds].map((id) => occurrenceById.get(id)).filter(Boolean),
    [selectedIds, occurrenceById],
  )

  const patchOccurrences = useCallback((changesById) => {
    setAyahs((prev) =>
      prev.map((ayah) =>
        ayah.word_occurrences.some((o) => changesById.has(o.id))
          ? {
              ...ayah,
              word_occurrences: ayah.word_occurrences.map((o) =>
                changesById.has(o.id) ? { ...o, ...changesById.get(o.id) } : o,
              ),
            }
          : ayah,
      ),
    )
  }, [])

  // Optimistic: show the formatting at once, save in the background, and
  // roll the words back if the save fails. No ActivityLog — formatting is
  // presentational, not content.
  async function applyFormat(updater) {
    if (selectedOccurrences.length === 0) return
    const updates = selectedOccurrences.map((o) => ({ id: o.id, ...updater(o) }))
    const previous = new Map(
      selectedOccurrences.map((o) => [
        o.id,
        {
          font_size: o.font_size,
          is_bold: o.is_bold,
          is_underlined: o.is_underlined,
          highlight_color: o.highlight_color,
        },
      ]),
    )
    patchOccurrences(new Map(updates.map(({ id, ...fields }) => [id, fields])))
    setSaveStatus('saving')
    try {
      await apiClient.patch('/word-occurrences/format/', { updates })
      setSaveStatus('saved')
    } catch {
      patchOccurrences(previous)
      setSaveStatus('error')
    }
  }

  useEffect(() => {
    if (saveStatus !== 'saved') return
    const timer = setTimeout(() => setSaveStatus('idle'), 2000)
    return () => clearTimeout(timer)
  }, [saveStatus])

  // Word selection, MS Word-style: click an Arabic word to select it,
  // Ctrl/Cmd+click to add/remove more, or drag across words. Only Arabic
  // words can be selected for formatting — clicking or dragging over any
  // other text (meanings, translation, empty space) selects no word. The
  // browser's own text selection is left alone so text can still be copied.
  const mouseDownAt = useRef(null)

  function handleContentMouseDown(event) {
    mouseDownAt.current = { x: event.clientX, y: event.clientY }
  }

  function openWorkspace(ayahNumber, focusOccurrenceId) {
    navigate(`/surahs/${surahNumber}/ayahs/${ayahNumber}`, {
      state: { fromPage: pageIndex + 1, scrollToAyah: ayahNumber, focusOccurrenceId },
    })
  }

  // Mouse handling on the ayah cards:
  //  - plain click anywhere on a card -> open that ayah's workspace; if the
  //    click was on an Arabic word, the workspace brings that word into view
  //    and shows it selected
  //  - drag (text selection) -> never navigates; selects the Arabic words the
  //    drag covers for formatting (other text can't be formatted). The
  //    browser's own selection is kept so text can still be copied.
  //  - Ctrl/Cmd+click on a word -> add/remove it from the formatting
  //    selection, without navigating
  function handleContentMouseUp(event) {
    if (event.button !== 0) return
    if (event.target.closest('a, button, input, select')) return
    const additive = event.ctrlKey || event.metaKey
    const wordNode = event.target.closest('[data-occ-id]')
    // Distance moved, not the native selection, decides drag vs click:
    // clicking inside an existing selection doesn't collapse it until after
    // mouseup, so a click could otherwise look like a selection.
    const start = mouseDownAt.current
    const dragged = start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > 4

    if (dragged) {
      const nativeSelection = window.getSelection()
      const range =
        nativeSelection && !nativeSelection.isCollapsed && nativeSelection.rangeCount > 0
          ? nativeSelection.getRangeAt(0)
          : null
      const ids = range
        ? [...event.currentTarget.querySelectorAll('[data-occ-id]')]
            .filter((node) => range.intersectsNode(node))
            .map((node) => Number(node.dataset.occId))
        : []
      setSelectedIds((prev) => (additive ? new Set([...prev, ...ids]) : new Set(ids)))
      return
    }

    if (additive) {
      if (!wordNode) return
      const id = Number(wordNode.dataset.occId)
      setSelectedIds((prev) => {
        const next = new Set(prev)
        if (next.has(id)) next.delete(id)
        else next.add(id)
        return next
      })
      return
    }

    const card = event.target.closest('[data-ayah-number]')
    if (!card) {
      setSelectedIds(new Set())
      return
    }
    openWorkspace(
      Number(card.dataset.ayahNumber),
      wordNode ? Number(wordNode.dataset.occId) : undefined,
    )
  }

  useEffect(() => {
    function handleEscape(event) {
      if (event.key === 'Escape') setSelectedIds(new Set())
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [])

  // Selection never carries across pages or surahs.
  useEffect(() => {
    setSelectedIds(new Set())
  }, [pageIndex, surahNumber])

  function goToPage(index) {
    setSearchParams({ page: String(index + 1) })
    topRef.current?.scrollIntoView({ block: 'start' })
  }

  function jumpToAyah(ayahNumber) {
    const index = pages.findIndex((page) => page.some((a) => a.ayah_number === ayahNumber))
    if (index === -1) return
    setSearchParams({ page: String(index + 1) }, { state: { scrollToAyah: ayahNumber } })
    setHighlightedAyah(ayahNumber)
  }

  useEffect(() => {
    if (highlightedAyah === null) return
    const timer = setTimeout(() => setHighlightedAyah(null), 2500)
    return () => clearTimeout(timer)
  }, [highlightedAyah])

  useEffect(() => {
    const targetAyah = location.state?.scrollToAyah
    if (!targetAyah || loading || currentAyahs.length === 0) return
    document.getElementById(`ayah-card-${targetAyah}`)?.scrollIntoView({ block: 'center' })
  }, [loading, currentAyahs.length, location.state])

  return (
    <AppShell
      title={
        <span className="inline-flex items-center gap-2">
          <Link to="/surahs" className="text-muted-2 hover:text-heading">
            সূরার তালিকা
          </Link>
          {surah && (
            <>
              <span className="text-muted-2">›</span>
              <span className="text-heading">
                {toBanglaNumeral(surah.number)} · {surah.name_bangla}
              </span>
            </>
          )}
        </span>
      }
      actions={
        surah && ayahs.length > 0 && (
          <AyahJumpForm totalAyah={surah.total_ayah} onJump={jumpToAyah} />
        )
      }
    >
      <div ref={topRef} />
      {!loading && currentAyahs.length > 0 && (
        <WordFormatToolbar selected={selectedOccurrences} onApply={applyFormat} saveStatus={saveStatus} />
      )}
      <div className="p-8" onMouseDown={handleContentMouseDown} onMouseUp={handleContentMouseUp}>
        {loading ? (
          <p className="text-muted">লোড হচ্ছে...</p>
        ) : currentAyahs.length === 0 ? (
          <p className="text-muted">কোনো আয়াত পাওয়া যায়নি।</p>
        ) : (
          <>
            <div className="flex flex-col gap-6">
              {currentAyahs.map((ayah) => (
                <AyahCard
                  key={ayah.id}
                  ayah={ayah}
                  highlighted={highlightedAyah === ayah.ayah_number}
                  selectedIds={selectedIds}
                  onOpen={(ayahNumber) => openWorkspace(ayahNumber)}
                />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-8 flex flex-col items-center gap-3">
                <p className="text-[14.667px] text-muted-2">
                  পৃষ্ঠা {toBanglaNumeral(pageIndex + 1)} / {toBanglaNumeral(totalPages)}
                </p>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => goToPage(pageIndex - 1)}
                    disabled={pageIndex <= 0}
                    className="flex items-center gap-1.5 rounded-full bg-brand-dark px-6 py-3 text-[15.333px] font-medium text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    পূর্ববর্তী পৃষ্ঠা
                  </button>
                  <button
                    type="button"
                    onClick={() => goToPage(pageIndex + 1)}
                    disabled={pageIndex >= totalPages - 1}
                    className="flex items-center gap-1.5 rounded-full bg-brand-dark px-6 py-3 text-[15.333px] font-medium text-white transition-opacity disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    পরবর্তী পৃষ্ঠা
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  )
}
