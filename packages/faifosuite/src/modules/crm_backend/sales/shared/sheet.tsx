import { EmptyState, LinkButton, ModalSheet, Stack } from 'faifo-design'
import type { JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from './kit.tsx'

type SheetProps = Parameters<typeof ModalSheet>[0]

/** A dialog of a sales screen: a client modal the island closes by going to `closeHref` in place. */
export const sheet = (
  k: Kit,
  props: {
    title: string
    description?: string
    size?: SheetProps['size']
    closeHref: string
    body: JSXChild
  },
): JSXChild => {
  k.env.closesTo?.(props.closeHref)
  return ModalSheet({
    id: 'crm-sales-dialog',
    mode: 'client',
    closeLabel: k.t('Đóng', 'Close'),
    ...props,
  })
}

/** A dialog whose subject is gone, or was never chosen. */
export const missingSheet = (k: Kit, closeHref: string, title: string, message: string): JSXChild =>
  sheet(k, {
    title,
    size: 'small',
    closeHref,
    body: Stack({
      items: [
        EmptyState({
          title,
          message,
          actions: LinkButton({ label: k.t('Quay lại', 'Go back'), href: closeHref, variant: 'secondary' }),
        }),
      ],
    }),
  })
