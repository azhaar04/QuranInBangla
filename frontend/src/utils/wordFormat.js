// Word-processor-style formatting for a single word occurrence's Arabic text
// (Surah -> Ayah view). Mirrors WordOccurrence.FONT_SIZES / HighlightColor in
// backend/apps/quran/models.py — keep the two lists in sync.

// MS Word's font-size list, in pt.
export const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 22, 24, 26, 28, 36, 48, 72]

// Arabic size when an occurrence has no font_size of its own (22pt ≈ 29px).
export const DEFAULT_FONT_SIZE = 22

export const HIGHLIGHT_COLORS = [
  { value: 'E6E6E6', label: 'Light Gray' },
  { value: 'CCEDFF', label: 'Pale Blue' },
  { value: '00FFFF', label: 'Cyan' },
  { value: 'FECCFF', label: 'Light Pink' },
  { value: 'FFFF00', label: 'Yellow' },
  { value: 'FFC000', label: 'Gold' },
  { value: 'ED7D31', label: 'Orange' },
  { value: '99FF32', label: 'Lime Green' },
]

export const CLEARED_FORMAT = {
  font_size: null,
  is_bold: false,
  is_underlined: false,
  highlight_color: '',
}

export function effectiveFontSize(occurrence) {
  return occurrence.font_size ?? DEFAULT_FONT_SIZE
}

// Word's "Grow Font" / "Shrink Font": step to the next size in the list.
export function growFontSize(size) {
  return FONT_SIZES.find((s) => s > size) ?? FONT_SIZES[FONT_SIZES.length - 1]
}

export function shrinkFontSize(size) {
  return [...FONT_SIZES].reverse().find((s) => s < size) ?? FONT_SIZES[0]
}

export function arabicWordStyle(occurrence) {
  return {
    fontSize: `${effectiveFontSize(occurrence)}pt`,
    lineHeight: 1.8,
    fontWeight: occurrence.is_bold ? 700 : undefined,
    textDecorationLine: occurrence.is_underlined ? 'underline' : undefined,
    textUnderlineOffset: occurrence.is_underlined ? '0.3em' : undefined,
    backgroundColor: occurrence.highlight_color ? `#${occurrence.highlight_color}` : undefined,
  }
}
