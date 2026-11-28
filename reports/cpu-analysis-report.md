# CPU Analysis Report

> Generated: 2026-11-28T19:43:32+00:00 by the Memory Profiling Agent.

- CPU count: 2
- Load average (1/5/15m): [2.93, 2.47, 2.42]

## Top processes (pid, comm, RSS kB, %CPU)
```
PID COMMAND           RSS %CPU COMMAND
   4259 opencode        724440 5.3 opencode -m opencode/big-pickle
  20839 next-server (v1 558780 5.2 next-server (v16.3.3)
   2799 MainThread      295228 1.3 /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/node --dns-result-order=ipv4first /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/out/bootstrap-fork --type=extensionHost --transformURIs --useHostProxy=false
  19869 python          280152 1.2 /workspaces/Gg/Bayan-backend-main/.venv/bin/python -m entrypoints.api_main
   2866 MainThread      117624 0.1 /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/node /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/out/bootstrap-fork --type=agentHost --logsPath /home/codespace/.vscode-remote/data/logs/20261128T190555 --user-data-dir /home/codespace/.vscode-remote/data --telemetry-level all
   2775 MainThread      95968  0.7 /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/node /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/out/server-main.js --log trace --force-disable-user-env --server-data-dir /home/codespace/.vscode-remote --accept-server-license-terms --host 127.0.0.1 --port 0 --connection-token-file /home/codespace/.vscode-remote/data/Machine/.connection-token-661626d0e72f97806550790a98fb87116c9db825 --extensions-download-dir /home/codespace/.vscode-remote/extensionsCache --install-builtin-extension GitHub.vscode-pull-request-github --install-builtin-extension github.github-vscode-theme --install-builtin-extension github.codespaces --do-not-sync --start-server  --enable-remote-auto-shutdown --skip-requirements-check
  16066 grafana         88164  0.3 grafana server --homepath=/usr/share/grafana --config=/etc/grafana/grafana.ini --packaging=docker cfg:default.log.mode=console cfg:default.paths.data=/var/lib/grafana cfg:default.paths.logs=/var/log/grafana cfg:default.paths.plugins=/var/lib/grafana/plugins cfg:default.paths.provisioning=/etc/grafana/provisioning
  22470 MainThread      76012  0.1 node /workspaces/Gg/Bayan-frontend-main/.next/dev/build/chunks/pool_entry-[turbopack-node]_transforms_postcss_ts_0tp-k2v._.js 38009
    420 dockerd         60336  0.3 dockerd --containerd /run/containerd/containerd.sock --dns 168.63.129.16
  15815 pyroscope       55904  0.3 /usr/bin/pyroscope -config.file=/etc/pyroscope/config.yaml
   3258 MainThread      52720  0.6 /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/node /vscode/bin/linux-x64/661626d0e72f97806550790a98fb87116c9db825/out/bootstrap-fork --type=ptyHost --logsPath /home/codespace/.vscode-remote/data/logs/20261128T190555
```

## Profiling
- py-spy: /home/codespace/.local/bin/py-spy
- Flame graph: not generated (profiler or backend unavailable)

## Findings
- Expensive functions / CPU bottlenecks require a running backend plus a profiler.
  When unavailable, this report states the limitation rather than inventing results.
