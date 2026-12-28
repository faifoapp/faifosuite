import { instant, words } from '../../../mail_backend/screens/shared/format.ts'
import { readWorkList, workListContext } from '../../../mail_backend/screens/shared/work-list.ts'
import { deliveryTitle, recipients } from './components/columns.ts'
import { outboxList } from './list.ts'
import type { DeliveryModalData } from './types.ts'

export const readOutbox = readWorkList(outboxList)

export const deliveryContext = workListContext<DeliveryModalData>(
  outboxList,
  ['mail_transport_backend.'],
  async (row, own) => {
    const state = words(row, 'state')
    const may = async (name: string, states: string[]) =>
      states.includes(state) && (await own.ctx.allows(name, own.url, own.req)) === true
    const [retry, cancel] = await Promise.all([
      may('mail_transport.retry', ['failed', 'retryable']),
      may('mail_transport.cancel', ['queued']),
    ])
    return {
      record: {
        id: words(row, 'id'),
        title: deliveryTitle(own._, row),
        recipients: recipients(row),
        target: words(row, 'targetName'),
        state,
        attempts: String(Number(row.attempts ?? 0)),
        queuedAt: instant(own, row.queuedAt),
        sentAt: instant(own, row.sentAt),
        providerId: words(row, 'providerMessageId'),
        failed: row.failureCode != null,
      },
      permissions: { retry, cancel },
    }
  },
)
