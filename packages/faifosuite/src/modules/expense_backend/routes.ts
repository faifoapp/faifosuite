import { randomUUID } from 'node:crypto'
import { json, text, type Route, type Row, type ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../backend/client-page.ts'
import { rowListReadRoute } from '../backend/row-list-islands.ts'
import { rowListBar } from '../backend/row-list-read.ts'
import { USER_RECORD_LABELS } from '../user/modal-labels.ts'
import { expenseRecordScreen, expenseSettingsPageView } from './screens/shell.tsx'
import { expensesScreen } from './screens/list/shell.tsx'
import { expenseListProps } from './screens/list/props.ts'
import { expenseBar, expenseTarget, readExpenses } from './screens/list/read.ts'
import { expenseListSearch } from './screens/list/search.ts'
import { LIST_PATH, recordBack } from './screens/list/shared.ts'
import { copyScope } from '../../ui/scope.ts'

export const SETTINGS_PATH = '/admin/sales/expense-settings'
const inLocale = (url: URL, path: string) => {
  const next = new URL(path, url)
  copyScope(url, next)
  return next.pathname + next.search
}
/** The words a record page reads: this module's, the relation picker's and the record runtime's. */
async function words(ctx: ServeContext, req: Parameters<Route>[1], lang: 'vi' | 'en') {
  const manifest = await ctx.live(req)
  return {
    ...Object.fromEntries(
      Object.entries(manifest.messages?.[lang] ?? {}).filter(
        ([key]) => key.startsWith('expense.') || key.startsWith('backend.relation.'),
      ),
    ),
    ...USER_RECORD_LABELS[lang],
  }
}

export const expenseContext =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const creating = params.id === 'new'
    if (
      !(await ctx.allows('expense.getExpense', url, req)) ||
      (creating && !(await ctx.allows('expense.saveExpense', url, req)))
    )
      return text('Forbidden', { status: 403 })
    const view = (await ctx.call(
      'expense.getExpense',
      creating ? {} : { id: params.id },
      url,
      req,
    )) as Row | null
    if (!view) return text('Not found', { status: 404 })
    const choices = view.choices as Record<string, Row[]>
    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    const entry = view.entry as Row | null
    const record = creating
      ? {
          id: '',
          name: '',
          revision: 0,
          state: 'draft',
          date: String(view.today ?? ''),
          branchId: choices.branches?.length === 1 ? choices.branches[0]!.value : '',
          source: 'fund',
          document: 'paper',
          noInvoice: 'list02',
        }
      : (view.expense as Row)
    return json({
      data: {
        record,
        draftId: randomUUID(),
        lang,
        commands: view.commands,
        lines: view.lines,
        configured: view.configured,
        warnings: view.warnings,
        entry: entry
          ? {
              ...entry,
              href: (await ctx.allows('account.getMove', url, req))
                ? inLocale(url, `/admin/accounting/entries/${encodeURIComponent(String(entry.id))}`)
                : null,
            }
          : null,
        choices,
        // The category picker searches categories for whoever may list them, and offers to
        // create a missing one only to whoever may; `expense.createCategory` checks again.
        categoryAccess: {
          list: await ctx.allows('expense.listCategories', url, req),
          create: await ctx.allows('expense.createCategory', url, req),
        },
        accounts: view.accounts ?? [],
      },
      messages: await words(ctx, req, lang),
    })
  }

export const expenseRecord =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(params.id === 'new' ? 'expense.saveExpense' : 'expense.getExpense', url, req)))
      return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'expense.title',
      active: LIST_PATH,
      view: expenseRecordScreen,
      words: ['expense.'],
      prepare: (_) => ({
        id: params.id!,
        title: _('expense.title'),
        loading: _('backend.relation.loading'),
        back: recordBack(url),
        // Wide like the record itself, so loading does not shift the page.
        width: 'wide',
      }),
    })
  }

export const expenseList =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('expense.listExpenses', url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('expense.saveExpense', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'expense.title',
      active: LIST_PATH,
      view: expensesScreen,
      words: ['expense.'],
      prepare: async (_) => {
        const target = expenseTarget(url, `${url.pathname}${url.search}`)!
        return {
          list: expenseListProps(_, {
            read: inLocale(url, LIST_PATH + '/read'),
            href: `${target.pathname}${target.search}`,
            bar: await rowListBar(ctx, url, req, expenseListSearch, target, expenseBar(_)),
            open: inLocale(url, LIST_PATH + '/{id}').replace('%7Bid%7D', '{id}'),
            create: create ? inLocale(url, LIST_PATH + '/new') : null,
          }),
        }
      },
    })
  }

export const settingsContext =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('expense.getSettings', url, req))) return text('Forbidden', { status: 403 })
    const value = (await ctx.call('expense.getSettings', {}, url, req)) as Row
    const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
    return json({
      data: {
        settings: value.settings,
        categories: value.categories,
        accounts: value.accounts,
        journals: value.journals,
        save: await ctx.allows('expense.saveSettings', url, req),
        lang,
      },
      messages: await words(ctx, req, lang),
    })
  }

export const settingsPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('expense.getSettings', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'expense.settings',
      active: SETTINGS_PATH,
      view: expenseSettingsPageView,
      words: ['expense.'],
      prepare: (_) => ({
        id: 'settings',
        title: _('expense.settings'),
        loading: _('backend.relation.loading'),
        width: 'wide',
      }),
    })
  }

export const routes = {
  '/admin/sales/expenses': expenseList,
  '/admin/sales/expenses/read': rowListReadRoute(readExpenses),
  '/admin/sales/expenses/{id}': expenseRecord,
  '/admin/sales/expenses/{id}/context': expenseContext,
  '/admin/sales/expense-settings': settingsPage,
  '/admin/sales/expense-settings/context': settingsContext,
}
