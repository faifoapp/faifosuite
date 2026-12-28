import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'
import { formPage, type FormPageData } from '../components/form-page.tsx'
import { WORK_CENTERS_PATH } from '../paths.ts'
import { workCenterForm } from './form.ts'
import { type WorkCenterFormScreenOptions, workCenterParts } from './record.tsx'

// The reader leaves for the list they came from, so nothing typed may be left behind as unsaved.
const backToList = {
  after: 'close',
  navigate: (_value: unknown, context: RecordContext<FormPageData<WorkCenterFormScreenOptions>>) =>
    context.data.view.cancelHref,
} as const

export const workCenterPage = formPage<WorkCenterFormScreenOptions>({
  kind: 'manufacturing.work-center',
  path: (id) => `${WORK_CENTERS_PATH}/${encodeURIComponent(id)}`,
  command: `${WORK_CENTERS_PATH}/command`,
  parts: workCenterParts,
  commands: {
    save: { ...backToList, form: workCenterForm },
    lifecycle: backToList,
  },
})
