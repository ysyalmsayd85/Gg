#!/usr/bin/env bash
set -euo pipefail

BASE="https://bayan-backend-production-d073.up.railway.app"
API="$BASE/api/v1"
TS="$(date +%s)"
EMAIL="${1:-fe-test-e2e-${TS}@example.com}"
PASS="testpass123"
NAME="E2E Test User"
TENANT="tenant-${TS}"

PASS=0
FAIL=0

check() {
  local label="$1" status="$2"
  if [ "$status" = "ok" ]; then
    echo "  ✅ $label"
    PASS=$((PASS+1))
  else
    echo "  ❌ $label"
    FAIL=$((FAIL+1))
  fi
}

echo "╔══════════════════════════════════════════════╗"
echo "║        BAYAN E2E TEST (live backend)        ║"
echo "╚══════════════════════════════════════════════╝"
echo "Email: $EMAIL"

# ── 0. Health ──
echo "── 0. Health check ──"
HEALTH=$(curl -sf "$BASE/health/deep" 2>&1 || true)
if echo "$HEALTH" | grep -q '"status":"ok"'; then
  check "Health endpoint" ok
else
  check "Health endpoint" fail
fi

# ── 1. Categories ──
echo "── 1. Categories ──"
CATS=$(curl -sf "$API/categories" 2>&1 || true)
if echo "$CATS" | grep -q '"id":1'; then
  check "GET /categories returns categories" ok
else
  check "GET /categories returns categories" fail
fi

# ── 2. Search ──
echo "── 2. Search ──"
SEARCH=$(curl -sf "$API/books/search?category_id=1&page=1&page_size=3" 2>&1 || true)
if echo "$SEARCH" | grep -q '"results"'; then
  check "GET /books/search shape" ok
else
  check "GET /books/search shape" fail
fi

# ── 3. Register ──
echo "── 3. Register ──"
REG=$(curl -s -X POST "$API/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\",\"name\":\"$NAME\",\"tenant_name\":\"$TENANT\"}")
if echo "$REG" | grep -q '"tenant_id"'; then
  UID=$(echo "$REG" | python3 -c "import sys,json; print(json.load(sys.stdin)['user_id'])")
  TID=$(echo "$REG" | python3 -c "import sys,json; print(json.load(sys.stdin)['tenant_id'])")
  check "POST /auth/register (user_id=$UID)" ok
else
  check "POST /auth/register" fail; echo "  Response: $REG"
fi

# ── 4. Login (pre-verify) ──
echo "── 4. Login (pre-verify) ──"
LOGIN=$(curl -s -X POST "$API/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
if echo "$LOGIN" | grep -q "VERIFICATION_REQUIRED"; then
  check "POST /auth/login → VERIFICATION_REQUIRED" ok
else
  check "POST /auth/login → VERIFICATION_REQUIRED" fail; echo "  Response: $LOGIN"
fi

# ── 5. Verification ──
echo "── 5. Email verification ──"
# echo "  Resending verification code…"
# curl -s -X POST "$API/auth/resend-verification" \
#   -H "Content-Type: application/json" \
#   -d "{\"email\":\"$EMAIL\"}" > /dev/null
VERIFY_CODE="${VERIFY_CODE:-}"
if [ -z "$VERIFY_CODE" ]; then
  echo "  Verification code sent to $EMAIL"
  echo "  Set VERIFY_CODE=<code> to continue, or provide it below."
fi

if [ -n "$VERIFY_CODE" ]; then
  VERIFY=$(curl -s -X POST "$API/auth/verify-email" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$EMAIL\",\"code\":\"$VERIFY_CODE\"}")
  if echo "$VERIFY" | grep -q '"verified":true'; then
    check "POST /auth/verify-email ✅" ok
  else
    check "POST /auth/verify-email" fail; echo "  Response: $VERIFY"
  fi
fi

# ── 6. Login (post-verify) ──
echo "── 6. Login (post-verify) ──"
if [ -n "${VERIFY_CODE:-}" ]; then
  LOGIN2=$(curl -s -X POST "$API/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$EMAIL\",\"password\":\"$PASS\"}")
  if echo "$LOGIN2" | grep -q '"access_token"'; then
    TOKEN=$(echo "$LOGIN2" | python3 -c "import sys,json; print(json.load(sys.stdin)['access_token'])")
    REFRESH=$(echo "$LOGIN2" | python3 -c "import sys,json; print(json.load(sys.stdin)['refresh_token'])")
    check "POST /auth/login → access_token" ok
  else
    check "POST /auth/login" fail; echo "  Response: $LOGIN2"
  fi
fi

# ── 7. Get profile ──
echo "── 7. GET /users/me ──"
if [ -n "${TOKEN:-}" ]; then
  ME=$(curl -sf "$API/users/me" -H "Authorization: Bearer $TOKEN" 2>&1 || true)
  if echo "$ME" | grep -q '"email"'; then
    check "GET /users/me returns profile" ok
  else
    check "GET /users/me returns profile" fail; echo "  Response: $ME"
  fi
fi

# ── 8. Create request ──
echo "── 8. Create request ──"
if [ -n "${TOKEN:-}" ]; then
  REQ=$(curl -sf -X POST "$API/requests" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d '{"title":"البخلاء","author":"الجاحظ","notes":"طبعة دار المعارف"}' 2>&1 || true)
  if echo "$REQ" | grep -q '"request_id"'; then
    RID=$(echo "$REQ" | python3 -c "import sys,json; print(json.load(sys.stdin)['request_id'])")
    check "POST /requests → request_id=$RID" ok
  else
    check "POST /requests" fail; echo "  Response: $REQ"
  fi
fi

# ── 9. List requests ──
echo "── 9. GET /requests ──"
if [ -n "${TOKEN:-}" ]; then
  LIST=$(curl -sf "$API/requests" -H "Authorization: Bearer $TOKEN" 2>&1 || true)
  if echo "$LIST" | grep -q '"requests"'; then
    check "GET /requests returns {requests,total}" ok
  else
    check "GET /requests returns {requests,total}" fail; echo "  Response: $LIST"
  fi
fi

# ── 10. Delete request ──
echo "── 10. DELETE /requests ──"
if [ -n "${RID:-}" ]; then
  DEL=$(curl -s -o /dev/null -w "%{http_code}" -X DELETE "$API/requests/$RID" \
    -H "Authorization: Bearer $TOKEN")
  if [ "$DEL" = "200" ] || [ "$DEL" = "204" ]; then
    check "DELETE /requests/$RID → $DEL" ok
  else
    check "DELETE /requests/$RID → $DEL (expected 200/204)" fail
  fi
fi

# ── 11. Refresh rotation ──
echo "── 11. Token refresh rotation ──"
if [ -n "${REFRESH:-}" ]; then
  R1=$(curl -sf -X POST "$API/auth/refresh" \
    -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$REFRESH\"}" 2>&1 || true)
  if echo "$R1" | grep -q '"access_token"'; then
    NEW_RT=$(echo "$R1" | python3 -c "import sys,json; print(json.load(sys.stdin)['refresh_token'])")
    check "POST /auth/refresh → new tokens" ok

    # Reuse old refresh token → should be rejected
    R2=$(curl -s -X POST "$API/auth/refresh" \
      -H "Content-Type: application/json" \
      -d "{\"refresh_token\":\"$REFRESH\"}")
    if echo "$R2" | grep -q "TOKEN_EXPIRED\|UNAUTHENTICATED\|PERMISSION_DENIED"; then
      check "Old refresh token reuse rejected (D3 rotation)" ok
    else
      check "Old refresh token reuse rejected (D3 rotation)" fail; echo "  Response: $R2"
    fi
  else
    check "POST /auth/refresh" fail; echo "  Response: $R1"
  fi
fi

# ── 12. Logout ──
echo "── 12. Logout ──"
if [ -n "${NEW_RT:-}" ]; then
  LO=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$API/auth/logout" \
    -H "Content-Type: application/json" \
    -d "{\"refresh_token\":\"$NEW_RT\"}")
  if [ "$LO" = "200" ] || [ "$LO" = "204" ]; then
    check "POST /auth/logout → $LO" ok

    R3=$(curl -s -X POST "$API/auth/refresh" \
      -H "Content-Type: application/json" \
      -d "{\"refresh_token\":\"$NEW_RT\"}")
    if echo "$R3" | grep -q "TOKEN_EXPIRED\|UNAUTHENTICATED\|PERMISSION_DENIED"; then
      check "Refresh after logout rejected" ok
    else
      check "Refresh after logout rejected" fail; echo "  Response: $R3"
    fi
  else
    check "POST /auth/logout → $LO (expected 200/204)" fail
  fi
fi

# ── Summary ──
echo
echo "╔══════════════════════════════════════════════╗"
echo "║                 RESULTS                      ║"
echo "╠══════════════════════════════════════════════╣"
echo "║  PASS: $PASS   FAIL: $FAIL                    ║"
echo "╚══════════════════════════════════════════════╝"
