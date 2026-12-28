import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, LinkButton } from 'faifo-design'
import { ListPage } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { TAGS_PATH, WIZARD_PATH, href, say } from '../../import/model.ts'
import type { ScreenModel } from '../../import/model.ts'
import { crmScreen } from '../../import/screen.tsx'
import { crmList } from '../../list/islands.tsx'
import type { CrmListProps } from '../../list/types.ts'
import { batchesHelp } from './help.ts'

export type BatchesPage = { vm: ScreenModel; list: CrmListProps }

export const batchesScreen = (_: Translator, frame: Frame, { vm, list }: BatchesPage) => {
  const title = say(vm, 'Nhập lead', 'Lead imports')
  return crmScreen(_, frame, {
    lang: vm.lang,
    title,
    guide: batchesHelp,
    page: (
      <ListPage
        variant="operational"
        frame={{ ...frame, chrome: null }}
        title={title}
        headerActions={
          <ActionGroup
            actions={[
              vm.options.permissions.seeTags ? (
                <LinkButton label={say(vm, 'Nhãn hồ sơ', 'Record tags')} href={href(vm, TAGS_PATH)} />
              ) : null,
              list.createHref ? (
                <LinkButton
                  variant="primary"
                  label={say(vm, 'Nhập lead mới', 'New lead import')}
                  href={href(vm, WIZARD_PATH)}
                />
              ) : null,
            ]}
          />
        }
        {...crmList(list)}
      />
    ),
  })
}
