import type { PDFFont } from 'pdf-lib'

// pdf-lib's Standard fonts (Helvetica etc.) can only encode WinAnsi. Any
// other character (arrows, check marks, emoji, typed by crew or present in
// seed text) throws "WinAnsi cannot encode …" and aborts the whole PDF.
// safeFont() patches a font so every string is cleaned before encoding or
// measuring: known symbols get ASCII stand-ins, accented letters outside
// WinAnsi lose their accent, anything else is dropped.

const REPLACEMENTS: Record<string, string> = {
  '↳': '>', '→': '->', '←': '<-', '↑': '^', '↓': 'v', '⇒': '=>', '↔': '<->', '➜': '->', '▶': '>', '►': '>',
  '✓': 'OK', '✔': 'OK', '☑': '[x]', '✅': 'OK', '✗': 'X', '✘': 'X', '❌': 'X', '☐': '[ ]',
  '≥': '>=', '≤': '<=', '≠': '!=', '≈': '~', '−': '-', '‐': '-', '‑': '-', '⁄': '/',
  '·': '·', '●': '•', '◦': '•', '▪': '•', '■': '•', '□': '-', '★': '*', '☆': '*',
  '⚠': '!', '⚠️': '!', '🚨': '!', '\u00a0': ' ', '\u2009': ' ', '\u202f': ' ', '\t': '  ',
  '“': '"', '”': '"', '‘': "'", '’': "'",
}

const PATCHED = Symbol('pdfSafeFont')

export function safeFont<T extends PDFFont>(font: T): T {
  const f = font as any
  if (f[PATCHED]) return font
  const origEncode = font.encodeText.bind(font)
  const origWidth = font.widthOfTextAtSize.bind(font)
  const cache = new Map<string, boolean>()
  const ok = (ch: string): boolean => {
    let v = cache.get(ch)
    if (v === undefined) {
      try { origEncode(ch); v = true } catch { v = false }
      cache.set(ch, v)
    }
    return v
  }
  const clean = (text: string): string => {
    if (!text) return text
    let out = ''
    for (const ch of String(text)) {
      if (ch === '\n' || ch === '\r' || ok(ch)) { out += ch; continue }
      if (ch === '\ufe0f' || ch === '\u200d') continue // emoji modifiers
      let r = REPLACEMENTS[ch]
      if (r === undefined) r = ch.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
      out += [...r].every(c => ok(c)) ? r : ''
    }
    return out
  }
  f.encodeText = (text: string) => origEncode(clean(text))
  f.widthOfTextAtSize = (text: string, size: number) => origWidth(clean(text), size)
  f[PATCHED] = true
  return font
}
