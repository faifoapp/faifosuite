import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { ActionGroup, LinkButton, Stack } from 'faifo-design'
import type { RowListProps } from '../../../ui/client/row-list-island.tsx'
import { type Frame, ListPage, shell } from '../../../ui/page-kit.ts'
import { rowListIslands } from '../../../ui/row-list-islands.ts'
import type { PageAction, PageBlock, PageForm } from './page-data.ts'
import { filterForm, pageBlock } from './page-view.tsx'

export type AccountingListData = {
  title: string
  list: RowListProps
  create?: { label: string; path: string } | null
  description?: string
  actions?: PageAction[]
  filter?: PageForm | null
  /** Work that belongs with the list, under its pager. */
  blocks?: PageBlock[]
}

/** One accounting list, drawn as the sales order list is: title and create, filters, rows, pager. */
export const accountingListView = (_: Translator, frame: Frame, data: AccountingListData): TemplateResult => {
  const islands = rowListIslands(data.list)
  const page = { ...frame, chrome: data.create ? { create: data.create } : {} }
  return shell(
    _,
    data.title,
    <ListPage
      variant="operational"
      frame={page}
      title={data.title}
      description={data.description}
      actions={
        data.actions?.length ? (
          <ActionGroup
            actions={data.actions.map((item) => (
              <LinkButton label={item.label} href={item.href} variant={item.variant ?? 'secondary'} />
            ))}
          />
        ) : undefined
      }
      controls={
        data.filter ? <Stack items={[filterForm(_, data.filter), islands.controls]} /> : islands.controls
      }
      body={
        data.blocks?.length ? (
          <Stack
            gap="loose"
            items={[
              <Stack items={[islands.body, islands.footer]} />,
              ...data.blocks.map((item) => pageBlock(_, item)),
            ]}
          />
        ) : (
          islands.body
        )
      }
      footer={data.blocks?.length ? undefined : islands.footer}
    />,
    { ...page, chrome: null, topbar: false },
  )
}
