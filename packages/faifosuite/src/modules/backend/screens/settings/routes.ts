import type { Route, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../client-page.ts'
import { readSettings } from './read.ts'
import { settingsPageView } from './shell.tsx'

export const settings =
  (ctx: ServeContext): Route =>
  (url, req) =>
    adminClientPage(ctx, url, req, {
      title: 'backend.settings.title',
      view: settingsPageView,
      words: [],
      prepare: () => readSettings(ctx, url, req),
    })
