import type { ServeContext, Translator } from '@faifoapp/ketjs'
import type { RecordDefinition } from '../../../ui/client/record-runtime.tsx'
import type { Req } from '../../backend/screen.ts'
import type { PosCommandName } from '../commands.ts'
import { type CONFIGS_PATH, type METHODS_PATH, type SESSIONS_PATH, posRecordBack } from '../navigation.ts'
import type { PosCreateData } from './create-record.tsx'
import type { PosGuide } from './help.tsx'
import type { PosRecordIsland } from './islands.ts'
import { posLang } from './read.ts'
import { recordContextRoute, recordPageRoute, type PosRecordRoute } from './record-route.tsx'

export const createRoutes = (options: {
  definition: RecordDefinition<PosCreateData>
  island: PosRecordIsland
  guide: PosGuide
  list: typeof CONFIGS_PATH | typeof METHODS_PATH | typeof SESSIONS_PATH
  /** Message key of the page's title. */
  title: string
  command: PosCommandName
  permission: string
  sections: (ctx: ServeContext, url: URL, req: Req, _: Translator) => Promise<PosCreateData['sections']>
}) => {
  const page: PosRecordRoute<PosCreateData> = {
    definition: options.definition,
    island: options.island,
    guide: options.guide,
    active: options.list,
    permission: options.permission,
    id: 'new',
    read: async (ctx, url, req, _id, _) => {
      const back = posRecordBack(options.list, url)
      const title = _(options.title)
      return {
        data: { lang: posLang(_), back, title, sections: await options.sections(ctx, url, req, _) },
      }
    },
    command: () => options.command,
    done: (url) => posRecordBack(options.list, url),
  }
  return {
    page: recordPageRoute(page),
    context: recordContextRoute(page),
    /** The page's POST for a form another address has already read. */
    submit: (form: Record<string, string>) => recordPageRoute(page, form),
  }
}
