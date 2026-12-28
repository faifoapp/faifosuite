import type { RefusedOrderForm } from './form.ts'

export type ManufacturingOrderExecutionRow = Record<string, unknown>

/** One component of an order as the use grid shows it: totals in the product's unit. */
export type ManufacturingConsumptionRow = {
  productId: string
  product: string
  unit: string
  need: string
  consumed: string
  /** Given back to stock, already out of `consumed`. */
  returned?: string
  /** In a deployment that counts some components in pieces: whether this one is, and its use in pieces. */
  pieces?: { enabled: boolean; value: string | null }
  /** Added on the order rather than asked by its BOM (M11): it needs nothing, so it is never overused. */
  extra?: boolean
  /** Something of it was recorded (used, returned or scrapped): it stays, with its product. */
  used?: boolean
  /** Of its use, what the source lacked and was taken below zero (M11). */
  short?: string
}

/** One material of a draft order as its grid shows it (M11): what is needed, loss included. */
export type ManufacturingPlanRow = {
  id: string
  productId: string
  product: string
  quantity: string
  unit: string
}

/** A draft order's materials (M11), for a reader who may confirm or save the draft. */
export type ManufacturingDraftPlan = {
  rows: ManufacturingPlanRow[]
  /** Typed for this draft; otherwise what its BOM asks for its quantity. */
  saved: boolean
  /** The order has a BOM in use; without one, confirming keeps the rows as the product's BOM. */
  bom: boolean
  /** The reader may rewrite the BOM in use from the rows on confirmation. */
  updateBom: boolean
  /** Whether the component picker may search the catalogue as the reader types. */
  searchProducts: boolean
  /** Whether the reader may save the rows without confirming. */
  save: boolean
}

/** What the order makes (Q23): read-only on its page, with what was made so far. */
export type ManufacturingOrderWhat = {
  product: string
  unit: string
  scheduled: string | null
}

/** What the floor can do besides recording use and output. */
export type ManufacturingFloorOptions = {
  /** A refused native submit, shown again to be corrected. */
  refused?: RefusedOrderForm
  /** What the order makes, shown as facts (Q23). */
  what?: ManufacturingOrderWhat
  /** A draft's materials (M11). */
  plan?: ManufacturingDraftPlan
  /** A `warning` BOM: the use form carries the overuse confirmation. */
  warning: boolean
  /** Kilograms per unit and tolerance (%), when output is weighed. */
  weigh: { unitWeight: string; tolerance: string } | null
  /** The order's own product, which may be scrapped as well as its components. */
  product: { id: string; name: string }
  /** Whether the reader may give components back and report scrap. */
  manage: boolean
  /**
   * Whether the reader records use on this open order, whatever lines it has: an order made without
   * a BOM starts with none (M11). Lines may then be added, dropped and swapped while unused.
   */
  recordUse?: boolean
  /** Whether the component picker may search the catalogue as the reader types. */
  searchProducts?: boolean
  /** The deployment counts some components in pieces, so an added line may take its use in pieces. */
  countPieces?: boolean
  /**
   * The order's BOM warns or blocks (Q18): a line it gave keeps its product. Lines may still be added
   * and unused ones deleted under any policy (Q22); without a BOM, or under a flexible one, a line's
   * product may be swapped as well.
   */
  fixedLines?: boolean
  /**
   * Nothing was recorded yet on an order whose lines are free (M12): each line shows what the BOM
   * asks as its use, so the floor corrects what differs and records the rest as shown.
   */
  prefill?: boolean
  /** Sales records for the floor on this order and must name who reported the figures (M11). */
  forSale?: boolean
  /** The people on the floor who may have reported the figures, the reader aside. */
  reporters?: Array<{ id: string; name: string }>
  /** Whether the reader may open an operation's page; otherwise operations are listed unlinked. */
  workLinks?: boolean
  /** The records of use on the order, latest first (M11). */
  reports?: ManufacturingConsumptionReport[]
  /** Where Back goes: the page the reader came from, such as the sale that opened the order (M11), else the list. */
  back?: string | null
  /**
   * What the reader may do to the order and its operations; an action they may not take is not
   * offered. Left out, every action the order's state allows is offered.
   */
  may?: { confirm: boolean; start: boolean; complete: boolean; cancel: boolean; work: boolean }
}

/**
 * One record of use: when, who recorded it, who reported it, its transfer and each line it raised,
 * with the lines the same save dropped or added. A save that only changed lines has no transfer.
 */
export type ManufacturingConsumptionReport = {
  id: string
  pickingId: string | null
  recordedAt: string
  recordedBy: string
  reportedBy: string
  forSale: boolean
  lines: Array<{ product: string; quantity: string; unit: string; pieces: string | null }>
  removed?: string[]
  added?: string[]
}

/** Where a drafted order came from (P12): its source, the sale or rule as a link when readable, and its deadline. */
export type ManufacturingOrderSource = {
  kind: 'sale' | 'rule' | 'manual'
  document: { label: string; href: string | null } | null
  /** When it is due and what goes with it, in the company's calendar and clock. */
  delivery: {
    day: string | null
    window: string | null
    cardMessage: string | null
    ribbonText: string | null
    recipientName?: string
  } | null
  /** The sale was cancelled or changed after this order was confirmed (#1949). */
  notice: 'cancelled' | 'changed' | null
  /** Nothing is left to stop or change on it. */
  done: boolean
}

/** The quality checks of an order's lots, and whether the reader may check them. */
export type ManufacturingQuality = {
  checks: Array<{
    id: string
    lotName: string
    state: string
    ph: string | null
    sensory: string | null
    note: string | null
    /** The BOM's pH range, worded. */
    range: string
    /** Checked against a template (#1947): what it asks for while pending, what it found once checked. */
    template?: {
      criteria: Array<{ id: string; name: string; requirement: string; range: boolean; required: boolean }>
      results: Array<{ name: string; value: string; passed: boolean | null }>
    }
  }>
  check: boolean
}

/** Whether the reader may book finished goods and close the order, and the order's unit. */
export type ManufacturingOrderOutput = { record: boolean; close: boolean; unit: string }

/** The order's cost per unit, only for a reader holding the cost grant. */
export type ManufacturingOrderCost = {
  provisional: string
  issued: string
  actual: string | null
  currency: string
  /** What closing settled, once it has. */
  labour?: string | null
  varianceHeld?: string | null
  varianceSold?: string | null
}
