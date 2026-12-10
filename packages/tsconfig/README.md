# `tsconfig`

Shared TypeScript configs. Every workspace extends one of these.

| File           | Used by                 | Notes                                                                             |
| -------------- | ----------------------- | --------------------------------------------------------------------------------- |
| `library.json` | `@portfolio/*` packages | Bundler resolution, `noUncheckedIndexedAccess`, `noEmit`, and `.ts` import paths. |
| `next.json`    | `apps/development`      | `library.json` plus the Next plugin, `allowJs` and incremental builds.            |
| `base.json`    | `nextjs.json`           | Looser base kept for the photography app.                                         |
| `nextjs.json`  | `apps/photography`      | `base.json` plus Next/DOM settings.                                               |

Type-checking runs on the native compiler (`typescript@7`) via `yarn typecheck`.
