// The import batches' list, as `crm.import.list` answers it.
import type { Row } from '@faifoapp/ketjs'
import {
  BATCHES_PATH,
  BATCH_STATES,
  WIZARD_PATH,
  amount,
  batchPath,
  linkFrom,
  say,
  statusText,
  statusTone,
  timeText,
} from '../../import/model.ts'
import { rowsOf } from '../../list/read.ts'
import type { ListSpec } from '../../list/read.ts'

/** A draft opens where its preparation stopped; any other batch opens its results. */
const opens = (from: string, batch: Row) =>
  ['draft', 'ready'].includes(String(batch.state))
    ? linkFrom(from, WIZARD_PATH, { id: batch.id, step: batch.state === 'ready' ? 'review' : 'mapping' })
    : linkFrom(from, batchPath(batch.id))

export const batchList: ListSpec = {
  screen: 'batches',
  path: BATCHES_PATH,
  grant: 'crm.import.list',
  pageSize: 50,
  params: {
    search: 'search',
    page: { name: 'offset', by: 'offset' },
    filters: ['state'],
    overlay: [],
    pin: [],
  },
  search: ['Tìm theo tên lô', 'Search by batch name'],
  total: ['{total} lô nhập', '{total} batches'],
  empty: ['Chưa có lô nhập nào', 'No imports yet'],
  emptyHint: [
    'Tải file hoặc dán bảng tính để tạo hồ sơ bán hàng hàng loạt.',
    'Upload a file or paste a spreadsheet to create sales records in bulk.',
  ],
  columns: (_, lang) => [
    {
      key: 'name',
      label: say({ lang }, 'Lô nhập', 'Batch'),
      format: { kind: 'text', field: 'name' },
      priority: 'primary',
    },
    {
      key: 'state',
      label: say({ lang }, 'Trạng thái', 'Status'),
      format: {
        kind: 'status',
        field: 'state',
        tones: Object.fromEntries(
          BATCH_STATES.map((state) => [
            state,
            { label: statusText({ lang }, state), tone: statusTone(state) },
          ]),
        ),
      },
      kind: 'status',
    },
    {
      key: 'progress',
      label: say({ lang }, 'Đã xử lý / số dòng', 'Processed / rows'),
      format: { kind: 'text', field: 'progress' },
      kind: 'number',
      align: 'end',
    },
    {
      key: 'createdAt',
      label: say({ lang }, 'Tạo lúc', 'Created'),
      format: { kind: 'text', field: 'createdAt' },
      kind: 'date',
    },
  ],
  filters: ({ lang }) => [
    {
      param: 'state',
      label: say({ lang }, 'Trạng thái', 'Status'),
      options: BATCH_STATES.map((state) => ({ value: state, label: statusText({ lang }, state) })),
    },
  ],
  read: async ({ ctx, url, req, lang, search, offset, limit, chosen }) => {
    const result = (await ctx.call(
      'crm.import.list',
      { offset, limit, search, state: chosen('state') },
      url,
      req,
    )) as Row
    return {
      rows: rowsOf(result.rows, (batch) => ({
        id: String(batch.id),
        detailHref: opens(url.href, batch),
        name: String(batch.name),
        state: String(batch.state),
        progress: `${amount(lang, batch.cursor)} / ${amount(lang, batch.total)}`,
        createdAt: timeText(lang, batch.createdAt),
      })),
      total: Number(result.total ?? 0),
      offset: Number(result.offset ?? offset),
    }
  },
}
