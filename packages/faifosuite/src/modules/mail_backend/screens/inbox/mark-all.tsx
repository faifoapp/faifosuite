// "Mark all as read", in the inbox's header: one command, then the list and the shell's count read again.
import { signal } from '@faifoapp/ketjs-view'
import type { IslandController, IslandProps } from '@faifoapp/ketjs-view'
import { Button, Inline, Text } from 'faifo-design'
import { callRecordFunction } from '../../../../ui/client/record-runtime.tsx'
import { IslandRegion } from '../../../../ui/client/island-markup.tsx'
import { NOTIFICATION_KIND } from './paths.ts'

export type MarkAllProps = IslandProps & { label: string; failed: string }

export const markAllRead = (props: Readonly<MarkAllProps>): IslandController => {
  const busy = signal(false)
  const failed = signal(false)
  const run = async (): Promise<void> => {
    if (busy()) return
    busy.set(true)
    failed.set(false)
    try {
      const answer = await callRecordFunction('mail.markAllInboxRead', { readAt: new Date().toISOString() })
      if (!answer.ok) throw new Error('The inbox was not marked')
      document.dispatchEvent(
        new CustomEvent('faifo:records-changed', {
          cancelable: true,
          detail: { kind: NOTIFICATION_KIND, ids: [] },
        }),
      )
    } catch {
      failed.set(true)
    } finally {
      busy.set(false)
    }
  }
  return {
    view: () => (
      <IslandRegion marker="mail-mark-all" busy={busy()}>
        <Inline
          items={[
            failed() ? <Text tone="danger">{props.failed}</Text> : null,
            <Button type="button" label={props.label} variant="secondary" loading={busy()} />,
          ]}
        />
      </IslandRegion>
    ),
    mount: (ctx) =>
      (ctx.root as unknown as HTMLElement).addEventListener(
        'click',
        (event) => {
          if ((event.target as Element).closest('button')) void run()
        },
        { signal: ctx.lifetime },
      ),
  }
}
