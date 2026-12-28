import { Button, ConfirmDialog, DescriptionList, Field, ModalSheet, Stack } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../../ui/crm-import.tsx'
import { amount, currentHref, fieldError, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { screenNotice } from '../../../import/parts.tsx'
import type { Tag } from '../page.tsx'

type Choice = { value: string; label: string }
const FORM = 'crm-tag-merge'

/** First the tag to merge into, then what the merge will move, before anything is written. */
export const MergeTag = ({
  vm,
  tag,
  targets,
  target,
}: {
  vm: ScreenModel
  tag: Tag
  targets: Choice[]
  target?: Choice
}) =>
  target ? (
    <>
      <ImportForm id="tag-confirm" action={vm.action}>
        <HiddenValues values={{ operation: 'mergeTag', id: tag.id, targetId: target.value, lang: vm.lang }} />
      </ImportForm>
      <ConfirmDialog
        id="tag-confirm-dialog"
        title={say(vm, 'Gộp hai nhãn?', 'Merge tags?')}
        message={say(
          vm,
          'Hồ sơ và lô nhập sẽ chuyển sang nhãn đích. Nhãn nguồn được lưu trữ.',
          'Records and import batches will use the target tag. The source tag is archived.',
        )}
        details={
          <DescriptionList
            label={say(vm, 'Xem trước gộp', 'Merge review')}
            columns={2}
            items={[
              { id: 'source', label: say(vm, 'Nhãn nguồn', 'Source tag'), value: tag.name },
              { id: 'target', label: say(vm, 'Nhãn đích', 'Target tag'), value: target.label },
              {
                id: 'open',
                label: say(vm, 'Hồ sơ mở mang nhãn nguồn', 'Open records with the source tag'),
                value: amount(vm.lang, tag.open),
              },
              {
                id: 'batches',
                label: say(vm, 'Lô nhập dùng nhãn nguồn', 'Batches using the source tag'),
                value: amount(vm.lang, tag.batches),
              },
            ]}
          />
        }
        confirmLabel={say(vm, 'Gộp nhãn', 'Merge tags')}
        confirmForm="tag-confirm"
        closeHref={currentHref(vm, { targetId: '' })}
        closeLabel={say(vm, 'Quay lại', 'Go back')}
      />
    </>
  ) : (
    <ModalSheet
      id="crm-tag-merge-dialog"
      size="small"
      title={say(vm, `Gộp nhãn “${tag.name}”`, `Merge the tag “${tag.name}”`)}
      closeHref={currentHref(vm, { dialog: '', targetId: '' })}
      closeLabel={say(vm, 'Quay lại', 'Go back')}
      body={
        <Stack
          items={[
            screenNotice(vm, (field) => field === 'targetId'),
            <ImportForm id={FORM} action={vm.action}>
              <HiddenValues values={{ operation: 'reviewMergeTag', id: tag.id, lang: vm.lang }} />
              <Field
                id="tag-target"
                name="targetId"
                label={say(vm, 'Gộp vào', 'Merge into')}
                type="select"
                error={fieldError(vm, 'targetId')}
                options={[{ value: '', label: say(vm, 'Chọn nhãn đích', 'Choose a target tag') }, ...targets]}
                required
              />
            </ImportForm>,
          ].filter(Boolean)}
        />
      }
      actions={
        <Button
          type="submit"
          form={FORM}
          variant="primary"
          label={say(vm, 'Xem trước gộp', 'Review merge')}
        />
      }
    />
  )
