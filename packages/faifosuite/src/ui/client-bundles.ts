type ClientPages = Readonly<Record<string, { client: string; source: string; export: string }>>

/** Registers the page bundles a module declares in its `clients.ts` with the admin shell's client router. */
export const clientPageBehaviors = (pages: ClientPages) =>
  Object.fromEntries(
    Object.entries(pages).map(([name, page]) => [
      name,
      {
        client: page.client,
        export: page.export,
        when: '[data-ui="app-shell"] [data-ket-slot="backend.content"]',
      },
    ]),
  )
