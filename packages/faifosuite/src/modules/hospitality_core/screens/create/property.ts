import { randomUUID } from 'node:crypto'
import { text, type Route, type RouteEntry, type ServeContext, type Translator } from '@faifoapp/ketjs'
import { readForm } from '../../../backend/forms.ts'
import { propertyFormControls } from '../property-form-controls.ts'
import { propertyFormRefusal } from '../property-form-refusal.ts'
import { defaultPropertyValues, propertyFormValues, propertySaveInput } from '../request/property.tsx'
import { operationErrors } from '../request/common.tsx'
import type { OperationResult } from '../request/common.tsx'
import { propertyFormData } from '../shared/property.tsx'
import type { BranchChoice, PropertyAddressOptions, PropertyFormValues } from '../shared/property.tsx'
import type { PolicyRow } from '../shared/catalogue.tsx'
import { answerCreatePage, createLinks, createRefusal, openCreated } from './answer.ts'
import type { CreatePage } from './page.tsx'

const PATH = '/admin/hospitality/properties'

export const newPropertyPage = (
  _: Translator,
  values: PropertyFormValues,
  policies: readonly PolicyRow[],
  branches: readonly BranchChoice[],
  locale: string,
  url: URL,
  errors: readonly string[] = [],
  addressOptions?: PropertyAddressOptions,
): CreatePage => {
  const { action, back } = createLinks(url, locale, PATH)
  return {
    title: _('hospitality_core.property.create.title'),
    section: {
      title: _('hospitality_core.property.section.information'),
      hint: _('hospitality_core.property.create.hint'),
    },
    refused: createRefusal(_, errors),
    form: propertyFormData(
      _,
      values,
      policies,
      branches,
      locale,
      action,
      _('hospitality_core.property.action.create'),
      back,
      true,
      addressOptions,
    ),
  }
}

/** The branch a new property starts in: the one on screen, the central one, or the only one. */
const startingBranch = (branches: BranchChoice[], url: URL) =>
  branches.find((branch) => branch.id === url.searchParams.get('branch'))?.id ??
  branches.find((branch) => branch.central)?.id ??
  (branches.length === 1 ? branches[0]!.id : null)

export const hospitalityRequestPropertiesNew: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (!(await ctx.allows('hospitality_core.saveProperty', url, req)))
      return text('Forbidden', { status: 403 })
    const lang = ctx.localeOf(url, req)
    const _ = ctx.translate(lang)
    const [policies, branches, address] = (await Promise.all([
      ctx.call('hospitality_core.listCancellationPolicies', {}, url, req),
      ctx.call('hospitality_core.lookupPropertyBranches', {}, url, req),
      ctx.call('hospitality_core.getPropertyAddressOptions', { countryCode: 'VN' }, url, req),
    ])) as [PolicyRow[], BranchChoice[], PropertyAddressOptions]
    const page = (values: PropertyFormValues, errors?: readonly string[]) =>
      answerCreatePage(ctx, url, req, 'hospitality_core.property.create.title', async (_) =>
        newPropertyPage(_, values, policies, branches, lang, url, errors, {
          ...address,
          controls: await propertyFormControls(ctx, url, req, values, policies, branches, true, address),
        }),
      )
    if (req.method === 'GET')
      return page({ ...defaultPropertyValues(randomUUID()), branchId: startingBranch(branches, url) })
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    const form = await readForm(req)
    const values = propertyFormValues(form.id?.trim() || randomUUID(), form)
    const shape = propertyFormRefusal(_, form, values)
    if (shape.refused) return page(values, shape.sentences)
    const result = (await ctx.call(
      'hospitality_core.saveProperty',
      propertySaveInput(values),
      url,
      req,
    )) as OperationResult
    if (result.ok) return openCreated(url, lang, PATH, values.id)
    propertyFormRefusal(_, form, values, result.errors)
    return page(values, operationErrors(ctx, url, req, result))
  }
