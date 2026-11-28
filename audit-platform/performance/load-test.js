import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Normal / gradual load. VUs are controlled by K6_VUS (comma list) and
// K6_STAGE_DURATION so the orchestrator can keep load within capacity.
const errorRate = new Rate('errors');
const BASE = __ENV.BASE_URL || 'http://localhost:8000';
const PATHS = (__ENV.K6_PATHS || '/health/ready,/api/v1/books,/api/v1/categories').split(',');
const VUS = (__ENV.K6_VUS || '1,5,10').split(',').map(Number);
const DUR = __ENV.K6_STAGE_DURATION || '20s';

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
  }
  sleep(1);
}
