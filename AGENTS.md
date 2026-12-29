# WU Wind Compass Card

Use the project agents in `.codex/agents/` when delegating work in these areas:

| Agent | Scope |
| --- | --- |
| `ux_ui` | Lovelace card and editor, accessibility, themes and localization |
| `performance` | Update latency, rendering, CPU and memory |
| `code_quality` | Correctness, maintainability and focused refactoring |
| `security` | Defensive review and hardening |

Give each agent a clear review scope or ownership of specific files. Keep concurrent edits to the same file with one owner. If named agents are unavailable, use the relevant TOML file's `developer_instructions` as the task brief.

Make card changes in `wu-wind-compass-card_src.js` and keep the shipped `wu-wind-compass-card.js` in sync. Preserve documented Lovelace settings and existing dashboards unless the task calls for a behavior change. For JavaScript changes, check both files with `node --check` and verify the affected card or editor behavior when Home Assistant is available.
