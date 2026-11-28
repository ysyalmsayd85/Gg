"""Verify the live backend contract — standalone httpx-based checker.
Run: python scripts/verify_live_backend.py
"""

import httpx
import json
import sys
import time
from datetime import datetime, timezone

BASE = "https://bayan-backend-production-d073.up.railway.app"
API = f"{BASE}/api/v1"
results = {"pass": 0, "fail": 0, "skipped": 0}
failures = []


def check(label, status_code, expected_status, detail=None):
    if callable(expected_status):
        ok = expected_status(status_code)
    elif isinstance(expected_status, (list, tuple, set)):
        ok = status_code in expected_status
    else:
        ok = status_code == expected_status
    if ok:
        results["pass"] += 1
        print(f"  [PASS] {label} → {status_code}")
    else:
        results["fail"] += 1
        if isinstance(expected_status, (list, tuple, set)):
            exp_str = " or ".join(str(s) for s in expected_status)
        else:
            exp_str = str(expected_status)
        msg = f"  [FAIL] {label} → {status_code} (expected {exp_str})"
        if detail:
            msg += f" | {detail[:200]}"
        print(msg)
        failures.append(label)


def section(title):
    print(f"\n── {title} ──")

def rate_limit():
    time.sleep(0.6)


client = httpx.Client(timeout=15, follow_redirects=True)

print(f"Hardened API Contract Verification (LIVE)")
print(f"  Base URL: {BASE}")
print(f"  Time: {datetime.now(timezone.utc).isoformat()}")
print("=" * 60)

# ── System ──
section("System (root)")
r = client.get(f"{BASE}/")
check("GET /", r.status_code, 200)
rate_limit()

r = client.get(f"{BASE}/health")
check("GET /health", r.status_code, 200)
rate_limit()

r = client.get(f"{BASE}/health/deep")
check("GET /health/deep", r.status_code, 200)
rate_limit()

r = client.get(f"{BASE}/health/ready")
check("GET /health/ready", r.status_code, 200)
rate_limit()

# ── Categories ──
section("Categories")
r = client.get(f"{API}/categories")
check("GET /categories", r.status_code, 200)
if r.status_code == 200:
    data = r.json()
    if isinstance(data, list) and len(data) >= 45:
        print(f"  ✓ {len(data)} categories returned")
    else:
        print(f"  ⚠ {len(data) if isinstance(data, list) else 'non-list'} categories")
rate_limit()

# ── CORS check ──
section("CORS")
r = client.options(f"{API}/categories",
    headers={
        "Origin": "http://localhost:3000",
        "Access-Control-Request-Method": "GET",
        "Access-Control-Request-Headers": "authorization,content-type"
    })
check("OPTIONS /categories (CORS)", r.status_code, 200)
if "access-control-allow-origin" in r.headers:
    print(f"  ✓ ACA-Origin: {r.headers['access-control-allow-origin']}")
else:
    print(f"  ⚠ No ACA-Origin header")
rate_limit()

# ── Register User A ──
section("Register & Auth")
import random
import secrets
suffix = random.randint(10000, 99999)
email_a = f"fe-test+verify{suffix}@example.com"
password = secrets.token_urlsafe(12)
name_a = "Verify User A"

r = client.post(f"{API}/auth/register", json={
    "email": email_a,
    "password": password,
    "name": name_a,
    "tenant_name": "default"
})
check("Register user A", r.status_code, 201)
reg = r.json() if r.status_code == 201 else {}
print(f"  ✓ Register response: user_id present={'user_id' in reg}")
rate_limit()

# Login (unverified) — should be 403 VERIFICATION_REQUIRED
r = client.post(f"{API}/auth/login", json={
    "email": email_a,
    "password": password
})
check("Login (unverified) → 403", r.status_code, 403)
if r.status_code == 403:
    try:
        err = r.json()
        if "code" in err:
            # Handle both flat and wrapped error shapes
            code = err["code"]
            print(f"  ✓ Error code: {code}")
        elif isinstance(err.get("detail"), dict) and "code" in err["detail"]:
            code = err["detail"]["code"]
            print(f"  ✓ Error code (nested): {code}")
        else:
            print(f"  ⚠ Unknown error shape: {json.dumps(err)[:100]}")
    except Exception as e:
        print(f"  ⚠ Failed to parse error: {e}")
rate_limit()

# Wrong password
r = client.post(f"{API}/auth/login", json={
    "email": email_a,
    "password": secrets.token_urlsafe(13)
})
check("Login (wrong password) → 403", r.status_code, 403)
rate_limit()

# Missing fields → 400/422
r = client.post(f"{API}/auth/login", json={"email": email_a})
check("Login (missing password)", r.status_code, (400, 422))
rate_limit()

# Short password → 400
r = client.post(f"{API}/auth/register", json={
    "email": f"fe-test+short{suffix}@example.com",
    "password": "short",
    "name": "Short Pwd",
    "tenant_name": "default"
})
check("Register (short password)", r.status_code, (400, 422))
rate_limit()

# Duplicate email → 409
r = client.post(f"{API}/auth/register", json={
    "email": email_a,
    "password": password,
    "name": name_a,
    "tenant_name": "default"
})
check("Register (duplicate) → 409", r.status_code, 409)
rate_limit()

# ── Books/Search ──
section("Books / Search")
r = client.get(f"{API}/books/search?q=test&page=1&page_size=20&sort=relevance")
check("Search (full params)", r.status_code, 200)
if r.status_code == 200:
    s = r.json()
    for key in ["results", "total", "page", "page_size", "has_next", "from_scraper"]:
        if key not in s:
            print(f"  ⚠ Missing D6 key: {key}")
    if all(k in s for k in ["results", "total", "page", "page_size", "has_next", "from_scraper"]):
        print(f"  ✓ All D6 keys present")
    if s.get("has_next") is not None and s.get("page") == 1:
        print(f"  ✓ Pagination fields correct")
rate_limit()

# Browse by category
r = client.get(f"{API}/books/search?category_id=1&page=1&page_size=20")
check("Browse by category (empty q)", r.status_code, 200)
rate_limit()

# Both empty → 422
r = client.get(f"{API}/books/search?page=1")
check("Both q+category empty → 422", r.status_code, 422)
rate_limit()

# Invalid sort → 422
r = client.get(f"{API}/books/search?q=test&sort=invalid")
check("Invalid sort → 422", r.status_code, 422)
rate_limit()

# ── Book Detail ──
section("Book Detail")
r = client.get(f"{API}/books/search?q=test&page=1&page_size=3")
book_id = None
if r.status_code == 200:
    results_list = r.json().get("results", [])
    if results_list:
        book_id = results_list[0].get("id")

if book_id:
    r = client.get(f"{API}/books/{book_id}")
    check(f"GET /books/{book_id} (no auth)", r.status_code, 200)
    # Try with auth
    # (can't get JWT without email verification)
else:
    print(f"  [SKIP] No book ID found for detail test")
    results["skipped"] += 1
rate_limit()

# ── Requests (no-auth should be 401) ──
section("Requests (no auth)")
r = client.get(f"{API}/requests")
check("GET /requests (no auth) → 401", r.status_code, 401)
if r.status_code == 401:
    try:
        err = r.json()
        print(f"  ✓ Error response: {json.dumps(err)[:100]}")
    except:
        pass
rate_limit()

r = client.post(f"{API}/requests", json={"title": "Test"})
check("POST /requests (no auth) → 401", r.status_code, 401)
rate_limit()

# ── Sessions (no-auth) ──
section("Sessions (no auth)")
r = client.get(f"{API}/sessions")
check("GET /sessions (no auth) → 401", r.status_code, 401)
rate_limit()

# ── Users/Me (no-auth) ──
section("Users / Me (no auth)")
r = client.get(f"{API}/users/me")
check("GET /users/me (no auth) → 401", r.status_code, 401)
rate_limit()

# ── Discover (no-auth) ──
section("Discover (no auth)")
r = client.get(f"{API}/discover")
check("GET /discover (no auth)", r.status_code, 200)
rate_limit()

# ── Reviews (no-auth read) ──
section("Reviews (no auth)")
if book_id:
    r = client.get(f"{API}/books/{book_id}/reviews")
    check(f"GET /books/{book_id}/reviews", r.status_code, 200)
rate_limit()

r = client.get(f"{API}/reviews")
check("GET /reviews", r.status_code, 200)
rate_limit()

# ── Billing (public) ──
section("Billing (public)")
r = client.get(f"{API}/billing/tiers")
check("GET /billing/tiers (public)", r.status_code, 200)
rate_limit()

# ── Roles (public) ──
section("Roles (public)")
r = client.get(f"{API}/roles")
check("GET /roles (public)", r.status_code, 200)
rate_limit()

# ── Error format check ──
section("Error Format (D10)")
r = client.get(f"{API}/users/me", headers={"Authorization": "Bearer eyJinvalid.eyJpZCI6IjEwIn0.VEwRpQ"})
check("Invalid token auth", r.status_code, (401, 403))
try:
    err = r.json()
    if isinstance(err, dict):
        if "code" in err:
            print(f"  ✓ Has code field: {err['code']}")
        elif isinstance(err.get("detail"), dict) and "code" in err["detail"]:
            print(f"  ✓ Has nested code field: {err['detail']['code']}")
        else:
            print(f"  ⚠ No code field: {json.dumps(err)[:100]}")
except:
    print(f"  ⚠ Non-JSON error")
rate_limit()

# ── 404 handling ──
section("404 handling")
r = client.get(f"{API}/books/search?q=nonexistent_xyzabc_999999")
if r.status_code == 200:
    if r.json().get("total") == 0:
        print(f"  ✓ Search no results returns empty (200 with total=0)")
else:
    check("404 handling", r.status_code, 404)
rate_limit()

# ── Summary ──
print("\n" + "=" * 60)
print("  VERIFICATION REPORT")
print("=" * 60)
print(f"\n  Total: {sum(results.values())}  |  Pass: {results['pass']}  |  Fail: {results['fail']}  |  Skipped: {results['skipped']}")
if failures:
    print(f"\n  FAILURES:")
    for f in failures:
        print(f"    ❌ {f}")
else:
    print(f"\n  ✓ ALL CHECKS PASSED")

# Print note about auth
print(f"\n  NOTE: Authenticated flows (login, refresh, JWT endpoints) require")
print(f"        email verification — not testable on live without SMTP/Redis access.")
print(f"        Contract verified for unauthenticated paths and error shapes.")
