# Security Summary

> Generated: 2026-11-28T19:41:07+00:00 — target `http://localhost:3000` — scan: **baseline-passive**

Total alerts: **13**

| Severity | Count |
|---|---|
| Informational | 5 |
| Low | 6 |
| Medium | 2 |

## Findings

### CSP: script-src unsafe-eval (Medium)
- Affected: `http://localhost:3000`
- Confidence: 3 — classification: **potential**
- Evidence: `default-src 'self'; script-src 'self' 'nonce-NWNlMDA0NTctN2E2NS00YTY5LWFlOGUtMzExMTFkYTI4YmE0' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://telegram.org; style-src 'self' `
- Remediation: <p>Ensure that your web server, application server, load balancer, etc. is properly configured to set the Content-Security-Policy header.</p>

### CSP: style-src unsafe-inline (Medium)
- Affected: `http://localhost:3000`
- Confidence: 3 — classification: **potential**
- Evidence: `default-src 'self'; script-src 'self' 'nonce-NWNlMDA0NTctN2E2NS00YTY5LWFlOGUtMzExMTFkYTI4YmE0' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://telegram.org; style-src 'self' `
- Remediation: <p>Ensure that your web server, application server, load balancer, etc. is properly configured to set the Content-Security-Policy header.</p>

### Cross-Origin-Embedder-Policy Header Missing or Invalid (Low)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: ``
- Remediation: <p>Ensure that the application/web server sets the Cross-Origin-Embedder-Policy header appropriately, and that it sets the Cross-Origin-Embedder-Policy header to 'require-corp' for documents.</p><p>If possible, ensure that the end user uses a standards-compliant and modern web browser that supports the Cross-Origin-Embedder-Policy header (https://caniuse.com/mdn-http_headers_cross-origin-embedder-

### Cross-Origin-Opener-Policy Header Missing or Invalid (Low)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: ``
- Remediation: <p>Ensure that the application/web server sets the Cross-Origin-Opener-Policy header appropriately, and that it sets the Cross-Origin-Opener-Policy header to 'same-origin' for documents.</p><p>'same-origin-allow-popups' is considered as less secured and should be avoided.</p><p>If possible, ensure that the end user uses a standards-compliant and modern web browser that supports the Cross-Origin-Op

### Cross-Origin-Resource-Policy Header Missing or Invalid (Low)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: ``
- Remediation: <p>Ensure that the application/web server sets the Cross-Origin-Resource-Policy header appropriately, and that it sets the Cross-Origin-Resource-Policy header to 'same-origin' for all web pages.</p><p>'same-site' is considered as less secured and should be avoided.</p><p>If resources must be shared, set the header to 'cross-origin'.</p><p>If possible, ensure that the end user uses a standards-comp

### Dangerous JS Functions (Low)
- Affected: `http://localhost:3000/_next/static/chunks/0ow8_next_dist_compiled_react-server-dom-turbopack_1k2z0g7._.js`
- Confidence: 1 — classification: **potential**
- Evidence: `eval(`
- Remediation: <p>See the references for security advice on the use of these functions.</p>

### Server Leaks Information via "X-Powered-By" HTTP Response Header Field(s) (Low)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: `X-Powered-By: Next.js`
- Remediation: <p>Ensure that your web server, application server, load balancer, etc. is configured to suppress "X-Powered-By" headers.</p>

### Timestamp Disclosure - Unix (Low)
- Affected: `http://localhost:3000/_next/static/chunks/0ow8_next_dist_compiled_react-dom_1a5_b63._.js`
- Confidence: 1 — classification: **potential**
- Evidence: `2080374784`
- Remediation: <p>Manually confirm that the timestamp data is not sensitive, and that the data cannot be aggregated to disclose exploitable patterns.</p>

### Content-Type Header Missing (Informational)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: ``
- Remediation: <p>Ensure each page is setting the specific and appropriate content-type value for the content being delivered.</p>

### Information Disclosure - Suspicious Comments (Informational)
- Affected: `http://localhost:3000/_next/static/chunks/0ow8_next_dist_client_0rmq4dl._.js`
- Confidence: 2 — classification: **potential**
- Evidence: `// (where these errors can oc`
- Remediation: <p>Remove all comments that return information that may help an attacker and fix any underlying problems they refer to.</p>

### Non-Storable Content (Informational)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: `307`
- Remediation: <p>The content may be marked as storable by ensuring that the following conditions are satisfied:</p><p>The request method must be understood by the cache and defined as being cacheable ("GET", "HEAD", and "POST" are currently defined as cacheable)</p><p>The response status code must be understood by the cache (one of the 1XX, 2XX, 3XX, 4XX, or 5XX response classes are generally understood)</p><p>

### Storable and Cacheable Content (Informational)
- Affected: `http://localhost:3000/_next/static/media/83afe278b6a6bb3c-s.p.2bn3s6zvc0dyp.woff2`
- Confidence: 2 — classification: **potential**
- Evidence: `max-age=31536000`
- Remediation: <p>Validate that the response does not contain sensitive, personal or user-specific information. If it does, consider the use of the following HTTP response headers, to limit, or prevent the content being stored and retrieved from the cache by another user:</p><p>Cache-Control: no-cache, no-store, must-revalidate, private</p><p>Pragma: no-cache</p><p>Expires: 0</p><p>This configuration directs bot

### Storable but Non-Cacheable Content (Informational)
- Affected: `http://localhost:3000`
- Confidence: 2 — classification: **potential**
- Evidence: `no-cache`
- Remediation: 

