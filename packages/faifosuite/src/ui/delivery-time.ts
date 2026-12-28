// When an order is promised, as every screen and slip writes it: the day the locale's way, then the
// hours in the company's clock. The day and the hours come from the server already in that clock.

export function deliveryTime(locale: string, day: unknown, window?: unknown): string | null {
  const text = String(day ?? '')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null
  const date = new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${text}T00:00:00Z`))
  return window ? `${date} · ${String(window).replace('-', '–')}` : date
}
