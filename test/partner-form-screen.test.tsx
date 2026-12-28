// The partner page (partner_backend/screens/partner/page.tsx): what it renders for whom, what each
// command sends and what its form schemas refuse.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { validateForm } from '@faifoapp/ketjs-view'
import { renderToString } from '@faifoapp/ketjs-view'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import type { RecordContext } from '../packages/faifosuite/src/ui/client/record-runtime.tsx'
import { partnerDefinition } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/page.tsx'
import { partnerBack } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/routes.ts'
import {
  addressForm,
  partnerForm,
  termsForm,
} from '../packages/faifosuite/src/modules/partner_backend/screens/partner/form.ts'
import type { PartnerPageData } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/types.ts'

const everything = { save: true, grant: true, revoke: true, archive: true, address: true, terms: true }

const page = (change: Partial<PartnerPageData> = {}): PartnerPageData => ({
  record: {
    id: 'acme',
    kind: 'company',
    name: 'ACME Distribution',
    ref: 'SUP-001',
    email: 'hello@acme.example',
    phone: '0909000001',
    active: true,
    addresses: [{ id: 'a1', use: 'invoice', street1: '1 Lê Lợi', countryCode: 'VN', isDefault: true }],
  },
  draftId: 'draft-1',
  lang: 'vi',
  roles: ['customer'],
  permissions: everything,
  parentPicker: { name: 'parentId', options: [] } as unknown as PartnerPageData['parentPicker'],
  terms: { id: 't1', creditLimit: '5000000', creditLimitText: '5.000.000', note: '' },
  addresses: { form: 'partner.address-form', props: { '': {} as never, a1: {} as never } },
  actions: ['<a href="/admin/crm/cases/new">Tạo lead</a>'],
  salesProfile: [],
  collaboration: [{ id: 'chatter', island: 'mail.chatter' }],
  ...change,
})

const contextOf = (data: PartnerPageData, creating = false) =>
  ({
    data,
    id: creating ? 'new' : data.record.id,
    kind: 'partner.partner',
    creating,
    busy: false,
    dialog: null,
    tab: '',
    href: () => `/admin/partner/partners/${data.record.id}`,
    t: (key: string) => key,
    draft: (_name: string, value: unknown) => value,
    draftChecked: (_name: string, _value: string, checked: boolean) => checked,
    fieldError: () => null,
  }) as unknown as RecordContext<PartnerPageData>

const markup = (view: JSXChild) => renderToString(view as TemplateResult)
const actionsOf = (c: RecordContext<PartnerPageData>) => markup(partnerDefinition.pageActions!(c))
const formOf = (entries: Record<string, string>) => {
  const form = new FormData()
  for (const [name, value] of Object.entries(entries)) form.set(name, value)
  return form
}

test('partner page: one primary command, integration actions beside it and the rest in the menu', () => {
  const html = actionsOf(contextOf(page()))
  assert.equal(html.match(/data-variant="primary"/g)?.length, 1)
  assert.match(html, /type="submit"[^>]*form="partner-identity-form"/)
  assert.match(html, /href="\/admin\/crm\/cases\/new">Tạo lead/)
  assert.match(html, /mailto:hello@acme\.example/)
  assert.match(html, /tel:0909000001/)
  assert.match(html, /partner_backend\.action\.archive/)
})

test('partner page: header islands precede links and other collaboration stays beside the form', () => {
  const data = page({
    header: [{ id: 'chat', island: 'ketchat.record' }],
    collaboration: [
      { id: 'chatter', island: 'mail.chatter' },
      { id: 'extra', island: 'test.summary' },
    ],
  })
  const saved = contextOf(data)
  assert.match(actionsOf(saved), /ketchat\.record.*Tạo lead/s)
  assert.doesNotMatch(actionsOf(contextOf(data, true)), /ketchat\.record/)
  const rail = markup(partnerDefinition.pageAside!(saved))
  assert.match(rail, /test\.summary/)
  assert.doesNotMatch(rail, /mail\.chatter/)
  assert.match(markup(partnerDefinition.body!(saved)), /mail\.chatter/)
  assert.equal(partnerDefinition.pageAside!(contextOf(page())), undefined)
})

test('partner page: a command the reader may not run is not drawn', () => {
  const none = { save: false, grant: false, revoke: false, archive: false, address: false, terms: false }
  const c = contextOf(page({ permissions: none }))
  assert.doesNotMatch(actionsOf(c), /type="submit"|action\.archive|action\.restore/)
  const body = markup(partnerDefinition.body!(c))
  assert.doesNotMatch(body, /action\.addAddress|partner_backend\.action\.edit|terms\.edit/)
  assert.match(body, /1 Lê Lợi/)
  for (const name of ['archive', 'restore', 'address', 'terms'])
    assert.equal(partnerDefinition.dialogs![name]!.visible!(c), false, name)
  assert.equal(partnerDefinition.commands!.save!.available!(c), false)
  // Terms a reader may not see are not on the page at all.
  assert.doesNotMatch(markup(partnerDefinition.body!(contextOf(page({ terms: null })))), /terms\.title/)
})

test('partner page: a role is granted or taken away only where it changed and may', () => {
  const saved = (c: RecordContext<PartnerPageData>, entries: Record<string, string>) => {
    const form = formOf(entries)
    return partnerDefinition
      .commands!.save!.also!.filter((step) => !step.when || step.when(c, form))
      .map((step) => [step.fn, (step.input!(form, c, undefined as never) as { role?: string }).role])
  }
  assert.deepEqual(saved(contextOf(page()), { supplier: '1' }), [
    ['partner.revokeRole', 'customer'],
    ['partner.grantRole', 'supplier'],
  ])
  assert.deepEqual(saved(contextOf(page()), { customer: '1' }), [])
  assert.deepEqual(
    saved(contextOf(page({ permissions: { ...everything, revoke: false } })), { supplier: '1' }),
    [['partner.grantRole', 'supplier']],
  )
  // A new partner is saved under the id its page was given, then given its roles.
  const creating = contextOf(page({ roles: ['supplier'] }), true)
  assert.deepEqual(saved(creating, { supplier: '1' }), [['partner.grantRole', 'supplier']])
  const sent = partnerDefinition.commands!.save!.input!(
    formOf({ name: 'Mới', kind: 'company' }),
    creating,
    undefined as never,
  )
  assert.equal((sent as { id: string }).id, 'draft-1')
})

test('partner forms refuse on the field and keep every key they send', () => {
  assert.equal(partnerDefinition.commands!.save!.form, partnerForm)
  assert.equal(partnerDefinition.commands!.terms!.form, termsForm)
  const profile = {
    id: 'p',
    kind: 'person',
    name: ' An ',
    email: '',
    phone: '',
    vat: '',
    ref: '',
    lang: '',
    parentId: '',
  }
  const ok = validateForm(partnerForm, profile)
  assert.equal(ok.valid, true)
  assert.deepEqual(ok.values, {
    id: 'p',
    kind: 'person',
    name: 'An',
    email: null,
    phone: null,
    vat: null,
    ref: null,
    lang: null,
    parentId: null,
  })
  const fields = (result: { issues: readonly { field: string | null }[] }) =>
    result.issues.map((issue) => issue.field)
  assert.deepEqual(fields(validateForm(partnerForm, { ...profile, name: '  ', email: 'an' })), [
    'name',
    'email',
  ])
  const terms = { id: 't', partnerId: 'p', creditLimit: '12,5', note: '' }
  assert.deepEqual(fields(validateForm(termsForm, terms)), ['creditLimit'])
  assert.equal(validateForm(termsForm, { ...terms, creditLimit: '12.5' }).valid, true)
  assert.equal(validateForm(termsForm, { ...terms, creditLimit: '' }).valid, true)
  assert.deepEqual(fields(validateForm(addressForm.schema, { use: 'contact', countryId: 'VN' })), [
    'street1',
    'provinceId',
    'divisionId',
  ])
})

test('partner page: Close returns to the list it came from and nowhere else', () => {
  const back = (returnTo: string) =>
    partnerBack(
      new URL(`https://x.test/admin/partner/partners/p?lang=vi&returnTo=${encodeURIComponent(returnTo)}`),
    )
  assert.equal(back('/admin/partner/partners?q=An&page=2#p'), '/admin/partner/partners?q=An&page=2#p')
  assert.equal(back('https://elsewhere.test/admin/partner/partners'), '/admin/partner/partners?lang=vi')
  assert.equal(back('/admin/users'), '/admin/partner/partners?lang=vi')
})
