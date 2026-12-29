# FaifoSuite

FaifoSuite is a set of composable business modules (ERP) for Node.js, built on
[KetJS](https://github.com/ketvietlab/ketjs): commerce, accounting, inventory, CRM, website,
collaboration and hospitality, with the backend screens to run them.

> FaifoSuite 0.x is preview software. Business contracts and migrations may change before 1.0.

## Requirements

- Node.js 24.x (24.24.0 or later) or Node.js 26.15.0 or later, using ES modules.
- A database: SQLite (the default), or PostgreSQL 17, 18 or 19.

## Create an application

```bash
npx -y faifosuite@latest new my_suite
cd my_suite
npm install
npm run dev
```

Open `http://127.0.0.1:3000/login` and sign in with `admin` / `admin`. That account is created
only by the generated development script against an empty local database. It is intentionally
insecure; `npm start` does not create it.

`npm run dev` signs sessions with a temporary key, so a restart signs everyone out. `npm start` and
`faifosuite serve` without `--dev-admin` refuse to run until `KET_SECRET` holds one stable random value.

`new` creates a `commerce` application. Pass `--deployment hospitality` or `--deployment office` for
another product. The generated application uses SQLite; to use PostgreSQL, your deployment opens the
store with [`@faifoapp/ketjs-postgres`](https://github.com/faifoapp/faifosuite/blob/master/docs/src/content/docs/ketjs/deployment.md#postgresql).

## Use modules in your own application

```bash
npm install faifosuite@0.4.0 @faifoapp/ketjs@1.2.0-rc.3 @faifoapp/ketjs-view@1.2.0-rc.3
```

```ts
import { product, sale, stock } from 'faifosuite'
```

| Entry | Contents |
| --- | --- |
| `faifosuite` | Business modules |
| `faifosuite/deployment` | Ready-made `commerce`, `hospitality` and `office` deployments |
| `faifosuite/ui` | Backend UI building blocks |
| `faifosuite/website-client` | Public website client |
| `faifosuite/flow-ui` | Flow presentation components |
| `faifosuite/flow-client` | Flow application client |

FaifoSuite is a normal third-party consumer of `@faifoapp/ketjs`: repository audits prevent it from
importing framework internals.

## Documentation

- [Quick start](https://github.com/faifoapp/faifosuite/blob/master/docs/src/content/docs/faifosuite/quick-start.md): deployments, demo data and secure
  administrator provisioning
- [Developer guides](https://github.com/faifoapp/faifosuite/blob/master/docs/src/content/docs/faifosuite/index.md)
- [Source and issues](https://github.com/faifoapp/faifosuite)

## License

MIT. Third-party notices are included with the components that need them.
