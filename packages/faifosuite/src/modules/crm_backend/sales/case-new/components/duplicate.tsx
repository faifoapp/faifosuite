// The contact being typed, checked against the customers the reader may see.
import { ActionGroup, LinkButton, Notice } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../../shared/kit.tsx'
import type { Contact } from '../../shared/types.ts'

export type TypedContact = { phone: string; email: string; partnerId: string }

const digits = (value: string) => value.replace(/\D/g, '')

export const matchContact = (contacts: Contact[], typed: TypedContact): Contact | undefined => {
  if (typed.partnerId === 'new') return undefined
  const phone = digits(typed.phone),
    email = typed.email.trim().toLowerCase()
  return contacts.find(
    (one) =>
      (phone.length >= 6 && digits(one.phone) === phone) ||
      (email.includes('@') && one.email.toLowerCase() === email),
  )
}

export const duplicateNotice = (k: Kit, match: Contact): JSXChild => {
  const { t } = k,
    who = [match.name, match.contactName].filter(Boolean).join(' · ')
  return Notice({
    tone: 'warning',
    announcement: 'polite',
    title: t('Đã có khách hàng trùng liên hệ', 'A customer with this contact exists'),
    message: t(
      `${who} đang có ${match.open.length} nhu cầu mở. Hồ sơ mới sẽ dùng chung khách hàng này nhưng giữ nhu cầu riêng; chọn "Tạo khách mới" nếu đây là người khác.`,
      `${who} has ${match.open.length} open needs. The new record shares this customer but keeps its own need; choose "Create a new customer" if this is someone else.`,
    ),
    ...(match.open.length
      ? {
          actions: ActionGroup({
            actions: match.open.slice(0, 3).map((open) =>
              LinkButton({
                label: `${open.name} · ${open.id}`,
                href: k.href('lead-detail', { id: open.id }),
                variant: 'secondary',
                truncateLabel: true,
              }),
            ),
          }),
        }
      : {}),
  })
}
