// Draws an accounting page from its data with the shared patterns: a report or a queue is a ListPage
// like the sales orders, one record is a RecordPage with the way back to its list. The shell shows
// where the reader is, so no page draws breadcrumbs.
import { CurrentLink, NativeForm, NativeLinks } from '../../../ui/client/island-markup.tsx'
import type { Translator } from '@faifoapp/ketjs'
import { html, type JSXChild, renderIsland, type TemplateResult, trustedMarkup } from '@faifoapp/ketjs-view'
import {
  ActionGroup,
  Button,
  CardGrid,
  ConfirmDialog,
  createRelationSelectView,
  DataTable,
  DescriptionList,
  DropZone,
  faifoGrid,
  Link,
  LinkButton,
  Metric,
  Notice,
  RecordPage,
  Section,
  Stack,
  Status,
  Text,
} from 'faifo-design'
import { type Frame, ListPage, RecordForm, shell, Surface } from '../../../ui/page-kit.ts'
import type { FormField } from '../../../ui/form.tsx'
import { modalSheet as ModalSheet, modalWorkspace } from '../../../ui/modal.tsx'
import { plainDecimal } from '../../../ui/number-format.ts'
import type {
  PageAction,
  PageBlock,
  PageCell,
  PageColumn,
  PageCommand,
  PageConfirm,
  PageData,
  PageDialog,
  PageFact,
  PageField,
  PageForm,
} from './page-data.ts'

const markup = (value: string): JSXChild => html`${trustedMarkup(value)}`

/** A page's decimals are typed and shown in the reader's marks; the server still reads the plain number. */
const localized = (_: Translator, field: PageField): PageField =>
  field.type === 'decimal'
    ? {
        ...field,
        numberLocale: 'inherit',
        value: plainDecimal(field.value),
      }
    : field

const field = (formId: string, { relation, markup: drawn, grid, file, ...rest }: PageField): FormField => {
  const id = `${formId}-${rest.name}`
  if (drawn !== undefined) return { ...rest, control: markup(drawn) }
  if (relation)
    return {
      ...rest,
      control: html`${trustedMarkup(
        renderIsland(
          'backend.relation-select',
          createRelationSelectView,
          { id, config: relation },
          { tag: 'ket-island', key: ['id'] },
        ),
      )}`,
    }
  if (grid)
    return {
      ...rest,
      span: 'full',
      control: html`${trustedMarkup(
        renderIsland(
          'backend.ket-grid',
          faifoGrid,
          { id, config: { ...grid, name: rest.name } },
          { tag: 'ket-island', key: ['id'] },
        ),
      )}`,
    }
  if (file)
    return {
      ...rest,
      span: 'full',
      standaloneControl: true,
      control: (
        <DropZone
          id={id}
          name={rest.name}
          label={rest.label}
          accept={file.accept}
          help={rest.help}
          error={rest.error}
        />
      ),
    }
  return rest
}

export const pageForm = (
  _: Translator,
  form: PageForm,
  layout: 'default' | 'inline' = 'default',
  columns?: 2,
  actionBar?: false,
) => {
  const drawn = (
    <RecordForm
      id={form.id}
      scope={form.id}
      action={form.action}
      method={form.method}
      layout={layout}
      columns={columns}
      actionBar={actionBar}
      enctype={form.multipart ? 'multipart/form-data' : undefined}
      fields={form.fields.map((item) => field(form.id, localized(_, item)))}
      hidden={form.hidden}
      errors={form.errors}
      submit={form.submit}
      submitVariant={form.submitVariant ?? (form.method === 'get' ? 'secondary' : 'primary')}
      submitDisabled={form.disabled}
      unsavedPrompt={form.guard ? _('account_backend.document.unsaved') : undefined}
      initialDraft={form.guard === 'draft'}
      inPlace={
        form.method === 'post' && !form.native
          ? { unknownResult: _('account_backend.unknownResult') }
          : undefined
      }
    />
  )
  return form.native ? <NativeForm>{drawn}</NativeForm> : drawn
}

/** A filter beside the list. The inline form has room for one field; several take the form grid. */
export const filterForm = (_: Translator, form: PageForm) => (
  <Surface padding="compact" body={pageForm(_, form, form.fields.length > 1 ? 'default' : 'inline')} />
)

// Inline, so the form is as wide as its one button and cannot push it past the edge (#1995).
const command = (_: Translator, item: PageCommand) => {
  if (item.form)
    return (
      <Button
        id={item.id}
        type="submit"
        form={item.form}
        name="action"
        value={item.hidden.action}
        label={item.label}
        variant={item.variant ?? 'secondary'}
        size="compact"
        disabled={item.disabled}
      />
    )
  const drawn = (
    <RecordForm
      id={item.id}
      action={item.action}
      layout="inline"
      fields={[]}
      hidden={item.hidden}
      submit={item.label}
      submitVariant={item.variant ?? 'secondary'}
      submitSize="compact"
      submitDisabled={item.disabled}
      inPlace={item.native ? undefined : { unknownResult: _('account_backend.unknownResult') }}
    />
  )
  return item.native ? <NativeForm>{drawn}</NativeForm> : drawn
}

/** A file leaves the client router alone, as a full navigation the browser turns into a download. */
const action = (item: PageAction): JSXChild => {
  const link = <LinkButton label={item.label} href={item.href} variant={item.variant ?? 'secondary'} />
  return item.file ? <NativeLinks>{link}</NativeLinks> : link
}

const link = (item: { text: string; href?: string }): JSXChild =>
  item.href ? <Link href={item.href} label={item.text} /> : item.text

const cell = (_: Translator, value: PageCell | undefined): JSXChild => {
  if (value === undefined) return '—'
  if (typeof value === 'string') return value
  if ('text' in value) {
    if (value.tone) return <Status label={value.text} tone={value.tone} />
    if (value.href && value.link) return <CurrentLink href={value.href} label={value.text} {...value.link} />
    return value.href ? <Link href={value.href} label={value.text} /> : value.text
  }
  if ('links' in value) return value.links.length ? <Stack gap="tight" items={value.links.map(link)} /> : ''
  const controls = [
    ...(value.actions ?? []).map(action),
    ...(value.commands ?? []).map((item) => command(_, item)),
  ]
  return controls.length ? <ActionGroup actions={controls} /> : ''
}

type TableRow = Extract<PageBlock, { kind: 'table' }>['rows'][number]

const numeric = (column: PageColumn) => column.kind === 'currency' || column.kind === 'number'

const details = (items: PageFact[]) => (
  <DescriptionList
    columns={2}
    items={items.map(({ id, label, value, href }) => ({
      id,
      label,
      value: href ? <Link href={href} label={value} /> : value,
    }))}
  />
)

export const pageBlock = (_: Translator, item: PageBlock): JSXChild => {
  switch (item.kind) {
    case 'notice':
      return (
        <Stack
          items={[
            <Notice tone={item.tone} title={item.title} message={item.message} announcement="off" />,
            ...(item.links ?? []).map(link),
          ]}
        />
      )
    case 'text':
      return item.text
    case 'totals':
      return (
        <CardGrid
          items={item.items}
          id={(fact) => fact.id}
          card={(fact) => (
            <Metric label={fact.label} value={fact.value} detail={fact.detail} href={fact.href} />
          )}
        />
      )
    case 'details':
      return (
        <Section
          title={item.title}
          description={item.description}
          body={<Surface body={details(item.items)} />}
        />
      )
    case 'form':
      return (
        <Section
          title={item.title}
          description={item.description}
          actions={item.actions?.length ? <ActionGroup actions={item.actions.map(action)} /> : undefined}
          body={<Surface body={pageForm(_, item.form, 'default', undefined, false)} />}
        />
      )
    case 'markup':
      return (
        <Section
          title={item.title}
          description={item.description}
          body={
            <Surface
              body={
                <Stack
                  items={[
                    ...(item.lines ?? []).map((line) => (
                      <Text as="p" variant="bodySm" breakWord>
                        {line}
                      </Text>
                    )),
                    markup(item.markup),
                  ]}
                />
              }
            />
          }
        />
      )
    case 'commands':
      return (
        <Section
          title={item.title}
          description={item.description}
          body={<ActionGroup actions={item.commands.map((entry) => command(_, entry))} />}
        />
      )
    case 'table':
      return (
        <DataTable<TableRow>
          responsive="stack"
          title={item.title}
          description={item.description}
          actions={item.actions?.length ? <ActionGroup actions={item.actions.map(action)} /> : undefined}
          rows={item.rows}
          id={(row) => row.id}
          rowHref={item.rows.every((row) => row.href) ? (row) => row.href! : undefined}
          columns={item.columns.map((column) => ({
            key: column.key,
            label: column.label,
            kind: column.kind,
            priority: column.priority,
            align: numeric(column) ? ('end' as const) : undefined,
            width: column.wide ? ('wide' as const) : undefined,
            cell: (row) => cell(_, row.cells[column.key]),
          }))}
          emptyTitle={item.empty.title}
          emptyMessage={item.empty.message ?? _('account_backend.table.emptyHint')}
        />
      )
  }
}

const dialog = (_: Translator, item: PageDialog) => (
  <ModalSheet
    id={item.id}
    title={item.title}
    description={item.description}
    closeHref={item.closeHref}
    closeLabel={item.closeLabel}
    presentation="dialog"
    size={item.size}
    unsavedPrompt={item.unsaved}
    body={
      <Stack
        items={item.blocks.map((entry) =>
          entry.kind === 'form' ? pageForm(_, entry.form, 'default', 2) : pageBlock(_, entry),
        )}
      />
    }
  />
)

const confirmation = (_: Translator, item: PageConfirm) => (
  <ConfirmDialog
    id={item.id}
    title={item.title}
    message={item.message}
    closeLabel={item.closeLabel}
    closeHref={item.closeHref}
    confirmLabel={item.submit}
    confirmVariant={item.submitVariant ?? 'primary'}
    confirmForm={`${item.id}-form`}
    details={
      <RecordForm
        id={`${item.id}-form`}
        action={item.action}
        columns={2}
        hidden={item.hidden}
        fields={(item.fields ?? []).map((entry) => field(item.id, entry))}
        errors={item.errors}
        submit={item.submit}
        submitVariant={item.submitVariant ?? 'primary'}
        submitPlacement="external"
        inPlace={{ unknownResult: _('account_backend.unknownResult') }}
      />
    }
  />
)

/** `around` lets a screen with its own runtime dock something beside the page's blocks. */
export const accountingPageView = (
  _: Translator,
  frame: Frame,
  data: PageData,
  { around = (body) => body }: { around?: (body: JSXChild) => JSXChild } = {},
): TemplateResult => {
  const actions = [
    ...(data.back !== undefined
      ? [<LinkButton label={_('account_backend.action.back')} href={data.back} variant="secondary" />]
      : []),
    ...(data.actions ?? []).map(action),
    ...(data.commands ?? []).map((item) => command(_, item)),
  ]
  const header = actions.length ? <ActionGroup actions={actions} /> : undefined
  const blocks = data.blocks.map((item) => pageBlock(_, item))
  const filter = data.filter ? filterForm(_, data.filter) : null
  const page = { ...frame, chrome: null }
  const content =
    data.back !== undefined ? (
      <RecordPage
        variant="operational"
        width="wide"
        title={data.title}
        status={data.status ? <Status label={data.status.label} tone={data.status.tone} /> : undefined}
        actions={header}
        body={around(<Stack gap="loose" items={[filter, ...blocks]} />)}
      />
    ) : (
      <ListPage
        variant="operational"
        frame={page}
        title={data.title}
        description={data.description}
        headerActions={header}
        controls={filter ?? undefined}
        body={around(<Stack gap="loose" items={blocks} />)}
        footer={data.footer}
      />
    )
  const screen = shell(_, data.title, content, { ...page, topbar: false })
  const over = data.confirm ? confirmation(_, data.confirm) : data.dialog ? dialog(_, data.dialog) : null
  return over ? modalWorkspace(screen, over) : screen
}
