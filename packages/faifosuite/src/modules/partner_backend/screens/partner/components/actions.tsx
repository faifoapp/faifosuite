// The header of the partner page: Save is the one primary command, the rest stand before it, and
// what is needed less often is in the menu.

import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { ActionGroup, ActionMenu, AppSwitcherHelp, Button, LinkButton, type MenuEntry } from 'faifo-design'
import { recordDialogHref } from '../../../../../ui/client/record-form.tsx'
import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { HELP } from '../../../../product_backend/screens/help-words.ts'
import { PartnerHelp } from '../help.tsx'
import { PARTNER_FORM_ID, partnerText as t, type PartnerContext as Context } from '../page-text.ts'

const menuItems = (c: Context): MenuEntry[] => {
  const { email, phone, active } = c.data.record
  return [
    ...(email ? [{ id: 'email', label: t(c, 'action.email'), href: `mailto:${email}` }] : []),
    ...(phone ? [{ id: 'call', label: t(c, 'action.call'), href: `tel:${phone}` }] : []),
    ...(c.data.permissions.archive
      ? [
          {
            id: 'archive',
            label: t(c, active ? 'action.archive' : 'action.restore'),
            href: recordDialogHref(c, active ? 'archive' : 'restore'),
            destructive: active,
          },
        ]
      : []),
  ]
}

export const partnerActions = (c: Context) => {
  const items = c.creating ? [] : menuItems(c)
  const header = c.creating ? [] : (c.data.header ?? [])
  const links = c.data.actions.map((markup, index) => {
    // Simple link fills can share the menu on phones. Preserve richer markup as provided.
    const link =
      header.length &&
      markup
        .replace(/<!--.*?-->/gu, '')
        .trim()
        .match(/^<a\b[^>]* href="([^"]+)"[^>]*>\s*<span[^>]*>([^<]+)<\/span>\s*<\/a>$/u)
    if (!link) return html`${trustedMarkup(markup)}`
    const href = link[1]!.replaceAll('&amp;', '&')
    const label = link[2]!.replaceAll('&amp;', '&')
    items.splice(index, 0, { id: `link-${index}`, label, href, viewport: 'phone' })
    return <LinkButton href={href} label={label} viewport="wide" />
  })
  return (
    <ActionGroup
      label={t(c, 'detail.actions')}
      actions={[
        ...header.map((entry) =>
          recordIsland(entry.island, { resModel: 'partner.Partner', resId: c.id, lang: c.data.lang }),
        ),
        <PartnerHelp lang={c.data.lang} chat={header.some((entry) => entry.island === 'ketchat.record')} />,
        <AppSwitcherHelp label={HELP[c.data.lang].trigger} />,
        ...links,
        ...(items.length ? [<ActionMenu id="partner-more" label={t(c, 'action.more')} items={items} />] : []),
        ...(c.data.permissions.save
          ? [
              <Button
                type="submit"
                form={PARTNER_FORM_ID}
                variant="primary"
                label={t(c, c.creating ? 'action.create' : 'action.save')}
                disabled={c.busy}
              />,
            ]
          : []),
      ]}
    />
  )
}
