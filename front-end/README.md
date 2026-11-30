# ReelForge AI — Front-end

Next.js 16 (App Router, TypeScript) + Tailwind CSS 4 + shadcn/ui (Radix, Nova preset).
UI for the FastAPI backend in the parent folder: verified email login, a product and manual
catalog, role based assistants, and role based access management.

## Run

```bash
cd ..
npm install --prefix front-end
./run-dev.sh                  # frontend at http://localhost:3000, backend at http://localhost:8010
```

The launcher starts both development servers and stops the backend when the frontend process exits.
The browser calls FastAPI directly using `NEXT_PUBLIC_API_URL` (default `http://localhost:8010`);
include the frontend origin in the backend's `CORS_ORIGINS` setting.

## Structure

```
src/
├── app/
│   ├── (auth)/              login, sign-up (email → 6-digit code)
│   └── (app)/               signed-in area: sidebar shell + pages
│       ├── dashboard/
│       ├── products/        list + [id] detail with uploaded documents
│       ├── users/  roles/  permissions/
│       └── app-shell.tsx    auth guard, sidebar, header
├── components/
│   ├── ui/                  shadcn components (generated — add more with `npx shadcn add <name>`)
│   ├── products/ documents/ access/   feature dialogs & panels
│   └── form-dialog.tsx, confirm-dialog.tsx, page-header.tsx, empty-state.tsx …
├── hooks/use-fetch.ts       tiny data-loading hook (data / error / loading / reload)
└── lib/
    ├── api.ts               fetch wrapper: bearer token, FastAPI error messages, 401 → /login
    ├── auth.tsx             AuthProvider: user, roles, permissions, can("part.view")
    ├── types.ts             mirrors the backend response DTOs
    └── format.ts
```

## Conventions

- **Permissions drive the UI.** Use `const { can } = useAuth()` and `can("product.create")` to show
  or hide actions; pages render `<NoAccess />` when the permission is missing. The backend enforces
  the same permissions, so the UI check is only for UX.
- **Dialogs mount only while open** (`{editing && <XDialog onClose=… />}`) so each open starts with
  fresh form state. Build new forms on `FormDialog` + `Field`.
- Roles and permission definitions are seeded by the backend. The UI can assign roles to users
  and permissions to roles; it does not create roles, permissions, or direct user permissions.
- The JWT is kept in `localStorage` (`rf_token`).
