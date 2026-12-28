// What `crm_backend.sales.read` and `sales.search` answer with, as the sales screens read it.

export type SalesScreenId =
  | 'pipeline'
  | 'cases'
  | 'lead-new'
  | 'lead-detail'
  | 'activity-planner'
  | 'crm-settings'
  | 'crm-team'

export type Lang = 'vi' | 'en'
export type Named = { id: string; name: string }
export type CaseKind = 'lead' | 'opportunity'
export type Terminal = 'open' | 'won' | 'lost'
export type ActivityType = 'call' | 'email' | 'meeting' | 'task'

export type Team = Named & {
  active: boolean
  assignmentMode: string
  leaderUserId?: string | null
}
export type Stage = Named & {
  code: string
  sequence: number
  allowedKinds: CaseKind[]
  teamId?: string | null
  terminalState: Terminal
  fold: boolean
  active: boolean
  probability: number | null
  staleDays: number | null
}
export type Product = Named & { price: number }

/** A record as every screen shows it. */
export type SalesRecord = Named & {
  kind: CaseKind
  partner: string
  partnerId: string
  contact: string
  phone: string
  email: string
  source: string
  stageId: string
  assignee: string
  teamId: string
  revenue: number
  probability: number
  priority: number
  terminal: Terminal
  score: number
  tags: string[]
  description: string
  closing: string
  createdAt: string
  closedAt: string | null
  closedFrom: string | null
  updatedAt: string
  version: number
  utmMedium: string
  utmCampaign: string
  weighted: number
  stageDays: number
  idleDays: number
  flags: string[]
  writable?: boolean
  next: { id: string; title: string; type: string; dueAt: string; owner: string } | null
}

export type Activity = {
  id: string
  title: string
  type: string
  owner: string
  dueAt: string
  state: string
}
export type FeedEntry = {
  id: string
  kind: string
  at: string
  actor?: string
  from?: string
  title?: string
  body?: string
  outcome?: Terminal
  meta?: { to?: string; channel?: string; recipient?: string } | null
  type?: string
  state?: string
  channel?: string
  direction?: string
  subject?: string
  attachment?: string
}
export type QuoteLine = {
  product: string
  quantity: number
  price: number
  discount: number
  tax: number
}
export type Quote = {
  id: string
  version: number
  revision?: number
  state: string
  expires: string
  sentAt?: string | null
  lastSend?: { channel: string; recipient: string; at: string } | null
  orderId?: string | null
  taxPriceMode?: string
  lines: (QuoteLine & { name: string; net: number })[]
  subtotal: number
  taxAmount: number
  total: number
}
export type Order = { id: string; quoteId?: string | null; total: number; state: string; payment: string }
export type Attachable = { id: string; orderRef: string; date?: string | null; state: string; total: number }
export type RelatedCase = Named & {
  kind: CaseKind
  terminal: Terminal
  stageId: string
  revenue: number
  closedAt: string | null
}
export type CaseDetail = {
  record: SalesRecord & { stageName: string }
  partner: { name: string; contactName?: string; phone?: string; email?: string } | null
  path: (Named & { sequence: number })[]
  activities: Activity[]
  feed: FeedEntry[]
  quotes: Quote[]
  orders: Order[]
  quotePolicy: string
  attachable: Attachable[]
  related: RelatedCase[]
  duplicates: SalesRecord[]
  score: { name: string; matched: boolean; points: number }[]
  assignment: { rule: string; owner: string } | null
  editable: boolean
  writable: boolean
}

export type TeamMember = {
  id: string
  userId: string
  open: number
  inTeam: number
  gross: number
  weighted: number
  planned: number
  overdue: number
  won: number
  capacity: number
  sequence: number
  active: boolean
  version: number
}
export type AssignmentRule = Named & {
  active: boolean
  priority: number
  teamId: string
  assigneeUserId?: string | null
  utmSource?: string | null
  minimumScore?: number | string | null
  version: number
}
export type ScoreRule = Named & {
  active: boolean
  field: string
  operator: string
  value: string
  points: number
  version: number
}
export type SettingsGroups = {
  teams: (Team & { code: string; members: number; open: number; version: number })[]
  assignmentRules: AssignmentRule[]
  stages: (Stage & { open: number; version: number })[]
  lostReasons: (Named & {
    active: boolean
    sequence: number
    requiresNote: boolean
    used: number
    version: number
  })[]
  tags: (Named & { active: boolean; used: number; version: number })[]
  scoreRules: ScoreRule[]
}
export type SettingsGroup = keyof SettingsGroups
export type SimulatedCase = Named & {
  source: string
  score: number
  assignee: string
  preview: { owner: string; rule: string }
  points: { name: string; matched: boolean; points: number }[]
}

export type BulkResult = { id: string; state: string; message: string }
export type SalesNotice = { message: string; bulk?: BulkResult[] }

export type ImportPreview = {
  id: string
  valid: boolean
  headers: string[]
  input: Record<string, string>
  diagnostics: {
    id: string
    name?: string
    phone?: string
    email?: string
    action: string
    issues?: string[]
  }[]
}
export type Contact = Named & {
  contactName: string
  phone: string
  email: string
  open: Named[]
}
export type LeadPrefill = {
  kind?: string
  partnerId?: string
  contactName?: string
  phone?: string
  email?: string
}
export type PipelineLane = {
  stageId: string
  count: number
  gross: number
  weighted: number
  cards: SalesRecord[]
}

export type SalesModel = {
  screen: SalesScreenId
  clock: string
  revision: number
  actor: { id: string; role: string; name: string }
  can: { write: boolean; admin: boolean }
  people: Named[]
  teams: Team[]
  stages: Stage[]
  lostReasons: (Named & { requiresNote?: boolean })[]
  tags: Named[]
  plans: (Named & { tasks: number })[]
  products: Product[]
  taxPriceMode?: string
  legacyTaxModes?: { amount: number | string; included: boolean }[]
  sources?: string[]
  intakeSources?: string[]
  notice?: SalesNotice | null
  dialog?: { preview?: ImportPreview | null; selection?: SalesRecord[] } | null
  /** Islands other modules place on a record's page. */
  related?: string[]
  detail?: CaseDetail | null
  pipeline?: {
    filters: { q: string; owner: string; team: string }
    lanes: PipelineLane[]
    closed: { month: string; won: { count: number; value: number }; lost: { count: number; value: number } }
    totals: { count: number; gross: number; weighted: number }
  }
  planner?: {
    filters: { owner: string; type: string }
    open: (Omit<Activity, 'state'> & { record: SalesRecord })[]
    doneToday: number
    week: string[]
    owners: string[]
  }
  settings?: {
    groups: SettingsGroups
    quotationPolicy?: { saleQuotations: string; version: number }
    simulation: SimulatedCase[]
  }
  team?:
    | (Team & {
        members: TeamMember[]
        open: number
        unassigned: number
        gross: number
        won: number
        rules?: AssignmentRule[]
      })
    | null
  rules?: AssignmentRule[]
  memberCandidates?: Named[]
  form?: { sources: string[]; prefill?: LeadPrefill; contacts: Contact[] }
}

type Lines = [string, (string | null)?, (string | null)?]
export type CaseRow = SalesRecord & {
  title: Lines
  stage: [string, string]
  owner: Lines
  closingLabel: Lines
  next: Lines
  updated: string
}
/** One page of the record list. */
export type CasesPage = {
  query: { page: number; pageSize: number; sort: string; view: string }
  total: number
  page: number
  pages: number
  rows: (Omit<CaseRow, 'next' | 'revenue'> & { next: Lines; revenue: { amount: number; currency: string } })[]
  counts: { view: Record<string, number> }
  isEmpty: boolean
}

/** The JSON a sales page's island starts from. */
export type SalesPageProps = {
  key: string
  screen: SalesScreenId
  /** The address the page answers, as `routes.mjs` parses it. */
  query: string
  lang: Lang
  model: SalesModel
  labels: import('faifo-design').SearchFilterLabels
}
