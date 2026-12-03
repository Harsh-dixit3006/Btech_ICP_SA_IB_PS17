# Technical Specification — Autonomous E-Commerce Builder (ForgeCart)

## 1. System Architecture

ForgeCart separates the **Builder Platform** (this repository) from the **Generated Store** (the independent MERN codebase emitted into a ZIP archive).

1. **Builder Client (`src/`)**: React 19 + Vite + Tailwind CSS v4 + React Router + Axios SPA. Authenticates via `/api/v1/auth/*` holding Bearer tokens in JS memory paired with HttpOnly session cookies.
2. **Builder API (`server/src/`)**: Express.js server with Helmet, CORS, express-rate-limit, Zod validation, Mongoose models (`User`, `Module`, `Build`, `Generation`), and RBAC middleware (`protect`, `requireAdmin`).
3. **Code-Generation Engine (`server/src/generator/`)**:
   - `validate.js`: Validates store metadata, currency (`INR` | `USD` | `EUR`), hex theme, safe HTTP/HTTPS logo URL, and module arrays using Zod.
   - `resolve.js`: Executes 3-color DFS topological sort over the module graph, auto-adds prerequisites, records dependency reasons, rejects cycles (`CIRCULAR_DEPENDENCY`) and unknown keys (`UNKNOWN_MODULE`), computes required `.env` keys, and builds a deterministic file tree.
   - `render.js` & `merge.js`: Renders EJS templates (`server/src/templates/store/`), merges module routes/providers/links at predefined markers, formats JS/JSX/JSON/MD with Prettier, and enforces path confinement.
   - `zip.js` & `generate.js`: Packages deterministic ZIPs via `archiver` with fixed timestamps and cleans temporary build directories in a `finally` block.

## 2. Module Dependency Graph

| Module Key | Category | Direct Dependencies | Transitive Resolved Order |
| --- | --- | --- | --- |
| `auth` | Core | — | `auth` |
| `products` | Core | — | `products` |
| `search` | Discovery | `products` | `products -> search` |
| `cart` | Commerce | `products` | `products -> cart` |
| `reviews` | Engagement | `products`, `auth` | `auth -> products -> reviews` |
| `wishlist` | Engagement | `products`, `auth` | `auth -> products -> wishlist` |
| `admin` | Operations | `auth` | `auth -> admin` |
| `orders` | Commerce | `cart`, `products`, `auth` | `auth -> products -> cart -> orders` |
| `coupons` | Growth | `orders` | `auth -> products -> cart -> orders -> coupons` |
| `payments` | Commerce | `orders` | `auth -> products -> cart -> orders -> payments` |

## 3. Data Models (Builder Database)

- **User**: `{ name, email (unique), passwordHash, role ('USER' | 'ADMIN'), isActive }`
- **Module**: `{ key (unique), name, description, dependsOn[], options, templates[], envKeys[], category, order, icon, isActive }`
- **Build**: `{ ownerId (ref User), name, store: { name, currency, theme, logoUrl, description }, modules[], options, lastGeneratedAt }`
- **Generation**: `{ buildId (ref Build), ownerId (ref User), storeName, resolvedModules[], fileCount, sizeBytes, status, errorMessage }`

## 4. Generated Store Architecture

Every generated archive is self-contained with:
- Root orchestrator `package.json` (`install:all`, `dev`, `seed`, `build`)
- `server/` (Express API, Mongoose schemas for selected modules, controllers, JWT auth middleware, seed script)
- `client/` (React + Vite + Tailwind storefront wired to `/api/v1/*` with Vite dev proxy)
- Dynamic `.env.example` and tailored `README.md`
