import { Button, ConfirmDialog, Field, ModalSheet, Stack } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../../ui/crm-import.tsx'
import { fieldError, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { screenNotice } from '../../../import/parts.tsx'
import type { TaggedPage } from '../page.tsx'

const FORM = 'record-tags-form'

/** Asks which tag to put on the checked records, or which one to take off them. */
export const TagRecords = ({
  vm,
  ask,
  listHref,
}: {
  vm: ScreenModel
  ask: NonNullable<TaggedPage['ask']>
  listHref: string
}) => {
  const adding = ask.operation === 'add'
  const count = ask.ids.length
  const form = (
    <Stack
      items={[
        screenNotice(vm, (field) => field === 'tagId'),
        <ImportForm id={FORM} action={vm.action}>
          <HiddenValues
            values={{
              operation: 'recordTags',
              ids: ask.ids,
              query: listHref.split('?')[1] ?? '',
              lang: vm.lang,
            }}
          />
          <Field
            id="bulk-tag"
            name="tagId"
            type="select"
            label={say(vm, 'Nhãn', 'Tag')}
            value={ask.tagId}
            error={fieldError(vm, 'tagId')}
            options={[{ value: '', label: say(vm, 'Chọn nhãn', 'Choose a tag') }, ...ask.tags]}
            required
          />
        </ImportForm>,
      ].filter(Boolean)}
    />
  )
  const closeLabel = say(vm, 'Quay lại', 'Go back')
  return adding ? (
    <ModalSheet
      id="record-tags-dialog"
      size="small"
      title={say(vm, `Gắn nhãn cho ${count} hồ sơ`, `Add a tag to ${count} records`)}
      description={say(vm, 'Nhãn khác trên hồ sơ không đổi.', 'Other tags on the records are preserved.')}
      closeHref={listHref}
      closeLabel={closeLabel}
      body={form}
      actions={
        <Button
          type="submit"
          form={FORM}
          name="intent"
          value="add"
          variant="primary"
          label={say(vm, 'Gắn nhãn', 'Add tag')}
        />
      }
    />
  ) : (
    <ConfirmDialog
      id="remove-tags-dialog"
      title={say(vm, 'Gỡ nhãn khỏi hồ sơ đã chọn?', 'Remove this tag from selected records?')}
      message={say(
        vm,
        `Bạn đang gỡ nhãn khỏi ${count} hồ sơ.`,
        `You are removing the tag from ${count} records.`,
      )}
      details={form}
      confirmForm={FORM}
      confirmName="intent"
      confirmValue="removeConfirmed"
      confirmLabel={say(vm, 'Gỡ nhãn', 'Remove tag')}
      closeHref={listHref}
      closeLabel={closeLabel}
    />
  )
}
