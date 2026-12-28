// A new record, in the order a salesperson takes a call: what is needed, who asks, where from, who takes it.
import { Button, EmptyState, LinkButton, RecordPage, Stack, Surface } from 'faifo-design'
import { signal } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../shared/kit.tsx'
import { salesIsland } from '../shared/screen-island.tsx'
import { duplicateNotice, matchContact, type TypedContact } from './components/duplicate.tsx'
import { createCaseForm, intakeForm } from './form.ts'

const formId = 'crm-case-new'

const sectionsOf = (k: Kit, intake: boolean) => {
  const { t, model } = k,
    prefill = model.form?.prefill ?? {},
    contacts = model.form?.contacts ?? [],
    teams = model.teams.filter((team) => team.active),
    sources = (intake ? model.intakeSources : model.form?.sources) ?? []
  return [
    {
      id: 'need',
      title: t('Nhu cầu', 'Need'),
      fields: [
        k.field('name', t('Tiêu đề nhu cầu', 'Need title'), '', {
          required: true,
          span: 'half',
          placeholder: t('Ví dụ: Tư vấn liệu trình cho da dầu', 'e.g. Treatment plan for oily skin'),
        }),
        k.choose('kind', t('Loại hồ sơ', 'Record kind'), prefill.kind ?? 'lead', [
          { id: 'lead', name: t('Lead · cần đánh giá', 'Lead · to qualify') },
          { id: 'opportunity', name: t('Cơ hội · đã có nhu cầu rõ', 'Opportunity · qualified need') },
        ]),
        k.field('description', t('Mô tả nhu cầu', 'Description'), '', { type: 'textarea', span: 'full' }),
      ],
    },
    {
      id: 'customer',
      title: t('Khách hàng và liên hệ', 'Customer and contact'),
      fields: [
        k.choose('partnerId', t('Khách hàng', 'Customer'), prefill.partnerId ?? '', [
          { id: '', name: t('Tự khớp theo điện thoại/email', 'Match by phone or email') },
          { id: 'new', name: t('Tạo khách mới · giữ định danh riêng', 'Create a new customer') },
          ...contacts.map((one) => ({
            id: one.id,
            name: one.phone ? `${one.name} · ${one.phone}` : one.name,
          })),
        ]),
        k.field('contactName', t('Người liên hệ', 'Contact'), prefill.contactName ?? ''),
        k.field('phone', t('Điện thoại', 'Phone'), prefill.phone ?? '', { type: 'tel', inputMode: 'tel' }),
        k.field('email', 'Email', prefill.email ?? '', { type: 'email' }),
      ],
    },
    {
      id: 'source',
      title: t('Nguồn', 'Source'),
      fields: [
        k.choose(
          'source',
          t('Nguồn', 'Source'),
          sources[0] ?? '',
          sources.map((id) => ({ id, name: id })),
        ),
        intake
          ? k.field('externalId', t('Mã sự kiện nguồn', 'Source event ID'), '', {
              required: true,
              help: t(
                'Mã đã xử lý sẽ không tạo hồ sơ trùng.',
                'A processed ID never creates a second record.',
              ),
            })
          : null,
        k.field('utmSource', 'UTM source'),
        k.field('utmMedium', 'UTM medium'),
        k.field('utmCampaign', 'UTM campaign'),
      ],
    },
    {
      id: 'assignment',
      title: t('Phân công và giá trị', 'Assignment and value'),
      description: t(
        'Quy tắc phân công của đội chọn người phụ trách khi tạo.',
        "The team's assignment rules pick the owner on creation.",
      ),
      fields: [
        k.choose(
          'teamId',
          t('Đội', 'Team'),
          (teams.find((team) => team.id === 'consulting') ?? teams[0])?.id ?? '',
          teams,
        ),
        k.field('expectedRevenue', t('Doanh thu dự kiến (₫)', 'Expected revenue (₫)'), '0', {
          type: 'number',
          min: 0,
          step: '1000',
          help: t('Chỉ tính khi là cơ hội.', 'Counts only for an opportunity.'),
        }),
        k.field('probability', t('Xác suất (%)', 'Probability (%)'), '10', {
          type: 'number',
          min: 0,
          max: 100,
        }),
        k.field('expectedClosing', t('Dự kiến chốt', 'Expected close'), '', { type: 'date' }),
      ],
    },
  ]
}

export const newCaseIsland = salesIsland(({ t }) => {
  const typed = signal<TypedContact>({ phone: '', email: '', partnerId: '' })
  return {
    page: (k) => {
      const intake = k.query.get('dialog') === 'intake',
        title = intake
          ? t('Tiếp nhận lead từ nguồn', 'Lead intake')
          : t('Tạo hồ sơ bán hàng', 'Create sales record'),
        writes = k.model.can.write,
        match = writes ? matchContact(k.model.form?.contacts ?? [], typed()) : undefined
      return RecordPage({
        title,
        variant: 'operational',
        width: 'wide',
        actions: k.group([
          LinkButton({ label: t('Huỷ', 'Cancel'), href: k.returnHref(), variant: 'secondary' }),
          writes
            ? Button({
                label: t('Tạo hồ sơ', 'Create record'),
                type: 'submit',
                form: formId,
                variant: 'primary',
              })
            : null,
        ]),
        body: writes
          ? Stack({
              items: [
                k.notices(),
                match ? duplicateNotice(k, match) : null,
                Surface({
                  body: k.form({
                    form: intake ? intakeForm : createCaseForm,
                    label: t('Tạo hồ sơ', 'Create record'),
                    id: formId,
                    columns: 3,
                    sections: sectionsOf(k, intake),
                    bare: true,
                  }),
                }),
              ] as JSXChild[],
            })
          : EmptyState({
              visual: 'locked',
              title: t('Chỉ xem', 'Read only'),
              message: t('Vai trò hiện tại không được tạo hồ sơ.', 'Your role cannot create records.'),
            }),
      })
    },
    mount: ({ root, lifetime }) => {
      let waiting: ReturnType<typeof setTimeout> | undefined
      root.addEventListener(
        'input',
        (event) => {
          const control = event.target
          if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement)) return
          const form = control.form
          if (!form || !['phone', 'email', 'partnerId'].includes(control.name)) return
          clearTimeout(waiting)
          waiting = setTimeout(() => {
            const values = new FormData(form)
            const said = (name: string) => String(values.get(name) ?? '')
            typed.set({ phone: said('phone'), email: said('email'), partnerId: said('partnerId') })
          }, 300)
        },
        { signal: lifetime },
      )
      lifetime.addEventListener('abort', () => clearTimeout(waiting), { once: true })
    },
  }
})
