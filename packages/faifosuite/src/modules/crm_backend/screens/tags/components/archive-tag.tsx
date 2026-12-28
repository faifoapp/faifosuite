import { ConfirmDialog } from 'faifo-design'
import { HiddenValues, ImportForm } from '../../../../../ui/crm-import.tsx'
import { currentHref, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import type { Tag } from '../page.tsx'

export const ArchiveTag = ({ vm, tag }: { vm: ScreenModel; tag: Tag }) => (
  <>
    <ImportForm id="tag-confirm" action={vm.action}>
      <HiddenValues values={{ operation: 'archiveTag', id: tag.id, lang: vm.lang }} />
    </ImportForm>
    <ConfirmDialog
      id="tag-confirm-dialog"
      title={say(vm, `Lưu trữ nhãn “${tag.name}”?`, `Archive the tag “${tag.name}”?`)}
      message={say(
        vm,
        'Nhãn được giữ trên hồ sơ cũ nhưng không còn được gắn thêm.',
        'The tag remains on existing records but cannot be added again.',
      )}
      confirmLabel={say(vm, 'Lưu trữ', 'Archive')}
      confirmForm="tag-confirm"
      closeHref={currentHref(vm, { dialog: '' })}
      closeLabel={say(vm, 'Quay lại', 'Go back')}
    />
  </>
)
