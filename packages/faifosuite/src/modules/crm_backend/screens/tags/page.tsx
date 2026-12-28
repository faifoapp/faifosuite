import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, LinkButton, Stack } from 'faifo-design'
import { ListPage } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { TAGGED_PATH, href, say } from '../../import/model.ts'
import type { ScreenModel } from '../../import/model.ts'
import { screenNotice } from '../../import/parts.tsx'
import { crmScreen } from '../../import/screen.tsx'
import { crmList } from '../../list/islands.tsx'
import type { CrmListProps } from '../../list/types.ts'
import { ArchiveTag } from './components/archive-tag.tsx'
import { MergeTag } from './components/merge-tag.tsx'
import { TagEditor } from './components/tag-editor.tsx'
import { tagsHelp } from './help.ts'

export type TagValues = { id: string; name: string; color: string }
export type Tag = TagValues & { active: boolean; open: number; batches: number }
export type TagDialog =
  | { kind: 'new'; values: TagValues }
  | { kind: 'edit'; tag: Tag; values: TagValues }
  | { kind: 'archive'; tag: Tag }
  | {
      kind: 'merge'
      tag: Tag
      targets: Array<{ value: string; label: string }>
      target?: { value: string; label: string }
    }
export type TagsPage = { vm: ScreenModel; list: CrmListProps; dialog: TagDialog | null }

const DialogOf = ({ vm, dialog }: { vm: ScreenModel; dialog: TagDialog }) =>
  dialog.kind === 'archive' ? (
    <ArchiveTag vm={vm} tag={dialog.tag} />
  ) : dialog.kind === 'merge' ? (
    <MergeTag vm={vm} tag={dialog.tag} targets={dialog.targets} target={dialog.target} />
  ) : (
    <TagEditor vm={vm} tag={dialog.kind === 'edit' ? dialog.tag : null} values={dialog.values} />
  )

export const tagsScreen = (_: Translator, frame: Frame, { vm, list, dialog }: TagsPage) => {
  const title = say(vm, 'Nhãn hồ sơ', 'Record tags')
  const { controls, body, footer } = crmList(list)
  // A dialog shows its own refusals; without one they belong to the list.
  const notice = dialog ? null : screenNotice(vm)
  return crmScreen(_, frame, {
    lang: vm.lang,
    title,
    guide: tagsHelp,
    page: (
      <>
        <ListPage
          variant="operational"
          frame={{ ...frame, chrome: null }}
          title={title}
          headerActions={
            <ActionGroup
              actions={[
                vm.options.permissions.seeRecords ? (
                  <LinkButton
                    label={say(vm, 'Hồ sơ theo nhãn', 'Tagged records')}
                    href={href(vm, TAGGED_PATH)}
                  />
                ) : null,
                list.createHref ? (
                  <LinkButton
                    variant="primary"
                    label={say(vm, 'Tạo nhãn', 'New tag')}
                    href={list.createHref}
                  />
                ) : null,
              ]}
            />
          }
          controls={controls}
          body={notice ? <Stack items={[notice, body]} /> : body}
          footer={footer}
        />
        {dialog ? <DialogOf vm={vm} dialog={dialog} /> : null}
      </>
    ),
  })
}
