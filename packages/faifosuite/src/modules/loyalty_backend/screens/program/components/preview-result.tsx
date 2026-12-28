import type { Row, Translator } from '@faifoapp/ketjs'
import { Notice, Section, stack } from '../../../../../ui/page-kit.ts'
import { label, rows, t } from '../fields.ts'

/** What the simulated order earned, step by step. */
export const PreviewResult = ({ _, program, preview }: { _: Translator; program: Row; preview: Row }) => (
  <Section
    title={t(_, 'result')}
    body={stack(
      rows(preview.trace).map((trace) => (
        <Notice
          title={t(_, `trace.${String(trace.code)}`)}
          message={[
            trace.description,
            trace.quantity == null ? null : `${label(_, 'quantity')}: ${String(trace.quantity)}`,
            trace.amount == null ? null : `${label(_, 'minimumAmount')}: ${String(trace.amount)}`,
            trace.earned == null
              ? null
              : `${t(_, 'earned')}: ${String(trace.earned)}; ${t(_, 'available')}: ${String(trace.available)}`,
            trace.requiredPoints == null
              ? null
              : `${program.programType === 'loyalty' ? `${t(_, 'cost')}: ${String(trace.requiredPoints)}; ` : ''}${t(_, 'discount')}: ${String(trace.discountAmount)} ${String(program.currency)}`,
          ]
            .filter(Boolean)
            .join(' · ')}
          tone={
            ['ruleFailed', 'rewardUnavailable', 'schedule', 'code', 'usage', 'stopped'].includes(
              String(trace.code),
            )
              ? 'warning'
              : 'info'
          }
        />
      )),
    )}
  />
)
