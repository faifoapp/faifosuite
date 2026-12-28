import type { Translator } from '@faifoapp/ketjs'
import { Button, Notice, Stack } from 'faifo-design'
import { HiddenPostForm } from '../../../../ui/client/island-markup.tsx'
import { ListPage } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { crmScreen } from '../../import/screen.tsx'
import { crmList } from '../../list/islands.tsx'
import type { CrmListProps } from '../../list/types.ts'
import { leaderboardHelp } from './help.ts'

const REFRESH = 'crm-leaderboard-refresh'

export type LeaderboardPage = {
  lang: 'vi' | 'en'
  list: CrmListProps
  /** Where the refresh is posted; absent for a reader who may not recalculate. */
  refresh: string | null
  errors: string[]
}

export const leaderboardScreen = (
  _: Translator,
  frame: Frame,
  { lang, list, refresh, errors }: LeaderboardPage,
) => {
  const title = _('crm_backend.leaderboard.title')
  const { controls, body, footer } = crmList(list)
  return crmScreen(_, frame, {
    lang,
    title,
    guide: leaderboardHelp,
    page: (
      <ListPage
        variant="operational"
        frame={{ ...frame, chrome: null }}
        title={title}
        headerActions={
          refresh ? (
            <>
              <Button type="submit" form={REFRESH} label={_('crm_backend.leaderboard.refresh')} />
              <HiddenPostForm id={REFRESH} action={refresh} fields={{ action: 'refresh' }} />
            </>
          ) : null
        }
        controls={controls}
        body={
          errors.length ? (
            <Stack
              items={[
                <Notice
                  tone="danger"
                  title={_('crm_backend.leaderboard.refresh')}
                  message={errors.join(' ')}
                />,
                body,
              ]}
            />
          ) : (
            body
          )
        }
        footer={footer}
      />
    ),
  })
}
