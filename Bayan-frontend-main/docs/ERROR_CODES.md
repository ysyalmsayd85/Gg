# Error Codes

Every API error response returns `{"detail": {"detail": "<message>", "code": "<code>"}}`.

## Auth

| HTTP | Code | Meaning |
|------|------|---------|
| 401 | `UNAUTHENTICATED` | Missing or invalid credentials |
| 401 | `TOKEN_EXPIRED` | Access/refresh token has expired |
| 401 | `TOKEN_INVALID` | Token is malformed, wrong signature, or reuse detected |
| 409 | `IDENTITY_CONFLICT` | Identity already linked to another account |
| 409 | `CONFLICT` | Uniqueness violation (e.g. duplicate email, duplicate tenant slug) |
| 409 | `VERIFICATION_REQUIRED` | Email not yet verified |
| 409 | `ACCOUNT_PENDING_DELETION` | Account is in 30‑day grace period |

## Domain

| HTTP | Code | Meaning |
|------|------|---------|
| 400 | `INVALID_INPUT` | Request body failed validation (e.g. missing book_id) |
| 403 | `FORBIDDEN` | Caller lacks permission for this operation |
| 404 | `NOT_FOUND` | Resource does not exist |
| 422 | — | Request body is structurally invalid (Pydantic validation) |

## Infrastructure

| HTTP | Code | Meaning |
|------|------|---------|
| 429 | `RATE_LIMITED` | Too many requests |
| 503 | `UNAVAILABLE` | Upstream service or database unreachable |
| 500 | `INTERNAL` | Unexpected internal failure |
| 507 | `STORAGE_UNAVAILABLE` | Disk full, read‑only FS |
| 500 | `STORAGE_ERROR` | Generic file‑system error |
| 502 | `EXTERNAL_ERROR` | Upstream API returned unexpected error |
| 400 | `INVALID_ARGUMENT` | Structurally invalid argument (e.g. empty MD5) |
| 422 | `PARSE_ERROR` | Upstream HTML/JSON could not be parsed |
| 413 | `FILE_TOO_LARGE` | Downloaded file exceeds size guard |

## SaaS Quota

| HTTP | Code | Meaning |
|------|------|---------|
| 429 | `QUOTA_EXCEEDED` | Tenant has exceeded their tier resource limit |

## Email Verification

| HTTP | Code | Meaning |
|------|------|---------|
| 409 | `EMAIL_ALREADY_EXISTS` | Email already registered |
| 409 | `EMAIL_ALREADY_VERIFIED` | Email already verified |
| 400 | `VERIFICATION_CODE_INVALID` | Wrong or expired verification code |
