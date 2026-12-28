import type { Translator } from '@faifoapp/ketjs'
import { ActionGroup, LinkButton, Notice, Stack } from 'faifo-design'
import { ListPage, collectionSelection } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { BATCHES_PATH, TAGGED_PATH, TAGS_PATH, batchPath, href, say } from '../../import/model.ts'
import type { ScreenModel } from '../../import/model.ts'
import { screenNotice } from '../../import/parts.tsx'
import { crmScreen } from '../../import/screen.tsx'
import { crmList } from '../../list/islands.tsx'
import type { CrmListProps } from '../../list/types.ts'
import { TagRecords } from './components/tag-records.tsx'
import { taggedHelp } from './help.ts'

export const BULK_FORM = 'record-tags-bulk'

/** A tag to put on these records, or to take off them. */
export type TagRequest = { operation: 'add' | 'remove'; ids: string[]; tagId: string }
export type TaggedPage = {
  vm: ScreenModel
  list: CrmListProps
  /** The batch the list is limited to. */
  batch: { id: string; name: string } | null
  ask: (TagRequest & { tags: Array<{ value: string; label: string }> }) | null
}

const BatchNotice = ({ vm, batch }: { vm: ScreenModel; batch: NonNullable<TaggedPage['batch']> }) => (
  <Notice
    tone="info"
    title={
      batch.name
        ? say(vm, `Hồ sơ của lô “${batch.name}”`, `Records of the batch “${batch.name}”`)
        : say(vm, 'Hồ sơ của một lô nhập', 'Records of one import batch')
    }
    message={say(
      vm,
      'Danh sách chỉ gồm hồ sơ do lô này tạo hoặc ghi thêm.',
      'The list holds only the records this batch created or added to.',
    )}
    actions={
      <ActionGroup
        actions={[
          batch.name ? (
            <LinkButton
              label={say(vm, 'Mở lô nhập', 'Open the batch')}
              href={href(vm, batchPath(batch.id))}
            />
          ) : null,
          <LinkButton label={say(vm, 'Xem mọi hồ sơ', 'View all records')} href={href(vm, TAGGED_PATH)} />,
        ]}
      />
    }
  />
)

export const taggedScreen = (_: Translator, frame: Frame, { vm, list, batch, ask }: TaggedPage) => {
  const title = say(vm, 'Hồ sơ theo nhãn và lô nhập', 'Records by tag and import batch')
  const { seeTags, seeImports, tagRecords } = vm.options.permissions
  const { controls, body, footer } = crmList(list)
  const above = [ask ? null : screenNotice(vm), batch ? <BatchNotice vm={vm} batch={batch} /> : null].filter(
    Boolean,
  )
  return crmScreen(_, frame, {
    lang: vm.lang,
    title,
    guide: taggedHelp,
    page: (
      <>
        <ListPage
          variant="operational"
          frame={{ ...frame, chrome: null }}
          title={title}
          headerActions={
            <ActionGroup
              actions={[
                seeImports ? (
                  <LinkButton
                    label={say(vm, 'Các lô nhập', 'Import batches')}
                    href={href(vm, BATCHES_PATH)}
                  />
                ) : null,
                seeTags ? (
                  <LinkButton label={say(vm, 'Nhãn hồ sơ', 'Record tags')} href={href(vm, TAGS_PATH)} />
                ) : null,
              ]}
            />
          }
          controls={controls}
          selection={
            tagRecords
              ? collectionSelection(_, frame, {
                  formId: BULK_FORM,
                  action: vm.action,
                  field: 'ids',
                  presentation: 'bar',
                  hidden: {
                    operation: 'recordTags',
                    lang: vm.lang,
                    query: list.href.split('?')[1] ?? '',
                  },
                  actions: [
                    { id: 'add', label: say(vm, 'Gắn nhãn', 'Add tag') },
                    { id: 'remove', label: say(vm, 'Gỡ nhãn', 'Remove tag') },
                  ],
                })
              : undefined
          }
          body={above.length ? <Stack items={[...above, body]} /> : body}
          footer={footer}
        />
        {ask ? <TagRecords vm={vm} ask={ask} listHref={list.href} /> : null}
      </>
    ),
  })
}
