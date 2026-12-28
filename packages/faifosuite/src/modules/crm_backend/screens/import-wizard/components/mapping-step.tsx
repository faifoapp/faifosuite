import type { Row } from '@faifoapp/ketjs'
import { Button, Field, FormGrid, Section, Stack, Surface } from 'faifo-design'
import { defaultImportRules, importFields, importNameKey } from '../../../../crm/import-contract.ts'
import type { ImportRules } from '../../../../crm/import-contract.ts'
import { fieldError, readObject, ruleLabel, say, textValue } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { RawTable } from '../../../import/parts.tsx'

const KINDS = ['recordTags', 'customerLabels'] as const

/** Which catalogue label each value found in the file becomes. */
const LabelValues = ({
  vm,
  batch,
  kind,
  names,
}: {
  vm: ScreenModel
  batch: Row
  kind: (typeof KINDS)[number]
  names: string[]
}) => {
  const rules = readObject<ImportRules>(batch.rules, defaultImportRules())
  const catalogue = kind === 'recordTags' ? vm.options.tags : vm.options.customerLabels
  const chosen = (kind === 'recordTags' ? rules.tagValues : rules.customerLabelValues) ?? {}
  const creates = vm.options.permissions.createTags
  return (
    <Section
      title={ruleLabel(vm, kind)}
      description={say(
        vm,
        'Chọn nhãn tương ứng cho từng giá trị trong file.',
        'Choose a matching label for each value in the file.',
      )}
      body={
        <FormGrid
          columns={3}
          items={names.map((name, index) => {
            const match = catalogue.find((tag) => importNameKey(tag.name) === importNameKey(name))
            return (
              <Field
                id={`${kind}-${index}`}
                name={`${kind}.${index}`}
                label={name}
                type="select"
                value={chosen[name] ?? textValue(match?.name ?? (creates ? name : ''))}
                options={[
                  { value: '', label: say(vm, 'Bỏ qua giá trị này', 'Ignore this value') },
                  ...catalogue.map((tag) => ({ value: String(tag.name), label: String(tag.name) })),
                  ...(!match && creates
                    ? [{ value: name, label: say(vm, `Tạo: ${name}`, `Create: ${name}`) }]
                    : []),
                ]}
              />
            )
          })}
        />
      }
    />
  )
}

/** Step 2: the worksheet, what each column holds, and the labels its values become. */
export const MappingStep = ({ vm, batch }: { vm: ScreenModel; batch: Row }) => {
  const sheets = readObject<string[]>(batch.sheets, [])
  const headers = readObject<string[]>(batch.headers, [])
  const mapping = readObject<string[]>(batch.mapping, [])
  const sample = readObject<string[][]>(batch.preview, [])
  return (
    <Surface
      body={
        <Stack
          divided
          items={[
            sheets.length > 1 ? (
              <Section
                title={say(vm, 'Trang tính', 'Worksheet')}
                body={
                  <FormGrid
                    columns={3}
                    items={[
                      <Field
                        id="import-sheet"
                        name="sheet"
                        label={say(vm, 'Chọn một trang tính', 'Choose one worksheet')}
                        type="select"
                        value={textValue(batch.sheet)}
                        error={fieldError(vm, 'sheet')}
                        options={sheets.map((name) => ({ value: name, label: name }))}
                        action={
                          <Button
                            type="submit"
                            name="intent"
                            value="sheet"
                            label={say(vm, 'Đọc trang tính', 'Read worksheet')}
                          />
                        }
                      />,
                    ]}
                  />
                }
              />
            ) : null,
            <Section
              title={say(vm, 'Ghép cột', 'Map columns')}
              description={say(
                vm,
                'Cần họ tên và điện thoại hoặc email. Dưới mỗi cột là giá trị của dòng đầu tiên.',
                'A name and a phone or email are needed. Under each column is the first row’s value.',
              )}
              actions={
                <Button
                  type="submit"
                  name="intent"
                  value="mapping"
                  label={say(vm, 'Cập nhật ghép cột', 'Update mapping')}
                />
              }
              body={
                <FormGrid
                  columns={3}
                  items={headers.map((header, index) => (
                    <Field
                      id={`map-${index}`}
                      name={`map.${index}`}
                      label={header}
                      type="select"
                      value={mapping[index] || 'ignore'}
                      options={importFields.map((value) => ({ value, label: ruleLabel(vm, value) }))}
                      help={sample[0]?.[index] || '—'}
                    />
                  ))}
                />
              }
            />,
            ...KINDS.map((kind) => {
              const names = readObject<string[]>(
                batch[kind === 'recordTags' ? 'tagValues' : 'customerLabelValues'],
                [],
              )
              return names.length ? <LabelValues vm={vm} batch={batch} kind={kind} names={names} /> : null
            }),
            <Section
              title={say(vm, 'Năm dòng đầu của file', 'First five rows of the file')}
              body={<RawTable vm={vm} headers={headers} rows={sample} />}
            />,
          ].filter(Boolean)}
        />
      }
    />
  )
}
