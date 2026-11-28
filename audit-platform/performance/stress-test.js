import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Stress test. MUST NOT be run without ALLOW_HEAVY_LOAD=1.
const errorRate = new Rate('errors');
const BASE = __ENV.BASE_URL || 'http://localhost:8000';
const MAX = Number(__ENV.K6_MAX_VUS || 25);
const PATHS = (__ENV.K6_PATHS || '/health/ready,/api/v1/books').split(',');

export const options = {
  stages: [
    { duration: '30s', target: Math.max(1, Math.round(MAX * 0.2)) },
    { duration: '30s', target: Math.max(1, Math.round(MAX * 0.5)) },
    { duration: '30s', target: MAX },
    { duration: '20s', target: MAX },
    { duration: '20s', target: 0 },
  ],
  thresholds: { http_req_failed: ['rate<0.10'] },
};

export default function () {
  for (const p of PATHS) {
    const res = http.get(`${BASE}${p}`);
    errorRate.add(!check(res, { 'status < 500': (r) => r.status < 500 }));
  }
  sleep(0.5);
}
