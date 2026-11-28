const BANGLA_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯']

export function toBanglaNumeral(value) {
  return String(value).replace(/[0-9]/g, (digit) => BANGLA_DIGITS[Number(digit)])
}

// Converts Bangla digits (০-৯) to ASCII digits so user input like "২০০" parses.
export function fromBanglaNumeral(value) {
  return String(value).replace(/[০-৯]/g, (digit) => String(BANGLA_DIGITS.indexOf(digit)))
}
