// `/admin/crm/imports/new`: a new upload, or with `id` the draft at its `step`.
import { text } from '@faifoapp/ketjs'
import type { Row, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import type { ImportRules } from '../../../crm/import-contract.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { seeOther } from '../../../backend/forms.ts'
import type { Req } from '../../../backend/screen.ts'
import { batchPath, linkFrom, readObject, records, say } from '../../import/model.ts'
import type { ImportIssue } from '../../import/model.ts'
import { readScreen } from '../../import/read.ts'
import { langOf } from '../../list/read.ts'
import { stepOf, wizardScreen } from './page.tsx'
import type { UploadValues } from './page.tsx'

type State = {
  status?: number
  errors?: ImportIssue[]
  /** What a refused step was sent with. */
  typed?: UploadValues
  attempted?: { mapping?: string[]; rules?: ImportRules; newTag?: string }
  batch?: Row
}

const EMPTY: UploadValues = { name: '', paste: '', header: true, filename: '' }

export const renderWizard = async (ctx: ServeContext, url: URL, req: Req, state: State = {}) => {
  const id = url.searchParams.get('id')
  const stored = id
    ? (state.batch ??
      readObject<Row | null>(((await ctx.call('crm.import.get', { id }, url, req)) as Row).batch, null))
    : null
  if (id && !stored) return text('Not found', { status: 404 })
  const batch = stored && {
    ...stored,
    ...(state.attempted?.mapping ? { mapping: state.attempted.mapping } : {}),
    ...(state.attempted?.rules ? { rules: state.attempted.rules } : {}),
  }
  const step = stepOf(batch, url.searchParams.get('step'))
  return adminClientPage(ctx, url, req, {
    title: say({ lang: langOf(ctx, url, req) }, 'Nhập lead mới', 'New lead import'),
    translate: false,
    words: [],
    ...(state.status ? { status: state.status } : {}),
    view: wizardScreen,
    prepare: async () => {
      let preview: Row | null = null
      let errors = state.errors ?? []
      if (batch && step === 'review') {
        const answer = (await ctx.call(
          'crm.import.preview',
          {
            id,
            offset: Number(url.searchParams.get('offset')) || 0,
            outcome: url.searchParams.get('outcome') ?? undefined,
          },
          url,
          req,
        )) as Row
        preview = readObject<Row | null>(answer.preview, null)
        if (answer.ok === false) errors = [...errors, ...(records(answer.errors) as unknown as ImportIssue[])]
      }
      return {
        vm: await readScreen(ctx, url, req, { errors }),
        step,
        batch,
        preview,
        typed: state.typed ?? EMPTY,
        newTag: state.attempted?.newTag ?? '',
      }
    },
  })
}

export const wizardRoute: RouteEntry = (ctx) => async (url, req) => {
  if (req.method !== 'GET') return text('GET', { status: 405 })
  if (!(await ctx.allows('crm.import.upload', url, req))) return text('Forbidden', { status: 403 })
  const id = url.searchParams.get('id')
  if (!id) return renderWizard(ctx, url, req)
  const { batch } = (await ctx.call('crm.import.get', { id }, url, req)) as { batch?: Row }
  // A batch that has started is no longer prepared here.
  if (batch && !['draft', 'ready'].includes(String(batch.state)))
    return seeOther(linkFrom(url.href, batchPath(batch.id)))
  return batch ? renderWizard(ctx, url, req, { batch }) : text('Not found', { status: 404 })
}
