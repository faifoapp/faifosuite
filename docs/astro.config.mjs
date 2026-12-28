import { defineConfig } from 'astro/config'
import mermaid from 'astro-mermaid'
import starlight from '@astrojs/starlight'

export default defineConfig({
  integrations: [
    mermaid({
      autoTheme: true,
      enableLog: false,
      mermaidConfig: {
        securityLevel: 'strict',
        fontFamily: 'Inter, ui-sans-serif, system-ui, sans-serif',
        flowchart: {
          curve: 'linear',
          htmlLabels: false,
        },
        sequence: {
          useMaxWidth: true,
        },
      },
    }),
    starlight({
      title: 'FaifoSuite Developer Docs',
      description: 'Developer guides for the KetJS framework and the FaifoSuite application.',
      favicon: '/favicon.svg',
      logo: {
        light: './src/assets/faifosuite-logo-light.png',
        dark: './src/assets/faifosuite-logo-dark.png',
        alt: 'FaifoSuite — Extensible Open ERP',
        replacesTitle: true,
      },
      locales: {
        root: {
          label: 'English',
          lang: 'en',
        },
      },
      social: [
        {
          icon: 'github',
          label: 'KetJS on GitHub',
          href: 'https://github.com/ketvietlab/ketjs',
        },
      ],
      editLink: {
        baseUrl: 'https://github.com/ketvietlab/ketjs/edit/develop/docs/src/content/docs/',
      },
      customCss: ['./src/styles/faifosuite.css'],
      sidebar: [
        {
          label: 'Start here',
          items: [{ label: 'Choose a development path', slug: '' }],
        },
        {
          label: 'KetJS framework',
          items: [
            { label: 'Framework overview', slug: 'ketjs' },
            { label: 'Quick start', slug: 'ketjs/quick-start' },
            {
              label: 'Compose an application',
              collapsed: false,
              items: [
                { label: 'Workspaces and deployments', slug: 'ketjs/workspaces' },
                { label: 'Modules and manifest', slug: 'ketjs/modules' },
                { label: 'Module discovery', slug: 'ketjs/module-discovery' },
              ],
            },
            {
              label: 'Model data and behavior',
              collapsed: true,
              items: [
                { label: 'Models and scopes', slug: 'ketjs/models' },
                { label: 'Queries and changesets', slug: 'ketjs/data' },
                { label: 'Functions and effects', slug: 'ketjs/functions' },
                { label: 'Migrations and adapters', slug: 'ketjs/migrations' },
              ],
            },
            {
              label: 'Serve and integrate',
              collapsed: true,
              items: [
                { label: 'HTTP routes and responses', slug: 'ketjs/http' },
                { label: 'HTTP contracts and OpenAPI', slug: 'ketjs/openapi' },
                { label: 'Sessions and tenants', slug: 'ketjs/sessions-tenants' },
                { label: 'Durable jobs and workers', slug: 'ketjs/jobs' },
                { label: 'Storage, transport, streams', slug: 'ketjs/integrations' },
                { label: 'Operational logging', slug: 'ketjs/logging' },
              ],
            },
            {
              label: 'Build UI and documents',
              collapsed: true,
              items: [
                { label: 'Form validation', slug: 'ketjs/form-validation' },
                { label: 'Rendering and islands', slug: 'ketjs/rendering' },
                { label: 'Static sites', slug: 'ketjs/view-static-sites' },
                { label: 'Flow UI components', slug: 'ketjs/flow-ui' },
                { label: 'Themes and KTL', slug: 'ketjs/themes' },
                { label: 'Menus and localization', slug: 'ketjs/menus-i18n' },
                { label: 'Reports and PDF', slug: 'ketjs/reports' },
              ],
            },
            {
              label: 'Verify and deliver',
              collapsed: true,
              items: [
                { label: 'Testing', slug: 'ketjs/testing' },
                { label: 'CLI and configuration', slug: 'ketjs/cli-config' },
                { label: 'Upgrading KetJS', slug: 'ketjs/upgrading' },
                { label: 'Deployment', slug: 'ketjs/deployment' },
                { label: 'Public API', slug: 'ketjs/api' },
                { label: 'Publishing packages', slug: 'ketjs/releasing' },
              ],
            },
          ],
        },
        {
          label: 'FaifoSuite application',
          items: [
            { label: 'Developer guide', slug: 'faifosuite' },
            { label: 'Local development', slug: 'faifosuite/quick-start' },
            {
              label: 'Develop FaifoSuite',
              collapsed: false,
              items: [
                { label: 'Application architecture', slug: 'faifosuite/architecture' },
                { label: 'Module development', slug: 'faifosuite/module-development' },
                { label: 'Security and data scope', slug: 'faifosuite/security-scope' },
                { label: 'Testing FaifoSuite', slug: 'faifosuite/testing' },
              ],
            },
            {
              label: 'Build interfaces',
              collapsed: true,
              items: [
                { label: 'Backend UI development', slug: 'faifosuite/backend-development' },
                { label: 'Screen patterns', slug: 'faifosuite/screen-patterns' },
                { label: 'Pages you draw yourself', slug: 'faifosuite/self-drawn-pages' },
                { label: 'Design system', slug: 'faifosuite/design-system' },
                { label: 'Channel API architecture', slug: 'faifosuite/channel-api' },
                { label: 'Customer API reference', slug: 'faifosuite/channel-api-reference' },
              ],
            },
            {
              label: 'Business domains',
              collapsed: true,
              items: [
                { label: 'Product', slug: 'faifosuite/product' },
                { label: 'Website', slug: 'faifosuite/website' },
                { label: 'Hospitality', slug: 'faifosuite/hospitality' },
                { label: 'Manufacturing', slug: 'faifosuite/manufacturing' },
                { label: 'CRM', slug: 'faifosuite/crm' },
                { label: 'Loyalty', slug: 'faifosuite/loyalty' },
                { label: 'Point of Sale', slug: 'faifosuite/pos' },
                { label: 'Accounting ledger', slug: 'faifosuite/accounting' },
              ],
            },
          ],
        },
        {
          label: 'Engineering reference',
          collapsed: true,
          items: [
            {
              label: 'Operate and measure',
              collapsed: false,
              items: [
                { label: 'Operations reading map', slug: 'operations' },
                { label: 'Performance benchmarks', slug: 'operations/benchmarks' },
                { label: 'Loyalty benchmark evidence', slug: 'faifosuite/benchmarks/loyalty' },
                { label: 'SSR fragment navigation', slug: 'faifosuite/benchmarks/ssr-navigation' },
              ],
            },
            {
              label: 'Design records',
              collapsed: true,
              items: [
                { label: 'How to use design records', slug: 'architecture' },
                { label: 'Architecture decisions', slug: 'architecture/decisions' },
                {
                  label: 'Permission bundles and scoped roles RFC',
                  slug: 'architecture/permission-bundles-rfc',
                },
                { label: 'Open questions', slug: 'architecture/open-questions' },
              ],
            },
          ],
        },
        {
          label: 'Contributing',
          collapsed: true,
          items: [
            { label: 'Develop the docs', slug: 'getting-started' },
            { label: 'Docs application boundary', slug: 'foundation/app-boundary' },
            {
              label: 'Team handoffs',
              collapsed: true,
              items: [
                { label: 'Hospitality to Website', slug: 'handoffs/hospitality-website' },
                { label: 'Mobile Channel API baseline', slug: 'handoffs/mobile-channel-baseline' },
                { label: 'View system to FaifoSuite', slug: 'handoffs/view-system-faifosuite' },
              ],
            },
          ],
        },
      ],
      expressiveCode: {
        useStarlightUiThemeColors: true,
      },
    }),
  ],
})
