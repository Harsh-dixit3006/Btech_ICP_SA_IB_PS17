# ForgeCart — Autonomous E-Commerce Builder


ForgeCart is a full-stack MERN developer configurator and deterministic code-generation platform. Users design an e-commerce store configuration, select modules, resolve dependencies automatically, review the generated file tree and `.env.example`, and download a complete, runnable MERN e-commerce project packaged as a ZIP archive.

## Deployed Link
https://forgecartt.onrender.com/

## Folder Structure

```text
.
├── .env.example
├── index.html
├── metadata.json
├── package.json
├── vite.config.ts
├── server/
│   ├── index.js                      # Express + Vite/static server entry (port 3000)
│   ├── src/
│   │   ├── app.js                    # Express app, Helmet, CORS, API v1 router
│   │   ├── config/
│   │   │   ├── db.js                 # MongoDB connection (MONGO_URI or in-memory fallback)
│   │   │   ├── env.js                # Environment loader
│   │   │   └── moduleCatalogue.js    # Centralized 10-module catalogue definition
│   │   ├── controllers/              # auth, modules, builds, generate, admin controllers
│   │   ├── generator/
│   │   │   ├── generate.js           # 15-step pipeline orchestrator + download registry
│   │   │   ├── merge.js              # Marker-based route, nav, and provider merger
│   │   │   ├── render.js             # EJS renderer, Prettier formatter, confined writer
│   │   │   ├── resolve.js            # Topological dependency resolver + cycle detector
│   │   │   ├── validate.js           # Zod store configuration validator
│   │   │   └── zip.js                # Deterministic archiver ZIP packager
│   │   ├── middleware/               # JWT protect, requireAdmin, Zod validator, error handler
│   │   ├── models/                   # User, Build, Generation, Module Mongoose schemas
│   │   ├── routes/                   # Express v1 routers
│   │   ├── seeds/                    # Idempotent module & env admin seeders
│   │   ├── templates/store/          # Complete MERN store EJS templates (client + server)
│   │   └── utils/                    # Standardized JSON response & AppError helpers
│   └── tests/                        # Automated dependency, API, and generator tests
└── src/
    ├── App.jsx                       # React Router SPA shell
    ├── main.jsx                      # React entry
    ├── index.css                     # Tailwind CSS v4 + typography tokens
    ├── components/                   # Navbar, ProtectedRoute, FileTreePreview, DependencyGraph
    ├── context/                      # AuthContext, WizardContext
    ├── pages/                        # Landing, Signup, Login, Dashboard, BuilderWizard, Review, Admin
    └── services/api.js               # Axios client with in-memory JWT attachment
```

## Installation Commands

```bash
npm install
```

## Environment Configuration

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

- `PORT=3000` — Port for the combined Express API & Vite app server.
- `MONGO_URI=` — MongoDB connection URI. If left empty in local development/preview, ForgeCart automatically starts an isolated in-memory MongoDB server via `mongodb-memory-server`.
- `JWT_SECRET=` — Signing secret for Builder JWT sessions (falls back to an ephemeral cryptographic key if unset).
- `CLIENT_URL=` — Allowed frontend origin for CORS.
- `ADMIN_EMAIL=` / `ADMIN_PASSWORD=` — Optional environment-seeded platform administrator credentials. If unset and no admin exists yet, the login page offers a one-time first-run admin setup form.

## Running the Application

Development mode (Express API + Vite middleware on port 3000):

```bash
npm run dev
```

Production build & run:

```bash
npm run build
npm start
```

Run automated tests:

```bash
npm test
```

## API Documentation (`/api/v1`)

For complete request/response schemas, authentication/CSRF rules, rate limits, and error codes, see [docs/API.md](./docs/API.md).

All endpoints return `{ success: true, data, message }` on success or `{ success: false, error: { code, message } }` on failure.

### Auth
- `POST /api/v1/auth/register` — Create a user account (`name`, `email`, `password`).
- `POST /api/v1/auth/login` — Authenticate and receive JWT + HttpOnly session cookie.
- `POST /api/v1/auth/logout` — Clear session cookie.
- `GET /api/v1/auth/me` — Return authenticated user profile.
- `GET /api/v1/auth/admin-bootstrap-status` — Check whether first-run admin claim is available.
- `POST /api/v1/auth/bootstrap-admin` — Claim initial administrator account when none exists.

### Modules
- `GET /api/v1/modules` — List active modules from the centralized catalogue.

### Builds (Authenticated + Ownership Enforced)
- `POST /api/v1/builds` — Save a new store build configuration.
- `GET /api/v1/builds/mine` — List builds owned by the signed-in user.
- `GET /api/v1/builds/:id` — Fetch a saved build (owner or admin).
- `PATCH /api/v1/builds/:id` — Update a saved build (owner only).
- `DELETE /api/v1/builds/:id` — Delete a saved build (owner only).
- `POST /api/v1/builds/:id/duplicate` — Duplicate a saved build.
- `POST /api/v1/builds/:id/resolve` — Resolve dependencies, file tree, and `.env.example` for a saved build.
- `POST /api/v1/builds/resolve-preview` — Validate and resolve an unsaved wizard draft.

### Code Generation & Download (Authenticated)
- `POST /api/v1/generate` — Validate, resolve, render EJS templates, format with Prettier, package ZIP, and record `Generation` entry.
- `GET /api/v1/download/:token` — Stream the generated ZIP archive (owner verified).
- `GET /api/v1/generations/mine` — List generation history for the signed-in user.

### Admin (Authenticated + `ADMIN` Role Required)
- `GET /api/v1/admin/modules` — List all modules (active and disabled).
- `POST /api/v1/admin/modules` — Add a module to the catalogue.
- `PATCH /api/v1/admin/modules/:id` — Enable/disable or edit a module.
- `GET /api/v1/admin/users` — List registered users.
- `GET /api/v1/admin/generations` — List platform-wide ZIP generations.
- `GET /api/v1/admin/stats` — Real database counts across users, builds, generations, and modules.

## Running a Generated Store

After downloading and extracting `<store-slug>.zip`:

```bash
cd <store-slug>
cp .env.example server/.env
npm run install:all
npm run seed
npm run dev
```

Seeded local test credentials (when `auth` is included):
- Customer: `customer@store.local` / `Customer123!`
- Admin: `admin@store.local` / `Admin123!` (or `ADMIN_EMAIL` / `ADMIN_PASSWORD` in `server/.env`)

## Implemented Feature Checklist

- [x] Builder Signup, Login, JWT + HttpOnly cookie auth, Rate-limited auth routes
- [x] First-run Admin bootstrap or env-configured Admin seeding
- [x] Centralized 10-module catalogue persisted in MongoDB
- [x] Topological dependency resolution, cycle detection, unknown module rejection
- [x] 5-step Store Builder Wizard with auto-added dependency tracking & removal guard
- [x] Dedicated Architecture Review page with file tree, dependency graph, `.env.example`, and `README.md` previews
- [x] EJS + Prettier + Marker-merge + Archiver ZIP code-generation engine
- [x] Complete independent MERN Store output supporting Browse -> Cart -> Checkout -> Order -> Test/Mock Payment
- [x] Saved Builds Dashboard (Open, Duplicate, Regenerate ZIP, Delete) with real DB metrics
- [x] Admin Console with backend RBAC enforcement
- [x] Automated unit and integration test suite (`npm test`)

## Known Limitations

- Generated stores use `PAYMENT_MODE=mock` by default with explicit simulated test payment notices; configuring live Stripe or Razorpay processing requires supplying merchant sandbox/live SDK integrations in the generated store.
- When `MONGO_URI` is left blank in the builder `.env`, data persists in the local in-memory MongoDB instance for the lifetime of the server process; supply an external `MONGO_URI` for durable persistence across restarts.
