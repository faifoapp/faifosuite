// The profile's fields: who the partner is, how to reach it and the roles it holds.

import type { FieldProps } from 'faifo-design'
import { partnerTaxCodeChecksumMismatch } from '../../../../partner/tax-code.ts'
import { recordIsland } from '../../../../../ui/client/record-runtime.tsx'
import { PARTNER_KINDS, PARTNER_ROLES } from '../../../paths.ts'
import { partnerControl, partnerText as t, type PartnerContext as Context } from '../page-text.ts'
import type { PartnerRecord, PartnerRole } from '../types.ts'

type TextField = 'name' | 'kind' | 'ref' | 'vat' | 'email' | 'phone' | 'lang' | 'parentId'

const field = (c: Context, name: TextField, props: Partial<FieldProps> = {}): FieldProps => ({
  id: `partner-${name}`,
  name: partnerControl(name),
  label: t(c, `field.${name === 'parentId' ? 'parent' : name}`),
  value: c.draft(partnerControl(name), String((c.data.record as PartnerRecord)[name] ?? '')),
  error: c.fieldError(name),
  disabled: c.busy || !c.data.permissions.save,
  ...props,
})

/** Whether the viewer may turn this role the other way: taking one away and giving one differ. */
export const mayTurnRole = (c: Context, role: PartnerRole): boolean =>
  c.data.permissions.save &&
  (c.data.roles.includes(role) && !c.creating ? c.data.permissions.revoke : c.data.permissions.grant)

const parent = (c: Context): FieldProps => {
  const own = field(c, 'parentId')
  // The picker writes its own control, so its draft is kept under that name.
  const base = { ...own, name: 'parentId', value: c.draft('parentId', String(c.data.record.parentId ?? '')) }
  return {
    ...base,
    control: recordIsland('backend.relation-select', {
      id: c.creating ? 'partner-parent-new' : `partner-parent-${c.id}`,
      config: {
        ...c.data.parentPicker,
        value: String(base.value ?? '') || null,
        invalid: Boolean(base.error),
        describedBy: base.error ? `${base.id}-error` : undefined,
        disabled: Boolean(base.disabled),
      },
    }),
  }
}

/** The languages a partner is written to in, with one it already holds that is neither. */
const languages = (c: Context) => {
  const held = String(c.data.record.lang ?? '')
  return [
    { value: '', label: '—' },
    { value: 'vi', label: t(c, 'lang.vi') },
    { value: 'en', label: t(c, 'lang.en') },
    ...(held && held !== 'vi' && held !== 'en' ? [{ value: held, label: held }] : []),
  ]
}

export const partnerFields = (c: Context): FieldProps[] => [
  field(c, 'name', { required: true, maxLength: 200 }),
  field(c, 'kind', {
    type: 'select',
    options: PARTNER_KINDS.map((value) => ({ value, label: c.t(`partner.kind.${value}`) })),
  }),
  parent(c),
  field(c, 'ref', { maxLength: 64 }),
  field(c, 'vat', {
    maxLength: 64,
    help: partnerTaxCodeChecksumMismatch(c.draft(partnerControl('vat'), String(c.data.record.vat ?? '')))
      ? c.t('partner.taxCode.checksum')
      : undefined,
  }),
  field(c, 'lang', { type: 'select', options: languages(c) }),
  field(c, 'email', { type: 'email', inputMode: 'email', maxLength: 200 }),
  field(c, 'phone', { type: 'tel', inputMode: 'tel', maxLength: 64 }),
  {
    id: 'partner-roles',
    name: 'roles',
    label: t(c, 'roles.title'),
    help: t(c, 'roles.hint'),
    type: 'checkbox-group',
    optionsOrientation: 'horizontal',
    span: 'full',
    options: PARTNER_ROLES.map((role) => ({
      name: role,
      value: '1',
      label: c.t(`partner.role.${role}`),
      checked: c.draftChecked(role, '1', c.data.roles.includes(role)),
      disabled: c.busy || !mayTurnRole(c, role),
    })),
  },
]
