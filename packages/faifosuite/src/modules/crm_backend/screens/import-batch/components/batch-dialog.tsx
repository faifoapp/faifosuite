import { Button, ConfirmDialog, Field, ModalSheet, Stack } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../../ui/crm-import.tsx'
import { currentHref, fieldError, say } from '../../../import/model.ts'
import { screenNotice } from '../../../import/parts.tsx'
import type { BatchActions, BatchPage } from '../page.tsx'

const TAGS_FORM = 'crm-import-tags'

const TagBatch = ({ page: { vm, batch } }: { page: BatchPage }) => (
  <ModalSheet
    id="crm-import-tags-dialog"
    size="small"
    title={say(vm, 'Gắn nhãn cho lô', 'Tag the batch')}
    description={say(
      vm,
      'Nhãn được thêm vào mọi hồ sơ của lô; nhãn đã có không đổi.',
      'Tags are added to every record of the batch; existing tags are kept.',
    )}
    closeHref={currentHref(vm, { dialog: '' })}
    closeLabel={say(vm, 'Đóng', 'Close')}
    body={
      <Stack
        items={[
          screenNotice(vm, (field) => field === 'tags'),
          <ImportForm id={TAGS_FORM} action={vm.action}>
            <HiddenValues values={{ operation: 'batchTags', id: batch.id, lang: vm.lang }} />
            <Field
              id="add-batch-tags"
              name="tags"
              type="checkbox-group"
              label={say(vm, 'Nhãn', 'Tags')}
              error={fieldError(vm, 'tags')}
              options={vm.options.tags.map((tag) => ({ value: String(tag.name), label: String(tag.name) }))}
            />
          </ImportForm>,
        ].filter(Boolean)}
      />
    }
    actions={
      <Button type="submit" form={TAGS_FORM} variant="primary" label={say(vm, 'Gắn nhãn', 'Add tags')} />
    }
  />
)

/** The dialog the address names, when the batch as it is now still allows it. */
export const BatchDialog = ({ page, may }: { page: BatchPage; may: BatchActions }) => {
  const { vm, batch } = page
  const { dialog } = vm.query
  if (dialog === 'tags' && may.tags) return <TagBatch page={page} />
  const undoing = dialog === 'undo' && may.undo
  if (!undoing && !(dialog === 'stop' && may.stop)) return <></>
  return (
    <>
      <ImportForm id="import-confirm" action={vm.action}>
        <HiddenValues
          values={{
            operation: undoing ? 'undo' : 'stop',
            id: batch.id,
            version: batch.version,
            lang: vm.lang,
          }}
        />
      </ImportForm>
      <ConfirmDialog
        id="import-confirm-dialog"
        title={
          undoing
            ? say(vm, 'Hoàn tác lô nhập?', 'Undo this import?')
            : say(vm, 'Dừng lô nhập?', 'Stop this import?')
        }
        message={
          undoing
            ? say(
                vm,
                'Hồ sơ mới chưa được xử lý sẽ được lưu trữ, nhãn do lô thêm được gỡ. Hồ sơ đã thay đổi và thông tin khách hàng dùng chung được giữ lại.',
                'Untouched new records will be archived and tags added by the batch removed. Modified records and shared customer identities are kept.',
              )
            : say(
                vm,
                'Các dòng đã ghi vẫn được giữ. Bạn có thể chạy tiếp các dòng còn lại.',
                'Written rows are kept. You can resume the remaining rows.',
              )
        }
        confirmLabel={undoing ? say(vm, 'Hoàn tác', 'Undo') : say(vm, 'Dừng lô', 'Stop batch')}
        confirmForm="import-confirm"
        closeHref={currentHref(vm, { dialog: '' })}
        closeLabel={say(vm, 'Quay lại', 'Go back')}
      />
    </>
  )
}
