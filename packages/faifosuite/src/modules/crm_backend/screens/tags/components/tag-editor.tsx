import { ActionGroup, Button, Field, FormGrid, LinkButton, ModalSheet, Stack } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../../ui/crm-import.tsx'
import { currentHref, fieldError, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { screenNotice } from '../../../import/parts.tsx'
import type { Tag, TagValues } from '../page.tsx'

const FORM = 'crm-tag-edit'

/** A new tag, or the name and colour of one. */
export const TagEditor = ({ vm, tag, values }: { vm: ScreenModel; tag: Tag | null; values: TagValues }) => {
  const { archiveTags, mergeTags } = vm.options.permissions
  return (
    <ModalSheet
      id="crm-tag-editor"
      size="small"
      title={tag ? say(vm, 'Sửa nhãn', 'Edit tag') : say(vm, 'Tạo nhãn', 'New tag')}
      description={
        tag && !tag.active
          ? say(
              vm,
              'Nhãn đã lưu trữ: còn trên hồ sơ cũ, không gắn thêm được.',
              'Archived: it stays on existing records and cannot be added.',
            )
          : undefined
      }
      closeHref={currentHref(vm, { tagId: '', dialog: '', targetId: '' })}
      closeLabel={say(vm, 'Đóng', 'Close')}
      unsavedPrompt={say(vm, 'Bỏ các thay đổi chưa lưu?', 'Discard unsaved changes?')}
      body={
        <Stack
          items={[
            screenNotice(vm, (field) => ['name', 'color'].includes(field)),
            <ImportForm id={FORM} action={vm.action}>
              <HiddenValues
                values={{
                  operation: 'saveTag',
                  id: values.id,
                  isNew: tag ? '' : '1',
                  lang: vm.lang,
                }}
              />
              <FormGrid
                items={[
                  <Field
                    id="tag-name"
                    name="name"
                    span="full"
                    label={say(vm, 'Tên nhãn', 'Tag name')}
                    error={fieldError(vm, 'name')}
                    value={values.name}
                    required
                    maxLength={80}
                  />,
                  <Field
                    id="tag-color"
                    name="color"
                    span="full"
                    label={say(vm, 'Màu', 'Color')}
                    type="color"
                    error={fieldError(vm, 'color')}
                    value={values.color || '#7469d5'}
                  />,
                ]}
              />
            </ImportForm>,
          ].filter(Boolean)}
        />
      }
      actions={
        <ActionGroup
          actions={[
            tag?.active && archiveTags ? (
              <LinkButton
                label={say(vm, 'Lưu trữ', 'Archive')}
                href={currentHref(vm, { tagId: tag.id, dialog: 'archive' })}
              />
            ) : null,
            tag?.active && mergeTags ? (
              <LinkButton
                label={say(vm, 'Gộp vào nhãn khác', 'Merge into another tag')}
                href={currentHref(vm, { tagId: tag.id, dialog: 'merge' })}
              />
            ) : null,
            <Button type="submit" form={FORM} variant="primary" label={say(vm, 'Lưu nhãn', 'Save tag')} />,
          ]}
        />
      }
    />
  )
}
