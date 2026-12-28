import type { IslandController, IslandProps } from '@faifoapp/ketjs-view'
import { Notice, Progress as ProgressBar, Stack } from 'faifo-design'
import { IslandRegion } from '../../../../ui/client/island-markup.tsx'
import { OUTCOMES, amount, say } from '../../import/model.ts'
import type { Lang } from '../../import/model.ts'
import { Outcomes } from '../../import/parts.tsx'
import { createProgressStore } from './store.ts'
import type { Progress } from './store.ts'

export type BatchProgressProps = IslandProps & {
  key: string
  lang: Lang
  statusHref: string
  initial: Progress
  /** Where each outcome's figure opens, on the tab that shows them. */
  outcomes: Record<string, string> | null
}

/** How far a running batch is, kept current while its page is open. */
export const batchProgress = (props: BatchProgressProps): IslandController => {
  const store = createProgressStore(props.statusHref, props.initial)
  return {
    view: () => {
      const progress = store.progress()
      if (!progress)
        return (
          <IslandRegion marker="crm-import-progress">
            <Notice
              tone="info"
              title={say(props, 'Công ty làm việc vừa đổi', 'The working company changed')}
              message={say(
                props,
                'Tiến độ hiện lại khi bạn làm việc ở công ty của lô này.',
                'Progress shows again when you work in the company of this batch.',
              )}
            />
          </IslandRegion>
        )
      const { cursor, total, counts } = progress
      const done = `${amount(props.lang, cursor)}/${amount(props.lang, total)}`
      const label = say(props, `Đang nhập ${done} dòng`, `Importing ${done} rows`)
      return (
        <IslandRegion marker="crm-import-progress">
          <Stack
            items={[
              <Notice
                tone="info"
                title={label}
                message={say(
                  props,
                  'Bạn có thể rời trang. Lô tiếp tục chạy ở nền.',
                  'You can leave this page. The batch continues in the background.',
                )}
              />,
              <ProgressBar value={total ? Math.round((cursor / total) * 100) : 0} label={label} />,
              props.outcomes ? (
                <Outcomes vm={props} counts={counts} hrefOf={(outcome) => props.outcomes![outcome]!} />
              ) : null,
            ].filter(Boolean)}
          />
        </IslandRegion>
      )
    },
    mount: ({ lifetime }) => store.attach(lifetime),
  }
}

export const outcomeLinks = (hrefOf: (outcome: string) => string) =>
  Object.fromEntries(OUTCOMES.map((outcome) => [outcome, hrefOf(outcome)]))
