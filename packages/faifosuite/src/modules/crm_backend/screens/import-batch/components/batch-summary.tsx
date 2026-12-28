import type { Row } from '@faifoapp/ketjs'
import { DescriptionList, Section, Stack, Surface } from 'faifo-design'
import { defaultImportRules } from '../../../../crm/import-contract.ts'
import type { ImportRules } from '../../../../crm/import-contract.ts'
import {
  amount,
  currentHref,
  readObject,
  ruleLabel,
  say,
  textValue,
  timeText,
} from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { Outcomes } from '../../../import/parts.tsx'

/** How the batch ended and what it was started with. A running batch shows its counts in its progress. */
export const BatchSummary = ({
  vm,
  batch,
  showCounts,
}: {
  vm: ScreenModel
  batch: Row
  showCounts: boolean
}) => {
  const rules = readObject<ImportRules>(batch.rules, defaultImportRules())
  const title = say(vm, 'Thiết lập của lô', 'Batch settings')
  const fact = (id: string, label: string, value: string) => ({ id, label, value: value || '—' })
  return (
    <Stack
      items={[
        showCounts ? (
          <Outcomes
            vm={vm}
            counts={readObject<Record<string, number>>(batch.counts, {})}
            hrefOf={(outcome) => currentHref(vm, { tab: 'rows', outcome, offset: '', dialog: '' })}
          />
        ) : null,
        <Surface
          body={
            <Section
              title={title}
              body={
                <DescriptionList
                  label={title}
                  columns="auto"
                  items={[
                    fact('filename', 'File', textValue(batch.filename)),
                    fact('total', say(vm, 'Số dòng', 'Rows'), amount(vm.lang, batch.total)),
                    fact('created', say(vm, 'Tạo lúc', 'Created'), timeText(vm.lang, batch.createdAt)),
                    fact(
                      'kind',
                      say(vm, 'Loại hồ sơ', 'Record type'),
                      rules.kind === 'lead' ? 'Lead' : say(vm, 'Cơ hội', 'Opportunity'),
                    ),
                    fact('source', ruleLabel(vm, 'source'), rules.source),
                    fact('campaign', ruleLabel(vm, 'campaign'), rules.campaign),
                    fact('tags', say(vm, 'Nhãn cả lô', 'Batch tags'), rules.tags.join(', ')),
                  ]}
                />
              }
            />
          }
        />,
      ].filter(Boolean)}
    />
  )
}
