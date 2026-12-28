export type PaymentProofSummary = {
  id: string
  name: string
  mimetype: string
}

export type PaymentRow = {
  id: string
  name: string
  kind: 'deposit' | 'invoice' | 'refund'
  method?: string
  amount: string
  date: string
  state: 'requested' | 'recorded' | 'reconciled' | 'cancelled' | 'legacy'
  approval?: string
  actor?: string
  reference?: string
  proof?: PaymentProofSummary | null
  note?: string
  cancelReason?: string
  own: boolean
}

export type PaymentSource = {
  id: string
  name: string
  kind: string
  method?: string | null
  date?: string
  reference?: string
  available: string
}

export type OrderPayments = {
  items: PaymentRow[]
  sources: PaymentSource[]
  currency: string
  total: string
  received: string
  pending?: string
  remaining?: string
  openInvoiceBalance?: string
  applied: string
  unapplied: string
  paid?: string
  refunded?: string
  refundPending?: string
  refundable?: string
}
