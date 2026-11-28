# E2E CHECKLIST — Bayan Frontend v3.0-final

> Run against the live backend at `NEXT_PUBLIC_API_BASE_URL`.
> All items must PASS before a release.

---

## Phase 2 — Session Stability

- [ ] Protected route loads with no logout under React Strict Mode
- [ ] Two tabs making simultaneous authenticated calls — both stay logged in
- [ ] Chat message sent during protected-page mount — no logout
- [ ] Access token expires → exactly ONE refresh, user stays logged in
- [ ] Only one `/auth/refresh` call site remains (grep-verified)
- [ ] Backend killed → error state shown, not redirect loop

## Phase 4 — Account Features

- [ ] Change password → forced re-login
- [ ] Forgot password → reset flow works
- [ ] Change email → verify new address → active
- [ ] 2FA setup → enable → logout → TOTP login → disable
- [ ] Avatar upload persists and displays
- [ ] Admin: seeded admin sees dashboard; normal user sees not-authorized; backend down shows error
- [ ] Profile name/bio edit persists
- [ ] Settings notification toggles load and persist
- [ ] Delete account → logged out + redirected
- [ ] Session revoke succeeds with rollback on failure

## Phase 5 — Multi-Conversation Chat

- [ ] Conversation list loads in sidebar
- [ ] Create new conversation
- [ ] Rename conversation
- [ ] Pin/unpin conversation
- [ ] Archive/unarchive conversation
- [ ] Delete conversation
- [ ] Messages scoped to active conversation
- [ ] SSE captures `conversation_id` from `done` event
- [ ] Stop streaming button works

## Phase 6 — Consistency Cleanup

- [ ] Markdown sanitization: `<script>`, `onerror`, `<iframe>`, `javascript:` URLs stripped
- [ ] Notification preferences persist across page reload
- [ ] Gamification UI hidden (flag OFF)

## Phase 7 — Content Supply Expansion

- [ ] License/provenance badges visible on book detail (flag ON)
- [ ] License chip visible on explore book cards (flag ON)
- [ ] Report dialog opens from reader footer
- [ ] Report submission flow completes
- [ ] Self-publishing page renders at `/publish` (flag ON)

---

## Final Verification

- [ ] `pnpm run lint` — 0 errors
- [ ] `pnpm run build` — 0 errors
- [ ] `npx vitest run` — 607+ tests passing
- [ ] All 16 routes render (static or dynamic)
