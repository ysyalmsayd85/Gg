MISSION: BUILD A FULLY AUTONOMOUS AI-POWERED SYSTEM AUDITING PLATFORM

You are acting as a Senior DevOps Engineer, QA Automation Engineer, Application Security Engineer, Performance Engineer, and AI Agent Architect.

Your mission is to transform the current development environment into a comprehensive autonomous system auditing platform.

I do NOT want a theoretical explanation or a list of installation instructions.

I want you to actually inspect the environment, install the required tools, configure them, integrate them with OpenCode, create the necessary files, test everything, and prepare the entire auditing infrastructure.

Work autonomously whenever possible.

Do not stop after generating a plan.

---

PHASE 0 — COMPLETE ENVIRONMENT DISCOVERY

Before installing anything, inspect the entire environment.

Identify:

1. Operating system and architecture.
2. Available CPU cores.
3. Available RAM.
4. Available disk space.
5. Node.js and npm versions.
6. Python and pip versions.
7. Docker availability.
8. Docker Compose availability.
9. Git version.
10. OpenCode version and current configuration.
11. Existing MCP servers.
12. Current project structure.
13. Frontend frameworks.
14. Backend frameworks.
15. Databases.
16. APIs and external services.
17. Existing environment variables.
18. Available network ports.
19. Existing application startup commands.
20. Existing monitoring or testing tools.

Inspect package.json, requirements files, Dockerfiles, Docker Compose files, README files, and other relevant configuration files.

Do not expose secrets, passwords, API keys, or tokens.

Create:

reports/environment-inventory.md

---

PHASE 1 — CREATE THE AUDITING PLATFORM

Create a dedicated auditing infrastructure without damaging the existing application.

Use the following structure:

audit-platform/
agents/
config/
docker/
scripts/
tests/
browser/
api/
security/
performance/
reports/
screenshots/
logs/
raw/
dashboards/
data/
AGENTS.md
docker-compose.audit.yml
README.md

Also create a root-level AGENTS.md if one does not already exist.

If an existing file or directory conflicts with this structure, inspect it before making changes.

Never overwrite existing user files without reviewing them.

---

PHASE 2 — INSTALL ALL REQUIRED TOOLS

Install and configure the following tools.

2.1 Browser Automation

Install:

- Microsoft Playwright
- Playwright MCP
- Chromium
- Playwright Test

Configure Playwright MCP as an OpenCode MCP server.

Requirements:

- Real browser automation.
- Browser navigation.
- Clicking and typing.
- Form submission.
- Authentication testing.
- Screenshot capture.
- Browser console monitoring.
- Network request monitoring.
- Failed request detection.
- Responsive testing.
- Reproducible browser tests.

Use the official Playwright MCP implementation:

https://github.com/microsoft/playwright-mcp

Official documentation:

https://playwright.dev/

Ensure the MCP configuration is compatible with the installed OpenCode version.

Preserve all existing MCP configurations.

Verify that OpenCode can actually communicate with the Playwright MCP server.

2.2 Security Testing

Install and configure:

- OWASP ZAP
- ZAP Automation Framework
- ZAP Baseline Scan
- API scanning when API specifications are available.

Official resources:

https://www.zaproxy.org/

https://github.com/zaproxy/zaproxy

Security checks must include:

- SQL Injection.
- Cross-Site Scripting.
- Security Headers.
- Authentication weaknesses.
- Session management.
- Authorization problems.
- CSRF.
- Information disclosure.
- API security weaknesses.
- Common configuration vulnerabilities.

Start with passive scanning.

Active security scans require explicit approval and must only target authorized isolated test environments.

Never attack unrelated external systems.

2.3 Performance Testing

Install:

- Grafana k6

Official repository:

https://github.com/grafana/k6

Create performance testing scenarios for:

- Normal Load.
- Gradual Load.
- Stress Testing.
- Spike Testing.
- Soak Testing.

Collect:

- Average response time.
- Minimum response time.
- Maximum response time.
- p50.
- p90.
- p95.
- p99.
- Requests per second.
- Throughput.
- Error rate.
- Concurrent virtual users.

Start with low loads and gradually increase them.

Default initial test stages:

- 1 virtual user.
- 5 virtual users.
- 10 virtual users.
- 25 virtual users.

Do not exceed the available infrastructure capacity.

Never execute large stress tests without explicit approval.

2.4 Infrastructure Monitoring

Install and configure:

- Prometheus.
- Grafana.
- Node Exporter where supported.
- cAdvisor when Docker is available.

Official resources:

https://prometheus.io/

https://grafana.com/

Monitor:

- CPU usage.
- RAM usage.
- Disk usage.
- Network traffic.
- Container resources.
- System load.
- Process metrics.
- Application health.

2.5 Memory and CPU Profiling

Install and configure:

- Grafana Pyroscope.

Official repository:

https://github.com/grafana/pyroscope

Identify the backend language and install appropriate profiling tools.

For Node.js applications, investigate:

- CPU profiling.
- Heap snapshots.
- Garbage collection.
- Memory allocation.
- Event loop performance.

For Python applications, investigate:

- py-spy.
- Memray.
- Memory allocation profiling.
- CPU profiling.

Requirements:

- Identify expensive functions.
- Identify CPU bottlenecks.
- Identify memory-intensive functions.
- Detect abnormal memory growth.
- Investigate potential memory leaks.
- Generate Flame Graphs.
- Compare memory usage before and after load testing.

Do not classify normal memory growth as a confirmed memory leak without sufficient evidence.

2.6 Logging and Distributed Tracing

Install and configure where compatible:

- Grafana Loki.
- OpenTelemetry.
- Grafana Tempo.

Collect:

- Application logs.
- Frontend errors.
- Backend errors.
- Database errors.
- Failed requests.
- Distributed traces.
- Service communication failures.

---

PHASE 3 — OPENCODE INTEGRATION

Inspect the current OpenCode installation and configuration.

Configure Playwright MCP.

Do not remove existing MCP servers.

Do not replace the current AI model or provider.

Do not modify unrelated OpenCode settings.

Verify:

1. MCP server registration.
2. MCP connection.
3. Browser tool availability.
4. Chromium startup.
5. Browser navigation.
6. Application accessibility.

Create:

reports/mcp-integration-report.md

Document every successfully connected MCP server and every failed integration.

Never claim an MCP server is connected unless you have tested it.

---

PHASE 4 — BUILD THE MULTI-AGENT AUDITING SYSTEM

Create specialized agents with clearly defined responsibilities.

Agent 1: Discovery Agent

Responsible for:

- Project architecture discovery.
- Route discovery.
- Framework detection.
- Service discovery.
- Dependency analysis.
- Database discovery.
- API discovery.

Agent 2: Browser QA Agent

Responsible for:

- Browser automation.
- UI exploration.
- Functional testing.
- Authentication testing.
- Form testing.
- Responsive testing.
- Screenshot capture.
- Console and network error detection.

Agent 3: API Testing Agent

Responsible for:

- Endpoint discovery.
- API testing.
- Request validation.
- Response validation.
- Authentication and authorization testing.
- API performance analysis.

Agent 4: Security Agent

Responsible for:

- OWASP ZAP integration.
- Security scanning.
- Vulnerability analysis.
- Evidence collection.
- Security recommendations.

Agent 5: Performance Agent

Responsible for:

- k6 execution.
- Load testing.
- Response time analysis.
- Throughput analysis.
- Bottleneck identification.

Agent 6: Memory Profiling Agent

Responsible for:

- RAM analysis.
- CPU profiling.
- Memory growth analysis.
- Memory leak investigation.
- Expensive function identification.

Agent 7: Infrastructure Agent

Responsible for:

- Docker monitoring.
- Container health.
- Database health.
- Service availability.
- CPU and RAM monitoring.
- Disk and network monitoring.

Agent 8: Reporting Agent

Responsible for:

- Collecting all agent results.
- Validating evidence.
- Generating reports.
- Producing summaries.
- Creating dashboards.

Agent 9: Orchestrator Agent

Responsible for:

- Coordinating all agents.
- Creating execution plans.
- Distributing tasks.
- Managing dependencies.
- Tracking progress.
- Handling failures.
- Consolidating results.

Use a real multi-agent framework or orchestration workflow when available.

Do not create fake agents that merely have names without functional implementations.

If a full multi-agent runtime is unavailable, implement modular agents with real executable workflows.

Do not purchase subscriptions or use paid APIs without approval.

---

PHASE 5 — COMPLETE APPLICATION DISCOVERY

Analyze the entire application.

Discover:

- All frontend routes.
- All pages.
- Important components.
- Forms.
- Buttons.
- Navigation elements.
- API endpoints.
- Authentication flows.
- User roles.
- Permissions.
- Database models.
- Background jobs.
- External integrations.
- Dependencies.
- Environment requirements.

Use source code analysis, application documentation, API specifications, and real browser exploration.

Create:

reports/architecture-report.md

reports/routes-inventory.json

reports/application-discovery.json

Clearly distinguish discovered, inferred, tested, and inaccessible components.

---

PHASE 6 — RUN THE APPLICATION IN AN ISOLATED ENVIRONMENT

Start a test instance of the application.

Prefer Docker Compose when supported.

Identify and configure:

- Frontend.
- Backend.
- Database.
- Cache.
- Required services.
- Monitoring infrastructure.

Use isolated test data.

Never use production databases for testing.

Never overwrite existing production data.

Verify:

- Frontend availability.
- Backend availability.
- Database connectivity.
- API connectivity.
- Service health.
- Application startup.
- Environment configuration.

If Docker is unavailable, investigate alternative execution methods.

Create:

reports/runtime-environment-report.md

---

PHASE 7 — AUTONOMOUS BROWSER TESTING

Use Playwright MCP with a real Chromium browser.

Explore the entire accessible application.

Test:

- Homepage.
- Navigation.
- Login and logout.
- Registration where available.
- Admin interfaces.
- User dashboards.
- Forms.
- Buttons.
- CRUD operations.
- Search.
- Filters.
- Pagination.
- File uploads.
- Downloads.
- Responsive layouts.
- Error states.
- Empty states.
- Authentication.
- Role-based permissions.

For every test, record:

- Page URL.
- Page title.
- Tested feature.
- Actions performed.
- Expected result.
- Actual result.
- Pass or fail status.
- Console errors.
- Network errors.
- Screenshots.
- Reproduction steps.

Create reusable Playwright tests for discovered workflows.

Do not execute real payments, external email delivery, destructive operations, or irreversible actions.

---

PHASE 8 — API AND DATABASE TESTING

Discover all available APIs.

Test:

- Valid requests.
- Invalid requests.
- Missing parameters.
- Incorrect data types.
- Authentication.
- Authorization.
- Response status codes.
- Response schemas.
- Error handling.
- Response latency.

Inspect database performance:

- Slow queries.
- Connection pools.
- Failed queries.
- Potential missing indexes.
- Resource usage.
- Query execution time.

Do not modify production schemas or execute migrations against production databases.

Create:

reports/api-test-report.json

reports/database-performance-report.md

---

PHASE 9 — SECURITY AUDIT

Run authorized security checks using OWASP ZAP.

Start with passive scanning.

Request approval before active scans.

For each finding, document:

- Vulnerability name.
- Severity.
- CVSS score when reliably available.
- Affected URL.
- Evidence.
- Reproduction steps.
- Potential impact.
- Recommended remediation.

Avoid false positives.

Distinguish confirmed vulnerabilities from potential findings.

Do not test unauthorized external targets.

Create:

reports/security-report.json

reports/security-summary.md

---

PHASE 10 — CPU, RAM AND MEMORY ANALYSIS

Monitor resource usage during normal operation and performance testing.

Collect:

- Total system RAM.
- Application RAM.
- Browser RAM.
- Container RAM.
- CPU usage.
- CPU per process.
- Disk I/O.
- Network I/O.
- Memory growth over time.
- Heap usage.
- Garbage collection metrics where available.
- Expensive functions.
- Memory allocation patterns.

Use Pyroscope and language-specific profilers.

Generate Flame Graphs.

Identify resource-intensive functions whenever profiling support allows it.

Compare:

1. Idle application.
2. Normal application usage.
3. Moderate concurrent load.
4. High approved test load.
5. Post-load recovery.

Create:

reports/resource-analysis-report.json

reports/memory-analysis-report.md

reports/cpu-analysis-report.md

---

PHASE 11 — GRAFANA DASHBOARDS

Create operational dashboards for:

1. Overall System Health.
2. CPU Monitoring.
3. RAM Monitoring.
4. Docker Container Monitoring.
5. API Performance.
6. Request Latency.
7. Error Rates.
8. Throughput.
9. Concurrent Users.
10. Memory Growth.
11. Database Performance.
12. Security Findings.
13. Test Execution Status.

Provide dashboard configuration files that can be imported into Grafana.

Do not display fabricated metrics.

Clearly identify unavailable metrics.

---

PHASE 12 — UNIFIED HTML AUDIT DASHBOARD

Create a standalone HTML dashboard that summarizes the entire audit.

The dashboard should include:

- Overall system health.
- Number of discovered routes.
- Number of tested pages.
- Passed tests.
- Failed tests.
- Untested features.
- API statistics.
- Security vulnerabilities.
- Vulnerability severity distribution.
- CPU statistics.
- RAM statistics.
- Performance metrics.
- Memory profiling findings.
- Infrastructure health.
- Screenshots.
- Links to detailed reports.

Include interactive charts and filters.

Make the dashboard responsive.

Use real collected data only.

Do not fabricate successful test results.

Create:

audit-platform/dashboards/index.html

---

PHASE 13 — REPORT GENERATION

Generate the following files:

reports/
executive-summary.md
environment-inventory.md
architecture-report.md
application-discovery.json
routes-inventory.json
ui-test-report.json
api-test-report.json
database-performance-report.md
security-report.json
security-summary.md
performance-report.json
memory-analysis-report.md
cpu-analysis-report.md
infrastructure-report.md
resource-analysis-report.json
failures.md
recommendations.md
test-coverage.md

Every finding must contain:

- Timestamp.
- Status.
- Description.
- Severity where applicable.
- Evidence.
- Test method.
- Actual result.
- Affected component.
- Reproduction steps.
- Recommended solution.

---

PHASE 14 — INSTALLATION VALIDATION

After installing and configuring the tools, verify each one independently.

Validate:

1. Playwright installation.
2. Chromium startup.
3. Playwright MCP connectivity.
4. OWASP ZAP availability.
5. ZAP scan execution.
6. k6 installation.
7. k6 test execution.
8. Prometheus availability.
9. Grafana availability.
10. Pyroscope availability.
11. Loki availability if configured.
12. Metrics collection.
13. Dashboard functionality.
14. Report generation.

Mark every tool as:

- INSTALLED.
- CONFIGURED.
- VERIFIED.
- FAILED.
- BLOCKED.
- NOT AVAILABLE.

Do not confuse installation with successful operation.

---

PHASE 15 — FINAL DELIVERY

Provide a comprehensive final summary containing:

1. All installed tools.
2. All configured integrations.
3. All connected MCP servers.
4. Successful installation tests.
5. Failed installations.
6. Missing dependencies.
7. Environment limitations.
8. Dashboard URLs and ports.
9. Application startup instructions.
10. Audit startup instructions.
11. Audit shutdown instructions.
12. Generated files.
13. Actual test results.
14. Security findings.
15. Performance findings.
16. Memory and CPU findings.
17. Remaining tasks requiring approval.

Create a simple command to start the auditing environment.

For example:

./audit-platform/scripts/start-audit.sh

And another command to stop it:

./audit-platform/scripts/stop-audit.sh

Also create a command to run a new audit:

./audit-platform/scripts/run-audit.sh

Make these scripts executable where supported.

---

CRITICAL SAFETY AND EXECUTION RULES

1. Never delete existing application files.
2. Never overwrite existing configurations without reviewing them.
3. Never remove existing OpenCode MCP servers.
4. Never change the current AI provider or model.
5. Never expose API keys or passwords.
6. Never use production databases for testing.
7. Never perform destructive operations.
8. Never perform unauthorized security testing.
9. Never execute unrestricted stress tests.
10. Never automatically fix application vulnerabilities.
11. Never invent test results.
12. Never report an untested component as successfully tested.
13. Never assume Docker is available.
14. Never assume all monitoring tools can run in the available Codespace resources.
15. Prefer pinned, compatible dependency versions.
16. Keep all generated audit data organized.
17. Document all installation and configuration changes.
18. Do not purchase subscriptions or use paid services without approval.

If an installation fails:

- Diagnose the failure.
- Attempt a safe alternative.
- Document the reason.
- Continue with independent tasks.

If an action requires approval:

- Pause only that action.
- Continue other independent tasks.

Do not repeatedly ask the user for information that can be discovered from the repository.

---

FINAL EXECUTION COMMAND

START NOW.

Begin with PHASE 0.

Inspect the environment and report the actual available resources.

Then execute every possible phase sequentially.

Install the tools.

Configure OpenCode MCP integration.

Create all required files.

Build the agents and orchestration workflows.

Prepare the isolated runtime environment.

Test the integrations.

Build the dashboards.

Generate the reports.

Verify that the entire platform actually works.

Your goal is to deliver a functional autonomous system auditing platform, not a theoretical architecture or a collection of empty configuration files.

Do not stop after creating the plan.

Execute the work until completion or until a genuine external limitation requires user approval.
