import { LinkButton } from 'faifo-design'
import { iconPlus } from 'faifo-design/icons'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { SettingsGroup } from '../../shared/types.ts'

export const active = (k: Kit, row: { active: boolean }): JSXChild =>
  row.active ? k.badge(k.t('Đang dùng', 'Active'), 'positive') : k.badge(k.t('Tắt', 'Off'))

/** Only someone who administers CRM may open a row to change it, or add one. */
export const edit = (k: Kit, group: SettingsGroup) =>
  k.model.can.admin
    ? { rowHref: (row: { id: string }) => k.here({ dialog: 'config', group, configId: row.id }) }
    : {}
export const add = (k: Kit, group: SettingsGroup, label: string): JSXChild =>
  k.model.can.admin
    ? LinkButton({
        label,
        href: k.here({ dialog: 'config', group }),
        variant: 'secondary',
        size: 'compact',
        icon: iconPlus,
      })
    : null
