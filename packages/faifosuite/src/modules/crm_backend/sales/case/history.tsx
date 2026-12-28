// The record's history in words: every entry says who did what, never the name the server keeps it under.
import { Inline, Stack, Text } from 'faifo-design'
import type { ActivityTimeline } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { retryEmailForm } from '../dialogs/form.ts'
import type { Kit } from '../shared/kit.tsx'
import type { CaseDetail, FeedEntry } from '../shared/types.ts'

type TimelineItem = Parameters<typeof ActivityTimeline>[0]['items'][number]

const eventWords: Record<string, [string, string]> = {
  create: ['Tạo hồ sơ', 'Created the record'],
  imported: ['Nhập hồ sơ từ tệp', 'Imported the record'],
  save: ['Cập nhật hồ sơ', 'Updated the record'],
  convert: ['Chuyển thành cơ hội', 'Converted to opportunity'],
  close: ['Chốt kết quả', 'Closed'],
  reopen: ['Mở lại hồ sơ', 'Reopened the record'],
  move: ['Chuyển giai đoạn', 'Moved stage'],
  assign: ['Phân công', 'Assigned'],
  'bulk-assign': ['Phân công hàng loạt', 'Bulk assigned'],
  activity: ['Lên lịch công việc', 'Scheduled an activity'],
  plan: ['Áp dụng kế hoạch', 'Applied a plan'],
  reschedule: ['Dời lịch công việc', 'Rescheduled an activity'],
  'forecast-save': ['Cập nhật dự báo', 'Updated the forecast'],
  'quote-create': ['Tạo báo giá', 'Created a quote'],
  'quote-edit': ['Sửa báo giá', 'Edited a quote'],
  'quote-send': ['Gửi báo giá', 'Sent a quote'],
  'quote-accept': ['Khách chấp nhận báo giá · tạo đơn', 'Quote accepted · order created'],
  'quote-attach': ['Gắn báo giá lập ở Bán hàng', 'Attached a quote written in Sales'],
  'order-confirmed': ['Đơn được xác nhận', 'Order confirmed'],
  'order-shipped': ['Đơn đang giao', 'Order shipping'],
  'order-delivered': ['Đơn đã giao xong', 'Order delivered'],
  'order-cancelled': ['Đơn bị huỷ', 'Order cancelled'],
  merge: ['Gộp hồ sơ trùng', 'Merged a duplicate'],
  tags_changed: ['Đổi nhãn', 'Changed the tags'],
}

/** What an entry did. One a newer module writes still reads as a change, not as its code. */
export const eventAction = (k: Kit, entry: FeedEntry): string => {
  const { t, words } = k,
    { title = '', meta } = entry
  if (title === 'move' && meta?.to) return `${t('Chuyển giai đoạn', 'Moved stage')} → ${k.stageName(meta.to)}`
  if (title === 'assign' && meta) return `${t('Phân công', 'Assigned')} → ${k.owner(meta.to)}`
  if (title === 'close') {
    const outcome = words.terminal[entry.outcome ?? meta?.to ?? '']
    return [t('Chốt kết quả', 'Closed'), outcome].filter(Boolean).join(': ')
  }
  if (title === 'quote-send' && meta?.channel)
    return meta.channel === 'hand'
      ? t('Trao báo giá tận tay', 'Handed over a quote')
      : `${t('Gửi báo giá qua', 'Sent a quote by')} ${words.sendChannel[meta.channel] ?? meta.channel}${meta.recipient ? ` → ${meta.recipient}` : ''}`
  const known = Object.hasOwn(eventWords, title) ? eventWords[title]! : eventWords.save!
  return t(...known)
}

const emailEntry = (k: Kit, entry: FeedEntry, { editable, record }: CaseDetail) => {
  const { t, words } = k,
    failed = entry.state === 'failed'
  return {
    action: (
      <>
        {entry.direction === 'inbound' ? t('Email đến', 'Email received') : t('Email đi', 'Email sent')}
        {': '}
        {entry.subject || '—'}{' '}
        {k.badge(words.messageState[entry.state ?? ''] ?? entry.state ?? '', failed ? 'danger' : 'neutral')}
      </>
    ),
    detail: Stack({
      gap: 'compact',
      items: k.present<JSXChild>([
        entry.body ? Text({ children: entry.body, variant: 'bodySm' }) : null,
        entry.attachment ? k.muted(`${t('Tệp đính kèm', 'Attachment')}: ${entry.attachment}`) : null,
        failed && editable
          ? Inline({
              items: [
                k.action(retryEmailForm, t('Gửi lại', 'Retry delivery'), record, entry.id, {
                  messageId: entry.id,
                }),
              ],
            })
          : null,
      ]),
    }),
  }
}

const said = (k: Kit, entry: FeedEntry, detail: CaseDetail): { action: JSXChild; detail?: JSXChild } => {
  const { t, words } = k
  switch (entry.kind) {
    case 'event':
      return { action: eventAction(k, entry), detail: entry.body }
    case 'activity':
      return {
        action: `${words.activityType[entry.type ?? ''] ?? t('Công việc', 'Activity')}: ${entry.title} · ${entry.state === 'done' ? t('hoàn tất', 'completed') : t('đã hủy', 'cancelled')}`,
        detail: entry.body,
      }
    case 'note':
      return { action: t('Ghi chú nội bộ', 'Internal note'), detail: entry.body }
    case 'interaction':
      return {
        action: [t('Tương tác', 'Interaction'), words.channel[entry.channel ?? '']]
          .filter(Boolean)
          .join(' · '),
        detail: entry.body,
      }
    default:
      return emailEntry(k, entry, detail)
  }
}

export const historyItems = (k: Kit, detail: CaseDetail): TimelineItem[] =>
  detail.feed.map((entry) => {
    const byName = k.person(entry.actor) || entry.from || entry.actor,
      system = entry.actor === 'system' || !byName,
      inbound = entry.kind !== 'event' && entry.direction === 'inbound' && entry.from
    const words = said(k, entry, detail)
    return {
      id: entry.id,
      actor: inbound || (system ? k.t('Hệ thống', 'System') : byName!),
      datetime: entry.at,
      timeLabel: k.fmt.relative(entry.at),
      action: words.action,
      ...(words.detail ? { detail: words.detail } : {}),
    } as TimelineItem
  })
