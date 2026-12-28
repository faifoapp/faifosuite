import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { cleaningTaskDetailScreen } from '../cleaning-task-detail.tsx'
import { hospitalityAdminPage } from '../hospitality-admin-page.tsx'
import { operationErrors, propertyTimezone } from '../request/common.tsx'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { text } from '@faifoapp/ketjs'
import type { CleaningTaskRow } from '../shared/housekeeping.tsx'
import type { OperationResult } from '../request/common.tsx'
import { cleaningTaskWorkspaceRequest } from './read.ts'

/** The task with what a refused form has to say. */
const renderRefusedTask = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
  errors: readonly string[],
) => {
  const task = (await ctx.call(
    'hospitality_core.getCleaningTask',
    { id },
    url,
    req,
  )) as CleaningTaskRow | null
  if (!task) return text('Not found', { status: 404 })
  const timezone = await propertyTimezone(ctx, task.propertyId, url, req)
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const permissions = {
    start: await ctx.allows('hospitality_core.startCleaningTask', url, req),
    complete: await ctx.allows('hospitality_core.completeCleaningTask', url, req),
    cancel: await ctx.allows('hospitality_core.cancelCleaningTask', url, req),
  }
  return hospitalityAdminPage(ctx, url, req, {
    title: _('hospitality_core.housekeeping.detail.title', { code: task.code }),
    translate: false,
    body: (_, frame) =>
      cleaningTaskDetailScreen(
        _,
        task,
        lang,
        timezone,
        frame,
        url.searchParams.get('status'),
        errors,
        permissions,
      ),
  })
}

export const hospitalityRequestHousekeepingTasksId: RouteEntry =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method === 'GET') return cleaningTaskWorkspaceRequest(ctx)(url, req, params)
    if (req.method !== 'POST') return text('GET or POST', { status: 405 })
    const form = await readForm(req)
    let result: OperationResult
    let status: 'started' | 'completed' | 'cancelled'
    if (form.operation === 'start') {
      result = (await ctx.call(
        'hospitality_core.startCleaningTask',
        { id: params.id, assigneeId: form.assigneeId?.trim() || undefined },
        url,
        req,
      )) as OperationResult
      status = 'started'
    } else if (form.operation === 'complete') {
      result = (await ctx.call(
        'hospitality_core.completeCleaningTask',
        {
          id: params.id,
          checklist: ['linen', 'bathroom', 'supplies', 'final'].filter(
            (key) => form[`check-${key}`] === 'yes',
          ),
          completionNotes: form.completionNotes ?? '',
          expectedVersion: Number(form.expectedVersion),
          requestKey: form.requestKey,
        },
        url,
        req,
      )) as OperationResult
      status = 'completed'
    } else if (form.operation === 'cancel') {
      result = (await ctx.call(
        'hospitality_core.cancelCleaningTask',
        { id: params.id },
        url,
        req,
      )) as OperationResult
      status = 'cancelled'
    } else return text('unknown action', { status: 400 })

    if (!result.ok) return renderRefusedTask(ctx, url, req, params.id, operationErrors(ctx, url, req, result))
    const query = new URLSearchParams({ status })
    const lang = url.searchParams.get('lang')?.trim() || form.lang?.trim()
    if (lang) query.set('lang', lang)
    return seeOther(`${url.pathname}?${query.toString()}`)
  }
