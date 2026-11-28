import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Normal / gradual load. VUs are controlled by K6_STAGE_VUS (comma list) and
// K6_STAGE_DURATION so the orchestrator can keep load within capacity.
// NOTE: do not use K6_VUS — k6 reserves that env var for its own option parser.
const errorRate = new Rate('errors');
const throttled = new Rate('throttled');
const BASE = __ENV.BASE_URL || 'http://localhost:8000';
// Default to public (unauthenticated) endpoints so 401s from auth-gated routes
// do not masquerade as server failures. Override with K6_PATHS if needed.
const PATHS = (__ENV.K6_PATHS || '/health/ready,/api/v1/categories,/api/v1/authors,/api/v1/discover').split(',');
const VUS = (__ENV.K6_STAGE_VUS || '1,5,10').split(',').map(Number);
const DUR = __ENV.K6_STAGE_DURATION || '20s';

// Treat 4xx as expected client responses (e.g. 401 for auth-gated routes and
// 429 for rate limiting). http_req_failed then reflects only 5xx / network
// failures, while 429s are tracked separately via the `throttled` metric.
http.setResponseCallback(
  http.expectedStatuses({ min: 200, max: 399 }, { min: 400, max: 499 }),
);

export const options = {
  stages: VUS.map((v) => ({ duration: DUR, target: v })),
  thresholds: {
    http_req_failed: ['rate<0.05'],
    http_req_duration: ['p(95)<1500'],
  },
};

export default function () {
  for (const p of PATHS) {
    const res = http.get(`${BASE}${p}`, { tags: { path: p } });
    const ok = check(res, { 'status < 500': (r) => r.status < 500 });
    errorRate.add(!ok);
    throttled.add(res.status === 429);
  }
  sleep(1);
}
