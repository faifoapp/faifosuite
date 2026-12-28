import { minorText, moneyMinor, percentOfMinor, scaleOf } from '../../../account/money.ts'
import { formatNumber } from '../../../../ui/number-format.ts'
import type { PaymentSource } from './types.ts'

const MAX_DIGITS = 15

/**
 * Parse a user-typed payment or refund amount into minor units.
 * Understands Vietnamese dot-thousands (`2.400.000`, `2.400`), comma-thousands,
 * spaces, canonical decimal strings, and percentages of `baseMinor` (`30%`).
 */
export function parsePaymentAmount(
  raw: string | null | undefined,
  currency: string,
  baseMinor: bigint,
): { minor: bigint; isPercent: boolean } | null {
  const trimmed = String(raw ?? '')
    .trim()
    .replace(/[đ₫]\s*$/u, '')
    .trim()
  if (!trimmed) return null
  if (trimmed.endsWith('%')) {
    const pctText = trimmed.slice(0, -1).trim().replace(',', '.')
    if (!/^\d+(?:\.\d+)?$/u.test(pctText)) return null
    const pctNum = Number(pctText)
    if (!Number.isFinite(pctNum) || pctNum <= 0 || pctNum > 100) return null
    if (baseMinor <= 0n) return null
    try {
      const minor = percentOfMinor(baseMinor, pctText)
      return minor > 0n ? { minor, isPercent: true } : null
    } catch {
      return null
    }
  }
  const scale = scaleOf(currency)
  const compact = trimmed.replace(/[\s\u00a0\u202f]+/gu, '')
  if (!compact || compact.startsWith('-')) return null

  if (scale === 0) {
    if (/^\d+$/u.test(compact)) {
      if (compact.length > MAX_DIGITS) return null
      return { minor: BigInt(compact), isPercent: false }
    }
    // Vietnamese/grouped thousands (e.g. "400.000", "1.000", "2.400.000") must be checked
    // before canonical decimal ".00" so "400.000" is 400,000 rather than 400.
    if (/^\d{1,3}(?:\.\d{3})+$/u.test(compact) || /^\d{1,3}(?:,\d{3})+$/u.test(compact)) {
      const digits = compact.replace(/[.,]/gu, '')
      if (digits.length > MAX_DIGITS) return null
      return { minor: BigInt(digits), isPercent: false }
    }
    // Canonical database decimals such as "2400000.00" or "500.0" keep their integer part.
    if (/^\d+\.0{1,2}$/u.test(compact)) {
      const whole = compact.split('.')[0]!
      if (whole.length > MAX_DIGITS) return null
      return { minor: BigInt(whole), isPercent: false }
    }
    // Mid-edit grouped input for zero-decimal currencies (e.g. "24.00.000"): strip grouping separators.
    if (/^\d[\d.,]*\d$/u.test(compact) && !/[.,]{2}/u.test(compact)) {
      const digits = compact.replace(/[.,]/gu, '')
      if (digits.length > MAX_DIGITS) return null
      return { minor: BigInt(digits), isPercent: false }
    }
    return null
  }

  let normalized = compact
  if (/^\d{1,3}(?:\.\d{3})+$/u.test(compact)) {
    normalized = compact.replaceAll('.', '')
  } else if (/^\d{1,3}(?:,\d{3})+$/u.test(compact)) {
    normalized = compact.replaceAll(',', '')
  } else if (compact.includes('.') && compact.includes(',')) {
    const lastDot = compact.lastIndexOf('.')
    const lastComma = compact.lastIndexOf(',')
    normalized =
      lastComma > lastDot ? compact.replaceAll('.', '').replace(',', '.') : compact.replaceAll(',', '')
  } else if (compact.includes(',')) {
    normalized = compact.replace(',', '.')
  }
  if (!/^\d+(?:\.\d+)?$/u.test(normalized)) return null
  if (normalized.split('.')[0]!.length > MAX_DIGITS) return null
  try {
    return { minor: moneyMinor(normalized, scale), isPercent: false }
  } catch {
    return null
  }
}

/** Convert a user-typed amount into a canonical decimal string (`2400000`) for server submission. */
export function canonicalPaymentAmount(
  raw: string | null | undefined,
  currency: string,
  baseMinor: bigint,
): string | null {
  const parsed = parsePaymentAmount(raw, currency, baseMinor)
  if (!parsed) return null
  return minorText(parsed.minor, scaleOf(currency))
}

/** Format minor units for display inside an editable amount input. */
export function formatPaymentInput(minor: bigint, currency: string, locale: 'vi' | 'en'): string {
  const scale = scaleOf(currency)
  return formatNumber(locale, minorText(minor, scale), scale)
}

/** Short currency symbol shown next to the large amount input. */
export function paymentCurrencySuffix(currency: string): string {
  return currency.toUpperCase() === 'VND' ? 'đ' : currency.toUpperCase()
}

/** Allocate a refund across selected receipts, deducting the newest receipt first. */
export function splitRefundNewestFirst(
  sources: readonly PaymentSource[],
  selectedIds: ReadonlySet<string>,
  amountMinor: bigint,
  currency: string,
): Map<string, bigint> {
  const scale = scaleOf(currency)
  const parts = new Map<string, bigint>()
  let remaining = amountMinor
  const chosen = sources.filter((source) => selectedIds.has(source.id))
  for (let i = chosen.length - 1; i >= 0 && remaining > 0n; i -= 1) {
    const source = chosen[i]!
    const available = moneyMinor(source.available, scale)
    const part = remaining < available ? remaining : available
    if (part > 0n) {
      parts.set(source.id, part)
      remaining -= part
    }
  }
  return parts
}
