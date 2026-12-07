# MCP and Tool Choices

No optional context tool is required for this repository today. Prefer built-in shell search, repository docs, Playwright, and narrowly scoped agents until a recurring bottleneck is measured.

## Specialist agents

Specialists add no MCP server, connector, dependency, browser binary, or network permission: they inherit the parent tool surface. A read-only specialist stays read-only only if the parent session's sandbox allows it, because a live parent override can be inherited by spawned agents — the runtime's own scoping is what enforces this, and Main is responsible for choosing a compatible parent permission mode. See `roles.md` for when a specialist is worth creating.

Before enabling any MCP, document owner, version, permissions, network destinations, retention, secret handling, failure mode, uninstall path, and the repository problem it solves. Do not install overlapping tools simultaneously.

Local helpers in `scripts/agent/` provide bounded repo summaries, changed-file lists, symbol search, and validation summaries. They never replace full error output when a command fails.
