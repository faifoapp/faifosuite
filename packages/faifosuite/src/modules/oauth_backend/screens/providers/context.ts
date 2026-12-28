// The provider dialog's one read: the provider (or the defaults of a new one), its choices and what
// the viewer may do. A client secret is never here: only the name of the variable that holds it.
import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import { recordWords } from '../../../backend/record-words.ts'
import { langOf } from '../shared.ts'
import type { Choice, ProviderModalData, ProviderRow } from './types.ts'

type Named = { id: string; name: string }

export const NEW_PROVIDER = {
  protocol: 'oidc',
  clientAuthMethod: 'none',
  scopes: 'openid profile email',
  allowedAlgorithms: 'RS256',
  allowLinking: true,
  autoProvision: false,
  requireVerifiedEmail: true,
  sequence: 10,
  active: true,
}

/** The rows as choices; what the record holds stays choosable after it left the list. */
const choices = (rows: Named[], held: string | null | undefined): Choice[] => [
  ...(held && !rows.some((row) => row.id === held) ? [{ value: held, label: held }] : []),
  ...rows.map((row) => ({ value: row.id, label: row.name })),
]

export const providerContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    const [read, edit, archive, identities] = await Promise.all(
      ['oauth.getProvider', 'oauth.saveProvider', 'oauth.archiveProvider', 'oauth.listIdentities'].map(
        (name) => ctx.allows(name, url, req),
      ),
    )
    if (!read || (creating && !edit)) return text('Forbidden', { status: 403 })
    const held = creating
      ? null
      : ((await ctx.call('oauth.getProvider', { id: params.id }, url, req)) as ProviderRow | null)
    if (!creating && !held) return text('Not found', { status: 404 })
    const lang = langOf(ctx, url, req)
    const options = await optionalRead<{ companies: Named[]; roles: Named[] }>(
      ctx,
      'oauth.manageOptions',
      {},
      url,
      req,
      { companies: [], roles: [] },
    )
    const record: ProviderRow = held ?? {
      ...NEW_PROVIDER,
      id: randomUUID(),
      code: '',
      name: '',
      issuer: '',
      clientId: '',
      redirectUri: '',
    }
    const data: ProviderModalData = {
      lang,
      record,
      brokered: record.protocol === 'oidc-broker',
      choices: {
        companies: choices(options.companies, record.defaultCompanyId),
        roles: choices(options.roles, record.defaultRoleId),
      },
      permissions: { edit: edit === true, archive: archive === true, identities: identities === true },
    }
    return json({ data, messages: await recordWords(ctx, req, lang, ['oauth_backend.', 'oauth.error.']) })
  }
