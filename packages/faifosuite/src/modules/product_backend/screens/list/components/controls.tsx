import { LinkButton, ListChrome, Menu } from 'faifo-design'
import type { IslandController } from '@faifoapp/ketjs-view'
import { IslandRegion } from '../../../../../ui/client/island-markup.tsx'
import { bulkBar, bulkConfirmDialog, bulkForm } from '../bulk/bar.tsx'
import { onBulkSubmit, submitConfirmedBulk } from '../bulk/submit.ts'
import { BULK_FORM } from '../paths.ts'
import { savedFilterMenu } from '../filters/menu.tsx'
import { exportHref, viewOf, withView } from '../query.ts'
import type { ListStore } from '../store.ts'

/** The tag menu: every tag the list is told about, the active one in the label. */
const tagMenu = (store: ListStore) => {
  const { labels } = store.wording
  const tags = store.result()?.tags
  return tags?.length
    ? Menu({
        id: 'product-template-tags',
        label: `${labels.tags}: ${tags.find((tag) => tag.active)?.name || labels.allTags}`,
        size: 'compact',
        selectionMode: 'single',
        items: tags.map((tag) => ({
          id: tag.id || 'all',
          label: tag.name || labels.allTags,
          href: tag.href,
          checked: tag.active,
        })),
      })
    : null
}

/**
 * The page's controls slot: search, filters, views and, with rows selected, the bulk bar
 * with the form it posts and the dialog that asks first.
 */
export const listControls = (store: ListStore): IslandController => {
  const { props, wording } = store
  const { labels } = wording
  let submitting = false
  const onSubmit = async (event: Event) => {
    const form = event.target as HTMLFormElement
    const submitter = (event as SubmitEvent).submitter as HTMLButtonElement | null
    const action = store.confirming()
    if (form.id === BULK_FORM && action && submitter?.closest('[data-ui="dialog"]')) {
      event.preventDefault()
      if (submitting) return
      submitting = true
      try {
        const result = await submitConfirmedBulk(form, submitter)
        if (result.changed) store.completeBulk()
        else {
          store.confirm.close()
          store.bulkError.set(action)
        }
      } catch {
        store.confirm.close()
        store.bulkError.set(action)
      } finally {
        submitting = false
      }
      return
    }
    onBulkSubmit(event, {
      bulk: props.bulk,
      href: store.href(),
      ids: store.selection().ids,
      phase: store.phase(),
      ask: store.confirm.open,
    })
  }
  return {
    view: () => {
      const view = viewOf(store.href())
      const selected = store.selection().ids.length
      const action = store.confirming()
      return (
        <IslandRegion marker="product-list-controls">
          {props.bulk && !action ? bulkForm(props.bulk, store.href()) : null}
          {ListChrome({
            query: store.search.view(),
            actions: LinkButton({
              label: labels.exportCsv,
              href: exportHref(store.href()),
              variant: 'secondary',
            }),
            filterMenus: [
              savedFilterMenu(store.href(), store.result()?.favorites ?? [], props.lang),
              tagMenu(store),
            ],
            viewsLabel: labels['view.label'],
            views: (['list', 'kanban'] as const).map((id) => ({
              id,
              label: labels[`view.${id}`],
              href: withView(store.href(), id),
              active: view === id,
            })),
            ...(props.bulk && view === 'list' ? bulkBar(props.bulk, wording, selected, store.phase()) : {}),
          })}
          {action
            ? bulkConfirmDialog(props.bulk, wording, action, store.selection().ids, store.href())
            : null}
        </IslandRegion>
      )
    },
    mount: (context) => {
      const element = context.root as unknown as HTMLElement
      store.search.mount(context)
      element.addEventListener('click', store.onClick, { signal: context.lifetime })
      element.addEventListener('submit', onSubmit, { signal: context.lifetime })
    },
    dispose: () => {
      store.confirm.release()
      store.search.dispose()
    },
  }
}
