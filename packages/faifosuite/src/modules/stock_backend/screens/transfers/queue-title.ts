// Each kind of transfer has a menu entry that opens the list on its preset (K21).
const QUEUES = {
  receipts: { title: 'menu.receipts', chip: 'transfer.kind.incoming' },
  deliveries: { title: 'menu.deliveries', chip: 'transfer.kind.outgoing' },
  internal: { title: 'menu.internalTransfers', chip: 'transfer.kind.internal' },
} as const

type Queue = (typeof QUEUES)[keyof typeof QUEUES]

/** The one kind of transfer the address narrows the list to, if it does. */
export const transferQueue = (url: URL): Queue | undefined => {
  const kinds = url.searchParams.getAll('preset').filter((preset) => preset in QUEUES)
  return kinds.length === 1 ? QUEUES[kinds[0] as keyof typeof QUEUES] : undefined
}

export const transferQueueTitle = (url: URL): Queue['title'] | undefined => transferQueue(url)?.title
