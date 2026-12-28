// The record list: views, filters, sort and pages live in the address; rows are read for it.
import { SelectionForm } from '../../../../ui/client/crm-sales-markup.tsx'
import { ActionMenu, LinkButton, ListChrome, ListPage, Stack, Text } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import { signal } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { NativeLinks, PoliteStatus } from '../../../../ui/client/island-markup.tsx'
import { adminSalesRoutes } from '../routes.mjs'
import { createScreenFilter } from '../shared/filter.tsx'
import { salesIsland, type ScreenApi } from '../shared/screen-island.tsx'
import type { Kit } from '../shared/kit.tsx'
import type { BulkResult, CasesPage, SalesPageProps } from '../shared/types.ts'
import { casesDialog } from './components/dialogs.tsx'
import { caseTable, type Selection } from './components/table.tsx'
import { createCaseList } from './list.ts'
import { caseFilters, caseSorts, caseViews, sortOf, viewOf } from './query.ts'

export type CasesProps = SalesPageProps & { list?: CasesPage }

const bulkResults = (k: Kit, rows: BulkResult[]) =>
  k.table({
    title: k.t('Kết quả từng hồ sơ', 'Per-record results'),
    rows,
    columns: [
      { key: 'id', label: k.t('Hồ sơ', 'Record'), priority: 'primary', cell: (row) => row.id },
      {
        key: 'state',
        label: k.t('Kết quả', 'Outcome'),
        cell: (row) =>
          row.state === 'skipped'
            ? k.badge(k.t('Bỏ qua', 'Skipped'), 'warning')
            : k.badge(k.t('Đã phân công', 'Assigned'), 'positive'),
      },
      { key: 'message', label: k.t('Chi tiết', 'Detail'), wrap: true, cell: (row) => row.message },
    ],
  })

const headerActions = (k: Kit): JSXChild => {
  const { t, model } = k
  const exportHref = adminSalesRoutes.exportHref(k.query.toString())
  return k.group([
    model.can.write
      ? LinkButton({
          label: t('Tạo lead', 'Create lead'),
          href: k.href('lead-new'),
          variant: 'primary',
          icon: iconPlus,
        })
      : null,
    model.can.admin ? (
      ActionMenu({
        id: 'crm-sales-data',
        label: t('Dữ liệu', 'Data'),
        triggerLabel: t('Dữ liệu', 'Data'),
        items: [
          { id: 'import', label: t('Nhập hồ sơ', 'Import records'), href: k.here({ dialog: 'import' }) },
          {
            id: 'intake',
            label: t('Tiếp nhận lead từ nguồn', 'Lead intake'),
            href: k.href('lead-new', { dialog: 'intake' }),
          },
          { id: 'export', label: t('Xuất JSON theo bộ lọc', 'Export filtered JSON'), href: exportHref },
        ],
      })
    ) : (
      <NativeLinks>
        {LinkButton({ label: t('Xuất JSON', 'Export JSON'), href: exportHref, variant: 'secondary' })}
      </NativeLinks>
    ),
  ])
}
export const casesIsland = salesIsland((api: ScreenApi) => {
  const { props, store, t, go } = api
  const list = createCaseList(store, props.lang, (props as CasesProps).list, store.address.peek())
  // Selection belongs to the rows on screen; other rows clear it.
  const selection = signal<Selection>({ ids: [], anchor: null })
  let selectedFrom: CasesPage | undefined
  const filter = createScreenFilter({
    id: 'crm-cases-filter',
    labels: {
      ...props.labels,
      searchPlaceholder: t('Tìm tên, mã, khách hoặc điện thoại', 'Find a title, ID, customer or phone'),
    },
    address: () => new URLSearchParams(store.address()),
    params: () => caseFilters(store.model(), props.lang),
    apply: (change, mode) => go(api.kit().here(change), mode),
    stale: () => list.waiting(),
  })

  const chrome = (k: Kit, page: CasesPage | undefined): JSXChild => {
    const view = viewOf(k.query),
      sort = sortOf(k.query)
    const kept = Object.fromEntries(
      [...k.query].filter(([key]) => !['screen', 'sort', 'page', 'dialog', 'ids', 'preview'].includes(key)),
    )
    const selected = selection().ids.length
    return ListChrome({
      query: filter.view(),
      facets: caseViews(t).map((one) => ({
        id: one.id,
        label: one.label,
        href: k.here({ view: one.id === 'all' ? null : one.id, state: null, page: null }),
        active: one.id === view,
        count: page?.counts.view[one.id],
      })),
      sort: {
        id: 'crm-cases-sort',
        action: k.here().split('?')[0]!,
        name: 'sort',
        label: t('Sắp xếp', 'Sort'),
        submitLabel: t('Áp dụng', 'Apply'),
        choices: caseSorts(t).map((one) => ({ ...one, selected: one.value === sort })),
        hidden: kept,
      },
      ...(k.model.can.admin
        ? {
            bulk: {
              form: 'crm-sales-selection',
              selectedCount: selected,
              summary: t(
                `${selected} hồ sơ được chọn trên trang`,
                `${selected} records selected on this page`,
              ),
              clearLabel: t('Bỏ chọn', 'Clear selection'),
              actions: [{ id: 'assign', label: t('Xem trước phân công', 'Review assignment') }],
            },
          }
        : {}),
    })
  }

  const range = (page: CasesPage) => {
    const from = (page.page - 1) * page.query.pageSize
    return page.total ? `${from + 1}–${from + page.rows.length} / ${page.total}` : '0'
  }

  return {
    page: (k) => {
      const page = list.page()
      if (page !== selectedFrom) {
        selectedFrom = page
        if (selection.peek().ids.length) queueMicrotask(() => selection.set({ ids: [], anchor: null }))
      }
      const bulk = k.env.notice?.bulk ?? []
      return ListPage({
        title: t('Hồ sơ bán hàng', 'Sales records'),
        variant: 'operational',
        headerActions: headerActions(k),
        controls: chrome(k, page),
        body: Stack({
          items: k.present<JSXChild>([
            k.notices(),
            bulk.length ? bulkResults(k, bulk) : null,
            k.model.can.admin ? <SelectionForm id="crm-sales-selection" action={k.here()} /> : null,
            caseTable(k, page, {
              waiting: list.waiting(),
              selection: k.model.can.admin ? selection() : null,
              onSelect: (ids, anchor) => selection.set({ ids, anchor }),
            }),
            <PoliteStatus>{Text({ visuallyHidden: true, children: page ? range(page) : '' })}</PoliteStatus>,
          ]),
        }),
        footer: page
          ? ListChrome({
              pager: {
                label: t('Phân trang hồ sơ', 'Record pagination'),
                summary: range(page),
                previousHref: page.page > 1 ? k.here({ page: page.page > 2 ? page.page - 1 : null }) : null,
                nextHref: page.page < page.pages ? k.here({ page: page.page + 1 }) : null,
                previousLabel: k.tableLabels.previousPage,
                nextLabel: k.tableLabels.nextPage,
              },
            })
          : undefined,
      })
    },
    dialog: casesDialog,
    mount: (mounted) => {
      const { root, lifetime } = mounted
      filter.mount(mounted)
      root.addEventListener(
        'submit',
        (event) => {
          const form = event.target
          if (!(form instanceof HTMLFormElement) || form.method !== 'get') return
          event.preventDefault()
          if (form.id === 'crm-sales-selection') {
            const { ids } = selection.peek()
            if (ids.length) go(api.kit().here({ dialog: 'bulk', ids: ids.join(',') }))
            return
          }
          const sort = new FormData(form, event.submitter).get('sort')
          if (typeof sort === 'string')
            go(api.kit().here({ sort: sort === 'updated' ? null : sort, page: null }))
        },
        { signal: lifetime },
      )
      root.addEventListener(
        'reset',
        (event) => {
          if (event.target instanceof HTMLFormElement && event.target.id === 'crm-sales-selection')
            selection.set({ ids: [], anchor: null })
        },
        { signal: lifetime },
      )
    },
    dispose: () => {
      filter.dispose()
      list.dispose()
    },
  }
})
