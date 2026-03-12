const STORAGE_KEY = 'vidwave-subtitle-theme'

export interface StoredSubtitleTheme {
  style: 'border' | 'bg'
  textColor: string
  borderSize: number
  bgColor: string
  bgAlpha: number
  fontSize: number
}

const DEFAULT: StoredSubtitleTheme = {
  style: 'border',
  textColor: '#ffffff',
  borderSize: 2,
  bgColor: '#000000',
  bgAlpha: 0.75,
  fontSize: 1.1,
}

function safeParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T
  } catch {
    return fallback
  }
}

function validate(theme: unknown): StoredSubtitleTheme {
  if (!theme || typeof theme !== 'object') return DEFAULT
  const t = theme as Record<string, unknown>
  return {
    style: t.style === 'bg' ? 'bg' : 'border',
    textColor: typeof t.textColor === 'string' ? t.textColor : DEFAULT.textColor,
    borderSize: typeof t.borderSize === 'number' ? Math.max(1, Math.min(5, t.borderSize)) : DEFAULT.borderSize,
    bgColor: typeof t.bgColor === 'string' ? t.bgColor : DEFAULT.bgColor,
    bgAlpha: typeof t.bgAlpha === 'number' ? Math.max(0, Math.min(1, t.bgAlpha)) : DEFAULT.bgAlpha,
    fontSize: typeof t.fontSize === 'number' ? Math.max(0.7, Math.min(2, t.fontSize)) : DEFAULT.fontSize,
  }
}

export function loadSubtitleTheme(): StoredSubtitleTheme {
  if (typeof window === 'undefined' || !window.localStorage) return DEFAULT
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) return DEFAULT
  return validate(safeParse(raw, DEFAULT))
}

export function saveSubtitleTheme(theme: StoredSubtitleTheme): void {
  if (typeof window === 'undefined' || !window.localStorage) return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(theme))
}
