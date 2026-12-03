# ForgeCart Builder API Reference (`/api/v1`)

Complete API contract for the ForgeCart Builder Platform backend (`server/src/`). All routes are served under `/api/v1` (default local base URL: `http://localhost:3000/api/v1`).

---

## 1. Conventions, Authentication & Security

### Response Envelopes

**Success (`2xx`)**
```json
{
  "success": true,
  "data": {},
  "message": "Success"
}
```

**Error (`4xx` / `5xx`)**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary",
    "details": [
      { "path": "store.name", "message": "Store name must be at least 2 characters" }
    ]
  }
}
```

### Authentication & CSRF Protection
ForgeCart supports two authentication transports simultaneously:
1. **Bearer JWT** (`Authorization: Bearer <token>`): Returned by `/auth/register`, `/auth/login`, and `/auth/bootstrap-admin`. Used by Axios (`src/services/api.js`) in memory and by API/CLI clients.
2. **HttpOnly Session Cookie** (`fc_token`): Set automatically on auth responses (`7d` expiration; `HttpOnly; SameSite=Lax` on HTTP or `HttpOnly; Secure; SameSite=None; Partitioned` on HTTPS). Used for session restoration on page refresh via `GET /auth/me`.

> **CSRF Rule**: State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) authenticated solely via the `fc_token` cookie **must** include `X-Requested-With: XMLHttpRequest` (or any non-empty `X-Requested-With` header). Missing this header returns `403 CSRF_REQUIRED`. Requests using `Authorization: Bearer <token>` do not require `X-Requested-With`.

### Rate Limiting & Input Sanitization
- **Global API limit** (`/api/v1/*`): `300` requests per `15 minutes` per IP.
- **Auth limit** (`/auth/register`, `/auth/login`, `/auth/bootstrap-admin`): `60` requests per `15 minutes` per IP.
- **Generation limit** (`/generate`): `30` requests per `15 minutes` per IP.
- Exceeding any limit returns `429 RATE_LIMITED` with standard `RateLimit-*` headers.
- **Input Sanitization**: All incoming `req.body`, `req.query`, and `req.params` objects are recursively sanitized to strip MongoDB operator keys (`$*`), dotted keys (`*.*`), and prototype-pollution keys (`__proto__`, `constructor`, `prototype`). Request payloads are capped at `1mb`.

### Common Error Codes
| HTTP | Code | Meaning |
| --- | --- | --- |
| `400` | `VALIDATION_ERROR` | Zod schema or Mongoose validation failed |
| `400` | `INVALID_ID` | Malformed MongoDB ObjectId parameter or `buildId` |
| `400` | `UNKNOWN_MODULE` | Unknown module key in selection or `dependsOn` |
| `400` | `INACTIVE_MODULE` | Selected or prerequisite module is disabled |
| `400` | `CIRCULAR_DEPENDENCY` | Dependency cycle detected in module graph |
| `401` | `UNAUTHORIZED` | Missing, invalid, expired token or inactive user |
| `401` | `INVALID_CREDENTIALS` | Wrong email or password |
| `403` | `FORBIDDEN` | Ownership check failed or `ADMIN` role required |
| `403` | `CSRF_REQUIRED` | Cookie-authenticated write missing `X-Requested-With` |
| `403` | `ACCOUNT_DISABLED` | Account deactivated by administrator |
| `403` | `BOOTSTRAP_LOCKED` | Admin already exists or configured via env |
| `404` | `NOT_FOUND` / `DOWNLOAD_EXPIRED` | Resource missing or ZIP download token expired |
| `409` | `EMAIL_EXISTS` / `DUPLICATE_MODULE` / `DUPLICATE_KEY` | Uniqueness conflict |
| `429` | `RATE_LIMITED` | Rate limit exceeded |

---

## 2. Health

### `GET /api/v1/health`
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "data": { "status": "ok" },
  "message": "ForgeCart API is running"
}
```

---

## 3. Auth (`/api/v1/auth`)

### `POST /api/v1/auth/register`
Create a standard `USER` account. Rate-limited (`authLimiter`).
- **Auth**: Public
- **Body**:
```json
{
  "name": "Alice Builder",
  "email": "alice@example.com",
  "password": "Password123!"
}
```
  - `name`: 2–80 chars
  - `email`: valid email (normalized lowercase)
  - `password`: 8–128 chars
- **Response (`201`)**: Sets `fc_token` cookie and returns `{ token, user }`:
```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": {
      "id": "665f...",
      "name": "Alice Builder",
      "email": "alice@example.com",
      "role": "USER",
      "isActive": true,
      "lastLoginAt": "2026-12-03T15:00:00.000Z",
      "createdAt": "2026-12-03T15:00:00.000Z"
    }
  },
  "message": "Account created successfully"
}
```

### `POST /api/v1/auth/login`
Authenticate an active account. Rate-limited (`authLimiter`).
- **Auth**: Public
- **Body**:
```json
{
  "email": "alice@example.com",
  "password": "Password123!"
}
```
- **Response (`200`)**: Sets `fc_token` cookie and returns `{ token, user }`.

### `POST /api/v1/auth/logout`
Clear the `fc_token` HttpOnly cookie.
- **Auth**: Public
- **Response (`200`)**: `{ "success": true, "data": {}, "message": "Signed out successfully" }`

### `GET /api/v1/auth/me`
Return the currently authenticated user profile.
- **Auth**: Authenticated (`USER` or `ADMIN`)
- **Response (`200`)**: `{ "success": true, "data": { "user": { ... } }, "message": "Authenticated user profile" }`

### `GET /api/v1/auth/admin-bootstrap-status`
Check whether first-run administrator setup is available.
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "canClaimAdmin": true,
    "configuredViaEnv": false
  },
  "message": "Success"
}
```

### `POST /api/v1/auth/bootstrap-admin`
Claim the initial `ADMIN` account when no admin exists and `ADMIN_EMAIL` is not set in env. Rate-limited (`authLimiter`).
- **Auth**: Public (first-run only; returns `403 BOOTSTRAP_LOCKED` afterwards)
- **Body**: Same as `/register` (`name`, `email`, `password`).
- **Response (`201`)**: Sets `fc_token` cookie and returns `{ token, user }` with `role: "ADMIN"`.

---

## 4. Modules (`/api/v1/modules`)

### `GET /api/v1/modules`
List active store feature modules ordered by `order` ascending, then `key`.
- **Auth**: Public
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "modules": [
      {
        "_id": "665f...",
        "key": "auth",
        "name": "Authentication & RBAC",
        "description": "User registration, login, bcrypt password hashing...",
        "dependsOn": [],
        "category": "Core",
        "order": 1,
        "icon": "ShieldCheck",
        "isActive": true,
        "options": {},
        "envKeys": [],
        "templates": []
      }
    ]
  },
  "message": "Active modules retrieved"
}
```

---

## 5. Builds (`/api/v1/builds`)

All endpoints in this group require authentication (`Bearer` or `fc_token` cookie).

### Store & Options Payload Schema
```json
{
  "name": "Nordic Flagship Build",
  "store": {
    "name": "Nordic Hardware",
    "currency": "USD",
    "theme": "#6366F1",
    "logoUrl": "https://example.com/logo.png",
    "description": "Curated precision hardware and studio tools."
  },
  "modules": ["payments", "search"],
  "options": {
    "auth": { "strategy": "jwt", "roles": ["customer", "admin"] },
    "products": { "categoriesEnabled": true, "variantsEnabled": true, "multipleImages": true },
    "cart": { "guestCartEnabled": true, "maxQuantityPerItem": 10 },
    "orders": {
      "orderStatuses": ["pending", "paid", "processing", "shipped", "delivered"],
      "invoiceSupport": true
    },
    "payments": { "provider": "mock", "mockFallbackEnabled": true },
    "admin": { "analyticsWidgets": true, "auditLog": true },
    "reviews": { "allowRatings": true, "moderationEnabled": false },
    "coupons": { "discountTypes": "both", "usageLimitsEnabled": true },
    "wishlist": { "maxWishlistItems": 50 },
    "search": { "priceRangeFilter": true, "sortOptions": true }
  }
}
```
- `store.currency`: `"INR" | "USD" | "EUR"` (default `"USD"`)
- `store.theme`: 6-digit hex color `/^#[0-9A-Fa-f]{6}$/` (default `"#6366F1"`)
- `store.logoUrl`: empty string or valid `http://` / `https://` URL

### `POST /api/v1/builds/resolve-preview`
Validate an unsaved wizard draft, resolve transitive module dependencies, and preview `.env.example`, `README.md`, and file tree.
- **Auth**: Authenticated
- **Body**: `{ store, modules, options? }`
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "valid": true,
    "resolution": {
      "selectedModules": ["payments", "search"],
      "resolvedModules": ["auth", "products", "cart", "orders", "payments", "search"],
      "autoAdded": ["auth", "products", "cart", "orders"],
      "dependencyReasons": {
        "orders": ["Required by payments"],
        "cart": ["Required by orders"],
        "products": ["Required by cart", "Required by search"],
        "auth": ["Required by orders"]
      },
      "dependencyEdges": [{ "from": "payments", "to": "orders" }],
      "requiredEnvKeys": [{ "key": "PORT", "example": "5000", "required": true, "source": "core" }],
      "fileTree": [".env.example", ".gitignore", "README.md", "package.json"]
    },
    "envPreview": "# Environment Configuration...",
    "readmePreview": "# Nordic Hardware..."
  },
  "message": "Configuration validated and dependencies resolved"
}
```

### `POST /api/v1/builds`
Validate and save a build configuration owned by the signed-in user.
- **Auth**: Authenticated
- **Body**: `{ name, store, modules, options? }`
- **Response (`201`)**: `{ build, resolution }`

### `GET /api/v1/builds/mine`
List builds owned by the signed-in user, sorted by `updatedAt` descending.
- **Auth**: Authenticated
- **Query (optional)**: `?page=1&limit=25` (max `limit=100`). When omitted, returns all builds for backward compatibility.
- **Response (`200`)**: `{ builds, total, pagination? }`

### `GET /api/v1/builds/:id`
Fetch a single saved build.
- **Auth**: Authenticated (Build owner or `ADMIN`)
- **Params**: `:id` (MongoDB ObjectId; invalid returns `400 INVALID_ID`)
- **Response (`200`)**: `{ build }`

### `PATCH /api/v1/builds/:id`
Update a saved build configuration.
- **Auth**: Authenticated (Build owner only)
- **Body**: Partial `{ name?, store?, modules?, options? }`
- **Response (`200`)**: `{ build, resolution }`

### `DELETE /api/v1/builds/:id`
Delete a saved build configuration.
- **Auth**: Authenticated (Build owner only)
- **Response (`200`)**: `{ id }`

### `POST /api/v1/builds/:id/duplicate`
Clone a saved build (`"<name> (Copy)"`).
- **Auth**: Authenticated (Build owner only)
- **Response (`201`)**: `{ build }`

### `POST /api/v1/builds/:id/resolve`
Resolve dependencies and generate `.env.example` / `README.md` previews for a saved build (with optional override `modules` / `options`).
- **Auth**: Authenticated (Build owner or `ADMIN`)
- **Body**: `{ modules?, options? }` (or `{}`)
- **Response (`200`)**: `{ build, resolution, envPreview, readmePreview }`

---

## 6. Code Generation & History (`/api/v1`)

### `POST /api/v1/generate`
Validate configuration, resolve dependencies, render EJS templates, format with Prettier, create a deterministic ZIP archive, and record a `Generation` document. Rate-limited (`generateLimiter`).
- **Auth**: Authenticated
- **Body**: Either `{ buildId }` (loads saved build owned by caller) OR `{ buildId?, store, modules, options? }`.
- **Response (`201`)**:
```json
{
  "success": true,
  "data": {
    "generationId": "665f...",
    "downloadToken": "a1b2c3...",
    "downloadUrl": "/api/v1/download/a1b2c3...",
    "fileName": "nordic-hardware.zip",
    "fileCount": 52,
    "sizeBytes": 48210,
    "resolvedModules": ["auth", "products", "cart", "orders", "payments"],
    "autoAdded": ["auth", "products", "cart", "orders"],
    "fileTree": [".env.example", "..."]
  },
  "message": "MERN e-commerce project generated and ready for download"
}
```

### `GET /api/v1/download/:token`
Stream the generated ZIP file for a valid, non-expired token (`15 minute` TTL).
- **Auth**: Authenticated (Archive owner or `ADMIN`)
- **Response (`200`)**: Binary `application/zip` stream with headers `Content-Disposition: attachment; filename="<slug>.zip"`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`.

### `GET /api/v1/generations/mine`
List generation history for the signed-in user.
- **Auth**: Authenticated
- **Query (optional)**: `?page=1&limit=25` (max `limit=100`)
- **Response (`200`)**: `{ generations, pagination: { page, limit, total, totalPages } }`

### `GET /api/v1/generations/:id`
Fetch details of a single generation record (including `durationMs`, `fileName`, `status`, `errorMessage`).
- **Auth**: Authenticated (Record owner or `ADMIN`)
- **Response (`200`)**: `{ generation }`

---

## 7. Admin (`/api/v1/admin`)

All endpoints require authentication **and** `role === "ADMIN"` (`403 FORBIDDEN` otherwise).

### `GET /api/v1/admin/modules`
List all modules (both active and disabled) sorted by `order`, `key`.
- **Response (`200`)**: `{ modules }`

### `POST /api/v1/admin/modules`
Add a new module to the catalogue. Validates `dependsOn` keys exist and rejects dependency cycles.
- **Body**:
```json
{
  "key": "analytics",
  "name": "Store Analytics",
  "description": "Order and conversion telemetry widgets",
  "dependsOn": ["orders"],
  "category": "Operations",
  "order": 11,
  "icon": "BarChart3",
  "isActive": true,
  "options": {},
  "envKeys": [],
  "templates": []
}
```
- **Response (`201`)**: `{ module }`

### `PATCH /api/v1/admin/modules/:id`
Edit an existing module or toggle `isActive`. `key` is immutable (`400 IMMUTABLE_KEY` if changed); `dependsOn` updates are checked for unknown keys and cycles.
- **Body**: Partial module fields (excluding changing `key`).
- **Response (`200`)**: `{ module }`

### `GET /api/v1/admin/users`
List registered platform users (excluding `passwordHash`).
- **Query (optional)**: `?page=1&limit=100` (max `limit=200`)
- **Response (`200`)**: `{ users, pagination }`

### `PATCH /api/v1/admin/users/:id`
Update a user's `role` (`"USER" | "ADMIN"`) or `isActive` (`boolean`). Blocks self-demotion and self-deactivation (`403 FORBIDDEN`).
- **Body**:
```json
{
  "isActive": false
}
```
- **Response (`200`)**: `{ user }`

### `GET /api/v1/admin/generations`
List platform-wide ZIP generation logs with populated `ownerId` (`name`, `email`, `role`).
- **Query (optional)**: `?page=1&limit=100` (max `limit=200`)
- **Response (`200`)**: `{ generations, pagination }`

### `GET /api/v1/admin/stats`
Return live MongoDB counts across users, builds, generations, and active modules.
- **Response (`200`)**:
```json
{
  "success": true,
  "data": {
    "totalUsers": 12,
    "totalBuilds": 24,
    "totalGenerations": 31,
    "successfulGenerations": 29,
    "activeModules": 10
  },
  "message": "Usage statistics retrieved"
}
```
