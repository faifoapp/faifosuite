import { desc, eq, from, gte, lte, type Ctx, type Row } from '@faifoapp/ketjs'
import { minorText, moneyMinor, scaleOf } from '../../account/money.ts'
import { collectionTotals } from '../collection/collections.ts'
import { depositsOf } from '../invoice/deposits-functions.ts'
import { company, ours, oursIn } from '../shared/scope.ts'
import { openInvoices } from './receipts.ts'
import { compareSourceOrder, refundableSource, sourceMethod, sourceOrderKey } from './refunds.ts'
import { canReconcilePayments, paymentOrder } from './shared.ts'

async function actorNames(ctx: Ctx, rows: Row[]) {
  const users = await Promise.all(
    [...new Set(rows.map((row) => row.actorId).filter(Boolean))].map(
      async (id) => (await ctx.db.select('user.User', { id }))[0],
    ),
  )
  return new Map(users.filter(Boolean).map((user) => [user!.id, user!.name]))
}

async function proofSummaries(ctx: Ctx, rows: Row[]) {
  const ids = [...new Set(rows.map((row) => row.proofAttachmentId).filter(Boolean))]
  if (!ids.length) return new Map<unknown, { id: string; name: string; mimetype: string }>()
  const attachments = await oursIn(ctx, 'storage.Attachment', 'id', ids)
  const byId = new Map<unknown, { id: string; name: string; mimetype: string }>()
  for (const att of attachments) {
    if (att.public === true || att.kind !== 'stored') continue
    byId.set(att.id, { id: String(att.id), name: String(att.name), mimetype: String(att.mimetype) })
  }
  return byId
}

export async function getOrderPaymentsHandler(ctx: Ctx, args: Row) {
  const order = await paymentOrder(ctx, args.orderId)
  if (!order) return null
  const rows = await ours(ctx, 'sale.OrderPayment', { orderId: order.id })
  const deposits = await depositsOf(ctx, String(order.id))
  const byPayment = new Map(deposits.map((deposit) => [deposit.id, deposit]))
  const counterparts = deposits.map((deposit) => `${String(deposit.moveId)}:counterpart`)
  const partials = (await oursIn(ctx, 'account.PartialReconcile', 'creditMoveId', counterparts)).filter(
    (partial) => partial.state !== 'reversed',
  )
  const debitLines = await oursIn(
    ctx,
    'account.MoveLine',
    'id',
    partials.map((partial) => partial.debitMoveId),
  )
  const linkedMoves = await oursIn(
    ctx,
    'account.Move',
    'id',
    debitLines.map((line) => line.moveId),
  )
  const saleInvoices = new Set(
    linkedMoves.filter((move) => move.moveType === 'out_invoice').map((move) => move.id),
  )
  const invoiceDebits = new Set(
    debitLines.filter((line) => saleInvoices.has(line.moveId)).map((line) => line.id),
  )
  const linked = new Set(rows.map((row) => row.paymentId))
  const scale = scaleOf(order.currency)
  const [names, proofs, totals, defaultsList] = await Promise.all([
    actorNames(ctx, rows),
    proofSummaries(ctx, rows),
    collectionTotals(ctx, order),
    ours(ctx, 'account.Defaults'),
  ])
  const receivableAccountId = defaultsList[0]?.receivableAccountId
  const openInvoiceLines =
    order.state === 'sale' && receivableAccountId
      ? await openInvoices(ctx, order, String(receivableAccountId))
      : []
  const openInvoiceBalance = openInvoiceLines.reduce(
    (sum, line) => sum + moneyMinor(line.amountResidual, scale),
    0n,
  )
  const allocatedToInvoices = new Map<unknown, bigint>()
  for (const partial of partials) {
    if (!invoiceDebits.has(partial.debitMoveId)) continue
    const sum = allocatedToInvoices.get(partial.creditMoveId) ?? 0n
    allocatedToInvoices.set(partial.creditMoveId, sum + moneyMinor(partial.amount, scale))
  }
  const invoiceAmount = (deposit: Row | undefined) =>
    deposit ? (allocatedToInvoices.get(`${String(deposit.moveId)}:counterpart`) ?? 0n) : 0n
  const reservations = new Map<unknown, bigint>()
  for (const row of rows) {
    if (!row.sourceId || row.state === 'cancelled') continue
    reservations.set(row.sourceId, (reservations.get(row.sourceId) ?? 0n) + moneyMinor(row.amount, scale))
  }
  const sourceEntries: Array<{
    orderKey: ReturnType<typeof sourceOrderKey>
    data: {
      id: string
      name: string
      method: string | null
      kind: string
      date: string
      reference: string | null
      available: string
    }
  }> = []
  for (const deposit of deposits) {
    if (deposit.currency !== order.currency || deposit.state === 'reversed') continue
    const available = moneyMinor(deposit.amount, scale) + (reservations.get(deposit.id) ?? 0n)
    if (available <= 0n) continue
    const source = await refundableSource(ctx, order.id, deposit.id)
    if (source) {
      const method = sourceMethod(source)
      sourceEntries.push({
        orderKey: sourceOrderKey(source),
        data: {
          id: String(deposit.id),
          name: String(deposit.name),
          method: method ? String(method) : null,
          kind: String(source.receipt?.kind ?? 'deposit'),
          date: String(source.receipt?.date ?? deposit.date ?? ''),
          reference:
            source.receipt?.reference != null
              ? String(source.receipt.reference)
              : source.collection?.reference != null
                ? String(source.collection.reference)
                : null,
          available: minorText(available, scale),
        },
      })
    }
  }
  sourceEntries.sort((a, b) => compareSourceOrder(a.orderKey, b.orderKey))
  const sources = sourceEntries.map((entry) => entry.data)
  let received = 0n
  let applied = 0n
  let paid = 0n
  let refunded = 0n
  let refundPending = 0n
  const items = rows.map((row) => {
    const deposit = byPayment.get(String(row.paymentId))
    const amount = moneyMinor(row.amount, scale)
    const active = row.state !== 'cancelled' && row.approval !== 'pending'
    const allocated = active ? invoiceAmount(deposit) : 0n
    if (active) {
      received += amount
      applied += allocated
      if (amount > 0n) paid += amount
      else if (row.kind === 'refund') refunded += -amount
    } else if (row.kind === 'refund' && row.state === 'requested' && row.approval === 'pending') {
      refundPending += -amount
    }
    return {
      id: row.id,
      name: deposit?.name ?? row.id,
      kind: row.kind,
      method: row.method,
      amount: row.amount,
      state: row.state,
      approval: row.approval,
      date: row.date,
      actor: names.get(row.actorId),
      reference: row.reference,
      proof: row.proofAttachmentId ? (proofs.get(row.proofAttachmentId) ?? null) : null,
      note: row.note,
      cancelReason: row.cancelReason,
      applied: minorText(allocated, scale),
      own: row.actorId === ctx.actor,
    }
  })
  for (const deposit of deposits) {
    if (linked.has(deposit.id) || deposit.currency !== order.currency) continue
    const active = deposit.state !== 'reversed'
    const amount = moneyMinor(deposit.amount, scale)
    const allocated = active ? invoiceAmount(deposit) : 0n
    if (active) {
      received += amount
      applied += allocated
      if (amount > 0n) paid += amount
    }
    items.push({
      id: deposit.id,
      name: deposit.name,
      kind: 'deposit',
      method: null,
      amount: deposit.amount,
      state: active ? 'legacy' : 'cancelled',
      approval: null,
      date: deposit.date,
      actor: null,
      reference: null,
      proof: null,
      note: null,
      cancelReason: null,
      applied: minorText(allocated, scale),
      own: false,
    })
  }
  items.sort(
    (a, b) => String(b.date).localeCompare(String(a.date)) || String(a.id).localeCompare(String(b.id)),
  )
  const refundable = sources.reduce((sum, item) => sum + moneyMinor(item.available, scale), 0n)
  return {
    items,
    sources,
    currency: order.currency,
    total: order.amountTotal,
    state: order.state,
    received: minorText(received, scale),
    applied: minorText(applied, scale),
    unapplied: minorText(received > applied ? received - applied : 0n, scale),
    pending: totals.pending,
    remaining: totals.remaining,
    openInvoiceBalance: minorText(openInvoiceBalance, scale),
    paid: minorText(paid, scale),
    refunded: minorText(refunded, scale),
    refundPending: minorText(refundPending, scale),
    refundable: minorText(refundable, scale),
  }
}

/** One payment's proof attachment, only for a reader who may view that payment. */
export async function getOrderPaymentProofHandler(ctx: Ctx, args: Row) {
  const [row] = await ours(ctx, 'sale.OrderPayment', { id: args.id })
  if (!row?.proofAttachmentId) return { attachment: null }
  const allowed = (await canReconcilePayments(ctx)) || Boolean(await paymentOrder(ctx, row.orderId))
  if (!allowed) return { attachment: null }
  const [file] = await ours(ctx, 'storage.Attachment', { id: row.proofAttachmentId })
  const valid =
    file &&
    file.public !== true &&
    file.kind === 'stored' &&
    file.resModel === 'sale.Order' &&
    String(file.resId ?? '') === String(row.orderId)
  return { attachment: valid ? file : null }
}

/** Every refund asked and not yet approved or rejected: the approver's open work. */
export async function listRefundRequestsHandler(ctx: Ctx) {
  const rows = await ours(ctx, 'sale.OrderPayment', { kind: 'refund', state: 'requested' })
  const orders = new Map(
    (
      await oursIn(
        ctx,
        'sale.Order',
        'id',
        rows.map((row) => row.orderId),
      )
    ).map((order) => [order.id, order]),
  )
  const partners = new Map<unknown, unknown>()
  for (const id of new Set([...orders.values()].map((order) => order.partnerId)))
    partners.set(id, (await ctx.db.select('partner.Partner', { id }))[0]?.name)
  // A caller limited to branches sees a request only when the order's warehouse is in one of theirs.
  const branches = ctx.scope.branches
  const theirs = new Set(
    branches
      ? (await ctx.db.select('stock.Warehouse', { companyId: company(ctx) }))
          .filter((row) => row.branchId != null && branches.includes(String(row.branchId)))
          .map((row) => row.id)
      : [],
  )
  const shown = branches ? rows.filter((row) => theirs.has(orders.get(row.orderId)?.warehouseId)) : rows
  return {
    items: shown.map((row) => {
      const order = orders.get(row.orderId)
      const scale = scaleOf(String(row.currency))
      return {
        id: row.id,
        orderId: row.orderId,
        orderName: order?.name,
        customer: partners.get(order?.partnerId),
        amount: minorText(-moneyMinor(row.amount, scale), scale),
        currency: row.currency,
        createdAt: row.createdAt,
      }
    }),
  }
}

export async function listPaymentsToReconcileHandler(ctx: Ctx, args: Row) {
  const P = ctx.table('sale.OrderPayment')
  const limit = Math.min(100, Math.max(1, Number(args.limit ?? 30)))
  const offset = Math.max(0, Number(args.offset ?? 0))
  const rows = await ctx.db.all(
    from(P)
      .where(
        eq(P.companyId, company(ctx)),
        eq(P.state, 'recorded'),
        ...(args.method ? [eq(P.method, String(args.method))] : []),
        ...(args.from ? [gte(P.date, String(args.from))] : []),
        ...(args.to ? [lte(P.date, String(args.to))] : []),
      )
      .orderBy(desc(P.date), desc(P.id))
      .limit(limit + 1)
      .offset(offset),
  )
  const page = rows.slice(0, limit)
  const orders = new Map(
    (
      await oursIn(
        ctx,
        'sale.Order',
        'id',
        page.map((row) => row.orderId),
      )
    ).map((order) => [order.id, order]),
  )
  const partners = await Promise.all(
    [...new Set([...orders.values()].map((order) => order.partnerId))].map(
      async (id) => (await ctx.db.select('partner.Partner', { id }))[0],
    ),
  )
  const partnerNames = new Map(partners.filter(Boolean).map((partner) => [partner!.id, partner!.name]))
  const [actors, proofs] = await Promise.all([actorNames(ctx, page), proofSummaries(ctx, page)])
  return {
    hasMore: rows.length > limit,
    items: page.map((row) => {
      const order = orders.get(row.orderId)
      return {
        id: row.id,
        orderId: row.orderId,
        orderName: order?.name,
        customer: partnerNames.get(order?.partnerId),
        method: row.method,
        currency: row.currency,
        amount: row.amount,
        reference: row.reference,
        proof: row.proofAttachmentId ? (proofs.get(row.proofAttachmentId) ?? null) : null,
        date: row.date,
        actor: actors.get(row.actorId),
        kind: row.kind,
      }
    }),
  }
}
