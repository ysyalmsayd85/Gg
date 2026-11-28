"""Discovery Agent — static architecture, route, API and dependency discovery."""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

from .base import BaseAgent, AgentResult


def _route_from_page(path: Path, app_root: Path) -> str:
    rel = path.relative_to(app_root)
    parts = list(rel.parts[:-1])  # drop page.tsx
    cleaned: list[str] = []
    for part in parts:
        if part.startswith("(") and part.endswith(")"):
            continue  # route group
        if part.startswith("@"):
            continue  # parallel route slot
        part = re.sub(r"^\[\.\.\.(.+)\]$", r"*:\1", part)
        part = re.sub(r"^\[(.+)\]$", r":\1", part)
        cleaned.append(part)
    return "/" + "/".join(cleaned) if cleaned else "/"


class DiscoveryAgent(BaseAgent):
    name = "discovery"
    description = "Architecture, route, API and dependency discovery"

    def _frontend_routes(self) -> list[dict[str, Any]]:
        fe_root = (self.root / self.config["targets"]["frontend_root"]).resolve()
        app_root = fe_root / "app"
        routes: list[dict[str, Any]] = []
        if not app_root.exists():
            return routes
        for page in sorted(app_root.rglob("page.tsx")):
            route = _route_from_page(page, app_root)
            dynamic = ":" in route or "*:" in route
            routes.append(
                {
                    "route": route,
                    "source": str(page.relative_to(fe_root)),
                    "dynamic": dynamic,
                    "discovered": True,
                    "tested": False,
                }
            )
        # Also capture API route handlers (route.ts) if present.
        for handler in sorted(app_root.rglob("route.ts")):
            rel = handler.relative_to(app_root)
            routes.append(
                {
                    "route": "/" + "/".join(rel.parts[:-1]),
                    "source": str(handler.relative_to(fe_root)),
                    "kind": "next_route_handler",
                    "discovered": True,
                    "tested": False,
                }
            )
        return routes

    def _backend_endpoints(self) -> dict[str, Any]:
        spec_rel = self.config["targets"]["openapi_spec"]
        spec_path = (self.root / spec_rel).resolve()
        endpoints: list[dict[str, Any]] = []
        info: dict[str, Any] = {}
        if not spec_path.exists():
            return {"available": False, "endpoints": [], "info": {}, "path": str(spec_path)}
        spec = json.loads(spec_path.read_text(encoding="utf-8"))
        info = spec.get("info", {})
        for path, methods in spec.get("paths", {}).items():
            for method, op in methods.items():
                if method.lower() not in {"get", "post", "put", "patch", "delete", "head", "options"}:
                    continue
                endpoints.append(
                    {
                        "method": method.upper(),
                        "path": path,
                        "operation_id": op.get("operationId"),
                        "tags": op.get("tags", []),
                        "summary": op.get("summary"),
                        "discovered": True,
                        "tested": False,
                    }
                )
        return {
            "available": True,
            "path": str(spec_path),
            "info": info,
            "endpoints": endpoints,
        }

    def _frameworks(self) -> dict[str, Any]:
        fe_root = (self.root / self.config["targets"]["frontend_root"]).resolve()
        be_root = (self.root / self.config["targets"]["backend_root"]).resolve()
        result: dict[str, Any] = {"frontend": {}, "backend": {}}
        pkg = fe_root / "package.json"
        if pkg.exists():
            data = json.loads(pkg.read_text(encoding="utf-8"))
            deps = {**data.get("dependencies", {}), **data.get("devDependencies", {})}
            result["frontend"] = {
                "name": data.get("name"),
                "framework": f"Next.js {deps.get('next', '?')}",
                "react": deps.get("react"),
                "typescript": deps.get("typescript"),
                "package_manager": "pnpm" if (fe_root / "pnpm-lock.yaml").exists() else "npm",
                "dependency_count": len(deps),
                "tests": [k for k in ("vitest", "@playwright/test", "@lhci/cli") if k in deps],
            }
        pyproject = be_root / "pyproject.toml"
        if pyproject.exists():
            text = pyproject.read_text(encoding="utf-8")
            result["backend"] = {
                "name": re.search(r'name\s*=\s*"([^"]+)"', text).group(1)
                if re.search(r'name\s*=\s*"([^"]+)"', text)
                else "unknown",
                "framework": "FastAPI" if "fastapi" in text.lower() else "unknown",
                "package_manager": "uv" if (be_root / "uv.lock").exists() else "pip",
                "has_dockerfile": (be_root / "Dockerfile").exists(),
                "has_compose": (be_root / "docker-compose.yml").exists(),
            }
        return result

    def _databases(self) -> list[str]:
        be_root = (self.root / self.config["targets"]["backend_root"]).resolve()
        text = ""
        for name in ("pyproject.toml", "requirements.txt"):
            p = be_root / name
            if p.exists():
                text += p.read_text(encoding="utf-8", errors="replace").lower()
        found = []
        for label, needle in (
            ("PostgreSQL (asyncpg)", "asyncpg"),
            ("SQLAlchemy (async ORM)", "sqlalchemy"),
            ("Redis", "redis"),
            ("Alembic migrations", "alembic"),
        ):
            if needle in text:
                found.append(label)
        return found

    def run(self) -> AgentResult:
        t0 = self._start()
        routes = self._frontend_routes()
        api = self._backend_endpoints()
        frameworks = self._frameworks()
        databases = self._databases()

        routes_inventory = {
            "generated_at": self.result.started_at,
            "frontend_page_count": len([r for r in routes if r.get("kind") != "next_route_handler"]),
            "backend_endpoint_count": len(api["endpoints"]),
            "frontend_routes": routes,
            "backend_endpoints": api["endpoints"],
            "openapi": {"available": api["available"], "info": api["info"], "path": api["path"]},
        }
        self.write_report("routes-inventory.json", routes_inventory)
        # Mirror into the root reports/ deliverable directory.
        (self.root.parent / "reports").mkdir(exist_ok=True)
        (self.root.parent / "reports" / "routes-inventory.json").write_text(
            json.dumps(routes_inventory, indent=2, ensure_ascii=False), encoding="utf-8"
        )

        discovery = {
            "generated_at": self.result.started_at,
            "status": "discovered",
            "frameworks": frameworks,
            "databases": databases,
            "frontend_routes_discovered": len([r for r in routes if r.get("kind") != "next_route_handler"]),
            "backend_endpoints_discovered": len(api["endpoints"]),
            "frontend_routes": [r["route"] for r in routes if r.get("kind") != "next_route_handler"],
            "api_tags": sorted({t for e in api["endpoints"] for t in e.get("tags", [])}),
            "components": {
                "note": "Components are present in the source tree; runtime exercise is recorded by the browser agent.",
            },
            "tested": False,
        }
        self.write_report("application-discovery.json", discovery)
        (self.root.parent / "reports" / "application-discovery.json").write_text(
            json.dumps(discovery, indent=2, ensure_ascii=False), encoding="utf-8"
        )

        arch_md = self._architecture_markdown(routes, api, frameworks, databases)
        (self.root.parent / "reports" / "architecture-report.md").write_text(arch_md, encoding="utf-8")
        (self.root / "reports" / "architecture-report.md").write_text(arch_md, encoding="utf-8")

        self.result.status = "pass"
        self.result.summary = (
            f"Discovered {discovery['frontend_routes_discovered']} frontend routes and "
            f"{discovery['backend_endpoints_discovered']} backend endpoints."
        )
        self.result.metrics = {
            "frontend_routes": discovery["frontend_routes_discovered"],
            "backend_endpoints": discovery["backend_endpoints_discovered"],
            "openapi_available": api["available"],
            "databases": databases,
        }
        return self._finish(t0)

    def _architecture_markdown(self, routes, api, frameworks, databases) -> str:
        fe = frameworks.get("frontend", {})
        be = frameworks.get("backend", {})
        lines = [
            "# Architecture Report",
            "",
            f"> Generated: {self.result.started_at} by the Discovery Agent (static source analysis).",
            "",
            "## Stack",
            "",
            "| Layer | Detail |",
            "|---|---|",
            f"| Frontend | {fe.get('framework', 'unknown')} / React {fe.get('react', '?')} |",
            f"| Frontend package manager | {fe.get('package_manager', '?')} |",
            f"| Frontend tests | {', '.join(fe.get('tests', [])) or 'none detected'} |",
            f"| Backend | {be.get('framework', 'unknown')} |",
            f"| Backend package manager | {be.get('package_manager', '?')} |",
            f"| Data stores | {', '.join(databases) or 'none detected'} |",
            "",
            "## Frontend routes",
            "",
            "| Route | Source | Dynamic |",
            "|---|---|---|",
        ]
        for r in routes:
            if r.get("kind") == "next_route_handler":
                continue
            lines.append(f"| `{r['route']}` | `{r['source']}` | {'yes' if r['dynamic'] else 'no'} |")
        lines += [
            "",
            "## Backend API",
            "",
            f"OpenAPI spec: `{api['path']}` — {'available' if api['available'] else 'MISSING'}",
            "",
            f"Discovered {len(api['endpoints'])} operations across {len({e['path'] for e in api['endpoints']})} paths.",
            "",
            "### API tags",
            "",
        ]
        tags: dict[str, int] = {}
        for e in api["endpoints"]:
            for t in e.get("tags", []) or ["untagged"]:
                tags[t] = tags.get(t, 0) + 1
        for tag, count in sorted(tags.items()):
            lines.append(f"- `{tag}` — {count} operations")
        lines += [
            "",
            "## Classification",
            "",
            "- **Discovered**: routes and endpoints read from source / OpenAPI (static).",
            "- **Tested**: see `reports/ui-test-report.json` and `reports/api-test-report.json`.",
            "- **Inaccessible**: anything the runtime agents could not reach (recorded per-run).",
        ]
        return "\n".join(lines) + "\n"
