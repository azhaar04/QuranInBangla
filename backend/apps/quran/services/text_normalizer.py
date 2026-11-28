import re
import unicodedata

import pyarabic.araby as araby

# Quranic annotation block (U+06D6-U+06ED): waqf/pause signs, rub-el-hizb
# marker, sajdah marker, silent-letter/madd recitation marks.
# Built with chr()/hex codepoints (not literal characters or \u escapes in
# the source) so the codepoints stay unambiguous no matter what font/editor
# opens this file.
_ANNOTATION_START = 0x06D6
_ANNOTATION_END = 0x06ED
QURANIC_ANNOTATION_RANGE = '[{}-{}]'.format(chr(_ANNOTATION_START), chr(_ANNOTATION_END))

# QPC-typesetting sukun variant (used in text_qpc_hafs). Numerically inside
# the Quranic-annotation block above, but linguistically a harakat (marks
# "no vowel"), not a waqf/pause/rub-el-hizb/sajdah mark. Client decision:
# sukun must stay in Word.arabic_text, so this codepoint is EXCLUDED from
# stripping in strip_quranic_annotations() (kept), while strip_diacritics()
# (used only for the search-oriented normalized_text field) still strips it.
_QPC_SUKUN_VARIANT = 0x06E1

# Same range as above, but as an explicit codepoint set with the sukun
# variant excluded — used only by strip_quranic_annotations().
_ANNOTATION_CODEPOINTS_KEEPING_SUKUN = (
    set(range(_ANNOTATION_START, _ANNOTATION_END + 1)) - {_QPC_SUKUN_VARIANT}
)

# Stray non-Arabic control characters occasionally leaking in from import
# (LEFT-TO-RIGHT MARK U+200E, RIGHT-TO-LEFT MARK U+200F) — invisible,
# not part of the Quran text at all.
STRAY_CONTROL_CHARS = '[{}{}]'.format(chr(0x200E), chr(0x200F))


def strip_diacritics(text: str) -> str:
    """
    Full diacritics strip — tashkeel, tatweel, and Quranic annotation
    marks all removed. Used for `word.normalized_text`, which powers
    diacritics-insensitive search. NOT used for word identity/dedup,
    because it also strips harakat, and two words differing only in
    harakat ARE meaningfully different words in this project.
    """
    text = araby.strip_tashkeel(text)
    text = araby.strip_tatweel(text)
    text = re.sub(QURANIC_ANNOTATION_RANGE, '', text)
    text = ' '.join(text.split())
    return text


# Leftover combining marks strip_diacritics() (pyarabic) doesn't remove:
# Quranic small high marks (U+0610-U+061A), the full harakat block incl.
# maddah/hamza above/below, subscript alif, inverted damma etc.
# (U+064B-U+065F), and superscript (dagger) alif (U+0670).
_SEARCH_EXTRA_MARKS = '[{}-{}{}-{}{}]'.format(
    chr(0x0610), chr(0x061A), chr(0x064B), chr(0x065F), chr(0x0670)
)

# Letter forms folded together for search, so typing on an ordinary
# keyboard finds Quranic spellings: alif with madda / hamza above / hamza
# below / alif wasla -> plain alif, and alif maksura -> yeh.
_SEARCH_LETTER_FOLD = str.maketrans({
    chr(0x0622): chr(0x0627),
    chr(0x0623): chr(0x0627),
    chr(0x0625): chr(0x0627),
    chr(0x0671): chr(0x0627),
    chr(0x0649): chr(0x064A),
})


def normalize_for_search(text: str) -> str:
    """
    Search key for `word.normalized_text` and for search queries — both
    sides MUST go through this same function. Strips every diacritic/mark
    (strip_diacritics() plus the marks it misses) and folds alif/yeh
    variants (see _SEARCH_LETTER_FOLD), so the search page can require a
    whole-word match while staying diacritics- and keyboard-insensitive.
    Never used for word identity — see strip_quranic_annotations().
    """
    text = unicodedata.normalize('NFC', text)
    text = strip_diacritics(text)
    text = re.sub(_SEARCH_EXTRA_MARKS, '', text)
    return text.translate(_SEARCH_LETTER_FOLD)


def strip_quranic_annotations(text: str) -> str:
    """
    Removes ONLY positional/contextual Quranic marks (waqf signs,
    rub-el-hizb, sajdah marker, silent-letter marks) and stray control
    characters — keeps harakat/tashkeel intact. KEEPS the QPC sukun-variant
    glyph (U+06E1) per client decision — sukun is a harakat, not a
    positional/contextual mark, and must remain part of word identity.

    Use this to compute the canonical `Word.arabic_text` so the same
    lexical word never forks into multiple rows just because a mark
    happened to land on one occurrence of it (e.g. a waqf sign attached
    to a word at one position in the Quran, but not at another).
    """
    text = ''.join(ch for ch in text if ord(ch) not in _ANNOTATION_CODEPOINTS_KEEPING_SUKUN)
    text = re.sub(STRAY_CONTROL_CHARS, '', text)
    text = ' '.join(text.split())
    return text