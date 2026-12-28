import type { Row } from '@faifoapp/ketjs'
import { Inline, Link, LinkButton, ListChrome, Stack } from 'faifo-design'
import { Section } from '../../../../../../ui/client/kit.ts'
import { filterChips, filterMenu } from '../../../../../../ui/link-filters.tsx'
import { orderHref, proofHref } from '../../links.ts'
import { str, type Tools } from './tools.tsx'

const STATES = ['pending', 'held', 'received', 'handed', 'withdrawn', 'rejected']

/** The filters that narrow the queue by fund and state; each choice is a link to its address. */
function filters({ answer, funds, label, _ }: Tools) {
  const { page, filter } = answer.links
  const url = new URL(page, 'http://ket.local')
  const byFund = funds.map((row) => ({ value: str(row.id), label: str(row.name) }))
  const byState = STATES.map((state) => ({ value: state, label: label(state) }))
  const chip = (name: string, title: string, choices: typeof byFund, value: string) => {
    const chosen = choices.find((choice) => choice.value === value)
    return chosen ? [{ names: [name], label: title, value: chosen.label }] : []
  }
  return (
    <ListChrome
      filtersLabel={label('filter')}
      filterMenus={[
        filterMenu({
          id: 'collections-fund',
          url,
          name: 'fundId',
          label: label('fundId'),
          allLabel: label('all'),
          choices: byFund,
        }),
        filterMenu({
          id: 'collections-state',
          url,
          name: 'state',
          label: label('state'),
          allLabel: label('all'),
          choices: byState,
        }),
      ]}
      status={filterChips({
        url,
        label: label('filter'),
        clearLabel: _('backend.search.clearFilters'),
        filters: [
          ...chip('fundId', label('fundId'), byFund, filter.fundId),
          ...chip('state', label('state'), byState, filter.state),
        ],
      })}
    />
  )
}

/** The proof of one collection: a link to the stored file, and one to attach it when the reader may. */
function proof(tools: Tools, row: Row) {
  const { answer, label } = tools
  return (
    <Inline
      items={[
        row.proof && /^(https?:\/\/|\/files\/)/.test(str(row.proof)) ? (
          <LinkButton href={str(row.proof)} variant="tertiary" label={label('proof')} />
        ) : null,
        answer.canProof ? (
          <LinkButton
            href={proofHref(answer.links, row.id)}
            variant="tertiary"
            label={label('uploadProof')}
          />
        ) : null,
      ]}
    />
  )
}

/** The collections, newest first, with the filter, the actions that settle a pending one and the pager. */
export function queueSection(tools: Tools) {
  const { answer, label, link, table, amountColumn, stateColumn } = tools
  const { data, links } = answer
  return (
    <Section
      title={label('title')}
      body={
        <Stack
          items={[
            filters(tools),
            table(data.rows as Row[], [
              {
                key: 'order',
                label: label('orderId'),
                cell: (row: Row) => <Link href={orderHref(links, row.orderId)} label={str(row.orderName)} />,
              },
              { key: 'method', label: label('method'), cell: (row) => label(str(row.method)) },
              amountColumn,
              stateColumn,
              { key: 'custodian', label: label('custodianId'), cell: (row) => str(row.custodianName) },
              { key: 'proof', label: label('uploadProof'), cell: (row) => proof(tools, row) },
              { key: 'reference', label: label('reference'), cell: (row) => str(row.reference) },
              {
                key: 'actions',
                label: '',
                cell: (row) =>
                  row.state === 'pending' ? (
                    <Inline
                      items={
                        Number(row.confirmedAmount) > 0
                          ? [link('closeBank', row)]
                          : [link('withdraw', row), link('reject', row)]
                      }
                    />
                  ) : (
                    ''
                  ),
              },
            ]),
            <ListChrome
              pager={{
                label: label('title'),
                summary: `${str(data.total)} · ${str(data.page)} / ${str(data.pages)}`,
                previousHref: links.previous,
                nextHref: links.next,
                previousLabel: label('previous'),
                nextLabel: label('next'),
              }}
            />,
          ]}
        />
      }
    />
  )
}
