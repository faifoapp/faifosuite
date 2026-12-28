// The folio's record page: one definition the browser reads, draws and sends commands from.
import { ActionGroup, Badge, LinkButton, Stack } from 'faifo-design'
import { createRecordPageRuntime } from '../../../../ui/client/record-page-runtime.ts'
import { createRecordPage } from '../../../../ui/client/record-runtime.tsx'
import { folioCommands } from './commands.ts'
import { chargeList } from './components/charges.tsx'
import { folioDialogs } from './components/dialogs.tsx'
import { trigger } from './components/fields.tsx'
import { financeSummary } from './components/finance.tsx'
import { information } from './components/information.tsx'
import { paymentList } from './components/payments.tsx'
import { stayList } from './components/stays.tsx'
import { label, shown, tr, type FolioPageData, type Page } from './context.ts'
import { folioContextPath, folioPath } from './paths.ts'

export const folioPage = createRecordPage<FolioPageData>(
  {
    kind: 'hospitality.folio',
    // Balances and revisions change under the reader, so every visit reads the folio again.
    cache: false,
    pageRuntime: () => createRecordPageRuntime<FolioPageData>({ kind: 'hospitality.folio' }),
    size: 'large',
    context: {
      route: folioContextPath,
      query: [
        'company',
        'companies',
        'branch',
        'branches',
        'lang',
        'returnTo',
        'chargePage',
        'stayPage',
        'paymentPage',
        'chargeId',
      ],
    },
    title: (c) => c.t('hospitality_core.folio.detail.title', { code: shown(c.data.record.code) }),
    status: (c) => <Badge label={tr(c, `folioState.${c.data.record.state}`)} />,
    pageActions: (c) => (
      <ActionGroup
        actions={[
          <LinkButton href={c.data.backHref} label={label(c, 'back')} />,
          trigger(c, 'charge'),
          trigger(c, 'invoice'),
          trigger(c, 'payment'),
        ]}
      />
    ),
    body: (c) => {
      const { record, finance } = c.data
      return (
        <Stack
          items={[
            information(c),
            finance ? financeSummary(c, finance) : null,
            chargeList(c, record.charges as Page),
            finance ? paymentList(c, finance) : null,
            stayList(c, record.stays as Page),
          ]}
        />
      )
    },
    commands: folioCommands,
    dialogs: folioDialogs,
  },
  { path: folioPath },
)
