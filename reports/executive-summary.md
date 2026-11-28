# Executive Summary

> Generated: 2026-11-28T19:43:32+00:00

## Audit status by agent

| Agent | Status | Summary |
|---|---|---|
| discovery | **pass** | Discovered 19 frontend routes and 194 backend endpoints. |
| infrastructure | **pass** | Docker reachable; 6/8 services up; disk 74.2% used. |
| browser_qa | **pass** | Tested 17 pages: 17 pass, 0 fail, 37 hydration warnings. |
| api_testing | **pass** | Exercised 81/194 endpoints (writes skipped unless enabled). |
| security | **pass** | ZAP baseline-passive scan complete: 13 alerts ({'Medium': 2, 'Low': 6, 'Informational': 5}). |
| performance | **pass** | Load test: 276 reqs, 6.850567722240155 rps, p95 10.91343675 ms, 5xx/network error rate 0, 429 throttle rate 0.532608695652174. Heavy suite gated. |
| memory_profiling | **pass** | System RAM 51.1% used, load [2.93, 2.47, 2.42]. Backend running; py-spy available. |

## Coverage

- Frontend routes discovered: 19
- Backend endpoints discovered: 194
- Pages tested (browser): 17 (pass 17, fail 0)
- API endpoints exercised: 81 / 194

## Highlights

- Security: 13 ZAP alerts ({'Medium': 2, 'Low': 6, 'Informational': 5}).
- Performance: p95 10.91343675 ms, 6.850567722240155 rps, error rate 0.
- Resources: RAM 51.1% used, load [2.93, 2.47, 2.42].

> Only executed checks are reported as results. Blocked/skipped items are explicitly marked; nothing is fabricated.
