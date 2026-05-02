# Authentication & Authorization — Design Document

## Table of Contents
1. [Overview](#overview)
2. [Auth Flow Diagram](#auth-flow-diagram)
3. [What Are DTOs?](#1-dtos-data-transfer-objects)
4. [What Are Strategies?](#2-strategies-passport-jwt)
5. [What Are Guards?](#3-guards)
6. [What Are Decorators?](#4-custom-decorators)
7. [How They All Work Together](#how-they-all-work-together)
8. [API Endpoints](#api-endpoints)
9. [Token Lifecycle](#token-lifecycle)

---

## Overview

This system uses **JWT (JSON Web Tokens)** with a **dual-token pattern**:
- **Access Token** — Short-lived (15 min), used for every API request
- **Refresh Token** — Long-lived (7 days), used only to get a new access token when the old one expires

This is industry-standard because if an access token is stolen, the attacker only has 15 minutes of access instead of days.

---

## Auth Flow Diagram

```
┌──────────────────────────────────────────────────────────────────────┐
│                        AUTHENTICATION FLOW                           │
├──────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  ┌─────────┐    POST /auth/register     ┌─────────────┐             │
│  │  Client  │ ──────── or ──────────►   │ AuthController│             │
│  │ (Postman │    POST /auth/login       │  @Public()   │             │
│  │  React)  │                           └──────┬───────┘             │
│  └────┬─────┘                                  │                     │
│       │                                        ▼                     │
│       │                               ┌─────────────────┐           │
│       │                               │   AuthService    │           │
│       │                               │ • hash password  │           │
│       │                               │ • verify creds   │           │
│       │                               │ • generate JWTs  │           │
│       │                               └────────┬────────┘           │
│       │                                        │                     │
│       │              ◄─────────────────────────┘                     │
│       │         { accessToken, refreshToken }                        │
│       │                                                              │
├───────┼──────────────────────────────────────────────────────────────┤
│       │            SUBSEQUENT API REQUESTS                           │
├───────┼──────────────────────────────────────────────────────────────┤
│       │                                                              │
│       │   GET /grocery-items                                         │
│       │   Header: "Authorization: Bearer <accessToken>"              │
│       │                                                              │
│       │          ┌──────────────────┐                                │
│       └─────────►│ AccessTokenGuard │  ← Runs FIRST (global)        │
│                  │ (AuthGuard)      │                                │
│                  └────────┬─────────┘                                │
│                           │                                          │
│                  Is @Public()?──── YES ──► Skip auth, allow through  │
│                           │                                          │
│                          NO                                          │
│                           │                                          │
│                           ▼                                          │
│                  ┌──────────────────┐                                │
│                  │AccessTokenStrategy│  ← Validates JWT signature    │
│                  │ • Extract token  │     & expiry                   │
│                  │ • Verify secret  │                                │
│                  │ • Return payload │                                │
│                  └────────┬─────────┘                                │
│                           │                                          │
│                   req.user = {                                       │
│                     id: 1,                                           │
│                     email: "john@example.com",                       │
│                     role: "user"                                     │
│                   }                                                  │
│                           │                                          │
│                           ▼                                          │
│                  ┌──────────────────┐                                │
│                  │   RolesGuard     │  ← Runs SECOND (global)        │
│                  │                  │                                │
│                  └────────┬─────────┘                                │
│                           │                                          │
│                  Has @Roles()?──── NO ──► Allow (any authed user)    │
│                           │                                          │
│                          YES                                         │
│                           │                                          │
│                  Is user.role in                                     │
│                  required roles?                                     │
│                     │         │                                      │
│                    YES        NO                                     │
│                     │         │                                      │
│                     ▼         ▼                                      │
│                  ALLOW    403 Forbidden                               │
│                     │                                                │
│                     ▼                                                │
│                  ┌──────────────────┐                                │
│                  │   Controller     │                                │
│                  │   Method runs    │                                │
│                  └──────────────────┘                                │
│                                                                      │
└──────────────────────────────────────────────────────────────────────┘
```

---

## 1. DTOs (Data Transfer Objects)

### What are they?
DTOs define the **shape and validation rules** for incoming request data. They act as a contract between the client and the server.

### Why are they needed?
Without DTOs, anyone could send any garbage data to your API. DTOs:
- **Validate** — Ensure email is an email, password has min length, etc.
- **Whitelist** — Strip unknown fields (prevents mass assignment attacks)
- **Document** — Self-documenting API contracts
- **Type-safe** — TypeScript knows the shape at compile time

### Our DTOs

#### `RegisterDto`
```
{
  name: string      → required, non-empty
  email: string     → required, must be valid email format
  password: string  → required, minimum 6 characters
  role?: UserRole   → optional, defaults to 'user'
}
```

#### `LoginDto`
```
{
  email: string     → required, must be valid email format
  password: string  → required, non-empty
}
```

### How validation works
NestJS `ValidationPipe` (configured in `main.ts`) automatically:
1. Takes the raw JSON body
2. Transforms it into a DTO class instance
3. Runs `class-validator` decorators (`@IsEmail`, `@MinLength`, etc.)
4. Returns `400 Bad Request` with error details if validation fails
5. Passes the clean DTO to the controller if validation succeeds

---

## 2. Strategies (Passport JWT)

### What are they?
Strategies tell Passport.js **HOW to authenticate** a request. Each strategy defines:
- Where to find the token (header, cookie, query, etc.)
- How to verify it (which secret key)
- What to return after verification (the user payload)

### Why are they needed?
You could write raw JWT verification code in every route, but strategies:
- **Centralize** auth logic in one place
- **Plug into** NestJS's guard system seamlessly
- **Are reusable** — same strategy works across all routes
- **Separate concerns** — controllers don't know about JWT internals

### Our Strategies

#### `AccessTokenStrategy` (named `'jwt'`)
```
Where:    Authorization: Bearer <token>
Secret:   JWT_ACCESS_SECRET from .env
Returns:  { id, email, role }  →  attached to req.user
Purpose:  Protects ALL routes (used by the global guard)
```

**How it works step by step:**
1. Extracts token from `Authorization: Bearer xxx` header
2. Verifies signature using `JWT_ACCESS_SECRET`
3. Checks if token is expired (`ignoreExpiration: false`)
4. If valid, calls `validate()` which returns user info
5. NestJS attaches the returned object to `req.user`

#### `RefreshTokenStrategy` (named `'jwt-refresh'`)
```
Where:    Authorization: Bearer <refreshToken>
Secret:   JWT_REFRESH_SECRET from .env
Returns:  { id, email, role, refreshToken }
Purpose:  Used ONLY on POST /auth/refresh
```

**Key difference:** It uses `passReqToCallback: true` so it can also extract the raw refresh token from the request. This is useful if you want to implement refresh token rotation or blacklisting later.

---

## 3. Guards

### What are they?
Guards are **gatekeepers** that run BEFORE a controller method executes. They decide: **"Should this request be allowed?"** — returning `true` (allow) or `false`/throwing an exception (deny).

### Why are they needed?
- **Separation of concerns** — Auth logic stays out of controllers
- **Reusable** — Apply to one route, a controller, or globally
- **Composable** — Stack multiple guards (first auth, then role check)
- **Declarative** — Just add `@UseGuards()` or register globally

### Our Guards

#### `AccessTokenGuard` (Global — runs on EVERY request)
```typescript
// Registered globally in AppModule as APP_GUARD
```

**Logic:**
1. Check if the route has `@Public()` decorator → if yes, **skip auth entirely**
2. Otherwise, trigger `AccessTokenStrategy` to verify the JWT
3. If token is invalid/expired → `401 Unauthorized`
4. If valid → `req.user` is populated, request proceeds

**Why global?** Instead of adding `@UseGuards(AuthGuard('jwt'))` to every route, we make it global and use `@Public()` to opt-out specific routes (login, register). This is the **secure-by-default** pattern — you can't accidentally forget to protect a route.

#### `RolesGuard` (Global — runs after AccessTokenGuard)
```typescript
// Registered globally in AppModule as APP_GUARD (order matters!)
```

**Logic:**
1. Check if the route has `@Roles(UserRole.ADMIN)` decorator
2. If no `@Roles()` → allow (any authenticated user can access)
3. If `@Roles()` exists → check if `req.user.role` is in the required roles
4. If not → `403 Forbidden`

**Execution order:**
```
Request → AccessTokenGuard (authn) → RolesGuard (authz) → Controller
           "WHO are you?"            "Are you ALLOWED?"
```

#### `RefreshTokenGuard` (Used explicitly on refresh endpoint only)
```typescript
@UseGuards(RefreshTokenGuard)  // Only on POST /auth/refresh
```
Triggers `RefreshTokenStrategy` instead of `AccessTokenStrategy`.

---

## 4. Custom Decorators

### What are they?
Decorators are **annotations** you put on classes, methods, or parameters to add metadata or behavior. NestJS uses them extensively.

### Why are they needed?
They make the code **declarative and readable**. Instead of writing boilerplate auth-checking code in every method, you just annotate.

### Our Decorators

#### `@Public()`
```typescript
// Usage:
@Public()
@Post('login')
login() { ... }
```
**What it does:** Sets metadata `isPublic = true` on the route. The `AccessTokenGuard` reads this metadata and skips JWT verification.

**Why needed:** Since our auth guard is global, we need a way to say "this route doesn't need authentication" (login, register, etc.)

#### `@Roles(UserRole.ADMIN)`
```typescript
// Usage:
@Roles(UserRole.ADMIN)
@Post('grocery-items')
createItem() { ... }
```
**What it does:** Sets metadata `roles = ['admin']` on the route. The `RolesGuard` reads this and checks if the authenticated user has the required role.

**Why needed:** Declarative role-based access control. Just annotate the route instead of writing `if (user.role !== 'admin')` checks.

#### `@CurrentUser()`
```typescript
// Usage:
@Get('profile')
getProfile(@CurrentUser('id') userId: number) { ... }

@Get('me')
getMe(@CurrentUser() user: any) { ... }
```
**What it does:** Extracts the user object (or a specific field) from `req.user`. This is the user payload that was set by the JWT strategy's `validate()` method.

**Why needed:** Clean parameter extraction without injecting the full `@Req()` request object.

---

## How They All Work Together

Here's the complete lifecycle of a request to a **protected, admin-only** endpoint:

```
POST /admin/grocery-items
Header: Authorization: Bearer eyJhbGciOi...
Body: { "name": "Bananas", "price": 1.99, ... }

Step 1: ValidationPipe
        └─ Transforms body into CreateGroceryItemDto
        └─ Validates all fields
        └─ If invalid → 400 Bad Request

Step 2: AccessTokenGuard (global)
        └─ Checks @Public() → NOT public
        └─ Calls AccessTokenStrategy
            └─ Extracts Bearer token from header
            └─ Verifies with JWT_ACCESS_SECRET
            └─ Checks expiry
            └─ Returns { id: 1, email: "admin@grocery.com", role: "admin" }
        └─ Sets req.user = { id: 1, email: "admin@grocery.com", role: "admin" }
        └─ If invalid → 401 Unauthorized

Step 3: RolesGuard (global)
        └─ Checks @Roles() → requires [UserRole.ADMIN]
        └─ Reads req.user.role → "admin"
        └─ "admin" is in ["admin"] → ✅ ALLOWED
        └─ If "user" → 403 Forbidden

Step 4: Controller method executes
        └─ @CurrentUser('id') extracts userId = 1
        └─ @Body() gives validated DTO
        └─ Calls service → returns response
```

---

## API Endpoints

| Method | Endpoint | Auth | Role | Description |
|---|---|---|---|---|
| POST | `/auth/register` | `@Public()` | Any | Create new account |
| POST | `/auth/login` | `@Public()` | Any | Login, get tokens |
| POST | `/auth/refresh` | Refresh Token | Any | Get new token pair |
| GET | `/auth/profile` | Access Token | Any | Get current user |

### Example Usage

#### Register
```bash
POST /auth/register
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123"
}

Response:
{
  "user": { "id": 1, "name": "John Doe", "email": "john@example.com", "role": "user" },
  "accessToken": "eyJhbGciOi...",
  "refreshToken": "eyJhbGciOi..."
}
```

#### Login
```bash
POST /auth/login
{
  "email": "john@example.com",
  "password": "secret123"
}

Response: (same shape as register)
```

#### Refresh
```bash
POST /auth/refresh
Header: Authorization: Bearer <refreshToken>

Response:
{
  "accessToken": "eyJhbGciOi...(new)",
  "refreshToken": "eyJhbGciOi...(new)"
}
```

---

## Token Lifecycle

```
          Register/Login
               │
               ▼
    ┌──────────────────────┐
    │ accessToken  (15 min) │
    │ refreshToken (7 days) │
    └──────────┬───────────┘
               │
    Use accessToken for all API calls
               │
               ▼
    ┌──────────────────────┐
    │ accessToken EXPIRES   │  ← After 15 minutes
    │ API returns 401       │
    └──────────┬───────────┘
               │
    POST /auth/refresh with refreshToken
               │
               ▼
    ┌──────────────────────┐
    │ NEW accessToken       │  ← Fresh 15 min
    │ NEW refreshToken      │  ← Fresh 7 days
    └──────────┬───────────┘
               │
    Continue using new accessToken
               │
               ▼
    ┌──────────────────────┐
    │ refreshToken EXPIRES  │  ← After 7 days
    │ Must login again      │
    └──────────────────────┘
```

---

## File Structure Summary

```
src/
├── common/
│   ├── decorators/
│   │   ├── current-user.decorator.ts   → Extract user from req
│   │   ├── public.decorator.ts         → Mark route as public
│   │   ├── roles.decorator.ts          → Mark route with required roles
│   │   └── index.ts
│   ├── guards/
│   │   ├── access-token.guard.ts       → Global JWT auth check
│   │   ├── refresh-token.guard.ts      → Refresh endpoint guard
│   │   ├── roles.guard.ts             → Global role-based check
│   │   └── index.ts
│   └── enums/
│       ├── user-role.enum.ts           → admin | user
│       └── order-status.enum.ts        → pending | confirmed | ...
├── modules/
│   ├── auth/
│   │   ├── strategies/
│   │   │   ├── access-token.strategy.ts  → Verify access JWT
│   │   │   └── refresh-token.strategy.ts → Verify refresh JWT
│   │   ├── dto/
│   │   │   ├── register.dto.ts           → Validate register input
│   │   │   └── login.dto.ts              → Validate login input
│   │   ├── auth.controller.ts            → HTTP endpoints
│   │   ├── auth.service.ts               → Business logic
│   │   └── auth.module.ts                → Wires everything
│   └── entities/
│       └── ...
```

---

## Security Decisions

| Decision | Why |
|---|---|
| **Dual token pattern** | Access token theft gives only 15 min window |
| **bcrypt for passwords** | Industry standard, includes salt, computationally expensive for attackers |
| **Global guards** | Secure-by-default — can't forget to protect a route |
| **@Public() opt-out** | Explicit — you must consciously make a route public |
| **Separate secrets** | Access and refresh tokens use different secrets — compromising one doesn't compromise the other |
| **Roles guard** | Runs AFTER auth guard — guaranteed to have user info |
| **Sanitize user output** | Never return password hash in API responses |
