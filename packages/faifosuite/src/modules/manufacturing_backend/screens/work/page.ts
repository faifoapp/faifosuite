import { formPage } from '../components/form-page.tsx'
import { WORK_PATH } from '../paths.ts'
import { workCommandForms } from './form.ts'
import { type WorkOrderPageOptions, workOrderParts } from './record.tsx'

const version = ({ row }: WorkOrderPageOptions) => ({ version: String(row.version) })

/** One operation: each form is its own command, so a booking keeps what the other forms hold. */
export const workOrderPage = formPage<WorkOrderPageOptions>({
  kind: 'manufacturing.work-order',
  path: (id) => `${WORK_PATH}/${encodeURIComponent(id)}`,
  command: `${WORK_PATH}/command`,
  parts: workOrderParts,
  commands: {
    apply: { extra: version, clearRecordDrafts: [] },
    take: {
      extra: version,
      clearRecordDrafts: ['minutes'],
    },
    assign: {
      extra: version,
      clearRecordDrafts: ['operatorId', 'assignMinutes'],
      issueField: (field) => (field === 'minutes' ? 'assignMinutes' : field),
    },
    pause: {
      extra: version,
      form: workCommandForms.pause,
      clearRecordDrafts: ['pauseMinutes'],
      issueField: (field) => (field === 'minutes' ? 'pauseMinutes' : field),
    },
    finish: {
      extra: version,
      form: workCommandForms.finish,
      clearRecordDrafts: ['actualMinutes', 'loss', 'note'],
    },
    output: {
      // The order's revision too: what is booked changes the order.
      extra: ({ row }) => ({
        version: String(row.version),
        productionVersion: String(row.productionVersion ?? ''),
      }),
      form: workCommandForms.output,
      clearRecordDrafts: ['quantity', 'lotName', 'weight'],
    },
  },
})
