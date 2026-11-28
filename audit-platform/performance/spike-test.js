import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate } from 'k6/metrics';

// Spike test. MUST NOT be run without ALLOW_HEAVY_LOAD=1.
const errorRate = new Rate('errors');
const BASE = __ENV.BASE_URL || 'http://localhost:8000';
const PEAK = Number(__ENV.K6_MAX_VUS || 25);
const PATHS = (__ENV.K6_PATHS || '/health/ready,/api/v1/books').split(',');

export const options = {
  stages: [
    { duration: '10s', target: 1 },
    { duration: '10s', target: PEAK },
    { duration: '20s', target: PEAK },
    { duration: '10s', target: 1 },
    { duration: '10s', target: 0 },
  ],
};

export default function () {
  for (const p of PATHS) {
    const res = http.get(`${BASE}${p}`);
    errorRate.add(!check(res, { 'status < 500': (r) => r.status < 500 }));
  }
  sleep(0.5);
}
