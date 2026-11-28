# Failures

> Generated: 2026-11-28T19:43:32+00:00

## [security] CSP: script-src unsafe-eval
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Medium
- Affected: http://localhost:3000
- Evidence: default-src 'self'; script-src 'self' 'nonce-NWNlMDA0NTctN2E2NS00YTY5LWFlOGUtMzExMTFkYTI4YmE0' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://telegram.org; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://covers.openlibrary.org https://*.us.archive.org https://archive.org https://annas-archive.org https://*.r2.cloudflarestorage.com; connect-src 'self' https://api.telegram.org http://localhost:8000 ws://localhost:8000 ws://localhost:3000 ws://127.0.0.1:3000; frame-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
- Reproduction: n/a
- Recommended fix: <p>Ensure that your web server, application server, load balancer, etc. is properly configured to set the Content-Security-Policy header.</p>

## [security] CSP: style-src unsafe-inline
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Medium
- Affected: http://localhost:3000
- Evidence: default-src 'self'; script-src 'self' 'nonce-NWNlMDA0NTctN2E2NS00YTY5LWFlOGUtMzExMTFkYTI4YmE0' 'unsafe-eval' https://accounts.google.com https://apis.google.com https://telegram.org; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: blob: https://covers.openlibrary.org https://*.us.archive.org https://archive.org https://annas-archive.org https://*.r2.cloudflarestorage.com; connect-src 'self' https://api.telegram.org http://localhost:8000 ws://localhost:8000 ws://localhost:3000 ws://127.0.0.1:3000; frame-src 'self' https://accounts.google.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; upgrade-insecure-requests
- Reproduction: n/a
- Recommended fix: <p>Ensure that your web server, application server, load balancer, etc. is properly configured to set the Content-Security-Policy header.</p>

## [security] Cross-Origin-Embedder-Policy Header Missing or Invalid
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000
- Evidence: 
- Reproduction: n/a
- Recommended fix: <p>Ensure that the application/web server sets the Cross-Origin-Embedder-Policy header appropriately, and that it sets the Cross-Origin-Embedder-Policy header to 'require-corp' for documents.</p><p>If possible, ensure that the end user uses a standards-compliant and modern web browser that supports the Cross-Origin-Embedder-Policy header (https://caniuse.com/mdn-http_headers_cross-origin-embedder-policy).</p>

## [security] Cross-Origin-Opener-Policy Header Missing or Invalid
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000
- Evidence: 
- Reproduction: n/a
- Recommended fix: <p>Ensure that the application/web server sets the Cross-Origin-Opener-Policy header appropriately, and that it sets the Cross-Origin-Opener-Policy header to 'same-origin' for documents.</p><p>'same-origin-allow-popups' is considered as less secured and should be avoided.</p><p>If possible, ensure that the end user uses a standards-compliant and modern web browser that supports the Cross-Origin-Opener-Policy header (https://caniuse.com/mdn-http_headers_cross-origin-opener-policy).</p>

## [security] Cross-Origin-Resource-Policy Header Missing or Invalid
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000
- Evidence: 
- Reproduction: n/a
- Recommended fix: <p>Ensure that the application/web server sets the Cross-Origin-Resource-Policy header appropriately, and that it sets the Cross-Origin-Resource-Policy header to 'same-origin' for all web pages.</p><p>'same-site' is considered as less secured and should be avoided.</p><p>If resources must be shared, set the header to 'cross-origin'.</p><p>If possible, ensure that the end user uses a standards-compliant and modern web browser that supports the Cross-Origin-Resource-Policy header (https://caniuse.com/mdn-http_headers_cross-origin-resource-policy).</p>

## [security] Dangerous JS Functions
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000/_next/static/chunks/0ow8_next_dist_compiled_react-server-dom-turbopack_1k2z0g7._.js
- Evidence: eval(
- Reproduction: n/a
- Recommended fix: <p>See the references for security advice on the use of these functions.</p>

## [security] Server Leaks Information via "X-Powered-By" HTTP Response Header Field(s)
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000
- Evidence: X-Powered-By: Next.js
- Reproduction: n/a
- Recommended fix: <p>Ensure that your web server, application server, load balancer, etc. is configured to suppress "X-Powered-By" headers.</p>

## [security] Timestamp Disclosure - Unix
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Low
- Affected: http://localhost:3000/_next/static/chunks/0ow8_next_dist_compiled_react-dom_1a5_b63._.js
- Evidence: 2080374784
- Reproduction: n/a
- Recommended fix: <p>Manually confirm that the timestamp data is not sensitive, and that the data cannot be aggregated to disclose exploitable patterns.</p>

## [security] Content-Type Header Missing
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Informational
- Affected: http://localhost:3000
- Evidence: 
- Reproduction: n/a
- Recommended fix: <p>Ensure each page is setting the specific and appropriate content-type value for the content being delivered.</p>

## [security] Information Disclosure - Suspicious Comments
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Informational
- Affected: http://localhost:3000/_next/static/chunks/0ow8_next_dist_client_0rmq4dl._.js
- Evidence: // (where these errors can oc
- Reproduction: n/a
- Recommended fix: <p>Remove all comments that return information that may help an attacker and fix any underlying problems they refer to.</p>

## [security] Non-Storable Content
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Informational
- Affected: http://localhost:3000
- Evidence: 307
- Reproduction: n/a
- Recommended fix: <p>The content may be marked as storable by ensuring that the following conditions are satisfied:</p><p>The request method must be understood by the cache and defined as being cacheable ("GET", "HEAD", and "POST" are currently defined as cacheable)</p><p>The response status code must be understood by the cache (one of the 1XX, 2XX, 3XX, 4XX, or 5XX response classes are generally understood)</p><p>The "no-store" cache directive must not appear in the request or response header fields</p><p>For caching by "shared" caches such as "proxy" caches, the "private" response directive must not appear in the response</p><p>For caching by "shared" caches such as "proxy" caches, the "Authorization" header field must not appear in the request, unless the response explicitly allows it (using one of the "must-revalidate", "public", or "s-maxage" Cache-Control response directives)</p><p>In addition to the conditions above, at least one of the following conditions must also be satisfied by the response:</p><p>It must contain an "Expires" header field</p><p>It must contain a "max-age" response directive</p><p>For "shared" caches such as "proxy" caches, it must contain a "s-maxage" response directive</p><p>It must contain a "Cache Control Extension" that allows it to be cached</p><p>It must have a status code that is defined as cacheable by default (200, 203, 204, 206, 300, 301, 404, 405, 410, 414, 501).</p>

## [security] Storable and Cacheable Content
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Informational
- Affected: http://localhost:3000/_next/static/media/83afe278b6a6bb3c-s.p.2bn3s6zvc0dyp.woff2
- Evidence: max-age=31536000
- Reproduction: n/a
- Recommended fix: <p>Validate that the response does not contain sensitive, personal or user-specific information. If it does, consider the use of the following HTTP response headers, to limit, or prevent the content being stored and retrieved from the cache by another user:</p><p>Cache-Control: no-cache, no-store, must-revalidate, private</p><p>Pragma: no-cache</p><p>Expires: 0</p><p>This configuration directs both HTTP 1.0 and HTTP 1.1 compliant caching servers to not store the response, and to not retrieve the response (without validation) from the cache, in response to a similar request.</p>

## [security] Storable but Non-Cacheable Content
- Timestamp: 2026-11-28T19:42:51+00:00
- Status: fail
- Severity: Informational
- Affected: http://localhost:3000
- Evidence: no-cache
- Reproduction: n/a
- Recommended fix: 

