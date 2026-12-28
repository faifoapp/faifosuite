import type { Row, Translator } from '@faifoapp/ketjs'
import { renderIsland, trustedMarkup } from '@faifoapp/ketjs-view'
import type { JSXChild } from '@faifoapp/ketjs-view'
import { ActionGroup, LinkButton, Notice, RecordPage, Stack, Tabs } from 'faifo-design'
import { iconChevronLeft } from 'faifo-design/icons'
import type { Frame } from '../../../../ui/page-kit.ts'
import {
  BATCHES_PATH,
  TAGGED_PATH,
  batchPath,
  currentHref,
  href,
  issueText,
  readObject,
  say,
  textValue,
} from '../../import/model.ts'
import type { ScreenModel } from '../../import/model.ts'
import { CommandButton, Status, screenNotice } from '../../import/parts.tsx'
import { crmScreen } from '../../import/screen.tsx'
import { BatchDialog } from './components/batch-dialog.tsx'
import { BatchPerformance } from './components/batch-performance.tsx'
import { BatchRows } from './components/batch-rows.tsx'
import { BatchSummary } from './components/batch-summary.tsx'
import { batchHelp } from './help.ts'
import { batchProgress, outcomeLinks } from './progress-island.tsx'
import type { BatchProgressProps } from './progress-island.tsx'
import { STALLED_MS } from './store.ts'

export type BatchPage = {
  vm: ScreenModel
  batch: Row
  /** The server's time, which the undo limit and a stalled batch are measured by. */
  clock: number
  rows: { rows: Row[]; total: number; offset: number } | null
  performance: Row | null
}

const TABS: Array<[id: string, vi: string, en: string]> = [
  ['overview', 'Tổng quan', 'Overview'],
  ['rows', 'Các dòng', 'Rows'],
  ['performance', 'Hiệu quả', 'Performance'],
]

/** What this reader may do to the batch as it is now. */
export const batchActions = ({ vm, batch, clock }: BatchPage) => {
  const { permissions } = vm.options
  const state = String(batch.state)
  const manages = Boolean(batch.canManage && permissions.import)
  const settled = manages && ['completed', 'partial', 'stopped'].includes(state)
  const stalled = state === 'running' && clock - Date.parse(String(batch.updatedAt)) >= STALLED_MS
  return {
    stalled,
    stop: manages && Boolean(permissions.stop) && state === 'running',
    resume: manages && Boolean(permissions.resume) && (state === 'stopped' || stalled),
    undo: settled && Boolean(permissions.undo) && Date.parse(String(batch.undoUntil)) > clock,
    tags: settled && Boolean(permissions.tagBatch) && vm.options.tags.length > 0,
  }
}
export type BatchActions = ReturnType<typeof batchActions>

const progressIsland = (page: BatchPage, stalled: boolean, showCounts: boolean): JSXChild => {
  const { vm, batch } = page
  const props: BatchProgressProps = {
    key: vm.requestId,
    lang: vm.lang,
    statusHref: href(vm, `${batchPath(batch.id)}/status`),
    initial: {
      state: String(batch.state),
      version: Number(batch.version),
      cursor: Number(batch.cursor ?? 0),
      total: Number(batch.total ?? 0),
      counts: readObject<Record<string, number>>(batch.counts, {}),
      stalled,
    },
    outcomes: showCounts
      ? outcomeLinks((outcome) => currentHref(vm, { tab: 'rows', outcome, offset: '', dialog: '' }))
      : null,
  }
  return trustedMarkup(
    renderIsland('crm.import-progress', batchProgress, props, { tag: 'div', key: ['key'] }),
  )
}

export const batchScreen = (_: Translator, frame: Frame, page: BatchPage) => {
  const { vm, batch } = page
  const title = textValue(batch.name)
  const tab = TABS.some(([id]) => id === vm.query.tab) ? vm.query.tab! : 'overview'
  const may = batchActions(page)
  const running = batch.state === 'running'
  const { seeImports, seeRecords } = vm.options.permissions
  const link = (label: [string, string], dialog: string) => (
    <LinkButton label={say(vm, ...label)} href={currentHref(vm, { dialog, row: '' })} />
  )
  const above: JSXChild[] = [
    vm.query.dialog === 'tags' && may.tags ? null : screenNotice(vm),
    running ? progressIsland(page, may.stalled, tab === 'overview') : null,
    batch.stoppedReason === 'permission' ? (
      <Notice
        tone="warning"
        title={say(vm, 'Lô dừng vì quyền đã thay đổi', 'Stopped after permissions changed')}
        message={issueText(vm, 'permission')}
      />
    ) : null,
  ]
  return crmScreen(_, frame, {
    lang: vm.lang,
    title,
    guide: batchHelp,
    page: (
      <>
        <RecordPage
          title={title}
          status={<Status vm={vm} value={batch.state} />}
          variant="operational"
          width="wide"
          context={
            seeImports ? (
              <LinkButton
                href={href(vm, BATCHES_PATH)}
                icon={iconChevronLeft}
                label={say(vm, 'Về Nhập lead', 'Back to lead imports')}
              />
            ) : undefined
          }
          actions={
            <ActionGroup
              actions={[
                may.undo ? link(['Hoàn tác lô', 'Undo batch'], 'undo') : null,
                may.tags ? link(['Gắn nhãn cho lô', 'Tag the batch'], 'tags') : null,
                seeRecords ? (
                  <LinkButton
                    label={say(vm, 'Hồ sơ của lô', 'Batch records')}
                    href={href(vm, TAGGED_PATH, { batchId: batch.id })}
                    variant={may.resume || may.stop ? 'secondary' : 'primary'}
                  />
                ) : null,
                may.stop ? link(['Dừng lô', 'Stop batch'], 'stop') : null,
                may.resume ? (
                  <CommandButton
                    vm={vm}
                    id="import-resume"
                    fields={{ operation: 'resume', id: batch.id, version: batch.version }}
                    variant="primary"
                    label={say(vm, 'Chạy tiếp', 'Resume')}
                  />
                ) : null,
              ].filter(Boolean)}
            />
          }
          navigation={
            <Tabs
              label={say(vm, 'Lô nhập', 'Import batch')}
              items={TABS.map(([id, vi, en]) => ({
                id,
                label: say(vm, vi, en),
                href: href(vm, batchPath(batch.id), { tab: id === 'overview' ? '' : id }),
                active: tab === id,
              }))}
            />
          }
          body={
            <Stack
              items={[
                ...above,
                tab === 'rows' && page.rows ? (
                  <BatchRows vm={vm} batch={batch} list={page.rows} />
                ) : tab === 'performance' ? (
                  <BatchPerformance vm={vm} performance={page.performance ?? {}} />
                ) : (
                  <BatchSummary vm={vm} batch={batch} showCounts={!running} />
                ),
              ].filter(Boolean)}
            />
          }
        />
        <BatchDialog page={page} may={may} />
      </>
    ),
  })
}
