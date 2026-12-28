import type { Translator } from '@faifoapp/ketjs'
import { EmptyState, SettingsDirectory } from 'faifo-design'
import { icon } from '../../../../ui/icons.ts'
import { shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { settingsGuide } from './help-content.ts'
import type { SettingsModule, SettingsPageData } from './read.ts'

const drawn = (modules: readonly SettingsModule[]) =>
  modules.map((module) => ({ ...module, icon: icon(module.icon) }))

/** Every configuration screen the viewer may open, on the server and in a warm shell alike. */
export const settingsPageView = (_: Translator, frame: Frame, { business, system }: SettingsPageData) => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _('backend.settings.title')
  const guided = guidedFrame(frame, lang)
  const settings = guided.applications?.settings
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        layout="flow"
        context={null}
        title={title}
        body={
          business.length || system.length ? (
            <SettingsDirectory
              id="backend-settings"
              label={title}
              search={{
                label: _('backend.settings.search'),
                emptyTitle: _('backend.settings.noMatch'),
                emptyMessage: _('backend.settings.noMatchHint'),
              }}
              sections={[
                { id: 'business', title: _('backend.settings.business'), modules: drawn(business) },
                { id: 'system', title: _('backend.settings.system'), modules: drawn(system) },
              ]}
            />
          ) : (
            <EmptyState
              visual="locked"
              title={_('backend.settings.none')}
              message={_('backend.settings.noneHint')}
            />
          )
        }
      />
      {listHelpDrawer('backend-settings-help', settingsGuide[lang], lang)}
    </>,
    // This page is where the gear leads, so the gear is lit here too.
    settings?.href && guided.applications
      ? { ...guided, applications: { ...guided.applications, settings: { ...settings, current: true } } }
      : guided,
  )
}
