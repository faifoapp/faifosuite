import type { Translator } from '@faifoapp/ketjs'
import { html, trustedMarkup } from '@faifoapp/ketjs-view'
import { ActionGroup, Notice, RecordPage, Surface } from 'faifo-design'
import { button, RecordForm, shell } from '../../../../ui/page-kit.ts'
import type { Frame } from '../../../../ui/page-kit.ts'
import { guideFrame, guideLang } from '../page-view.tsx'
import { StockAccountingHelp } from './components/help.tsx'
import type { AccountingField } from './shared.ts'

const FORM = 'stock-accounting-form'

export type AccountingPageData = {
  action: string
  editable: boolean
  /** Whether the company keeps books at all; without them there is nothing to post to. */
  accounting: boolean
  fields: Array<{ name: AccountingField; control: string; error: string | null }>
  saved: boolean
  errors?: string[]
}

/** Which journal and accounts stock posts to. Each field's picker comes as the markup of its island. */
export const accountingPageView = (_: Translator, frame: Frame, view: AccountingPageData) =>
  shell(
    _,
    _('stock_backend.accounting.title'),
    <>
      <RecordPage
        variant="operational"
        scope="stock-accounting"
        title={_('stock_backend.accounting.title')}
        actions={
          view.editable && view.accounting ? (
            <ActionGroup
              label={_('stock_backend.accounting.title')}
              actions={[
                button({
                  label: _('stock_backend.action.save'),
                  type: 'submit',
                  form: FORM,
                  variant: 'primary',
                }),
              ]}
            />
          ) : undefined
        }
        body={
          view.accounting ? (
            <Surface
              title={_('stock_backend.accounting.posting')}
              body={
                <>
                  {view.saved ? (
                    <Notice tone="positive" title={_('stock_backend.accounting.saved')} message="" />
                  ) : null}
                  <RecordForm
                    id={FORM}
                    scope="stock-accounting"
                    action={view.action}
                    submit={_('stock_backend.action.save')}
                    submitVariant="primary"
                    submitPlacement="external"
                    inPlace={{ unknownResult: _('stock_backend.error.unknownResult') }}
                    errors={view.errors}
                    fields={view.fields.map(({ name, control, error }) => ({
                      name,
                      label: _(`stock_backend.accounting.${name}`),
                      help: name === 'journalId' ? _('stock_backend.accounting.journalHelp') : null,
                      error,
                      control: html`${trustedMarkup(control)}`,
                    }))}
                  />
                </>
              }
            />
          ) : (
            <Surface
              body={
                <Notice
                  tone="info"
                  title={_('stock_backend.accounting.unavailable')}
                  message={_('stock_backend.accounting.unavailableHint')}
                />
              }
            />
          )
        }
      />
      <StockAccountingHelp lang={guideLang(_)} />
    </>,
    { ...guideFrame(_, frame, 'stock_backend.accounting.help'), titled: false },
  )
