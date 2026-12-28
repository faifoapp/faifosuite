// Where the address form posts: `…/addresses` adds one, `…/addresses/{addressId}` changes one. A
// browser form gets the partner page back; the island asks for JSON and reads the refusal field by field.

import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { inScope } from '../../../../ui/scope.ts'
import { ADDRESS_FN, partnerPath } from '../../paths.ts'
import { onlyPost } from '../../post.ts'

type Refusal = { errors?: Array<{ field?: string; code?: string; params?: Record<string, unknown> }> } | null

const sentence = (_: Translator, code?: string, params?: Record<string, unknown>) =>
  _(code ?? 'partner.error.invalid', params)

/** A failed save's reasons: the field's label (not its key) leads the sentence, when the page has one. */
export const translatedErrors = (result: unknown, _: Translator): string[] =>
  ((result as Refusal)?.errors ?? []).map((error) => {
    const key = error.field ? `partner_backend.field.${error.field}` : ''
    const label = key ? _(key) : ''
    return `${label && label !== key ? `${label}: ` : ''}${sentence(_, error.code, error.params)}`
  })

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/iu

export const addressRoute =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const denied = onlyPost(req)
    if (denied) return denied
    if (!(await ctx.allows(ADDRESS_FN, url, req))) return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    const asksJson = String(req.headers.accept ?? '').includes('application/json')
    const result = (await ctx.call(
      ADDRESS_FN,
      {
        // A new address keeps the id its form was sent under, so a repeated send saves it once.
        id: params.addressId ?? (UUID.test(form.id ?? '') ? form.id : randomUUID()),
        partnerId: params.id,
        use: form.use || 'contact',
        street1: form.street1 ?? '',
        street2: form.street2 || null,
        locality: form.locality || null,
        postalCode: form.postalCode || null,
        countryId: form.countryId || 'VN',
        divisionId: form.divisionId || null,
        isDefault: form.isDefault === '1',
      },
      url,
      req,
    )) as { ok?: boolean; id?: string } & NonNullable<Refusal>
    if (result.ok)
      return asksJson ? json({ ok: true, id: result.id }) : seeOther(inScope(url, partnerPath(params.id!)))
    const _ = ctx.translate(ctx.localeOf(url, req))
    return asksJson
      ? json(
          {
            ok: false,
            issues: (result.errors ?? []).map((error) => ({
              field: error.field ?? null,
              message: sentence(_, error.code, error.params),
            })),
          },
          { status: 422 },
        )
      : text(translatedErrors(result, _).join('\n'), { status: 422 })
  }
