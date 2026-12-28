import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import { crossSite, errorsOf, validCreateId } from '../../request.ts'
import { pricelistsPageView } from './shell.tsx'
import { pricelistForm } from '../pricelist-form.ts'
import type { PricelistValues } from '../shared.ts'
import { PRICING_WORDS } from '../../words.ts'
import { listLabels, searchConfig } from './read.ts'
import { LIST_PATH, createHref, queryFromUrl } from './query.ts'

/** The pricelists list; `?create=1` opens the create form over it, and the form posts back here. */
export const pricelistsRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!(await ctx.allows('pricing.listPricelists', url, req))) return text('Forbidden', { status: 403 })
    const canCreate = await ctx.allows('pricing.savePricelist', url, req)
    if (!canCreate && (req.method === 'POST' || url.searchParams.get('create') === '1'))
      return text('Forbidden', { status: 403 })
    let rejected: { values: PricelistValues; errors: string[]; fields?: Record<string, string> } | undefined
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      if (form.action !== 'create') return text('invalid action', { status: 400 })
      const id = validCreateId(form.id) ? form.id : randomUUID()
      const refusal = formRefusal(ctx.translate(ctx.localeOf(url, req)))
      const values = refusal.check(pricelistForm, form)
      if (values) {
        const result = await ctx.call(
          'pricing.savePricelist',
          { id, name: values.name, sequence: values.sequence, active: true },
          url,
          req,
        )
        if ((result as { ok?: boolean }).ok) return seeOther(queryFromUrl(url).href)
        rejected = { values: { ...form, id }, errors: errorsOf(result) }
      } else
        rejected = {
          values: { ...form, id },
          errors: refusal.sentences(),
          fields: Object.fromEntries(
            Object.keys(pricelistForm.fields).flatMap((field) => {
              const message = refusal.error(field)
              return message ? [[field, message]] : []
            }),
          ),
        }
    }
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    return adminClientPage(ctx, url, req, {
      title: 'pricing_backend.title',
      active: LIST_PATH,
      view: pricelistsPageView,
      words: PRICING_WORDS,
      prepare: async (_) => {
        const query = queryFromUrl(url)
        const creating = rejected || url.searchParams.get('create') === '1'
        return {
          list: {
            key: randomUUID(),
            source: inScope(url, `${LIST_PATH}/read`),
            query,
            search: await searchConfig(ctx, new URL(query.href, url), req, _),
            labels: listLabels(_),
          },
          canCreate,
          create: creating
            ? {
                action: createHref(query.href),
                closeHref: query.href,
                values: rejected?.values ?? { id: randomUUID(), sequence: 16 },
                ...(rejected ? { errors: rejected.errors, fieldErrors: rejected.fields ?? {} } : {}),
              }
            : null,
        }
      },
    })
  }
