import type { PaymentProofSummary } from '../order-payments/types.ts'

export type QueueRow = {
  id: string
  orderId: string
  orderName: string
  customer: string
  method: string
  currency: string
  amount: string
  date: string
  actor?: string
  reference?: string
  proof?: PaymentProofSummary | null
}

export type QueueData = { items: QueueRow[]; hasMore: boolean }
export type Filters = { method?: string; from?: string; to?: string; offset: number }
