# FaifoSuite

Composable, open-source business modules (ERP) for Node.js, built on
[KetJS](https://github.com/ketvietlab/ketjs). Published on npm as
[`faifosuite`](https://www.npmjs.com/package/faifosuite).

> FaifoSuite 0.x is preview software. Business contracts and migrations may change before 1.0.

## What is inside

| Area | Modules |
| --- | --- |
| Commerce | Products, pricing, sales, purchasing, point of sale, loyalty |
| Operations | Inventory, manufacturing, quality |
| Finance | Accounting, expenses |
| Customers | Partners, CRM, website |
| Team | HR, attendance, activities, mail, calendar, documents, projects (Flow) |
| Hospitality | Reservations, stays, housekeeping, folios |

Three ready-made deployments combine them: `commerce`, `hospitality` and `office`.

## Requirements

- Node.js 24.x (24.24.0 or later) or Node.js 26.15.0 or later.
- SQLite (built in, the default), or PostgreSQL 17, 18 or 19 through
  [`@faifoapp/ketjs-postgres`](docs/src/content/docs/ketjs/deployment.md#postgresql).

## Create an application

```sh
# Run from: /path/to/projects
npx -y faifosuite@latest new my_suite
cd my_suite
npm install
npm run dev
```

The [quick start](docs/src/content/docs/faifosuite/quick-start.md) covers signing in, choosing a
deployment and provisioning an administrator securely.

## Documentation

- [FaifoSuite developer guides](docs/src/content/docs/faifosuite/index.md)
- [Package entry points](packages/faifosuite/README.md)
- [KetJS framework guides](docs/src/content/docs/ketjs/index.md)

User interfaces use [Faifo Design](https://github.com/ketvietlab/faifo-design), developed in its own
repository.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to build the workspace and open a pull request, and report
problems in [issues](https://github.com/faifoapp/faifosuite/issues).

## License

[MIT](LICENSE). Individual packages keep their third-party notices.
