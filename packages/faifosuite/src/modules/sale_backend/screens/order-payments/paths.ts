/** Client-safe URL helpers for order payment proof upload and private download. */

const querySuffix = (query?: string | URLSearchParams): string => {
  const raw = query instanceof URLSearchParams ? query.toString() : (query ?? '').replace(/^\?/, '')
  return raw ? `?${raw}` : ''
}

export const orderPaymentProofUploadHref = (orderId: unknown, query?: string | URLSearchParams) =>
  `/admin/sales/record/${encodeURIComponent(String(orderId))}/payment-proof${querySuffix(query)}`

export const orderPaymentProofHref = (paymentId: unknown, query?: string | URLSearchParams) =>
  `/admin/sales/payments/${encodeURIComponent(String(paymentId))}/proof${querySuffix(query)}`
