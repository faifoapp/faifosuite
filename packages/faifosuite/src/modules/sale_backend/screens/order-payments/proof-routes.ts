import { json, KetError, text, type Route, type Row, type ServeContext } from '@faifoapp/ketjs'
import { MAX_PROOF_BYTES, PROOF_MIME_TYPES } from '../../../sale/order-payment/receipts.ts'
import { receiveAttachment, serveAttachment, type Attachment } from '../../../storage/routes.ts'

/** Same-origin posts only: uploading creates a private attachment bound to this order. */
const fromThisSite = (req: Parameters<Route>[1]): boolean => {
  if (req.headers['sec-fetch-site'] === 'cross-site') return false
  try {
    return !req.headers.origin || new URL(String(req.headers.origin)).host === req.headers.host
  } catch {
    return false
  }
}

class InvalidProofTypeError extends Error {}

const startsWith = (head: Buffer, bytes: string, offset = 0): boolean =>
  head.subarray(offset, offset + bytes.length).toString('latin1') === bytes

/** The leading bytes each accepted proof format must carry, whatever type the sender declared. */
const PROOF_SIGNATURES: Record<string, (head: Buffer) => boolean> = {
  'image/png': (head) => startsWith(head, '\x89PNG\r\n\x1a\n'),
  'image/jpeg': (head) => startsWith(head, '\xff\xd8\xff'),
  'image/webp': (head) => startsWith(head, 'RIFF') && startsWith(head, 'WEBP', 8),
  'application/pdf': (head) => startsWith(head, '%PDF-'),
}

const verifyProofContent = async (body: AsyncIterable<Uint8Array>, mimetype: string): Promise<void> => {
  let head = Buffer.alloc(0)
  for await (const chunk of body) {
    head = Buffer.concat([head, chunk])
    if (head.length >= 12) break
  }
  if (!PROOF_SIGNATURES[mimetype]?.(head)) throw new InvalidProofTypeError('unsupported proof content')
}

/**
 * Upload one private proof image or PDF before recording an order payment.
 * Bound to `sale.Order` + `params.id` and stamped with `createdBy = ctx.actor` by storage.
 */
export const orderPaymentProofUploadRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (!fromThisSite(req)) return text('Forbidden', { status: 403 })
    if (
      !(await ctx.allows('sale.recordOrderPayment', url, req)) ||
      !(await ctx.allows('sale.getOrderPayments', url, req))
    )
      return text('Forbidden', { status: 403 })
    const payments = (await ctx.call('sale.getOrderPayments', { orderId: params.id }, url, req)) as Row | null
    if (!payments) return text('Not found', { status: 404 })
    const _ = ctx.translate(ctx.localeOf(url, req))
    try {
      const file = await receiveAttachment(ctx, url, req, {
        resModel: 'sale.Order',
        resId: String(params.id),
        resField: 'paymentProof',
        public: false,
        maxFileBytes: MAX_PROOF_BYTES,
        maxBytes: MAX_PROOF_BYTES + 64 * 1024,
        maxParts: 4,
        verifyContent: verifyProofContent,
        persistAttachment: async (input) => {
          if (
            !PROOF_MIME_TYPES.has(String(input.mimetype)) ||
            !Number.isSafeInteger(Number(input.size)) ||
            Number(input.size) <= 0 ||
            Number(input.size) > MAX_PROOF_BYTES
          )
            throw new InvalidProofTypeError('unsupported proof file')
          return (await ctx.callUnchecked('storage.createAttachment', input, url, req)) as Attachment
        },
      })
      return json(
        { ok: true, id: file.id, name: file.name, mimetype: file.mimetype, size: file.size },
        { status: 201 },
      )
    } catch (error) {
      if (error instanceof InvalidProofTypeError)
        return json(
          { ok: false, code: 'invalidType', message: _('sale_backend.orderPayments.proofInvalid') },
          { status: 422 },
        )
      if (error instanceof KetError && error.code === 'E_PAYLOAD_TOO_LARGE')
        return json(
          { ok: false, code: 'tooLarge', message: _('sale_backend.orderPayments.proofInvalid') },
          { status: 413 },
        )
      return json(
        { ok: false, code: 'uploadFailed', message: _('sale_backend.orderPayments.proofUploadFailed') },
        { status: 400 },
      )
    }
  }

/**
 * Private proof file for one `sale.OrderPayment`. Only readers authorised to view that payment
 * receive its bytes; everyone else receives 404 without leaking whether the payment exists.
 */
export const orderPaymentProofFileRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return text('GET or HEAD', { status: 405 })
    if (!(await ctx.allows('sale.getOrderPaymentProof', url, req))) return text('not found', { status: 404 })
    const { attachment } = (await ctx.call('sale.getOrderPaymentProof', { id: params.id }, url, req)) as {
      attachment: Attachment | null
    }
    if (!attachment) return text('not found', { status: 404 })
    return serveAttachment(ctx, url, req, attachment)
  }
