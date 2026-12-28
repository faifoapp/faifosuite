// The partner page: the record definition the browser runs, for a partner and for a new one. The
// profile saves through `partner.savePartner` and the roles that changed; terms and archiving are
// dialogs of the record runtime, and an address is a dialog around the `address.form` island.

import { Badge, Button, CardGrid, Stack, Surface } from 'faifo-design'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { RecordCommandForm, RecordFieldForm } from '../../../../ui/client/record-form.tsx'
import { createRecordPage, recordIsland } from '../../../../ui/client/record-runtime.tsx'
import type { RecordDefinition, RecordDialog } from '../../../../ui/client/record-runtime.tsx'
import { SCOPE_KEYS } from '../../../../ui/scope.ts'
import { USER_RECORD_LABELS } from '../../../user/modal-labels.ts'
import {
  ARCHIVE_FN,
  GRANT_FN,
  PARTNER_KIND,
  PARTNER_ROLES,
  REVOKE_FN,
  SAVE_FN,
  TERMS_SAVE_FN,
  partnerContextPath,
  partnerPath,
} from '../../paths.ts'
import { partnerActions } from './components/actions.tsx'
import { addressesCard, termsCard } from './components/cards.tsx'
import { mayTurnRole, partnerFields } from './components/fields.tsx'
import { partnerForm, termsForm } from './form.ts'
import {
  PARTNER_FORM_ID,
  pageLang,
  partnerControl,
  partnerText as t,
  type PartnerContext as Context,
} from './page-text.ts'
import type { PartnerPageData } from './types.ts'

const value = (form: FormData, name: string) => String(form.get(name) ?? '')
const recordId = (c: Context) => (c.creating ? c.data.draftId : c.id)
/** Roles the partner holds on the server; a new one holds none, whatever the form starts with. */
const holds = (c: Context, role: (typeof PARTNER_ROLES)[number]) => !c.creating && c.data.roles.includes(role)

/** The new partner's page in the scope on screen, with Close still leading to the same list. */
const createdHref = (id: string): string => {
  const url = new URL(location.href)
  url.pathname = partnerPath(id)
  url.searchParams.delete('role')
  return `${url.pathname}${url.search}`
}

const turn = (name: 'archive' | 'restore'): RecordDialog<PartnerPageData> => ({
  title: (c) => t(c, `action.${name}`),
  visible: (c) => !c.creating && c.data.permissions.archive,
  view: (c) => <RecordCommandForm id={`partner-${name}`} kind={c.kind} />,
  confirmation: {
    message: (c) => c.t(`partner_backend.confirm.${name}`, { name: c.data.record.name }),
    label: (c) => t(c, `action.${name}`),
    cancelLabel: (c) => t(c, 'action.cancel'),
    form: () => `partner-${name}`,
    command: name,
    variant: name === 'archive' ? 'destructive' : 'primary',
    disabled: (c) => c.busy,
  },
})

export const partnerDefinition: RecordDefinition<PartnerPageData> = {
  kind: PARTNER_KIND,
  size: 'large',
  // A partner's contact details are never shown from an earlier read.
  cache: false,
  pageRuntime: () => createRecordPageRuntime({ kind: PARTNER_KIND }),
  labels: () => USER_RECORD_LABELS[pageLang()],
  context: {
    route: (id) => `${partnerContextPath(id)}?lang=${pageLang()}`,
    // `role` is the list a new partner is created from.
    query: [...SCOPE_KEYS.filter((key) => key !== 'lang'), 'role'],
  },
  title: (c) => (c.creating ? t(c, 'create.title') : c.data.record.name),
  status: (c) =>
    c.creating ? null : (
      <Badge
        label={t(c, c.data.record.active ? 'state.active' : 'state.archived')}
        tone={c.data.record.active ? 'positive' : 'neutral'}
      />
    ),
  pageActions: partnerActions,
  pageAside: (c) => {
    const rail = c.data.collaboration.filter((entry) => entry.island !== 'mail.chatter')
    return rail.length ? (
      <CardGrid
        minimum="wide"
        items={rail}
        id={(entry) => entry.id}
        card={(entry) =>
          recordIsland(entry.island, { resModel: 'partner.Partner', resId: c.id, lang: c.data.lang })
        }
      />
    ) : undefined
  },
  pageAsideLabel: (c) => t(c, 'collaboration.label'),
  // Conversations support the profile: on a narrow page they follow it.
  pageAsideWhenStacked: 'after',
  pageAsideBreakpoint: 'wide',
  body: (c) => (
    <Stack
      items={[
        <Surface
          title={t(c, 'detail.identity')}
          description={t(c, 'detail.identityHint')}
          body={
            <RecordFieldForm
              id={PARTNER_FORM_ID}
              kind={c.kind}
              command="save"
              columns={3}
              noValidate
              fields={partnerFields(c)}
              actions={[]}
            />
          }
        />,
        ...(c.creating
          ? []
          : [
              ...c.data.salesProfile.map((entry) =>
                recordIsland(entry.island, { partnerId: c.id, lang: c.data.lang }),
              ),
              addressesCard(c),
              termsCard(c),
              ...c.data.collaboration
                .filter((entry) => entry.island === 'mail.chatter')
                .map((entry) =>
                  recordIsland(entry.island, { resModel: 'partner.Partner', resId: c.id, lang: c.data.lang }),
                ),
            ]),
      ]}
    />
  ),
  dialogs: {
    archive: turn('archive'),
    restore: turn('restore'),
    address: {
      title: (c) => t(c, c.dialog?.params.id ? 'address.edit' : 'address.new'),
      visible: (c) =>
        !c.creating &&
        c.data.permissions.address &&
        c.data.addresses.form !== null &&
        (c.dialog?.params.id ?? '') in c.data.addresses.props,
      view: (c) =>
        recordIsland(c.data.addresses.form!, { ...c.data.addresses.props[c.dialog?.params.id ?? '']! }),
    },
    terms: {
      title: (c) => t(c, 'terms.edit'),
      size: 'small',
      visible: (c) => !c.creating && c.data.permissions.terms && c.data.terms !== null,
      view: (c) => (
        <RecordFieldForm
          kind={c.kind}
          command="terms"
          columns={1}
          noValidate
          fields={[
            {
              id: 'partner-creditLimit',
              name: 'creditLimit',
              label: t(c, 'terms.creditLimit'),
              inputMode: 'decimal',
              align: 'end',
              value: c.draft('creditLimit', c.data.terms?.creditLimit ?? ''),
              error: c.fieldError('creditLimit'),
              help: t(c, 'terms.creditLimitHint'),
              disabled: c.busy,
            },
            {
              id: 'partner-note',
              name: 'note',
              label: t(c, 'terms.note'),
              type: 'textarea',
              value: c.draft('note', c.data.terms?.note ?? ''),
              error: c.fieldError('note'),
              disabled: c.busy,
            },
          ]}
          actions={[
            <Button type="submit" variant="primary" label={t(c, 'action.saveTerms')} disabled={c.busy} />,
          ]}
        />
      ),
    },
  },
  commands: {
    save: {
      fn: SAVE_FN,
      form: partnerForm,
      available: (c) => c.data.permissions.save,
      input: (form, c) => ({
        id: recordId(c),
        kind: value(form, partnerControl('kind')),
        name: value(form, partnerControl('name')),
        parentId: value(form, 'parentId'),
        vat: value(form, partnerControl('vat')),
        ref: value(form, partnerControl('ref')),
        email: value(form, partnerControl('email')),
        phone: value(form, partnerControl('phone')),
        lang: value(form, partnerControl('lang')),
      }),
      // One save for the reader: after the profile, each role that changed is granted or taken away.
      also: [
        ...PARTNER_ROLES.flatMap((role) => [
          {
            fn: GRANT_FN,
            when: (c: Context, form: FormData) =>
              form.get(role) === '1' && !holds(c, role) && mayTurnRole(c, role),
            input: (_form: FormData, c: Context) => ({
              id: crypto.randomUUID(),
              partnerId: recordId(c),
              role,
            }),
          },
          {
            fn: REVOKE_FN,
            when: (c: Context, form: FormData) =>
              form.get(role) !== '1' && holds(c, role) && mayTurnRole(c, role),
            input: (_form: FormData, c: Context) => ({ partnerId: recordId(c), role }),
          },
        ]),
      ],
      // The steps after the save answer with a role's id, so a new partner opens by its own.
      navigate: (_value, c) => (c.creating ? createdHref(c.data.draftId) : ''),
      after: 'reload',
    },
    archive: { fn: ARCHIVE_FN, input: (_form, c) => ({ id: c.id, active: false }), after: 'reload' },
    restore: { fn: ARCHIVE_FN, input: (_form, c) => ({ id: c.id, active: true }), after: 'reload' },
    terms: {
      fn: TERMS_SAVE_FN,
      form: termsForm,
      available: (c) => c.data.permissions.terms,
      input: (form, c) => ({
        id: c.data.terms!.id,
        partnerId: c.id,
        creditLimit: value(form, 'creditLimit'),
        note: value(form, 'note'),
      }),
      after: 'reload',
    },
  },
}

export const partnerPage = createRecordPage(partnerDefinition, { path: partnerPath })
