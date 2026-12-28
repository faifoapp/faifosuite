// The write forms of FaifoSuite, each run through the cases every write form owes its reader. A module kept
// outside this package runs its own forms through the same cases in its own tests.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DOCUMENT_FORMS } from '../packages/faifosuite/src/modules/account_backend/screens/document-form/schema.ts'
import { openDocumentForm } from '../packages/faifosuite/src/modules/account_backend/screens/document-form/session.ts'
import { saveCaseForm } from '../packages/faifosuite/src/modules/crm_backend/sales/case/form.ts'
import {
  commandTransport,
  openForm,
} from '../packages/faifosuite/src/modules/crm_backend/sales/shared/command.ts'
import type { FormSpec } from '../packages/faifosuite/src/modules/crm_backend/sales/shared/command.ts'
import { openAddress } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/components/address-form.tsx'
import type { AddressFormProps } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/types.ts'
import {
  readWriteAnswer,
  refusalWords,
  repeatRefusalWords,
  writeRefusal,
} from '../packages/faifosuite/src/ui/client/write-form.ts'
import { writeFormCases } from '../packages/faifosuite/src/ui/client/write-form-suite.ts'
import type { SentWrite, WriteFormUnderTest } from '../packages/faifosuite/src/ui/client/write-form-suite.ts'

const field = (name: string) => (sent: SentWrite) => new URLSearchParams(sent.body).get(name)
const said = (name: string, message: string, status = 200) =>
  Response.json({ issues: [{ field: name, message }] }, { status })

const documentForm = (scope: string, wrong: string): WriteFormUnderTest => {
  const contract = DOCUMENT_FORMS[scope]!
  return {
    open: () =>
      openDocumentForm(contract, {
        action: '/admin/account/document',
        lang: 'vi',
        hidden: { id: 'document-1' },
        initial: Object.fromEntries(Object.keys(contract.schema.fields).map((name) => [name, '1'])),
        recorded: async () => {},
      }),
    landed: () => Response.json({ location: '/admin/account/document/document-1' }),
    wrong: { answer: () => said(wrong, 'Chọn lại.'), name: wrong, words: 'Chọn lại.' },
    keyOf: field('id'),
  }
}

const caseSpec: FormSpec = {
  key: 'save',
  formId: 'case-save',
  form: saveCaseForm,
  recordId: 'case-1',
  revision: '3',
  hidden: { command: 'save', version: '3' },
  initial: {
    name: 'Đại lý mới',
    contactName: '',
    phone: '',
    email: '',
    priority: '1',
    tagIds: [],
    description: '',
  },
}
const commandReply = (code: string, fields: Record<string, string>, message: string) =>
  Response.json({ location: '/admin/crm', response: { code, fields, message } })

const addressProps: AddressFormProps = {
  lang: 'vi',
  action: '/admin/partners/partner-1/addresses',
  address: { use: 'contact', street1: '1 Đường Thử', countryCode: 'VN', divisionId: 'ward-1' },
  countries: [],
  provinces: [],
  provinceId: 'province-1',
  divisions: [],
  uses: [],
  labels: {},
  submitLabel: 'Lưu',
}

const FORMS: Record<string, WriteFormUnderTest> = {
  'customer invoice': documentForm('account-customer-invoice', 'partnerId'),
  'vendor bill': documentForm('account-vendor-bill', 'partnerId'),
  payment: documentForm('account-payment', 'amount'),
  'CRM record': {
    open: () =>
      openForm(
        caseSpec,
        commandTransport('/admin/crm/sales/command', () => caseSpec),
        'vi',
      ),
    landed: () => Response.json({ location: '/admin/crm' }),
    wrong: {
      answer: () => commandReply('E_INVALID', { name: 'Tên đã dùng.' }, 'Kiểm tra lại.'),
      name: 'name',
      words: 'Tên đã dùng.',
    },
    conflict: () => commandReply('E_CONFLICT', {}, 'Hồ sơ vừa đổi.'),
    keyOf: field('requestId'),
  },
  'partner address': {
    open: () => openAddress(addressProps),
    landed: () => Response.json({ ok: true, id: 'address-1' }),
    wrong: {
      answer: () => said('street1', 'Địa chỉ quá ngắn.', 422),
      name: 'street1',
      words: 'Địa chỉ quá ngắn.',
    },
    keyOf: (sent) => JSON.parse(sent.body).id,
  },
}
for (const [name, form] of Object.entries(FORMS))
  describe(name, () => {
    for (const { name: owed, run } of writeFormCases(form)) test(owed, run)
  })

test('a write sent on to a page is not taken for a session that ended', async () => {
  const page = { status: 200, redirected: true, url: 'https://staff.example.test/admin/account/document/1' }
  assert.equal(writeRefusal(page, null), null)
  assert.equal(
    writeRefusal({ ...page, url: 'https://staff.example.test/login?next=%2F' }, null)?.httpStatus,
    401,
  )
})

test('a conflict a gateway answered says nothing of the write', async () => {
  await assert.rejects(readWriteAnswer(new Response('', { status: 409 }), () => null))
  await assert.rejects(readWriteAnswer(Response.json({ code: 'E_CONFLICT' }, { status: 409 }), () => null))
})

test('a refusal is said in the language of the page', () => {
  const refusal = { status: 'refused', httpStatus: 403, code: null } as const
  assert.match(refusalWords(refusal, 'vi'), /chưa có quyền/u)
  assert.match(refusalWords(refusal, 'en'), /do not have permission/u)
  assert.match(repeatRefusalWords(refusal, 'en'), /^It is not known .* do not have permission/u)
  assert.doesNotMatch(repeatRefusalWords(refusal, 'en'), /nothing was saved/u)
})
