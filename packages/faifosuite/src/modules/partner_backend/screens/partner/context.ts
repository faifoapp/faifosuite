// The page's one read: the partner (or the defaults for a new one), what this viewer may do, the
// address forms, the company's terms and what other modules place on the page.

import { randomUUID } from 'node:crypto'
import { json, text, withHeaders } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { mayFor, recordIslandsFor } from '../../../../ui/fill-needs.ts'
import { formatNumber } from '../../../../ui/format.ts'
import { formIssueMessages } from '../../../backend/forms.ts'
import { mayCall } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import {
  ADDRESS_FN,
  ARCHIVE_FN,
  GET_FN,
  GRANT_FN,
  LIST_FN,
  PARTNER_ROLES,
  PARTNER_WORDS,
  REVOKE_FN,
  SAVE_FN,
  TERMS_GET_FN,
  TERMS_SAVE_FN,
} from '../../paths.ts'
import { partnerRelationConfig } from '../../relation-control.ts'
import { addressFormProps } from './address-props.ts'
import type { PartnerPageData, PartnerRecord, PartnerRole } from './types.ts'

const isRole = (role: unknown): role is PartnerRole => (PARTNER_ROLES as readonly unknown[]).includes(role)

/** A new partner starts with the role of the list it is created from, else Customer. */
export const startingRole = (url: URL): PartnerRole => {
  const role = url.searchParams.get('role')
  return isRole(role) ? role : 'customer'
}

const blank: PartnerRecord = { id: '', kind: 'company', name: '', active: true, addresses: [] }

export const partnerContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const id = params.id!
    const creating = id === 'new'
    if (!(await ctx.allows(creating ? SAVE_FN : GET_FN, url, req))) return text('Forbidden', { status: 403 })
    const row = creating ? null : ((await ctx.call(GET_FN, { id }, url, req)) as AnyRow | null)
    if (!creating && !row) return text('Not found', { status: 404 })

    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const _ = ctx.translate(lang)
    const manifest = await ctx.live(req)
    const may = mayCall(ctx, manifest, url, req)
    const [save, grant, revoke, archive, address, readsTerms, savesTerms, lists] = await Promise.all(
      [SAVE_FN, GRANT_FN, REVOKE_FN, ARCHIVE_FN, ADDRESS_FN, TERMS_GET_FN, TERMS_SAVE_FN, LIST_FN].map(may),
    )
    // A client page cannot render a joint, so the context names the islands filled into it; a fill
    // whose condition names a function this viewer may not call is left out.
    const placed = async (joint: string) => {
      if (creating) return []
      const allowed = await mayFor(manifest.fills, joint, (fn) => ctx.allows(fn, url, req))
      return recordIslandsFor({ manifest }, joint, (fn) => {
        const [module = '', name = ''] = fn.split('.')
        return allowed[module]?.[name] === true
      })
    }
    /** An action joint is a link other modules word themselves; it travels as rendered markup. */
    const actionFrom = async (joint: string, props: Record<string, unknown>) =>
      creating ? '' : renderToString(html`${await ctx.joint(url, req, joint, props)}`)

    const record: PartnerRecord = row
      ? {
          ...(row as unknown as PartnerRecord),
          active: row.active !== false,
          addresses: Array.isArray(row.addresses) ? (row.addresses as PartnerRecord['addresses']) : [],
        }
      : blank
    const parentId = record.parentId ? String(record.parentId) : null
    const [parents, terms, salesProfile, collaboration, header, addressForms, ...actions] = await Promise.all(
      [
        // Only the chosen parent: the picker searches the rest itself, however many there are.
        parentId && lists
          ? (ctx.call(LIST_FN, { ids: [parentId], includeArchived: true }, url, req) as Promise<AnyRow[]>)
          : Promise.resolve<AnyRow[]>([]),
        readsTerms && !creating
          ? (ctx.call(TERMS_GET_FN, { partnerId: id }, url, req) as Promise<AnyRow | null>)
          : Promise.resolve(null),
        placed('partner_backend:record.salesProfile'),
        placed('partner_backend:record.collaboration'),
        placed('partner_backend:record.header'),
        address ? placed('partner_backend:address.form') : Promise.resolve([]),
        actionFrom('partner_backend:record.salesActions', { partnerId: id, lang }),
        actionFrom('partner_backend:record.actions', {
          partnerId: id,
          locale: url.searchParams.get('lang') ? `?lang=${lang}` : '',
        }),
      ],
    )
    const roles = Array.isArray(row?.roles)
      ? (row.roles as { role: string }[]).map((entry) => entry.role)
      : []
    const form = addressForms[0]?.island ?? null
    const limit = String(terms?.creditLimit ?? '')
    const data: PartnerPageData = {
      record,
      draftId: randomUUID(),
      lang,
      roles: creating ? [startingRole(url)] : roles.filter(isRole),
      permissions: {
        save: save!,
        grant: grant!,
        revoke: revoke!,
        archive: archive!,
        address: address!,
        terms: savesTerms!,
      },
      parentPicker: partnerRelationConfig(_, {
        name: 'parentId',
        value: parentId,
        partners: parents
          .filter((parent) => parent.id !== id)
          .map((parent) => ({ id: String(parent.id), name: String(parent.name) })),
        fieldLabel: _('partner_backend.field.parent'),
        title: _('partner_backend.relation.parents'),
        allowEmpty: true,
        excludeIds: creating ? undefined : [id],
        companiesOnly: true,
      }),
      terms:
        readsTerms && !creating
          ? {
              id: String(terms?.id ?? randomUUID()),
              creditLimit: limit,
              creditLimitText: limit ? formatNumber(lang, Number(limit)) : '',
              note: String(terms?.note ?? ''),
            }
          : null,
      addresses: { form, props: form ? await addressFormProps(ctx, url, req, id, record.addresses) : {} },
      actions: actions.filter((markup) => markup.replace(/<!--.*?-->/gu, '').trim()),
      salesProfile,
      collaboration,
      header,
    }
    return withHeaders(
      json({
        data,
        messages: {
          ...formIssueMessages(manifest, lang),
          ...Object.fromEntries(
            Object.entries(manifest.messages?.[lang] ?? {}).filter(([key]) =>
              [...PARTNER_WORDS, 'backend.relation.'].some((prefix) => key.startsWith(prefix)),
            ),
          ),
          ...USER_RECORD_LABELS[lang],
        },
      }),
      { 'cache-control': 'private, no-store' },
    )
  }
