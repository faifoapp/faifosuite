// The tagged records' list, as `crm.case.tagged` answers it.
import type { Row } from '@faifoapp/ketjs'
import { messages } from '../../../crm/messages.ts'
import { TAGGED_PATH, casePath, linkFrom, readObject, records, say } from '../../import/model.ts'
import type { Lang } from '../../import/model.ts'
import { rowsOf } from '../../list/read.ts'
import type { ListRequest, ListSpec } from '../../list/read.ts'

/** A seeded stage keeps its English name until someone renames it; until then it reads in the reader's language. */
const stageName = (lang: Lang, row: Row) => {
  const key = `stage.${String(row.stageCode ?? '')}`
  const name = String(row.stageName ?? '')
  const seeded = (messages.en as Record<string, string>)[key]
  return (seeded && name === seeded && (messages[lang] as Record<string, string>)[key]) || name || '—'
}

/** The tags to filter by or to put on records, with the one the address names even when it is archived. */
export const tagChoices = async ({ ctx, url, req }: Pick<ListRequest, 'ctx' | 'url' | 'req'>) => {
  const options = (await ctx.call('crm.import.options', {}, url, req)) as Row
  const choices = records(options.tags).map((tag) => ({ value: String(tag.id), label: String(tag.name) }))
  const asked = url.searchParams.get('tagId')
  if (!asked || choices.some((choice) => choice.value === asked)) return choices
  if (!(await ctx.allows('crm.tag.catalogue', url, req))) return choices
  const found = (await ctx.call('crm.tag.catalogue', { id: asked }, url, req)) as Row
  const tag = readObject<Row | null>(found.selected, null)
  return tag ? [...choices, { value: asked, label: String(tag.name) }] : choices
}

export const taggedList: ListSpec = {
  screen: 'records',
  path: TAGGED_PATH,
  grant: 'crm.case.tagged',
  pageSize: 50,
  params: {
    search: 'search',
    page: { name: 'offset', by: 'offset' },
    filters: ['tagId', 'untagged'],
    overlay: ['dialog'],
    pin: ['batchId'],
  },
  search: ['Tìm theo tên hồ sơ', 'Search by record name'],
  total: ['{total} hồ sơ', '{total} records'],
  empty: ['Chưa có hồ sơ bán hàng', 'No sales records yet'],
  emptyHint: [
    'Hồ sơ xuất hiện ở đây sau khi được tạo hoặc nhập.',
    'Records appear here once they are created or imported.',
  ],
  columns: (_, lang) => [
    {
      key: 'name',
      label: say({ lang }, 'Hồ sơ', 'Record'),
      format: { kind: 'text', field: 'name' },
      priority: 'primary',
    },
    {
      key: 'owner',
      label: say({ lang }, 'Phụ trách', 'Assignee'),
      format: { kind: 'text', field: 'owner' },
    },
    { key: 'stage', label: say({ lang }, 'Giai đoạn', 'Stage'), format: { kind: 'text', field: 'stage' } },
    {
      key: 'tags',
      label: say({ lang }, 'Nhãn', 'Tags'),
      format: { kind: 'text', field: 'tags' },
      wrap: true,
    },
  ],
  filters: async (request) => [
    { param: 'tagId', label: say(request, 'Nhãn', 'Tag'), options: await tagChoices(request) },
    {
      param: 'untagged',
      label: say(request, 'Phân loại', 'Classification'),
      options: [{ value: '1', label: say(request, 'Chưa có nhãn', 'Untagged') }],
    },
  ],
  read: async ({ ctx, url, req, lang, search, offset, limit, chosen }) => {
    const [result, seesCases] = await Promise.all([
      ctx.call(
        'crm.case.tagged',
        {
          cursor: String(offset),
          limit,
          search,
          tagId: chosen('tagId'),
          untagged: chosen('untagged') === '1',
          batchId: chosen('batchId') || undefined,
        },
        url,
        req,
      ) as Promise<Row>,
      ctx.allows('crm.case.list', url, req),
    ])
    return {
      rows: rowsOf(result.rows, (row) => ({
        id: String(row.id),
        detailHref: seesCases ? linkFrom(url.href, casePath(row.id)) : '',
        name: String(row.name),
        owner: String(row.assigneeName || row.assigneeUserId || '—'),
        stage: stageName(lang, row),
        tags:
          records(row.tags)
            .map((tag) => String(tag.name))
            .join(', ') || '—',
      })),
      total: Number(result.total ?? 0),
      offset: Number(result.offset ?? offset),
    }
  },
}
