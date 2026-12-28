import { type Route, type ServeContext, text } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/index.ts'
import { inScope, scopeFields } from '../../../../ui/scope.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import type { PageBlock, PageCell, PageData } from '../../components/page-data.ts'
import { accountingPageView } from '../../components/page-view.tsx'
import { accountingClientPage, forbidden, requireFunction } from '../../page.ts'
import { type AnyRow, crossSite, rejection, type Rejection, succeeded } from '../../route-kit.ts'
import { TAX_CHANGES_PATH } from './paths.ts'

const day = (value: unknown) => (value ? String(value).slice(0, 10) : '')

/**
 * One rate gives way to another from a day: what is about to end, the change with the products it
 * reaches, then the confirmation. The count confirmed is posted back, so a product added in
 * between asks for a new preview instead of being changed unseen.
 */
export const routes = {
  [TAX_CHANGES_PATH]:
    (ctx: ServeContext): Route =>
    async (url, req) => {
      if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
      await requireFunction(ctx, 'account.previewTaxChange', url, req)
      const say = ctx.translate(ctx.localeOf(url, req))
      let rejected: Rejection | undefined
      if (req.method === 'POST') {
        if (crossSite(req)) return forbidden()
        const form = await readForm(req)
        if (form.action !== 'apply' && form.action !== 'cancel')
          return text('invalid action', { status: 400 })
        const result =
          form.action === 'apply'
            ? await ctx.call(
                'account.applyTaxChange',
                {
                  fromTaxId: form.fromTaxId ?? '',
                  toTaxId: form.toTaxId ?? '',
                  effectiveFrom: form.effectiveFrom ?? '',
                  expectedProducts: Number(form.expectedProducts),
                  expectedRevision: Number(form.expectedRevision),
                },
                url,
                req,
              )
            : await ctx.call(
                'account.revokeTaxChange',
                { taxId: form.taxId ?? '', expectedRevision: Number(form.expectedRevision) },
                url,
                req,
              )
        if (succeeded(result)) return seeOther(inScope(url, TAX_CHANGES_PATH))
        rejected = rejection(result, say, form)
      }
      return accountingClientPage<PageData>(ctx, url, req, {
        title: 'account_backend.taxChange.title',
        view: accountingPageView,
        prepare: async (_) => {
          const word = (key: string, params?: Record<string, string | number>) =>
            _(`account_backend.taxChange.${key}`, params)
          /** A day the way the reader's language writes it. */
          const shownDay = (value: unknown) =>
            value
              ? formatDateTime(_.locale, new Date(`${day(value)}T00:00:00Z`), {
                  dateStyle: 'short',
                  timeZone: 'UTC',
                })
              : ''
          const asked = (name: string) => rejected?.values[name] ?? url.searchParams.get(name) ?? ''
          const [taxes, gaps, canApply, canCancel] = await Promise.all([
            ctx.call('account.listTaxes', { includeArchived: true }, url, req) as Promise<AnyRow[]>,
            ctx.call('account.listProductTaxEndings', {}, url, req) as Promise<AnyRow>,
            ctx.allows('account.applyTaxChange', url, req),
            ctx.allows('account.revokeTaxChange', url, req),
          ])
          const nameOf = (id: unknown) => String(taxes.find((tax) => tax.id === id)?.name ?? '—')
          const sales = taxes.filter(
            (tax) => tax.active !== false && ['sale', 'none'].includes(String(tax.typeTaxUse)),
          )
          const values = {
            fromTaxId: asked('fromTaxId'),
            toTaxId: asked('toTaxId'),
            effectiveFrom: day(asked('effectiveFrom')),
          }
          const complete = Boolean(values.fromTaxId && values.toTaxId && values.effectiveFrom)
          const preview = complete
            ? ((await ctx.call('account.previewTaxChange', values, url, req)) as AnyRow)
            : null
          const plan = preview && succeeded(preview) ? preview : null
          const refusal = rejected ?? (preview && !plan ? rejection(preview, _, values) : undefined)
          const buyer = (value: unknown) =>
            word(value === 'organisation' ? 'buyer.organisation' : 'buyer.all')
          const product = (row: AnyRow): PageCell => ({
            text: String(row.name),
            href: inScope(url, `/admin/product/templates/${encodeURIComponent(String(row.templateId))}`),
          })
          const shown = (rows: unknown[], count: unknown) =>
            rows.length < Number(count)
              ? word('shown', { shown: rows.length, count: Number(count) })
              : undefined

          const blocks: PageBlock[] = []
          const endings = (gaps.products ?? []) as AnyRow[]
          for (const tax of (gaps.taxes ?? []) as AnyRow[]) {
            const ended = day(tax.lastDay) < day(gaps.today)
            blocks.push({
              kind: 'notice',
              tone: ended ? 'danger' : 'warning',
              title: word(ended ? 'ended' : 'ending', {
                tax: String(tax.taxName),
                date: shownDay(tax.lastDay),
              }),
              message: word(ended ? 'endedHint' : 'endingHint', { count: Number(tax.productCount) }),
            })
          }
          blocks.push({
            kind: 'form',
            title: word('choose'),
            description: word('chooseHint'),
            form: {
              id: 'tax-change-preview',
              action: TAX_CHANGES_PATH,
              method: 'get',
              submit: word('preview'),
              hidden: scopeFields(url),
              errors: refusal?.messages,
              fields: [
                ...(['fromTaxId', 'toTaxId'] as const).map((name) => ({
                  name,
                  label: word(name),
                  type: 'select' as const,
                  required: true,
                  value: values[name],
                  options: [
                    { value: '', label: word('chooseTax') },
                    ...sales.map((tax) => ({ value: String(tax.id), label: String(tax.name) })),
                  ],
                  error: refusal?.fields[name] ?? null,
                })),
                {
                  name: 'effectiveFrom',
                  label: word('effectiveFrom'),
                  type: 'date' as const,
                  required: true,
                  value: values.effectiveFrom,
                  help: word('effectiveFromHint'),
                  error: refusal?.fields.effectiveFrom ?? null,
                },
              ],
            },
          })
          if (plan) {
            const products = (plan.products ?? []) as AnyRow[]
            const names = {
              from: String(plan.fromName),
              to: String(plan.toName),
              date: shownDay(plan.effectiveFrom),
            }
            if (plan.gapFrom)
              blocks.push({
                kind: 'notice',
                tone: 'warning',
                title: word('gap', { from: shownDay(plan.gapFrom), to: shownDay(plan.gapTo) }),
                message: word('gapHint', { tax: names.from }),
              })
            if (plan.replacesTaxId)
              blocks.push({
                kind: 'notice',
                tone: 'info',
                title: word('replaces', {
                  tax: String(plan.replacesName),
                  date: shownDay(plan.replacesFrom),
                }),
                message: word('replacesHint'),
              })
            blocks.push(
              {
                kind: 'table',
                id: 'tax-change-products',
                title: word('products', { count: Number(plan.productCount) }),
                description: shown(products, plan.productCount),
                columns: [
                  { key: 'product', label: word('product'), priority: 'primary' },
                  { key: 'buyer', label: word('buyer') },
                ],
                rows: products.map((row) => ({
                  id: `${String(row.templateId)}:${String(row.buyer)}`,
                  cells: { product: product(row), buyer: buyer(row.buyer) },
                })),
                empty: { title: word('noProducts'), message: word('noProductsHint') },
              },
              canApply
                ? {
                    kind: 'form',
                    title: word('confirm'),
                    description: word('confirmHint', { ...names, count: Number(plan.productCount) }),
                    form: {
                      id: 'tax-change-apply',
                      action: inScope(url, TAX_CHANGES_PATH),
                      method: 'post',
                      submit: word('apply', { count: Number(plan.productCount) }),
                      fields: [],
                      hidden: {
                        action: 'apply',
                        ...values,
                        expectedProducts: String(plan.productCount),
                        expectedRevision: String(plan.expectedRevision),
                      },
                    },
                  }
                : { kind: 'notice', tone: 'info', title: word('confirm'), message: word('noGrant') },
            )
          }
          const changes = taxes
            .filter((tax) => tax.successorId)
            .sort((a, b) => day(b.successorFrom).localeCompare(day(a.successorFrom)))
          blocks.push({
            kind: 'table',
            id: 'tax-changes',
            title: word('changes'),
            columns: [
              { key: 'from', label: word('fromTaxId'), priority: 'primary' },
              { key: 'to', label: word('toTaxId') },
              { key: 'date', label: word('effectiveFrom'), kind: 'date' },
              { key: 'actions', label: word('actions'), kind: 'actions' },
            ],
            rows: changes.map((tax) => {
              const waiting = day(tax.successorFrom) > day(gaps.today)
              return {
                id: String(tax.id),
                cells: {
                  from: String(tax.name),
                  to: nameOf(tax.successorId),
                  date: shownDay(tax.successorFrom),
                  actions:
                    waiting && canCancel
                      ? {
                          commands: [
                            {
                              id: `cancel-tax-change-${String(tax.id)}`,
                              label: word('cancel'),
                              action: inScope(url, TAX_CHANGES_PATH),
                              hidden: {
                                action: 'cancel',
                                taxId: String(tax.id),
                                expectedRevision: String(tax.revision ?? 0),
                              },
                            },
                          ],
                        }
                      : word(waiting ? 'waiting' : 'applied'),
                },
              }
            }),
            empty: { title: word('noChanges') },
          })
          if (endings.length)
            blocks.push({
              kind: 'table',
              id: 'tax-endings',
              title: word('endings', { count: Number(gaps.productCount), date: shownDay(gaps.until) }),
              description: shown(endings, gaps.productCount),
              columns: [
                { key: 'product', label: word('product'), priority: 'primary' },
                { key: 'buyer', label: word('buyer') },
                { key: 'tax', label: word('tax') },
                { key: 'lastDay', label: word('lastDay'), kind: 'date' },
              ],
              rows: endings.map((row) => ({
                id: `${String(row.templateId)}:${String(row.buyer)}`,
                cells: {
                  product: product(row),
                  buyer: buyer(row.buyer),
                  tax: String(row.taxName),
                  lastDay: shownDay(row.lastDay),
                },
              })),
              empty: { title: word('noProducts') },
            })
          const untaxed = (gaps.untaxed ?? []) as AnyRow[]
          if (untaxed.length)
            blocks.push({
              kind: 'table',
              id: 'untaxed-products',
              title: word('untaxed', { count: Number(gaps.untaxedCount) }),
              description: [word('untaxedHint'), shown(untaxed, gaps.untaxedCount)].filter(Boolean).join(' '),
              columns: [{ key: 'product', label: word('product'), priority: 'primary' }],
              rows: untaxed.map((row) => ({
                id: String(row.templateId),
                cells: { product: product(row) },
              })),
              empty: { title: word('noProducts') },
            })
          return { title: word('title'), blocks }
        },
      })
    },
}
