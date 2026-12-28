import type { Row } from '@faifoapp/ketjs'
import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import { Button, Field, FormGrid, Section, Stack, Surface, Text } from 'faifo-design'
import { ImportReveal, WithoutScript } from '../../../../../ui/crm-import.tsx'
import { defaultImportRules, importNameKey } from '../../../../crm/import-contract.ts'
import type { ImportRules } from '../../../../crm/import-contract.ts'
import { fieldError, optionRows, readObject, ruleLabel, say } from '../../../import/model.ts'
import type { ScreenModel } from '../../../import/model.ts'
import { ruleChoices } from '../rule-choices.ts'

const Assignment = ({ vm, rules }: { vm: ScreenModel; rules: ImportRules }) => (
  <Section
    title={say(vm, 'Phân công', 'Assignment')}
    body={
      <FormGrid
        columns={3}
        items={[
          <Field
            id="assignment"
            name="assignment"
            label={say(vm, 'Cách phân công', 'Assignment mode')}
            type="select"
            value={rules.assignment}
            error={fieldError(vm, 'assignment')}
            options={[
              { value: 'rules', label: say(vm, 'Theo quy tắc phân công', 'Use assignment rules') },
              { value: 'team', label: say(vm, 'Phân công trong một đội', 'Distribute across a team') },
              { value: 'person', label: say(vm, 'Giao hết cho một người', 'Assign to one person') },
              { value: 'unassigned', label: say(vm, 'Chưa phân công', 'Leave unassigned') },
            ]}
          />,
          <ImportReveal part="team" hidden={rules.assignment !== 'team'}>
            <Field
              id="teamId"
              name="teamId"
              label={say(vm, 'Đội', 'Team')}
              type="select"
              value={rules.teamId}
              error={fieldError(vm, 'teamId')}
              disabled={rules.assignment !== 'team'}
              options={[
                { value: '', label: say(vm, 'Chọn đội', 'Choose a team') },
                ...optionRows(vm.options.teams),
              ]}
            />
          </ImportReveal>,
          <ImportReveal part="person" hidden={rules.assignment !== 'person'}>
            <Field
              id="assigneeUserId"
              name="assigneeUserId"
              label={say(vm, 'Người phụ trách', 'Assignee')}
              type="select"
              value={rules.assigneeUserId}
              error={fieldError(vm, 'assigneeUserId')}
              disabled={rules.assignment !== 'person'}
              options={[
                { value: '', label: say(vm, 'Chọn người', 'Choose a person') },
                ...optionRows(vm.options.people),
              ]}
            />
          </ImportReveal>,
          <WithoutScript>
            <Button
              type="submit"
              name="intent"
              value="rules"
              label={say(vm, 'Cập nhật lựa chọn', 'Update choices')}
            />
          </WithoutScript>,
        ]}
      />
    }
  />
)

const BatchTags = ({ vm, rules, newTag }: { vm: ScreenModel; rules: ImportRules; newTag: string }) => {
  const known = vm.options.tags.map((tag) => String(tag.name))
  const names = [
    ...known,
    ...rules.tags.filter((name) => !known.some((tag) => importNameKey(tag) === importNameKey(name))),
  ]
  return (
    <Section
      title={say(vm, 'Nhãn cho cả lô', 'Tags for the batch')}
      body={
        <Stack
          items={[
            names.length ? (
              <Field
                id="batch-tags"
                name="tags"
                label={say(vm, 'Nhãn hồ sơ', 'Record tags')}
                type="checkbox-group"
                error={fieldError(vm, 'tags')}
                options={names.map((name) => ({
                  value: name,
                  label: name,
                  checked: rules.tags.includes(name),
                }))}
              />
            ) : (
              <Text>{say(vm, 'Chưa có nhãn hồ sơ.', 'No record tags yet.')}</Text>
            ),
            vm.options.permissions.createTags ? (
              <FormGrid
                columns={3}
                items={[
                  <Field
                    id="newTag"
                    name="newTag"
                    label={say(vm, 'Tạo nhãn mới', 'New tag')}
                    value={newTag}
                    maxLength={80}
                    error={fieldError(vm, 'newTag')}
                    action={
                      <Button type="submit" name="intent" value="addTag" label={say(vm, 'Thêm', 'Add')} />
                    }
                    help={say(
                      vm,
                      'Nhãn mới được chọn cho lô và chỉ tạo khi bắt đầu nhập.',
                      'A new tag is selected for this batch and created when the import starts.',
                    )}
                  />,
                ]}
              />
            ) : null,
          ].filter(Boolean)}
        />
      }
    />
  )
}

/** Step 3: what the rows become, who gets them, and what happens to known customers. */
export const RulesStep = ({ vm, batch, newTag }: { vm: ScreenModel; batch: Row; newTag: string }) => {
  const rules = readObject<ImportRules>(batch.rules, defaultImportRules())
  return (
    <>
      <Surface
        body={
          <Stack
            divided
            items={[
              <Section
                title={say(vm, 'Hồ sơ sẽ tạo', 'Records to create')}
                body={
                  <FormGrid
                    columns={4}
                    items={[
                      <Field
                        id="kind"
                        name="kind"
                        label={say(vm, 'Loại hồ sơ', 'Record type')}
                        type="radio"
                        value={rules.kind}
                        error={fieldError(vm, 'kind')}
                        options={[
                          { value: 'lead', label: 'Lead' },
                          { value: 'opportunity', label: say(vm, 'Cơ hội', 'Opportunity') },
                        ]}
                      />,
                      ...(['source', 'medium', 'campaign'] as const).map((key) => (
                        <Field
                          id={key}
                          name={key}
                          label={ruleLabel(vm, key)}
                          value={rules[key]}
                          maxLength={240}
                          error={fieldError(vm, key)}
                        />
                      )),
                    ]}
                  />
                }
              />,
              <Assignment vm={vm} rules={rules} />,
              <Section
                title={say(vm, 'Khách đã có hồ sơ mở', 'Customer with an open record')}
                body={
                  <Field
                    id="duplicate"
                    name="duplicate"
                    label={say(vm, 'Xử lý trùng', 'Duplicate policy')}
                    type="radio"
                    optionsOrientation="vertical"
                    value={rules.duplicate}
                    error={fieldError(vm, 'duplicate')}
                    options={[
                      {
                        value: 'merge',
                        label: say(
                          vm,
                          'Ghi thêm ghi chú và nhãn, giữ người phụ trách',
                          'Add notes and tags; keep the assignee',
                        ),
                      },
                      { value: 'skip', label: say(vm, 'Bỏ qua dòng', 'Skip the row') },
                      {
                        value: 'create',
                        label: say(
                          vm,
                          'Tạo hồ sơ mới, liên kết khách đã có',
                          'Create another record linked to the customer',
                        ),
                      },
                    ]}
                  />
                }
              />,
              <BatchTags vm={vm} rules={rules} newTag={newTag} />,
              <Section
                title={say(vm, 'Việc liên hệ đầu tiên', 'First contact task')}
                body={
                  <FormGrid
                    columns={3}
                    items={[
                      <Field
                        id="firstTask"
                        name="firstTask"
                        label={say(vm, 'Tạo việc liên hệ', 'Create contact task')}
                        type="checkbox"
                        checked={rules.firstTask}
                        help={say(
                          vm,
                          'Hồ sơ chưa phân công: việc liên hệ giao cho người nhập lô.',
                          'For unassigned records, the importer owns the contact task.',
                        )}
                      />,
                      <ImportReveal part="due" hidden={!rules.firstTask}>
                        <Field
                          id="due"
                          name="due"
                          label={say(vm, 'Hạn liên hệ', 'Due')}
                          type="select"
                          disabled={!rules.firstTask}
                          value={rules.due}
                          error={fieldError(vm, 'due')}
                          options={[
                            { value: 'two-hours', label: say(vm, 'Trong 2 giờ', 'Within 2 hours') },
                            { value: 'today', label: say(vm, 'Hôm nay', 'Today') },
                            { value: 'tomorrow', label: say(vm, 'Ngày mai', 'Tomorrow') },
                          ]}
                        />
                      </ImportReveal>,
                    ]}
                  />
                }
              />,
            ]}
          />
        }
      />
      {trustedMarkup(
        renderIsland(
          'crm.import-rule-choices',
          ruleChoices,
          { key: vm.requestId },
          { tag: 'div', key: ['key'] },
        ),
      )}
    </>
  )
}
