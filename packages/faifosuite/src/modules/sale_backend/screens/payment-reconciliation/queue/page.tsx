import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, Button, DataTable, Link, LinkButton, ListChrome, Notice, Stack } from 'faifo-design'
import type { Frame } from '../../../../../ui/page-kit.ts'
import { ListPage, RecordForm, shell } from '../../../../../ui/page-kit.ts'
import { PaymentReferenceCell } from '../../../../../ui/payment-dialogs.tsx'
import { SCOPE_KEYS } from '../../../../../ui/scope.ts'
import { paymentDay, paymentMoney } from '../../order-payments/display.ts'
import { orderPaymentProofHref } from '../../order-payments/paths.ts'
import { orderLink, queuePath } from '../paths.ts'
import { iconX } from 'faifo-design/icons'
import type { Filters, QueueData } from '../types.ts'
import { labelOf, methodOf } from '../labels.ts'
import { queueFilters } from './components/filters.tsx'

export const PAGE_SIZE = 30

export type PaymentQueueProps = {
  href: string
  filters: Filters
  data: QueueData | null
  action: { reconcile: boolean; reject: boolean }
}

export function paymentQueuePage(
  _: Translator,
  frame: Frame,
  { href, filters, data, action }: PaymentQueueProps,
) {
  const url = new URL(href)
  const label = labelOf(_)
  const title = label('reconcileTitle')
  const filtered = Boolean(filters.method || filters.from || filters.to)
  return shell(
    _,
    title,
    <ListPage
      variant="operational"
      frame={{ ...frame, chrome: {} }}
      context={null}
      title={title}
      controls={queueFilters(_, url, filters)}
      footer={
        data && (filters.offset || data.hasMore) ? (
          <ListChrome
            pager={{
              label: title,
              previousHref: filters.offset
                ? queuePath(url, { offset: Math.max(0, filters.offset - PAGE_SIZE) })
                : null,
              nextHref: data.hasMore ? queuePath(url, { offset: filters.offset + PAGE_SIZE }) : null,
              previousLabel: label('previous'),
              nextLabel: label('next'),
            }}
          />
        ) : undefined
      }
      body={
        <Stack
          items={[
            <Notice tone="info" title={label('steps')} message={label('stepsHint')} announcement="off" />,
            data ? (
              <DataTable
                title={label('queue')}
                rows={data.items}
                id={(row) => row.id}
                responsive="stack"
                emptyTitle={filtered ? label('queueNoMatch') : label('queueEmpty')}
                emptyMessage={filtered ? label('queueNoMatchHint') : label('queueEmptyHint')}
                columns={[
                  { key: 'id', label: label('id'), kind: 'identifier', cell: (row) => row.id },
                  {
                    key: 'order',
                    label: label('order'),
                    cell: (row) => (
                      <Link
                        href={orderLink(url, row.orderId)}
                        label={[row.orderName, row.customer].filter(Boolean).join(' · ')}
                      />
                    ),
                  },
                  { key: 'method', label: label('method'), cell: (row) => methodOf(_, row.method) },
                  {
                    key: 'amount',
                    label: label('amount'),
                    kind: 'currency',
                    align: 'end',
                    cell: (row) => paymentMoney(_.locale, row.amount, row.currency),
                  },
                  {
                    key: 'date',
                    label: label('date'),
                    kind: 'date',
                    cell: (row) => paymentDay(_.locale, row.date),
                  },
                  { key: 'actor', label: label('actor'), cell: (row) => row.actor ?? '—' },
                  {
                    key: 'reference',
                    label: label('reference'),
                    cell: (row) => {
                      const proof = row.proof
                      const scope = new URLSearchParams()
                      if (proof) {
                        for (const key of SCOPE_KEYS)
                          for (const value of url.searchParams.getAll(key)) scope.append(key, value)
                      }
                      return (
                        <PaymentReferenceCell
                          reference={row.reference}
                          proof={
                            proof
                              ? {
                                  href: orderPaymentProofHref(row.id, scope),
                                  label: proof.mimetype.startsWith('image/')
                                    ? label('openProof')
                                    : proof.name || label('openProof'),
                                  alt: proof.name,
                                  isImage: proof.mimetype.startsWith('image/'),
                                }
                              : null
                          }
                        />
                      )
                    },
                  },
                  {
                    key: 'actions',
                    label: label('actions'),
                    kind: 'actions',
                    cell: (row) => {
                      const subpath = '/' + encodeURIComponent(row.id)
                      return (
                        <ActionGroup
                          actions={[
                            action.reconcile ? (
                              <Button
                                type="submit"
                                form={`reconcile-${row.id}`}
                                label={label('reconcile')}
                                variant="secondary"
                                size="compact"
                              />
                            ) : null,
                            action.reject ? (
                              <LinkButton
                                href={queuePath(url, { subpath: subpath + '/reject' })}
                                label={label('reject')}
                                variant="tertiary"
                                size="compact"
                                icon={iconX}
                              />
                            ) : null,
                            // The button above submits this form, so the row keeps one line of actions.
                            action.reconcile ? (
                              <RecordForm
                                id={`reconcile-${row.id}`}
                                action={queuePath(url, { subpath: subpath + '/reconcile' })}
                                fields={[]}
                                submit={label('reconcile')}
                                submitVariant="secondary"
                                submitPlacement="external"
                                layout="inline"
                                inPlace={{ unknownResult: label('unknownResult') }}
                              />
                            ) : null,
                          ]}
                        />
                      )
                    },
                  },
                ]}
              />
            ) : (
              <Notice
                tone="warning"
                title={label('unavailable')}
                message=""
                actions={<LinkButton href={queuePath(url)} label={label('retry')} />}
              />
            ),
          ]}
        />
      }
    />,
    { ...frame, chrome: null, topbar: false },
  )
}
