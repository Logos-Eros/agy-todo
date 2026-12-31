# Changelog

## 1.0.0 — 2026-12-30

Initial open-source release of `agy-todo`:

- Focused MCP App plugin for Antigravity (`aux_pane` right side panel).
- Dual item types: **Todos** (`todo` / `in_progress` / `done`) and **Memos** with shared project/topic `#tags` and one-click kind conversion.
- **AI Auto-Manage** switch controlling automatic completion updates and stale task reminders; new items are strictly user-initiated (including on-demand conversation digest into concise todos).
- Automatic completion updates when tracked tasks are verified done in conversation.
- Stale task detection with configurable threshold (3/7/14/30 days) and quick actions (`Resume`, `Done`, `Snooze 7d`, `Delete`).
- One-click clear completed items with confirmation and undo snapshot.
- Quiet asynchronous startup check with optional local desktop notifications (`active_and_stale`, `active_only`, or `silent`) and cooldown control. No `SessionStart` chat injection.
- Bilingual UI (Chinese / English, auto-following host locale) and automatic theme variable syncing.
- Atomic `store.json` persistence plus automatic readable `todos.md` backup (with optional custom backup path).
- Cross-platform install and uninstall scripts for Windows, macOS, and Linux.
