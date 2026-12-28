// The dialogs about one record, over its own page, the board or the planner. The address names the dialog.
import { Stack } from 'faifo-design'
import { signal, type JSXChild } from '@faifoapp/ketjs-view'
import type { Kit } from '../shared/kit.tsx'
import { watchRelatedIslands } from '../shared/related-islands.ts'
import type { Mounted, ScreenApi } from '../shared/screen-island.tsx'
import { missingSheet, sheet } from '../shared/sheet.tsx'
import { activityDialog, interactionDialog, planDialog, plannedDialog } from './activity.tsx'
import { mergeDialog } from './merge.tsx'
import { emailDialog, sendQuoteDialog } from './message.tsx'
import { quoteLines } from './quote-lines.tsx'
import { attachQuoteDialog, quoteDialog } from './quote.tsx'
import { assignDialog, closeDialog, convertDialog, moveDialog, reopenDialog } from './stage.tsx'
import type { Subject } from './subject.ts'

const dialogs: Record<string, (subject: Subject) => JSXChild> = {
  convert: convertDialog,
  close: closeDialog,
  move: moveDialog,
  assign: assignDialog,
  reopen: reopenDialog,
  interaction: interactionDialog,
  activity: activityDialog,
  plan: planDialog,
  reschedule: plannedDialog,
  'activity-cancel': plannedDialog,
  'activity-complete': plannedDialog,
  email: emailDialog,
  'quote-send': sendQuoteDialog,
  'quote-attach': attachQuoteDialog,
  'quote-create': quoteDialog,
  'quote-edit': quoteDialog,
  merge: mergeDialog,
}
/** Only someone who administers CRM sees these offered; the server refuses them to anyone else. */
const administered = new Set(['assign', 'merge', 'reopen'])

const caseDialog = (k: Kit, closeHref: string, live: boolean): JSXChild => {
  const name = k.query.get('dialog'),
    { t, model } = k,
    detail = model.detail
  if (!name || !Object.hasOwn(dialogs, name)) return null
  if (!detail)
    return missingSheet(
      k,
      closeHref,
      t('Không tìm thấy hồ sơ', 'Record unavailable'),
      t('Hồ sơ không tồn tại hoặc ngoài phạm vi xem.', 'The record is missing or outside your access scope.'),
    )
  if (!detail.writable || (administered.has(name) && !model.can.admin))
    return missingSheet(
      k,
      closeHref,
      t('Không có quyền', 'Not allowed'),
      t(
        'Vai trò của bạn không thực hiện được thao tác này trên hồ sơ.',
        'Your role cannot do this on the record.',
      ),
    )
  const open: Subject['open'] = ({ title, form, label, fields, size, lead }) => {
    const body = k.form({
      ...form,
      ...(size === 'small' ? { columns: 1 as const } : {}),
      label: label ?? title,
      fields,
      row: detail.record,
      cancelHref: closeHref,
    })
    return sheet(k, {
      title,
      description: `${detail.record.name} · ${detail.record.id}`,
      ...(size ? { size } : {}),
      closeHref,
      body: lead ? Stack({ items: [lead, body] }) : body,
    })
  }
  return dialogs[name]!({ k, detail, closeHref, live, open })
}

/** A record's dialogs on one screen. Every screen that draws them also mounts them and settles each drawing. */
export const caseDialogs = (api: Pick<ScreenApi, 'forms'>) => {
  // Other modules' islands start beside a mounted page; the server draws the page without them.
  const live = signal(false)
  const lines = quoteLines(api.forms)
  return {
    live,
    view: (k: Kit, closeHref: string): JSXChild => caseDialog(k, closeHref, live()),
    mount: (mounted: Mounted) => {
      lines.mount(mounted)
      watchRelatedIslands(mounted.root, mounted.lifetime)
      live.set(true)
    },
    settle: () => lines.settle(),
  }
}
