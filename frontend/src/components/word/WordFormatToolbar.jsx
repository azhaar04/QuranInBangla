import { useEffect, useRef, useState } from 'react'
import { AArrowDown, AArrowUp, Bold, ChevronDown, Highlighter, RemoveFormatting, Underline } from 'lucide-react'
import {
  CLEARED_FORMAT,
  DEFAULT_FONT_SIZE,
  FONT_SIZES,
  HIGHLIGHT_COLORS,
  effectiveFontSize,
  growFontSize,
  shrinkFontSize,
} from '../../utils/wordFormat'
import { toBanglaNumeral } from '../../utils/numerals'

const SAVE_STATUS_TEXT = {
  saving: { text: 'সেভ হচ্ছে...', className: 'text-muted-2' },
  saved: { text: 'সেভ হয়েছে', className: 'text-brand-dark' },
  error: { text: 'সেভ করা যায়নি — আবার চেষ্টা করুন', className: 'text-red-600' },
}

function ToolButton({ label, shortcut, active = false, disabled, onClick, children, className = '' }) {
  return (
    <button
      type="button"
      title={shortcut ? `${label} (${shortcut})` : label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // Keep focus (and the word selection) where it is while clicking.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={`flex h-9 min-w-9 items-center justify-center rounded-md px-2 text-heading transition-colors disabled:cursor-not-allowed disabled:opacity-35 ${
        active ? 'bg-brand-dark/12 ring-1 ring-brand-dark/30' : 'hover:bg-page'
      } ${className}`}
    >
      {children}
    </button>
  )
}

function Divider() {
  return <span className="mx-1.5 h-7 w-px bg-border-subtle" aria-hidden="true" />
}

function HighlightPicker({ disabled, lastColor, onPick }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    function close(event) {
      if (event.type === 'keydown' && event.key !== 'Escape') return
      if (event.type === 'mousedown' && ref.current?.contains(event.target)) return
      setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  useEffect(() => {
    if (disabled) setOpen(false)
  }, [disabled])

  return (
    <div ref={ref} className="relative flex items-center">
      <ToolButton
        label="হাইলাইট"
        disabled={disabled}
        onClick={() => onPick(lastColor)}
        className="rounded-r-none pr-1"
      >
        <span className="flex flex-col items-center">
          <Highlighter className="h-[18px] w-[18px]" />
          <span className="mt-0.5 h-[4px] w-5 rounded-sm" style={{ backgroundColor: `#${lastColor}` }} />
        </span>
      </ToolButton>
      <ToolButton
        label="হাইলাইটের রং বেছে নিন"
        disabled={disabled}
        active={open}
        onClick={() => setOpen((v) => !v)}
        className="min-w-0 rounded-l-none px-1"
      >
        <ChevronDown className="h-3.5 w-3.5" />
      </ToolButton>

      {open && (
        <div className="absolute left-0 top-full z-30 mt-1.5 w-[188px] rounded-lg border border-border-subtle bg-white p-2.5 shadow-lg">
          <div className="grid grid-cols-4 gap-1.5">
            {HIGHLIGHT_COLORS.map((color) => (
              <button
                key={color.value}
                type="button"
                title={color.label}
                aria-label={color.label}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onPick(color.value)
                  setOpen(false)
                }}
                className={`h-8 w-full rounded border transition-transform hover:scale-110 ${
                  color.value === lastColor ? 'border-heading ring-1 ring-heading' : 'border-black/15'
                }`}
                style={{ backgroundColor: `#${color.value}` }}
              />
            ))}
          </div>
          <button
            type="button"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => {
              onPick('')
              setOpen(false)
            }}
            className="mt-2 w-full rounded-md border border-border-subtle py-1.5 text-[13.333px] text-heading hover:bg-page"
          >
            কোনো রং নয়
          </button>
        </div>
      )}
    </div>
  )
}

/**
 * Word-style formatting ribbon for the selected Arabic word occurrences.
 * `onApply(updater)` is called with a function mapping each selected
 * occurrence to the fields to change on it (so e.g. Grow Font moves mixed
 * sizes independently, like MS Word).
 */
export default function WordFormatToolbar({ selected, onApply, saveStatus }) {
  const [lastHighlight, setLastHighlight] = useState('FFFF00')
  const disabled = selected.length === 0

  const sizes = new Set(selected.map(effectiveFontSize))
  const commonSize = sizes.size === 1 ? [...sizes][0] : ''
  const allBold = !disabled && selected.every((o) => o.is_bold)
  const allUnderlined = !disabled && selected.every((o) => o.is_underlined)

  const actions = {
    grow: () => onApply((o) => ({ font_size: growFontSize(effectiveFontSize(o)) })),
    shrink: () => onApply((o) => ({ font_size: shrinkFontSize(effectiveFontSize(o)) })),
    bold: () => onApply(() => ({ is_bold: !allBold })),
    underline: () => onApply(() => ({ is_underlined: !allUnderlined })),
  }

  // MS Word shortcuts, only while words are selected and not typing in a field.
  useEffect(() => {
    if (disabled) return
    function handleKey(event) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      if (event.target.closest?.('input, textarea, select, [contenteditable="true"]')) return
      const key = event.key.toLowerCase()
      const action =
        (key === 'b' && !event.shiftKey && 'bold') ||
        (key === 'u' && !event.shiftKey && 'underline') ||
        (event.shiftKey && (key === '>' || key === '.') && 'grow') ||
        (event.shiftKey && (key === '<' || key === ',') && 'shrink')
      if (!action) return
      event.preventDefault()
      actions[action]()
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  })

  function pickHighlight(color) {
    if (color) setLastHighlight(color)
    onApply(() => ({ highlight_color: color }))
  }

  const status = SAVE_STATUS_TEXT[saveStatus]

  return (
    <div className="sticky top-0 z-20 border-b border-header-line bg-white/95 px-8 py-2 backdrop-blur">
      <div className="flex items-center">
        <select
          aria-label="ফন্ট সাইজ"
          title="ফন্ট সাইজ"
          disabled={disabled}
          value={disabled ? DEFAULT_FONT_SIZE : commonSize}
          onChange={(event) => onApply(() => ({ font_size: Number(event.target.value) }))}
          className="h-9 w-[74px] rounded-md border border-border-subtle bg-white px-2 text-[14.667px] text-heading focus:border-brand-dark focus:outline-none disabled:cursor-not-allowed disabled:opacity-35"
        >
          {commonSize === '' && <option value="" disabled />}
          {FONT_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
        <ToolButton label="ফন্ট বড় করুন" shortcut="Ctrl+Shift+>" disabled={disabled} onClick={actions.grow} className="ml-1">
          <AArrowUp className="h-5 w-5" />
        </ToolButton>
        <ToolButton label="ফন্ট ছোট করুন" shortcut="Ctrl+Shift+<" disabled={disabled} onClick={actions.shrink}>
          <AArrowDown className="h-5 w-5" />
        </ToolButton>

        <Divider />

        <ToolButton label="বোল্ড" shortcut="Ctrl+B" active={allBold} disabled={disabled} onClick={actions.bold}>
          <Bold className="h-[18px] w-[18px]" strokeWidth={2.75} />
        </ToolButton>
        <ToolButton label="আন্ডারলাইন" shortcut="Ctrl+U" active={allUnderlined} disabled={disabled} onClick={actions.underline}>
          <Underline className="h-[18px] w-[18px]" />
        </ToolButton>
        <HighlightPicker disabled={disabled} lastColor={lastHighlight} onPick={pickHighlight} />

        <Divider />

        <ToolButton label="ফরম্যাটিং মুছুন" disabled={disabled} onClick={() => onApply(() => CLEARED_FORMAT)}>
          <RemoveFormatting className="h-[18px] w-[18px]" />
        </ToolButton>

        <div className="ml-auto flex items-center gap-4 text-[13.333px]">
          {status && <span className={status.className}>{status.text}</span>}
          {!disabled && (
            <span className="text-muted-2">{toBanglaNumeral(selected.length)}টি শব্দ নির্বাচিত</span>
          )}
        </div>
      </div>
    </div>
  )
}
