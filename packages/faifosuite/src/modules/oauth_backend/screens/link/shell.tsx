import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Badge, CardGrid, ContentCard, EmptyState, Section } from 'faifo-design'
import { NativeLinks } from '../../../../ui/client/island-markup.tsx'
import { LinkButton, shell, WorkspacePage, type Frame } from '../../../../ui/page-kit.ts'
import { guidedFrame, listHelpDrawer } from '../../../user_backend/screens/list-help.tsx'
import { linkGuide } from './help-content.ts'
import type { LinkPageData } from './types.ts'

const word = (key: string) => `oauth_backend.link.${key}`

/** Where a signed-in person adds an outside account as another way to sign in. */
export const linkPageView = (_: Translator, frame: Frame, data: LinkPageData): TemplateResult => {
  const lang = _.locale === 'en' ? 'en' : 'vi'
  const title = _(word('title'))
  return shell(
    _,
    title,
    <>
      <WorkspacePage
        variant="operational"
        frame={frame}
        title={title}
        body={
          data.providers.length ? (
            <Section
              title={_(word('choose'))}
              description={_(word('hint'))}
              body={
                <CardGrid
                  items={data.providers}
                  id={(provider) => provider.id}
                  card={(provider) => (
                    <ContentCard
                      title={provider.name}
                      summary={_(word(provider.linked ? 'alreadyLinked' : 'ready'))}
                      status={
                        provider.linked ? <Badge label={_(word('linked'))} tone="positive" /> : undefined
                      }
                      actions={
                        // Leaves the shell for the provider's own site, so the browser follows it.
                        <NativeLinks>
                          <LinkButton
                            label={_(word(provider.linked ? 'linkAnother' : 'action'))}
                            href={provider.startHref}
                            variant={
                              data.providers.length === 1 && !provider.linked ? 'primary' : 'secondary'
                            }
                          />
                        </NativeLinks>
                      }
                    />
                  )}
                />
              }
            />
          ) : (
            <EmptyState title={_(word('empty'))} message={_(word('emptyHint'))} />
          )
        }
      />
      {listHelpDrawer('oauth-link-help', linkGuide[lang], lang)}
    </>,
    guidedFrame(frame, lang),
  )
}
