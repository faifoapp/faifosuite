// Shows the team, the person or the deadline only with the choice it belongs to. The fields stay the
// form's own native controls; a hidden one is disabled, so it is not posted.
import type { IslandController } from '@faifoapp/ketjs-view'
import { html } from '@faifoapp/ketjs-view'

export const ruleChoices = (_props: { key: string }): IslandController => ({
  view: () => html``,
  mount: ({ root, lifetime }) => {
    const form = (root as unknown as HTMLElement).closest('form')
    if (!form) return
    const show = (part: string, visible: boolean) => {
      const group = form.querySelector<HTMLElement>(`[data-import-reveal="${part}"]`)
      if (!group) return
      group.hidden = !visible
      for (const control of group.querySelectorAll<HTMLInputElement | HTMLSelectElement>('input, select'))
        control.disabled = !visible
    }
    form.addEventListener(
      'change',
      (event) => {
        const control = event.target as HTMLInputElement
        if (control.name === 'assignment')
          for (const part of ['team', 'person']) show(part, control.value === part)
        if (control.name === 'firstTask') show('due', control.checked)
      },
      { signal: lifetime },
    )
  },
})
