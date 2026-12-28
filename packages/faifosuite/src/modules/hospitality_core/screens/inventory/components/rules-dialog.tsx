import {
  ActionGroup,
  Button,
  Dialog,
  Field,
  FormGrid,
  LinkButton,
  Notice,
  Section,
  Stack,
} from 'faifo-design'
import type { FieldProps } from 'faifo-design'
import { fromMarkup } from '../../../../../ui/page-kit.ts'
import { addCalendarDays } from '../../../calendar.ts'
import { CommandForm } from '../../command-form.tsx'
import type { InventoryWorkbench } from '../data.ts'
import type { InventoryParts } from '../page.tsx'
import { inventoryReturnHash } from '../paths.ts'

const FORM = 'inventory-rules-form'

/** Rooms for sale and booking rules over a run of nights. A rule left empty stays as it is. */
export const InventoryRulesDialog = ({
  t,
  lang,
  url,
  href,
  page,
  errorMessage,
  record,
}: InventoryParts & { record: InventoryWorkbench }) => {
  const { draft, errors } = page
  const query = url.searchParams
  const asked = query.get('date') ?? ''
  const date = record.days.includes(asked) ? asked : record.from
  const back = href() + inventoryReturnHash(url)
  const field = (name: string, options: Partial<FieldProps> = {}) => {
    const refused = errors.find((error) => error.field === name)
    return (
      <Field
        id={`inventory-${name}`}
        layout="inline"
        name={name}
        label={t(name)}
        value={draft?.[name] ?? ''}
        locale={lang}
        error={refused ? errorMessage(refused) : undefined}
        {...options}
      />
    )
  }
  const night = (name: 'from' | 'to', value: string) =>
    field(name, {
      type: 'date',
      value: draft?.[name] ?? value,
      min: record.today,
      max: addCalendarDays(record.today, 364),
      required: true,
    })
  const stayLength = (name: 'minLos' | 'maxLos', help: string) =>
    field(name, { type: 'number', min: 1, max: 30, step: '1', help: t(help) })
  const toggle = (name: string) =>
    field(name, {
      type: 'select',
      options: [
        { value: '', label: t('keep') },
        { value: '1', label: t('on') },
        { value: '0', label: t('off') },
      ],
    })
  return (
    <Dialog
      id="inventory-rules-dialog"
      title={t('change')}
      description={t('sparseHint')}
      closeHref={back}
      closeLabel={t('cancel')}
      unsavedPrompt={t('discard')}
      size="large"
      body={
        <CommandForm
          id={FORM}
          action={href({ dialog: 'rules', roomType: query.get('roomType'), date: query.get('date') })}
          values={{
            operation: 'change-rules',
            propertyId: record.property.id,
            expectedVersion: draft?.expectedVersion ?? String(record.property.version),
            requestKey: draft?.requestKey ?? page.requestKeys.change,
          }}
          body={
            <Stack
              items={[
                errors.length ? (
                  <Notice title={t('invalid')} message={errors.map(errorMessage).join(' ')} tone="danger" />
                ) : null,
                <FormGrid
                  items={[
                    field('roomTypeId', {
                      type: 'select',
                      value: draft?.roomTypeId ?? query.get('roomType') ?? record.roomTypes[0]?.id ?? '',
                      control: fromMarkup(page.roomTypeControl),
                      required: true,
                      options: record.roomTypes.map((type) => ({ value: type.id, label: type.name })),
                    }),
                    night('from', date),
                    night('to', query.has('date') ? date : record.to),
                  ]}
                />,
                field('weekdays', {
                  type: 'checkbox-group',
                  options: Array.from({ length: 7 }, (_, i) => ({
                    name: `weekday${i + 1}`,
                    value: '1',
                    label: t(`weekday.${i + 1}`),
                    checked: draft ? draft[`weekday${i + 1}`] === '1' : true,
                  })),
                }),
                <Section
                  title={t('capacityTitle')}
                  description={t('capacityHint')}
                  body={
                    <FormGrid
                      items={[
                        field('total', { type: 'number', min: 0, step: '1' }),
                        field('followRooms', {
                          type: 'checkbox',
                          checked: draft?.followRooms === '1',
                          submitValue: '1',
                        }),
                      ]}
                    />
                  }
                />,
                <Section
                  title={t('restrictions')}
                  body={
                    <FormGrid
                      items={[
                        stayLength('minLos', 'minHint'),
                        stayLength('maxLos', 'maxHint'),
                        toggle('stopSell'),
                        toggle('closedToArrival'),
                        toggle('closedToDeparture'),
                      ]}
                    />
                  }
                />,
              ]}
            />
          }
        />
      }
      actions={
        <ActionGroup
          actions={[
            <LinkButton label={t('cancel')} href={back} />,
            <Button label={t('apply')} type="submit" form={FORM} variant="primary" />,
          ]}
        />
      }
    />
  )
}
