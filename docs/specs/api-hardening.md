# API Hardening Specification

Purpose
-------
This document describes standards for error handling, validation, authentication enforcement, logging, tests, and CI checks for the canteen API. It is intended to reduce information leakage, improve consistency, and make routes easier to test and review.

Scope
-----
- All server-side API routes under `src/app/api/`.
- Service layer in `src/lib/services/` and shared validators in `src/lib/validators/`.

Goals
-----
- Never return raw internal error messages or stacks to clients.
- Standardize validation using Zod schemas.
- Ensure all protected routes use `withAuth` and document intentional exceptions.
- Centralize mapping of service errors to HTTP responses.
- Add tests and CI checks to prevent regressions.

Error handling contract
-----------------------
Routes MUST follow this mapping when returning errors to clients:

- Validation errors: 400
  - Body: `{ "error": "validation error", "details": <optional safe details> }`
- Bad request / expected client error: 400
  - Body: `{ "error": "invalid request" }`
- Unauthorized: 401
  - Body: `{ "error": "unauthenticated" }`
- Forbidden: 403
  - Body: `{ "error": "forbidden" }`
- Not found: 404
  - Body: `{ "error": "not found" }`
- Internal/unexpected errors: 500
  - Body: `{ "error": "internal error" }`

Do NOT return `err.message` or `err.stack` in the response body. Log full error details on the server (see Logging).

Error handling pattern (example)
--------------------------------
Use this pattern in route handlers when calling services:

```
try {
  const result = await Service.doThing(...);
  return NextResponse.json(result);
} catch (err) {
  console.error('route /api/xxx error', { err, route: '/api/xxx', userId });
  if (err instanceof ValidationError) {
    return NextResponse.json({ error: 'validation error' }, { status: 400 });
  }
  if (err instanceof BadRequestError) {
    return NextResponse.json({ error: 'invalid request' }, { status: 400 });
  }
  // fallback
  return NextResponse.json({ error: 'internal error' }, { status: 500 });
}
```

Validation standard
-------------------
- Use Zod for all request body validation. Add schemas under `src/lib/validators/`.
- Routes validate at the boundary (before calling services) and return the standardized 400 body on failure.
- Example schema file: `src/lib/validators/order.ts`

Example Zod snippet
```
import { z } from 'zod';

export const createOrderSchema = z.object({
  items: z.array(z.object({ id: z.string(), qty: z.number().int().positive() })).min(1),
  notes: z.string().optional(),
});

export type CreateOrder = z.infer<typeof createOrderSchema>;
```

Service errors and types
------------------------
- Services should throw specific, lightweight error types (or use a Result pattern). Recommended classes:
  - `ValidationError` (client-side validation issues)
  - `BadRequestError` (invalid business input)
  - `NotFoundError` (resource missing)
  - `UnauthorizedError` / `ForbiddenError`
- Route handlers map those errors to the HTTP contract above.

Authentication enforcement
-------------------------
- All protected routes must be wrapped with `withAuth` from `src/lib/auth/wrappers.ts`.
- Intentional bypasses (public endpoints) must be documented and use an explicit comment and reviewer sign-off. Example exceptions include the public menu endpoint and the auth catch-all.
- Add an audit entry to the PR when an `eslint-disable-next-line canteen/require-auth-wrapper` is present.

Logging requirements
--------------------
- Log the full error server-side with context: route path, method, user id (if any), request id (if available), and a short message.
- Prefer structured logs (objects) where possible. Example:

```
console.error('orders/[id] PATCH error', { err, route: 'PATCH /api/orders/:id', userId, params });
```

Testing and CI
--------------
- Add unit/integration tests asserting that error responses are sanitized. Example test cases:
  - Service throws generic Error -> route returns 500 and `{ error: 'internal error' }`.
  - Service throws `BadRequestError` -> route returns 400 and `{ error: 'invalid request' }`.
  - Validation failures return 400 with `{ error: 'validation error' }`.
- Add a CI test that scans API route files for `eslint-disable-next-line canteen/require-auth-wrapper` and requires a PR description explaining the exception. (Optional: fail CI unless an explicit label is present.)

Rollout plan
------------
1. Implement error sanitization in one route (recommended: `src/app/api/orders/[id]/route.ts`).
2. Add targeted unit/integration tests for that route.
3. Run a repo-wide audit of routes and fix obvious leaks.
4. Add Zod validators for `orders` endpoints and update routes to validate input.
5. Add CI checks/tests for auth-disable usage and sanitized error responses.

Files to update (suggested)
--------------------------
- `src/app/api/orders/[id]/route.ts` — sanitize catch blocks and log errors. See example in this spec.
- `src/lib/validators/order.ts` — Zod schemas for orders.
- `tests/unit/orders.patch.error.test.ts` — tests for sanitized errors.
- `docs/specs/api-hardening.md` — this file (reference in PRs).

Acceptance criteria
-------------------
- No route returns raw `Error.message` or `Error.stack` to clients.
- Unit tests cover the sanitized error paths.
- Public exceptions to `withAuth` are documented in PRs and reviewers confirm intent.

Questions / future work
-----------------------
- Consider introducing a small `HttpError` class hierarchy and a central `respondError()` helper to remove repetitive catch blocks.
- Consider a lightweight middleware to centralize error-to-response mapping if framework hooks allow it.
