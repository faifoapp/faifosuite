// Words to the customer: an email from a template, or a quote sent by the channel they use.
import { LinkButton, Notice, Stack, Tabs } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { missingSheet, sheet } from '../shared/sheet.tsx'
import type { FieldSpec } from '../shared/kit.tsx'
import { emailForm, sendForms, type SendChannel } from './form.ts'
import type { Subject } from './subject.ts'

export const emailDialog = ({ k, detail, closeHref }: Subject): JSXChild => {
  const { t } = k,
    record = detail.record,
    followup = k.query.get('template') === 'followup',
    template = followup ? 'followup' : 'proposal'
  const tab = (id: string, label: string) => ({
    id,
    label,
    href: k.same({ template: id }),
    active: template === id,
  })
  return sheet(k, {
    title: t('Soạn email', 'Compose email'),
    description: `${record.name} · ${record.id}`,
    closeHref,
    body: Stack({
      items: [
        Tabs({
          id: 'sales-email-template',
          label: t('Mẫu email', 'Email template'),
          items: [
            tab('proposal', t('Mẫu gửi đề xuất', 'Proposal template')),
            tab('followup', t('Mẫu theo dõi', 'Follow-up template')),
          ],
        }),
        k.form({
          form: emailForm,
          label: t('Gửi email', 'Send email'),
          row: record,
          about: template,
          hidden: { template },
          cancelHref: closeHref,
          fields: [
            k.field(
              'to',
              t('Người nhận', 'To'),
              [record.contact, record.email && `<${record.email}>`].filter(Boolean).join(' ') || '—',
              {
                readOnly: true,
                span: 'full',
              },
            ),
            k.field(
              'subject',
              t('Tiêu đề', 'Subject'),
              followup
                ? t('Theo dõi đề xuất', 'Following up on your proposal')
                : t('Đề xuất theo nhu cầu của bạn', 'Your requested proposal'),
              { span: 'full' },
            ),
            k.field(
              'message',
              t('Nội dung', 'Message'),
              followup
                ? t(
                    'Chào bạn, bạn đã xem đề xuất của chúng tôi chưa? Chúng tôi có thể giải đáp thêm để bạn chọn phương án phù hợp.',
                    'Hello, have you reviewed our proposal? We can answer your questions and help you choose the right option.',
                  )
                : t(
                    'Chào bạn, chúng tôi gửi đề xuất theo nhu cầu đã trao đổi. Vui lòng phản hồi khi thuận tiện.',
                    'Hello, here is the proposal based on our discussion. Please reply at your convenience.',
                  ),
              { type: 'textarea', required: true, span: 'full' },
            ),
          ],
        }),
      ],
    }),
  })
}

export const sendQuoteDialog = ({ k, detail, closeHref }: Subject): JSXChild => {
  const { t, fmt, words, model, query } = k,
    record = detail.record
  const quote = detail.quotes.find((one) => one.id === query.get('quote'))
  if (!quote || !['draft', 'sent'].includes(quote.state))
    return missingSheet(
      k,
      closeHref,
      t('Không gửi được báo giá', 'This quote cannot be sent'),
      t('Báo giá đã thành đơn hoặc không tồn tại.', 'It is already an order or does not exist.'),
    )
  const title = t(`Gửi báo giá ${quote.id}`, `Send quote ${quote.id}`),
    description = `${record.name} · ${record.id}`
  if (quote.expires && quote.expires < model.clock.slice(0, 10))
    return sheet(k, {
      title,
      description,
      size: 'small',
      closeHref,
      body: Notice({
        tone: 'warning',
        title: t('Báo giá đã hết hạn', 'The quote has expired'),
        message: t('Sửa hạn rồi gửi lại.', 'Change its validity, then send it.'),
        actions: LinkButton({
          label: t('Sửa báo giá', 'Edit quote'),
          href: k.same({ dialog: 'quote-edit', quote: quote.id }),
          variant: 'primary',
        }),
      }),
    })
  const asked = query.get('channel')
  const channel: SendChannel =
    asked && Object.hasOwn(sendForms, asked) ? (asked as SendChannel) : record.email ? 'email' : 'zalo'
  const summary = [
    t(
      `Chào ${record.contact || 'bạn'}, chúng tôi gửi báo giá ${quote.id}: tổng cộng ${fmt.money(quote.total)}, hiệu lực đến ${fmt.fullDate(quote.expires)}.`,
      `Hello ${record.contact || 'there'}, here is quote ${quote.id}: ${fmt.money(quote.total)} in total, valid until ${fmt.fullDate(quote.expires)}.`,
    ),
    ...quote.lines.map((line) => `- ${line.name} × ${fmt.number(line.quantity)}: ${fmt.money(line.net)}`),
    t('Vui lòng phản hồi nếu cần điều chỉnh.', 'Let us know if anything should change.'),
  ].join('\n')
  const fields: Record<SendChannel, FieldSpec[]> = {
    email: [
      k.field('recipient', t('Người nhận', 'To'), record.email, {
        type: 'email',
        required: true,
        span: 'full',
      }),
      k.field('subject', t('Tiêu đề', 'Subject'), t(`Báo giá ${quote.id}`, `Quote ${quote.id}`), {
        span: 'full',
      }),
      k.field('message', t('Nội dung', 'Message'), summary, {
        type: 'textarea',
        required: true,
        span: 'full',
      }),
    ],
    zalo: [
      k.field('recipient', t('Số Zalo', 'Zalo number'), record.phone, {
        type: 'tel',
        required: true,
        span: 'full',
      }),
      k.field('message', t('Lời nhắn', 'Message'), summary, {
        type: 'textarea',
        span: 'full',
        help: t(
          'Gửi báo giá qua Zalo của bạn, rồi ghi nhận ở đây để hồ sơ và Bán hàng cùng thấy.',
          'Send the quote from your Zalo, then record it here so the record and Sales both show it.',
        ),
      }),
    ],
    hand: [],
  }
  const labels: Record<SendChannel, string> = {
    email: t('Gửi email', 'Send email'),
    zalo: t('Ghi nhận đã gửi Zalo', 'Record Zalo send'),
    hand: t('Ghi nhận đã trao', 'Record handover'),
  }
  // The channel changes the form below it, so it is a tab: the one shown carries `aria-current`.
  const tab = (id: SendChannel) => ({
    id,
    label: words.sendChannel[id] as string,
    href: k.same({ channel: id }),
    active: channel === id,
  })
  return sheet(k, {
    title,
    description,
    closeHref,
    body: Stack({
      items: k.present<JSXChild>([
        Tabs({
          id: 'sales-quote-channel',
          label: t('Kênh gửi', 'Channel'),
          items: [tab('email'), tab('zalo'), tab('hand')],
        }),
        channel === 'hand'
          ? k.muted(
              t(
                'Ghi nhận khách đã nhận báo giá trực tiếp; hệ thống không liên hệ khách.',
                'Records that the customer received the quote in person; nobody is contacted.',
              ),
            )
          : null,
        k.form({
          form: sendForms[channel],
          label: labels[channel],
          fields: fields[channel],
          row: record,
          about: `${quote.id}-${channel}`,
          hidden: { quoteId: quote.id, quoteVersion: quote.revision ?? quote.version, channel },
          cancelHref: closeHref,
        }),
      ]),
    }),
  })
}
