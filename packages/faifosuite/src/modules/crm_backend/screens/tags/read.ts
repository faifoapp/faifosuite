// The tag catalogue's list, as `crm.tag.catalogue` answers it.
import type { Row } from '@faifoapp/ketjs'
import type { FaifoTableColumn } from 'faifo-design'
import { TAGGED_PATH, TAGS_PATH, linkFrom, say } from '../../import/model.ts'
import type { Lang } from '../../import/model.ts'
import { rowsOf } from '../../list/read.ts'
import type { ListSpec } from '../../list/read.ts'

const number = (key: string, label: string): FaifoTableColumn => ({
  key,
  label,
  format: { kind: 'number', field: key },
  kind: 'number',
  align: 'end',
})

const filters = (lang: Lang) => [
  { value: 'similar', label: say({ lang }, 'Gần giống nhau', 'Near duplicates') },
  { value: 'unused', label: say({ lang }, 'Không dùng 90 ngày', 'Unused for 90 days') },
  { value: 'archived', label: say({ lang }, 'Đã lưu trữ', 'Archived') },
]

export const tagList: ListSpec = {
  screen: 'tags',
  path: TAGS_PATH,
  grant: 'crm.tag.catalogue',
  pageSize: 50,
  params: {
    search: 'search',
    page: { name: 'offset', by: 'offset' },
    filters: ['filter'],
    overlay: ['dialog', 'tagId', 'targetId'],
    pin: [],
  },
  search: ['Tìm theo tên nhãn', 'Search by tag name'],
  total: ['{total} nhãn', '{total} tags'],
  empty: ['Chưa có nhãn hồ sơ', 'No record tags yet'],
  emptyHint: [
    'Nhãn giúp nhóm hồ sơ bán hàng theo nguồn, chương trình hoặc nhu cầu.',
    'Tags group sales records by source, campaign or need.',
  ],
  columns: (_, lang) => [
    {
      key: 'name',
      label: say({ lang }, 'Nhãn', 'Tag'),
      format: { kind: 'text', field: 'name' },
      priority: 'primary',
    },
    number('open', say({ lang }, 'Hồ sơ mở', 'Open records')),
    {
      key: 'winRate',
      label: say({ lang }, 'Tỉ lệ thắng', 'Win rate'),
      format: { kind: 'text', field: 'winRate' },
      kind: 'number',
      align: 'end',
    },
    number('batches', say({ lang }, 'Lô nhập', 'Batches')),
  ],
  filters: ({ lang }) => [
    { param: 'filter', label: say({ lang }, 'Hiển thị', 'Show'), options: filters(lang) },
  ],
  read: async ({ ctx, url, req, search, offset, chosen }) => {
    const [result, edits] = await Promise.all([
      ctx.call('crm.tag.catalogue', { offset, search, filter: chosen('filter') }, url, req) as Promise<Row>,
      ctx.allows('crm.tag.save', url, req),
    ])
    return {
      rows: rowsOf(result.rows, (tag) => ({
        id: String(tag.id),
        // The tag opens over this same query, so closing it returns to these rows.
        detailHref: edits
          ? linkFrom(url.href, url.href, { tagId: tag.id })
          : linkFrom(url.href, TAGGED_PATH, { tagId: tag.id }),
        name: String(tag.name),
        open: Number(tag.open ?? 0),
        winRate: `${Math.round(Number(tag.winRate ?? 0) * 100)}%`,
        batches: Number(tag.batches ?? 0),
      })),
      total: Number(result.total ?? 0),
      offset: Number(result.offset ?? offset),
    }
  },
}
