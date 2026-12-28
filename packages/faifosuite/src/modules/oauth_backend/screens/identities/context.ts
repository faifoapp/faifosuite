// The identity dialog's one read: a link as it stands, or the choices a new one needs.
import { randomUUID } from 'node:crypto'
import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import { recordWords } from '../../../backend/record-words.ts'
import type { ProviderRow } from '../providers/types.ts'
import { langOf } from '../shared.ts'
import { lastLogin, providerName, userName } from './components/columns.ts'
import type { IdentityModalData, IdentityRow } from './types.ts'

type Account = { id: string; name: string; login: string }

export const identityContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    const [read, link, unlink] = await Promise.all(
      ['oauth.listIdentities', 'oauth.linkIdentity', 'oauth.unlinkIdentity'].map((name) =>
        ctx.allows(name, url, req),
      ),
    )
    if (!read || (creating && !link)) return text('Forbidden', { status: 403 })
    const held = creating
      ? null
      : ((await ctx.call('oauth.listIdentities', {}, url, req)) as IdentityRow[]).find(
          (row) => row.id === params.id,
        )
    if (!creating && !held) return text('Not found', { status: 404 })
    const lang = langOf(ctx, url, req)
    const [providers, { users }] = creating
      ? await Promise.all([
          optionalRead<ProviderRow[]>(ctx, 'oauth.listProviders', {}, url, req, []),
          optionalRead<{ users: Account[] }>(ctx, 'oauth.manageOptions', {}, url, req, { users: [] }),
        ])
      : [[], { users: [] }]
    // A list narrowed to one provider or person starts the new link from them.
    const asked = (key: string, rows: { id: string }[]) => {
      const id = url.searchParams.get(key)
      return id && rows.some((row) => row.id === id) ? id : rows.length === 1 ? rows[0]!.id : ''
    }
    const data: IdentityModalData = {
      lang,
      record: {
        id: held?.id ?? randomUUID(),
        providerId: held?.providerId ?? asked('provider', providers),
        userId: held?.userId ?? asked('user', users),
        provider: held ? providerName(held) : '',
        user: held ? userName(held) : '',
        subject: held?.subject ?? '',
        email: held?.email ?? '',
        displayName: held?.displayName ?? '',
        preferredUsername: held?.preferredUsername ?? '',
        lastLogin: held ? lastLogin(ctx.translate(lang), held) : '',
      },
      choices: {
        providers: providers.map((row) => ({ value: row.id, label: row.name })),
        users: users.map((row) => ({ value: row.id, label: `${row.name} · ${row.login}` })),
      },
      permissions: { link: link === true, unlink: unlink === true },
    }
    return json({ data, messages: await recordWords(ctx, req, lang, ['oauth_backend.', 'oauth.error.']) })
  }
