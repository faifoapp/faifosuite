import { Button, Notice } from 'faifo-design'
import { RecordFieldForm } from '../../../../../ui/client/record-form.tsx'
import type { Context } from '../shared.ts'
import { t, field } from '../shared.ts'

export const reasonDialog = (command: 'refuseExpense' | 'cancelExpense', hint: string) => ({
  title: (c: Context) => t(c, command),
  size: 'small' as const,
  view: (c: Context) => (
    <RecordFieldForm
      kind={c.kind}
      command={command}
      columns={1}
      fields={[
        field(c, 'reason', { id: `expense-${command}-reason`, type: 'textarea', required: true, value: '' }),
      ]}
      body={<Notice tone="info" title={t(c, hint)} message="" />}
      actions={[
        <Button
          type="submit"
          label={t(c, command)}
          variant={command === 'refuseExpense' ? 'destructive' : 'primary'}
          disabled={c.busy}
        />,
      ]}
    />
  ),
})
