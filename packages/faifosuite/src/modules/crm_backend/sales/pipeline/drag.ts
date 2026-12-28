// Dragging a card to another stage: the lanes that take it light up, and a drop moves the record.
import type { Mounted } from '../shared/screen-island.tsx'
import type { SalesModel, SalesRecord } from '../shared/types.ts'

export const acceptsCard = (model: SalesModel, row: SalesRecord, stageId: string): boolean => {
  const stage = model.stages.find((one) => one.id === stageId)
  return (
    !!stage &&
    stage.active &&
    stage.terminalState === 'open' &&
    !stage.fold &&
    stage.id !== row.stageId &&
    stage.allowedKinds.includes(row.kind) &&
    (!stage.teamId || stage.teamId === row.teamId)
  )
}

export const mountDrag = (
  { root, lifetime }: Mounted,
  model: () => SalesModel,
  move: (row: SalesRecord, stageId: string) => void,
) => {
  let dragging: SalesRecord | null = null
  const listen = (type: 'dragstart' | 'dragover' | 'drop' | 'dragend', run: (event: DragEvent) => void) =>
    root.addEventListener(type, run, { signal: lifetime })
  const closest = (event: DragEvent, selector: string) =>
    event.target instanceof Element ? event.target.closest<HTMLElement>(selector) : null
  const accepting = (event: DragEvent) => closest(event, '[data-crm-lane][data-drop-state="accept"]')
  const end = () => {
    dragging = null
    for (const lane of root.querySelectorAll('[data-crm-lane]')) lane.removeAttribute('data-drop-state')
    for (const card of root.querySelectorAll('[data-ui="kanban-card"][data-dragging]'))
      card.removeAttribute('data-dragging')
  }
  listen('dragstart', (event) => {
    const card = closest(event, '[data-crm-board] [data-ui="kanban-card"][draggable="true"]')
    const row = model()
      .pipeline?.lanes.flatMap((lane) => lane.cards)
      .find((one) => one.id === card?.dataset.key)
    if (!card || !row || !event.dataTransfer) return
    dragging = row
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', row.id)
    card.setAttribute('data-dragging', 'true')
    for (const lane of root.querySelectorAll<HTMLElement>('[data-crm-lane][data-crm-stage]'))
      lane.setAttribute(
        'data-drop-state',
        acceptsCard(model(), row, lane.dataset.crmStage!) ? 'accept' : 'reject',
      )
  })
  listen('dragover', (event) => {
    if (!dragging || !accepting(event) || !event.dataTransfer) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
  })
  listen('drop', (event) => {
    const lane = accepting(event),
      row = dragging
    end()
    if (!lane || !row) return
    event.preventDefault()
    move(row, lane.dataset.crmStage!)
  })
  listen('dragend', end)
}
