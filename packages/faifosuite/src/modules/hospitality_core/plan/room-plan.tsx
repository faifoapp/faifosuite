// The room plan (`/admin/hospitality/tape-chart`) as three islands sharing one store, as accepted in the mock
// (design/shared/hospitality-room-plan.mjs): `hospitality.room-plan-controls` holds the filters, period and
// pager, `hospitality.room-plan` the grid, `hospitality.room-plan-peek` one reservation beside it. The server
// renders the frame from the URL with the nights, room types and floors only; rooms and stays arrive from
// `hospitality_core.getTapeChart` through `/_ket/fn`, and every filter, count and scroll position is worked
// out here without a reload. Faifo Design's timeline board owns the grid, its scroll and its keyboard; this
// file says what the rooms, the stays and the commands are.

import { READS_ONLY } from '../../../ui/drawn-company.ts'
import { MenuValue } from '../../../ui/menu-value.tsx'
import { batch, computed, effect, html, signal } from '@faifoapp/ketjs-view'
import type { IslandMountContext, TemplateResult } from '@faifoapp/ketjs-view'
import {
  ActionGroup,
  attachPeekInteractions,
  Badge,
  Button,
  createTimelineBoardView,
  DescriptionList,
  FormattedMoney,
  Inline,
  LinkButton,
  ListChrome,
  Menu,
  Notice,
  Peek,
  Stack,
} from 'faifo-design'
import type {
  TimelineBoardBar,
  TimelineBoardConfig,
  TimelineBoardResource,
  TimelineBoardTone,
} from 'faifo-design'

export const ROOM_PLAN_PEEK_ID = 'tape-peek'
const BOARD_ID = 'room-plan'
/** The bar of a room out of service tonight; every other bar is a room assignment. */
const OUT_BAR = 'out'

/** How each kind of bar looks on the plan and in its legend. */
export const ROOM_PLAN_LOOKS = {
  'in-house': { tone: 'info', appearance: 'solid' },
  booked: { tone: 'info', appearance: 'outline' },
  past: { tone: 'neutral', appearance: 'solid' },
  out: { tone: 'danger', appearance: 'hatched' },
} as const

export type RoomPlanNight = {
  night: number
  weekday: string
  short: string
  long: string
  weekend: boolean
}
export type RoomPlanProps = {
  key: string
  /** The plan's own path: links to it are filtered in place. */
  path: string
  /** The plan's address with its scope and property, without plan parameters. */
  planHref: string
  source: string
  request: { propertyId: string; from: string; to: string }
  peekSource: string
  /** Billing's folio due read, only for a reader who may see money. */
  dueSource: string | null
  lang: string
  timezone: string
  businessDate: string
  first: number
  last: number
  nights: RoomPlanNight[]
  types: Array<{ id: string; name: string; short: string }>
  floors: Array<{ id: string; name: string }>
  property: string
  properties: Array<{ id: string; name: string; href: string }>
  /** `{id}` templates, already scoped and carrying the way back. */
  links: {
    reservation: string
    folio: string | null
    room: string | null
    arrivals: string
    reservations: string
  }
  may: {
    checkIn: boolean
    checkout: boolean
    move: boolean
    amend: boolean
    deposit: boolean
    guarantee: boolean
    payment: boolean
  }
  words: Record<string, string>
  query: {
    from: number
    days: number
    floor: string | null
    type: string | null
    view: string
    q: string
    peek: string | null
  }
}

type PlanStay = {
  /** The room assignment: a stay that moved holds one per room, all with the reservation's code. */
  id: string
  code: string
  guest: string
  folded: string
  type: string
  arrival: number
  nights: number
  status: string
  kind: 'past' | 'in-house' | 'booked'
  range: string
}
type PlanRoom = {
  id: string
  number: string
  floor: string | null
  type: string
  state: string
  out: boolean
  stays: PlanStay[]
}
/** One room of a reservation on the plan. */
type PlanSegment = { stay: PlanStay; room: PlanRoom }
type PlanRow = { key: string; floor: string | null; count?: number; room?: PlanRoom }
type PlanData = {
  timezone?: string
  rooms: Array<{ id: string; code: string; roomTypeId: string; floorId: string | null; status: string }>
  events: Array<{
    id: string
    reservationId: string | null
    stayId: string
    roomId: string | null
    roomTypeId: string
    guest: string
    state: string
    start: string
    end: string
  }>
  truncated?: boolean
}
type PeekValue = {
  id: string
  code: string
  state: string
  checkIn: string
  checkOut: string
  nights: number
  adults: number
  children: number
  guest: { name: string }
  room: { code: string } | null
  roomType: { name: string } | null
  amountTotal: string
  currency: string
  source: string
  guarantee: { kind: string }
  arrival: { expectedTime: string | null; early: boolean; note: string | null }
  benefits: { vip: boolean; tier: string | null; program: string | null }
  folio: { id: string; due?: string | null; known?: boolean } | null
}
type PeekSummary =
  | { code: string; state: 'ready'; value: PeekValue }
  | { code: string; state: 'loading' | 'missing' | 'error' }

export const fold = (value: unknown) =>
  String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')

const roomTones: Record<string, TimelineBoardTone> = {
  available: 'positive',
  dirty: 'warning',
  cleaning: 'info',
  occupied: 'neutral',
  maintenance: 'warning',
  out_of_order: 'danger',
  inspection: 'info',
}
const outOfService = ['maintenance', 'out_of_order']
const day = 86_400_000
const viewIds = ['all', 'free', 'arriving'] as const
const rowId = (kind: 'floor' | 'room', id: string) => `${kind}-${id}`

const say = (props: RoomPlanProps, key: string, values: Record<string, string | number> = {}) =>
  ((String(values.count) === '1' ? props.words[`${key}.one`] : undefined) ?? props.words[key] ?? key).replace(
    /\{(\w+)\}/g,
    (_, name: string) => String(values[name] ?? ''),
  )

type Store = ReturnType<typeof createStore>

const createStore = (props: RoomPlanProps, browser: boolean) => {
  const { first, last, nights, query } = props
  const holds = (stay: PlanStay, night: number) => stay.arrival <= night && night < stay.arrival + stay.nights
  // The room state is today's: out of service counts against tonight only.
  const freeOn = (room: PlanRoom, night: number) =>
    !(night === 0 && room.out) && !room.stays.some((stay) => holds(stay, night))
  const count = (value: number) => value.toLocaleString(props.lang === 'en' ? 'en' : 'vi')
  const days = signal(query.days)
  const type = signal<string | null>(query.type)
  const view = signal(query.view)
  const q = signal(query.q)
  const peek = signal<string | null>(query.peek ?? null)
  // The bar each reservation was last opened from: a stay that moved rooms has one in every room it held.
  const opened = signal<ReadonlyMap<string, string>>(new Map())
  const summary = signal<PeekSummary | null>(query.peek ? { code: query.peek, state: 'loading' } : null)
  const data = signal<PlanData | null>(null)
  const failed = signal(false)
  // Where the scroll stands: the nights in view and the floor at the top of the plan.
  const seen = signal({ from: query.from, to: query.from + query.days - 1, floor: query.floor })

  const prepared = computed(() => {
    const value = data()
    if (!value) return null
    // The function answers in UTC; a stay holds the property-local nights from its arrival date, counted
    // from the business date like the nights in the header.
    const local = new Intl.DateTimeFormat('en-CA', {
      timeZone: value.timezone ?? props.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
    const dateOf = (instant: string) => local.format(new Date(instant))
    const base = Date.parse(`${props.businessDate}T00:00:00Z`)
    const offset = (date: string) => Math.round((Date.parse(`${date}T00:00:00Z`) - base) / day)
    const dayMonth = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`
    const order = new Map(props.floors.map((item, index) => [item.id, index]))
    const rank = (room: PlanRoom) => (room.floor ? (order.get(room.floor) ?? order.size) : order.size + 1)
    const rooms: PlanRoom[] = value.rooms
      .map((room) => ({
        id: room.id,
        number: room.code,
        floor: room.floorId,
        type: room.roomTypeId,
        state: room.status,
        out: outOfService.includes(room.status),
        stays: [] as PlanStay[],
      }))
      // The plan reads rooms floor by floor, 1002 after 902.
      .sort((a, b) => rank(a) - rank(b) || a.number.localeCompare(b.number, props.lang, { numeric: true }))
    const byId = new Map(rooms.map((room) => [room.id, room]))
    const unroomed: PlanStay[] = []
    for (const event of value.events) {
      if (!event.reservationId) continue
      const start = dateOf(event.start)
      const end = dateOf(event.end)
      const arrival = offset(start)
      const length = Math.max(1, offset(end) - arrival)
      const status =
        event.state === 'checked_in' && arrival + length === 0
          ? say(props, 'stay.departing')
          : say(props, `stay.${event.state}`)
      const stay: PlanStay = {
        id: event.id,
        code: event.reservationId,
        guest: event.guest,
        folded: fold(event.guest),
        type: event.roomTypeId,
        arrival,
        nights: length,
        status,
        kind: event.state === 'checked_out' ? 'past' : event.state === 'checked_in' ? 'in-house' : 'booked',
        range: `${dayMonth(start)}–${dayMonth(end)} · ${say(props, 'nights', { count: length })}`,
      }
      const room = event.roomId ? byId.get(event.roomId) : undefined
      if (room) room.stays.push(stay)
      else unroomed.push(stay)
    }
    return { rooms, unroomed }
  })
  const scope = computed(() => {
    const ready = prepared()
    if (!ready) return []
    const kind = type()
    const text = q().trim()
    const needle = fold(text)
    return ready.rooms.filter(
      (room) =>
        (!kind || room.type === kind) &&
        (!text || room.number.startsWith(text) || room.stays.some((stay) => stay.folded.includes(needle))),
    )
  })
  // The views are tonight's desk questions; scrolling moves the plan, not the rows.
  const byView = computed(() => {
    const rooms = scope()
    return {
      all: rooms,
      free: rooms.filter((room) => freeOn(room, 0)),
      arriving: rooms.filter((room) => room.stays.some((stay) => stay.arrival === 0)),
    } as Record<string, PlanRoom[]>
  })
  const shown = computed(() => byView()[view()] ?? byView().all!)
  const floors = computed(() =>
    prepared() ? [...new Set(shown().map((room) => room.floor ?? ''))] : props.floors.map((item) => item.id),
  )
  const floorNames = new Map(props.floors.map((item) => [item.id, item.name]))
  const floorName = (id: string | null) => (id && floorNames.get(id)) || say(props, 'noFloor')
  // One flat list of floor bands and rooms, in the order the board draws them.
  const rows = computed(() => {
    const list: PlanRow[] = []
    const groups = new Map<string, PlanRoom[]>()
    for (const room of shown()) {
      const key = room.floor ?? ''
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(room)
    }
    for (const [floor, members] of groups) {
      list.push({ key: rowId('floor', floor), floor, count: members.length })
      for (const room of members) list.push({ key: rowId('room', room.id), floor, room })
    }
    return list
  })
  const free = computed(() => nights.map(({ night }) => scope().filter((room) => freeOn(room, night)).length))
  const waiting = computed(() => {
    const ready = prepared()
    const kind = type()
    return nights.map(({ night }) =>
      ready
        ? ready.unroomed.filter((stay) => stay.arrival === night && (!kind || stay.type === kind)).length
        : 0,
    )
  })

  const span = () => seen().to - seen().from + 1
  const clampFrom = (night: number, length = span()) => Math.min(last + 1 - length, Math.max(first, night))
  const topFloor = () => floors()[0] ?? null
  const floorOf = (value: string | null) => (value !== null && floors().includes(value) ? value : topFloor())
  const params = (change: Record<string, unknown> = {}) => {
    const next = {
      from: seen().from,
      days: days(),
      floor: floorOf(seen().floor),
      type: type(),
      view: view(),
      q: q().trim(),
      peek: peek(),
      ...change,
    } as {
      from: number
      days: number
      floor: string | null
      type: string | null
      view: string
      q: string
      peek: string | null
    }
    return Object.fromEntries(
      Object.entries({
        from: next.from ? String(next.from) : '',
        days: next.days === 7 ? '7' : '',
        floor: next.floor && next.floor !== topFloor() ? String(next.floor) : '',
        type: next.type ?? '',
        view: next.view === 'all' ? '' : next.view,
        q: next.q,
        peek: next.peek ?? '',
      }).filter(([, value]) => value),
    )
  }
  const at = (change: Record<string, unknown> = {}) => {
    const url = new URL(props.planHref, 'http://plan.invalid')
    for (const [name, value] of Object.entries(params(change))) url.searchParams.set(name, value)
    return `${url.pathname}${url.search}`
  }
  const nightOf = (night: number) => nights[night - first]!
  // A bar's own link, and the peek's steps: the plan with that reservation peeked. Built from the plan's
  // address only, so drawing them does not follow the scroll; the runtime keeps the rest of the URL.
  const peekHref = (code: string) => {
    const url = new URL(props.planHref, 'http://plan.invalid')
    url.searchParams.set('peek', code)
    return `${url.pathname}${url.search}`
  }
  // The bar of the reservation in the peek: the one it was opened from while the plan shows it. A link names
  // the reservation alone, so it stands for the room held tonight, else the last one it moves to.
  const peeked = computed((): PlanSegment | null => {
    const code = peek()
    if (!code) return null
    const chosen = opened().get(code)
    const among = (rooms: PlanRoom[]) => {
      const segments = rooms.flatMap((room) =>
        room.stays.filter((stay) => stay.code === code).map((stay) => ({ stay, room })),
      )
      return (
        segments.find(({ stay }) => stay.id === chosen) ??
        segments.find(({ stay }) => holds(stay, 0)) ??
        segments.sort((a, b) => b.stay.arrival - a.stay.arrival)[0] ??
        null
      )
    }
    return among(shown()) ?? among(prepared()?.rooms ?? [])
  })
  // Stays arriving the same night as the peeked one, in the order the plan shows their rooms.
  const sameArrival = computed(() => {
    const current = peeked()
    if (!current) return []
    return shown().flatMap((room) => room.stays.filter((stay) => stay.arrival === current.stay.arrival))
  })

  const store = {
    props,
    count,
    days,
    type,
    view,
    q,
    peek,
    summary,
    data,
    failed,
    seen,
    scope,
    byView,
    shown,
    floors,
    rows,
    free,
    waiting,
    prepared,
    clampFrom,
    floorOf,
    floorName,
    params,
    at,
    nightOf,
    peekHref,
    peeked,
    sameArrival,
    holds,
    refs: 0,
    // The grid island answers these; the controls ask for them.
    jump: (_target: { night?: number; floor?: string | null }, _behavior: ScrollBehavior = 'auto') => {},
    reset: () => {},
    load: (): Promise<void> => Promise.resolve(),
    write: (_push: boolean) => {},
    apply: (_change: Record<string, unknown>, _options: { push?: boolean; record?: boolean } = {}) => {},
    read: (_url: URL) => {},
    openPeek: (_code: string, _bar?: string) => {},
    closePeek: () => {},
    retryPeek: () => {},
    prefetch: (_code: string) => {},
    dispose: () => {},
  }
  if (!browser) return store

  const controller = new AbortController()
  store.dispose = () => controller.abort()
  const post = async (source: string, body: unknown) => {
    const response = await fetch(source, {
      method: 'POST',
      credentials: 'same-origin',
      signal: controller.signal,
      headers: { 'content-type': 'application/json', ...READS_ONLY },
      body: JSON.stringify(body),
    })
    const reply = (await response.json()) as { ok?: boolean; value?: unknown }
    if (!response.ok || !reply.ok) throw new Error('room plan read failed')
    return reply.value
  }
  let loading: Promise<void> | null = null
  // One read at a time; after a failed one, the plan reads again, as it is loading, when asked.
  store.load = () => {
    if (loading) return loading
    failed.set(false)
    loading = post(props.source, props.request)
      .then((value) => {
        const plan = value as PlanData
        if (!Array.isArray(plan?.rooms) || !Array.isArray(plan?.events)) throw new Error('invalid room plan')
        data.set(plan)
      })
      .catch(() => {
        loading = null
        if (!controller.signal.aborted) failed.set(true)
      })
    return loading
  }
  // Summaries the peek has read, most recent last; a reservation read twice in a row is not read again.
  const summaries = new Map<string, PeekValue | null>()
  const reading = new Map<string, Promise<PeekValue | null>>()
  const remember = (code: string, value: PeekValue | null) => {
    summaries.delete(code)
    summaries.set(code, value)
    if (summaries.size > 30) summaries.delete(summaries.keys().next().value!)
  }
  const readSummary = (code: string) => {
    if (!reading.has(code)) {
      reading.set(
        code,
        post(props.peekSource, { id: code })
          .then(async (reply) => {
            // `null`: the reservation is gone (cancelled, or a stale link); that is an answer, not a failure.
            const value = ((reply as { record?: PeekValue | null } | null)?.record ??
              null) as PeekValue | null
            if (value?.folio && props.dueSource) {
              const due = (await post(props.dueSource, { id: value.folio.id }).catch(() => null)) as {
                due?: string | null
                known?: boolean
              } | null
              value.folio = { ...value.folio, due: due?.due ?? null, known: due?.known === true }
            }
            remember(code, value)
            return value
          })
          .finally(() => reading.delete(code)),
      )
    }
    return reading.get(code)!
  }
  const show = (code: string | null) => {
    if (!code) return summary.set(null)
    if (summaries.has(code)) {
      const known = summaries.get(code)
      return summary.set(known ? { code, state: 'ready', value: known } : { code, state: 'missing' })
    }
    summary.set({ code, state: 'loading' })
    readSummary(code).then(
      (value) => {
        if (peek.peek() === code)
          summary.set(value ? { code, state: 'ready', value } : { code, state: 'missing' })
      },
      () => {
        if (peek.peek() === code && !controller.signal.aborted) summary.set({ code, state: 'error' })
      },
    )
  }
  store.prefetch = (code) => {
    if (code && !summaries.has(code)) readSummary(code).catch(() => {})
  }
  store.retryPeek = () => show(peek.peek())

  const names = ['from', 'days', 'floor', 'type', 'view', 'q', 'peek']
  store.write = (push) => {
    const url = new URL(location.href)
    for (const name of names) url.searchParams.delete(name)
    for (const [name, value] of Object.entries(params())) url.searchParams.set(name, value)
    if (url.href !== location.href) history[push ? 'pushState' : 'replaceState'](history.state, '', url.href)
  }
  // A filter starts at the top of its matches and keeps the nights in view; the back button undoes it.
  // `record: false` when the URL already holds the change (Back/Forward): writing it again would stamp the
  // scroll the page had before onto the entry being returned to.
  store.apply = (change, { push = true, record = true } = {}) => {
    batch(() => {
      if ('days' in change) days.set(change.days === 7 ? 7 : 14)
      if ('type' in change) type.set((change.type as string | null) ?? null)
      if ('view' in change) view.set(String(change.view ?? 'all'))
      if ('q' in change) q.set(String(change.q ?? ''))
    })
    store.reset()
    if (record) store.write(push)
  }
  // Opening a peek is a step Back undoes; moving to another reservation replaces it; closing is a step again.
  // A step from one stay to the next opens the bar arriving that same night.
  store.openPeek = (code, bar = sameArrival.peek().find((stay) => stay.code === code)?.id) => {
    if (!code) return
    const remember = () => {
      if (bar && opened.peek().get(code) !== bar) opened.set(new Map(opened.peek()).set(code, bar))
    }
    // Another room of the reservation already in the peek moves the mark; the address stays as it is.
    if (code === peek.peek()) return remember()
    const swap = peek.peek() !== null
    batch(() => {
      remember()
      peek.set(code)
      show(code)
    })
    store.write(!swap)
  }
  store.closePeek = () => {
    if (peek.peek() === null) return
    batch(() => {
      peek.set(null)
      show(null)
    })
    store.write(true)
  }
  store.read = (url) => {
    const value = (name: string) => url.searchParams.get(name) ?? ''
    const code = value('peek') || null
    if (code !== peek.peek()) {
      batch(() => {
        peek.set(code)
        show(code)
      })
    }
    store.apply(
      {
        days: value('days') === '7' ? 7 : 14,
        type: props.types.some((item) => item.id === value('type')) ? value('type') : null,
        view: ['free', 'arriving'].includes(value('view')) ? value('view') : 'all',
        q: value('q'),
      },
      { record: false },
    )
    store.jump({ night: Number.parseInt(value('from'), 10) || 0, floor: value('floor') || null }, 'auto')
  }
  if (query.peek) show(query.peek)
  return store
}

// The server renders each island once per request; the browser shares one store between the three islands
// of one plan and disposes it when the last of them leaves the page.
const stores = new Map<string, Store>()
const storeOf = (props: RoomPlanProps): Store => {
  if (typeof window === 'undefined') return createStore(props, false)
  if (!stores.has(props.key)) stores.set(props.key, createStore(props, true))
  return stores.get(props.key)!
}
const hold = (props: RoomPlanProps, store: Store, lifetime: AbortSignal) => {
  store.refs++
  lifetime.addEventListener(
    'abort',
    () => {
      store.refs--
      if (store.refs === 0) {
        store.dispose()
        if (stores.get(props.key) === store) stores.delete(props.key)
      }
    },
    { once: true },
  )
}
const closeMenus = (link: Element) => {
  // The menu closes, and so does the folded filter panel holding it on a phone.
  for (
    let open = link.closest('details[open]');
    open;
    open = open.parentElement?.closest('details[open]') ?? null
  )
    open.removeAttribute('open')
}
const planLink = (event: MouseEvent, props: RoomPlanProps) => {
  const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[href]') : null
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  )
    return null
  const url = new URL(link.href, location.href)
  return url.origin === location.origin && url.pathname === props.path ? { link, url } : null
}
/** Whether an address is this plan: the same property, read in the same scope. The first property goes unnamed. */
const isPlan = (props: RoomPlanProps, url: URL) => {
  const own = new URL(props.planHref, url)
  return (
    url.origin === own.origin &&
    url.pathname === own.pathname &&
    (url.searchParams.get('property') || props.properties[0]?.id) === props.request.propertyId &&
    ['company', 'companies', 'branch', 'branches', 'lang'].every(
      (name) =>
        JSON.stringify(url.searchParams.getAll(name)) === JSON.stringify(own.searchParams.getAll(name)),
    )
  )
}
const filtersOf = (url: URL) => {
  const value = (name: string) => url.searchParams.get(name) ?? ''
  return {
    days: value('days') === '7' ? 7 : 14,
    type: value('type') || null,
    view: value('view') || 'all',
    q: value('q'),
  }
}
const hiddenOf = (href: string) => Object.fromEntries(new URL(href, 'http://plan.invalid').searchParams)

export const roomPlanControls = (props: RoomPlanProps) => {
  const store = storeOf(props)
  const view = (): TemplateResult => {
    const { from, to, floor: seenFloor } = store.seen()
    const days = store.days()
    // A step is the nights in view: where fewer than `days` fit, a step of `days` would pass over some.
    const step = to - from + 1
    const type = store.type()
    const current = store.view()
    const q = store.q()
    const loaded = Boolean(store.data())
    const floors = store.floors()
    const floor = store.floorOf(seenFloor)
    const typeName = props.types.find((item) => item.id === type)?.name ?? say(props, 'allTypes')
    const floorName = floor !== null ? store.floorName(floor) : null
    const property = props.properties.find((item) => item.id === props.property)
    const counts = store.byView()
    return ListChrome({
      filtersLabel: say(props, 'filtersLabel'),
      // On a phone the property, floor, type and views fold into one toggle; the floor is a jump, not a filter.
      filtersToggle: {
        label: say(props, 'filters'),
        count: [type, current !== 'all'].filter(Boolean).length,
      },
      search: {
        id: 'tape-search',
        action: props.path,
        name: 'q',
        value: q,
        label: say(props, 'searchLabel'),
        placeholder: say(props, 'searchPlaceholder'),
        submitLabel: say(props, 'searchAction'),
        hidden: hiddenOf(store.at({ q: '', floor: null, peek: null })),
      },
      filterMenus: [
        // The plan is one property's: choosing another reads its rooms, types and floors anew, as a new page.
        props.properties.length > 1
          ? Menu({
              id: 'tape-property',
              label: say(props, 'propertyMenu', { name: property?.name ?? '' }),
              selectionMode: 'single',
              trigger: property?.name ?? say(props, 'property'),
              items: props.properties.map((item) => ({
                id: `property-${item.id}`,
                label: item.name,
                href: item.href,
                checked: item.id === props.property,
              })),
            })
          : null,
        // The floor menu jumps to a floor and names the one at the top of the plan as it scrolls. A menu that
        // shows its choice is named for both, so the name a reader says is the one they see.
        floors.length
          ? Menu({
              id: 'tape-floor',
              label: floorName ? say(props, 'floorMenu', { name: floorName }) : say(props, 'floor'),
              selectionMode: 'single',
              // The name changes as the plan scrolls; the menu keeps its width.
              trigger: MenuValue({ text: floorName ?? say(props, 'floor') }),
              items: floors.map((item) => ({
                id: `floor-${item || 'none'}`,
                label: store.floorName(item || null),
                href: store.at({ floor: item }),
                checked: item === floor,
              })),
            })
          : null,
        Menu({
          id: 'tape-type',
          label: say(props, 'typeMenu', { name: typeName }),
          selectionMode: 'single',
          trigger: typeName,
          items: [
            { id: 'type-all', label: say(props, 'allTypes'), href: store.at({ type: null }), checked: !type },
            ...props.types.map((item) => ({
              id: `type-${item.id}`,
              label: item.name,
              href: store.at({ type: item.id }),
              checked: item.id === type,
            })),
          ],
        }),
      ].filter(Boolean),
      // Counts arrive with the rooms; until then the facet holds its place.
      facets: viewIds.map((id) => ({
        id,
        label: say(props, `view.${id}`),
        href: store.at({ view: id }),
        active: id === current,
        count: loaded ? store.count(counts[id]!.length) : '…',
      })),
      // The period sits together: back to today, how many days fill the frame, then the nights in view and
      // their steps. The days menu leads the row, so it opens from its start.
      actions: Inline({
        gap: 'compact',
        blockAlign: 'center',
        items: [
          LinkButton({
            id: 'tape-today',
            label: say(props, 'today'),
            href: store.at({ from: 0 }),
            variant: 'secondary',
          }),
          Menu({
            id: 'tape-days',
            label: say(props, 'daysMenu', { count: days }),
            selectionMode: 'single',
            trigger: say(props, 'days', { count: days }),
            items: [7, 14].map((item) => ({
              id: `days-${item}`,
              label: say(props, 'days', { count: item }),
              href: store.at({ days: item }),
              checked: item === days,
            })),
          }),
        ],
      }),
      pager: {
        label: say(props, 'pager'),
        summary: `${store.nightOf(from).short}–${store.nightOf(to).long}`,
        previousHref: from > props.first ? store.at({ from: store.clampFrom(from - step) }) : null,
        nextHref: to < props.last ? store.at({ from: store.clampFrom(from + step) }) : null,
        previousLabel: say(props, 'previous', { count: step }),
        nextLabel: say(props, 'next', { count: step }),
      },
    })
  }
  let typing: ReturnType<typeof setTimeout> | 0 = 0
  return {
    view,
    mount: ({ root, lifetime }: IslandMountContext) => {
      if (!(root instanceof HTMLElement)) return
      hold(props, store, lifetime)
      // The controls move or filter the plan in place; every link still navigates without this runtime.
      root.addEventListener(
        'click',
        (event) => {
          const target = planLink(event, props)
          if (!target) return
          const { link, url } = target
          // Another property is another plan: the link navigates.
          if (link.closest('#tape-property-panel, #tape-property')) return
          event.preventDefault()
          closeMenus(link)
          const from = Number.parseInt(url.searchParams.get('from') ?? '0', 10) || 0
          if (link.id === 'tape-today') store.jump({ night: 0 }, 'smooth')
          else if (link.closest('[data-ui="pager-bar"]')) store.jump({ night: from }, 'smooth')
          else if (link.closest('#tape-floor-panel, #tape-floor'))
            store.jump({ floor: url.searchParams.get('floor') || store.floors()[0] || null }, 'smooth')
          else store.apply(filtersOf(url))
        },
        { signal: lifetime },
      )
      // Search narrows the rows as the desk types.
      root.addEventListener(
        'input',
        (event) => {
          if (!(event.target instanceof HTMLInputElement) || event.target.id !== 'tape-search') return
          if (event instanceof InputEvent && event.isComposing) return
          const value = event.target.value
          if (typing) clearTimeout(typing)
          typing = setTimeout(() => {
            typing = 0
            store.apply({ q: value }, { push: false })
          }, 150)
        },
        { signal: lifetime },
      )
      root.addEventListener(
        'submit',
        (event) => {
          const input =
            event.target instanceof HTMLFormElement
              ? event.target.querySelector<HTMLInputElement>('#tape-search')
              : null
          if (!input) return
          event.preventDefault()
          if (typing) clearTimeout(typing)
          typing = 0
          store.apply({ q: input.value })
        },
        { signal: lifetime },
      )
      // Back and Forward drop a search still waiting: the entry they reach names its own. Capture runs this
      // before the plan reads that entry.
      addEventListener(
        'popstate',
        () => {
          if (typing) clearTimeout(typing)
          typing = 0
        },
        { signal: lifetime, capture: true },
      )
      // The field shows the search the plan shows; text still waiting to be searched is the reader's.
      const follows = effect(() => {
        const q = store.q()
        const field = root.querySelector('#tape-search')
        if (!typing && field instanceof HTMLInputElement && field.value !== q) field.value = q
      })
      lifetime.addEventListener('abort', () => {
        if (typing) clearTimeout(typing)
        follows()
      })
      void store.load()
    },
  }
}

export const roomPlanGrid = (props: RoomPlanProps) => {
  const store = storeOf(props)
  const { first, nights, links } = props
  const typeById = new Map(props.types.map((item) => [item.id, item]))
  const columns: TimelineBoardConfig['columns'] = nights.map((item) => ({
    id: String(item.night),
    caption: item.weekday,
    name: item.short,
    shaded: item.weekend,
    current: item.night === 0,
  }))
  const roomHref = (id: string) =>
    links.room ? links.room.replace('{id}', encodeURIComponent(id)) : undefined

  // A stay runs from the afternoon it arrives to the morning it leaves, so a night is two halves and a
  // turnover shares its day. Its bar opens the peek beside the plan; the peek leads on to the reservation.
  const stayBar = (stay: PlanStay): TimelineBoardBar => ({
    id: stay.id,
    start: stay.arrival - first + 0.5,
    end: stay.arrival - first + stay.nights + 0.5,
    label: stay.guest,
    period: stay.range,
    status: stay.status,
    href: store.peekHref(stay.code),
    ...ROOM_PLAN_LOOKS[stay.kind],
  })
  const barsOf = (room: PlanRoom): TimelineBoardBar[] => {
    const bars = room.stays.map(stayBar)
    if (!room.out || room.stays.some((stay) => store.holds(stay, 0))) return bars
    const href = roomHref(room.id)
    const out: TimelineBoardBar = {
      id: OUT_BAR,
      start: -first,
      end: 1 - first,
      label: say(props, 'out'),
      period: say(props, 'today'),
      status: say(props, `room.${room.state}`),
      href,
      readOnly: !href,
      ...ROOM_PLAN_LOOKS.out,
    }
    return [...bars, out]
  }
  const resource = (key: string, room: PlanRoom): TimelineBoardResource => {
    const state = say(props, `room.${room.state}`)
    const kind = typeById.get(room.type)
    return {
      id: key,
      name: room.number,
      label: say(props, 'roomLabel', { room: room.number }),
      detail: kind?.short,
      status: { label: state, tone: roomTones[room.state] ?? 'neutral' },
      title: say(props, 'roomTitle', { room: room.number, type: kind?.name ?? '', state }),
      bars: barsOf(room),
    }
  }
  const rows = computed((): TimelineBoardConfig['rows'] =>
    store.rows().map(({ key, floor, count, room }) =>
      room
        ? resource(key, room)
        : {
            kind: 'group',
            id: key,
            name: store.floorName(floor || null),
            detail: say(props, 'floorRooms', { count: store.count(count ?? 0) }),
          },
    ),
  )
  const summaries = computed((): TimelineBoardConfig['summaries'] => {
    const loaded = Boolean(store.data())
    const free = store.free()
    const waiting = store.waiting()
    return [
      {
        id: 'free',
        name: say(props, 'free'),
        totals: nights.map((_, index) => (loaded ? { text: store.count(free[index] ?? 0) } : null)),
      },
      {
        id: 'unroomed',
        name: say(props, 'unroomed'),
        totals: nights.map((item, index) => {
          const value = loaded ? (waiting[index] ?? 0) : 0
          if (!value) return null
          const count = store.count(value)
          return {
            text: count,
            href: item.night === 0 ? links.arrivals : links.reservations,
            label: say(props, 'unroomedLink', { count, date: item.short }),
          }
        }),
      },
    ]
  })
  const selected = computed((): TimelineBoardConfig['selected'] => {
    const known = store.peeked()
    return known ? { row: rowId('room', known.room.id), bar: known.stay.id } : null
  })
  const codeOf = (row: string, bar: string | null) =>
    store
      .rows()
      .find((item) => item.key === row)
      ?.room?.stays.find((stay) => stay.id === bar)?.code
  const board = createTimelineBoardView(
    () => ({
      id: BOARD_ID,
      label: say(props, 'region', { from: nights[0]!.short, to: nights.at(-1)!.long }),
      columns,
      divisions: 2,
      columnsInView: store.days(),
      initialColumn: String(props.query.from),
      rows: rows(),
      summaries: summaries(),
      loading: !store.data(),
      selected: selected(),
      controls: ROOM_PLAN_PEEK_ID,
      labels: {
        corner: say(props, 'corner'),
        loading: say(props, 'loadingRooms'),
        empty: say(props, 'cellFree'),
      },
    }),
    {
      // A room out of service links to its own page, which the browser follows.
      onOpen: ({ row, bar }, event) => {
        const code = codeOf(row, bar)
        if (!code) return
        event.preventDefault()
        store.openPeek(code, bar ?? undefined)
      },
      // Reading the summary while the pointer or focus reaches a bar makes the peek open complete.
      onApproach: ({ row, bar }) => {
        const code = codeOf(row, bar)
        if (code) store.prefetch(code)
      },
    },
  )

  const view = (): TemplateResult => {
    const loaded = Boolean(store.data())
    if (store.failed()) {
      // Read again in place, as the lists do: the plan's own links stay in the plan and would not read it.
      return Notice({
        title: say(props, 'failedTitle'),
        message: say(props, 'failedMessage'),
        tone: 'danger',
        actions: Button({ id: 'tape-retry', label: say(props, 'retry'), variant: 'secondary' }),
      })
    }
    if (loaded && !store.prepared()!.rooms.length) {
      return Notice({
        title: say(props, 'noRoomsTitle'),
        message: say(props, 'noRoomsMessage'),
        tone: 'info',
      })
    }
    if (loaded && !store.shown().length) {
      const q = store.q().trim()
      // A search may match rooms that a type or a view leaves out; then the filters, not the words, empty it.
      const narrowed = Boolean(store.type()) || store.view() !== 'all'
      return Notice({
        title: say(props, 'emptyTitle'),
        message: !q
          ? say(props, 'emptyFilters')
          : narrowed
            ? say(props, 'emptyNarrowed', { q })
            : say(props, 'emptySearch', { q }),
        tone: 'info',
        actions: LinkButton({
          label: say(props, 'clearFilters'),
          href: store.at({ type: null, view: 'all', q: '', floor: null }),
          variant: 'secondary',
        }),
      })
    }
    const truncated = store.data()?.truncated
      ? Notice({
          title: say(props, 'truncatedTitle'),
          message: say(props, 'truncatedMessage'),
          tone: 'warning',
        })
      : null
    return html`${truncated}${board.view()}`
  }

  return {
    view,
    mount: ({ root, lifetime }: IslandMountContext) => {
      if (!(root instanceof HTMLElement)) return
      hold(props, store, lifetime)
      store.jump = ({ night, floor }, behavior = 'auto') =>
        board.scrollTo(
          {
            column: night === undefined ? undefined : String(store.clampFrom(night)),
            row: floor === undefined || floor === null ? undefined : rowId('floor', floor),
          },
          behavior,
        )
      // The first of the rows; the nights in view stay.
      store.reset = () =>
        board.scrollTo({ column: String(store.seen.peek().from), row: store.rows()[0]?.key })
      // What the scroll shows: the nights for the pager, the floor for the floor menu, both for the address.
      const sync = () => {
        const { from, to, row } = board.visible()
        const seen = store.seen.peek()
        // Rooms still to be read have no floor; the one asked for stands until they are in.
        const next = {
          from: from === null ? seen.from : Number(from),
          to: to === null ? seen.to : Number(to),
          floor: row === null ? seen.floor : (store.rows().find((item) => item.key === row)?.floor ?? null),
        }
        if (seen.from === next.from && seen.to === next.to && seen.floor === next.floor) return
        store.seen.set(next)
        if (seen.from !== next.from || seen.floor !== next.floor) store.write(false)
      }
      // A frame later, once the command that moved the plan has written its own step of the history.
      let frameId = 0
      const follows = effect(() => {
        board.visible()
        if (!frameId)
          frameId = requestAnimationFrame(() => {
            frameId = 0
            sync()
          })
      })
      board.mount?.({ root, lifetime })
      // Back and Forward within this plan are read in place; the shell opens every other address.
      document.addEventListener(
        'ket:popstate',
        (event) => {
          const url = new URL(location.href)
          if (!isPlan(props, url)) return
          event.preventDefault()
          store.read(url)
        },
        { signal: lifetime },
      )
      // The board holds the nights and the floor asked for until the rooms are in.
      const load = () => {
        const { from, floor } = store.seen.peek()
        store.jump({ night: from, floor })
        void store.load()
      }
      root.addEventListener(
        'click',
        (event) => {
          if (event.target instanceof Element && event.target.closest('#tape-retry')) {
            load()
            return
          }
          const target = planLink(event, props)
          if (!target) return
          event.preventDefault()
          store.apply(filtersOf(target.url))
        },
        { signal: lifetime },
      )
      lifetime.addEventListener('abort', () => {
        cancelAnimationFrame(frameId)
        follows()
        board.dispose?.()
      })
      load()
    },
  }
}

// The peek: what the desk needs to decide about one reservation without leaving the plan. Its commands lead
// to the steps that do the work, on the reservation's or the folio's page.
export const roomPlanPeek = (props: RoomPlanProps) => {
  const store = storeOf(props)
  const { links, timezone, businessDate, may } = props
  const locale = props.lang === 'en' ? 'en-GB' : 'vi-VN'
  const format = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale, { timeZone: timezone, ...options })
  const dayOf = format({ weekday: 'short', day: '2-digit', month: '2-digit' })
  const timeOf = format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
  const dateKey = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  })
  const when = (instant: string) => `${dayOf.format(new Date(instant))} · ${timeOf.format(new Date(instant))}`
  const money = (value: string, currency: string) => FormattedMoney({ value, currency, locale })
  type Tone = 'neutral' | 'info' | 'warning'
  const stateOf = (value: PeekValue): { label: string; tone: Tone; kind: string } => {
    const arrives = dateKey.format(new Date(value.checkIn)) === businessDate
    const departs = dateKey.format(new Date(value.checkOut)) === businessDate
    if (value.state === 'checked_out')
      return { label: say(props, 'peek.past'), tone: 'neutral', kind: 'past' }
    if (value.state === 'checked_in')
      return departs
        ? { label: say(props, 'peek.departing'), tone: 'warning', kind: 'departing' }
        : { label: say(props, 'peek.inHouse'), tone: 'info', kind: 'in-house' }
    return arrives
      ? { label: say(props, 'peek.arriving'), tone: 'info', kind: 'arriving' }
      : { label: say(props, 'peek.booked'), tone: 'neutral', kind: 'booked' }
  }
  const guestsOf = (value: PeekValue) =>
    [
      value.adults ? say(props, 'peek.adults', { count: value.adults }) : '',
      value.children ? say(props, 'peek.children', { count: value.children }) : '',
    ]
      .filter(Boolean)
      .join(' · ')
  // The reservation or its folio, or one of their steps (`dialog`), on the record's own page.
  const pageHref = (template: string, id: string, dialog?: string) => {
    const url = new URL(template.replace('{id}', encodeURIComponent(id)), 'http://plan.invalid')
    if (dialog) url.searchParams.set('dialog', dialog)
    // Back from the record returns to this plan, peek and nights; the server render and the browser agree on it.
    url.searchParams.set('returnTo', store.at())
    return `${url.pathname}${url.search}`
  }
  // Money is taken where it belongs: a guarantee on the reservation before the guest is in, and what the
  // folio still owes on the folio. A stay with neither to take offers no money command.
  const commands = (kind: string, value: PeekValue) => {
    const link = (label: string, href: string, variant: 'primary' | 'secondary' = 'secondary') =>
      LinkButton({ label, href, variant })
    const owing =
      may.payment && links.folio && value.folio?.known && Number(value.folio.due ?? 0) > 0
        ? link(say(props, 'peek.collect'), pageHref(links.folio, value.folio.id, 'payment'))
        : null
    const guarantee =
      value.guarantee.kind === 'none' &&
      ((kind === 'booked' && may.deposit) || (kind === 'arriving' && may.guarantee))
        ? link(
            say(props, kind === 'booked' ? 'peek.deposit' : 'peek.guarantee'),
            pageHref(links.reservation, value.id, kind === 'booked' ? 'deposit' : 'guarantee'),
          )
        : null
    if (kind === 'arriving')
      return [
        may.checkIn
          ? link(say(props, 'peek.checkIn'), pageHref(links.reservation, value.id, 'checkIn'), 'primary')
          : null,
        guarantee ?? owing,
      ].filter(Boolean)
    if (kind === 'booked')
      return [
        may.amend ? link(say(props, 'peek.amend'), pageHref(links.reservation, value.id, 'amend')) : null,
        guarantee,
      ].filter(Boolean)
    if (kind === 'departing')
      return [
        may.checkout
          ? link(say(props, 'peek.checkout'), pageHref(links.reservation, value.id, 'checkout'), 'primary')
          : null,
        owing,
      ].filter(Boolean)
    if (kind === 'in-house')
      return [
        may.move ? link(say(props, 'peek.move'), pageHref(links.reservation, value.id, 'move')) : null,
        owing,
      ].filter(Boolean)
    return []
  }
  const summaryOf = (value: PeekValue) => {
    const due = !value.folio
      ? say(props, 'peek.noFolio')
      : !props.dueSource
        ? say(props, 'peek.dueHidden')
        : !value.folio.known
          ? say(props, 'peek.dueUnknown')
          : money(value.folio.due ?? '0', value.currency)
    const notes = [
      ...(value.arrival.expectedTime
        ? [{ id: 'eta', label: say(props, 'peek.eta'), value: value.arrival.expectedTime }]
        : []),
      ...(value.arrival.early
        ? [{ id: 'early', label: say(props, 'peek.request'), value: say(props, 'peek.early') }]
        : []),
      ...(value.arrival.note
        ? [{ id: 'note', label: say(props, 'peek.arrivalNote'), value: value.arrival.note }]
        : []),
      ...(value.benefits.tier
        ? [
            {
              id: 'loyalty',
              label: say(props, 'peek.loyalty'),
              value: [value.benefits.tier, value.benefits.program].filter(Boolean).join(' · '),
            },
          ]
        : []),
    ]
    return Stack({
      items: [
        DescriptionList({
          label: say(props, 'peek.stay'),
          columns: 2,
          items: [
            { id: 'arrival', label: say(props, 'peek.checkInAt'), value: when(value.checkIn) },
            { id: 'departure', label: say(props, 'peek.checkOutAt'), value: when(value.checkOut) },
            {
              id: 'nights',
              label: say(props, 'peek.nights'),
              value: say(props, 'nights', { count: value.nights }),
            },
            { id: 'guests', label: say(props, 'peek.guests'), value: guestsOf(value) || '—' },
          ],
        }),
        DescriptionList({
          label: say(props, 'peek.room'),
          columns: 2,
          items: [
            {
              id: 'room',
              label: say(props, 'peek.room'),
              value: value.room?.code ?? say(props, 'peek.unassigned'),
            },
            { id: 'type', label: say(props, 'peek.roomType'), value: value.roomType?.name ?? '—' },
          ],
        }),
        DescriptionList({
          label: say(props, 'peek.payment'),
          columns: 2,
          items: [
            { id: 'total', label: say(props, 'peek.total'), value: money(value.amountTotal, value.currency) },
            { id: 'due', label: say(props, 'peek.due'), value: due },
            {
              id: 'guarantee',
              label: say(props, 'peek.guaranteeLabel'),
              value: say(props, `guarantee.${value.guarantee.kind}`),
            },
            {
              id: 'source',
              label: say(props, 'peek.source'),
              value: props.words[`provider.${value.source}`] ?? value.source,
            },
          ],
        }),
        ...(notes.length
          ? [DescriptionList({ label: say(props, 'peek.notes'), columns: 1, items: notes })]
          : []),
      ],
    })
  }

  const view = (): TemplateResult => {
    const code = store.peek()
    if (!code) return html``
    const current = store.summary()
    const known = store.peeked()
    const state = current?.code === code ? current.state : 'loading'
    const value = current?.code === code && current.state === 'ready' ? current.value : null
    const status = value ? stateOf(value) : null
    const booked = value ? value.state === 'confirmed' : known ? known.stay.kind === 'booked' : true
    const order = store.sameArrival().map((stay) => stay.code)
    const index = order.indexOf(code)
    const step = (other: string | undefined, label: string) => ({
      label,
      href: other ? store.peekHref(other) : null,
    })
    const steps =
      index >= 0 && order.length > 1
        ? {
            previous: step(order[index - 1], say(props, 'peek.previous')),
            next: step(order[index + 1], say(props, 'peek.next')),
          }
        : {}
    const body =
      state === 'error'
        ? Notice({
            title: say(props, 'peek.failedTitle'),
            message: say(props, 'peek.failedMessage'),
            tone: 'danger',
            actions: Button({
              id: `${ROOM_PLAN_PEEK_ID}-retry`,
              label: say(props, 'retry'),
              variant: 'secondary',
            }),
          })
        : state === 'missing'
          ? Notice({
              title: say(props, 'peek.missingTitle'),
              message: say(props, 'peek.missingMessage'),
              tone: 'info',
            })
          : value
            ? summaryOf(value)
            : ''
    const items = value && status ? commands(status.kind, value) : []
    return Peek({
      id: ROOM_PLAN_PEEK_ID,
      eyebrow: value?.code ?? null,
      title: value?.guest.name || known?.stay.guest || say(props, 'peek.title'),
      status:
        value && status
          ? Inline({
              items: [
                Badge({ label: status.label, tone: status.tone }),
                ...(value.guarantee.kind === 'none'
                  ? [Badge({ label: say(props, 'guarantee.none'), tone: 'warning' })]
                  : []),
                ...(value.benefits.vip ? [Badge({ label: say(props, 'peek.vip'), tone: 'info' })] : []),
              ],
            })
          : undefined,
      body,
      actions: items.length ? ActionGroup({ actions: items, label: say(props, 'peek.actions') }) : undefined,
      record: {
        label: say(props, booked ? 'peek.openReservation' : 'peek.openStay'),
        href: pageHref(links.reservation, code),
      },
      closeLabel: say(props, 'peek.close'),
      closeHref: store.at({ peek: null }),
      ...steps,
      loading: state === 'loading' ? { label: say(props, 'peek.loading') } : null,
    })
  }

  return {
    view,
    mount: ({ root, lifetime }: IslandMountContext) => {
      if (!(root instanceof HTMLElement)) return
      hold(props, store, lifetime)
      const layout = root.closest<HTMLElement>('[data-ui="peek-layout"]')
      if (layout) lifetime.addEventListener('abort', attachPeekInteractions(layout))
      root.addEventListener(
        'click',
        (event) => {
          if (event.target instanceof Element && event.target.closest(`#${ROOM_PLAN_PEEK_ID}-retry`)) {
            store.retryPeek()
            return
          }
          const target = planLink(event, props)
          if (!target) return
          const { link, url } = target
          if (link.id === `${ROOM_PLAN_PEEK_ID}-close`) {
            event.preventDefault()
            store.closePeek()
          } else if (link.closest('[data-ui="peek-tools"]') && url.searchParams.get('peek')) {
            event.preventDefault()
            store.openPeek(url.searchParams.get('peek')!)
          }
        },
        { signal: lifetime },
      )
    },
  }
}
