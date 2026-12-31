# agy-todo

English | [简体中文](./README.zh-CN.md) | [Quick-Start Guide](./docs/GUIDE.md)

A quiet, local-first personal **todo and memo** plugin for [Antigravity](https://antigravity.google/), built as a native **MCP App**.

Keep track of what you still need to do inside Antigravity — without cloud accounts, mobile push noise, or chat spam.

## Features

- **Focused & Minimal Side-Pane UI**: Single-row filter bar (category dropdown + multi-select Tags dropdown with **Aging** vs **Count** sort and custom tag creation + collapsible search). New items open in a clean modal popup, and cards stay compact until you expand details.
- **Built-in First-Run Guide**: Fresh installs automatically include a friendly pinned quick-start Memo, plus plain-language docs in [`docs/GUIDE.md`](./docs/GUIDE.md).
- **Todos + Memos**:
  - **Todos** track actionable tasks (`todo` → `in_progress` → `done`) with priority, subtasks, due dates, notes, linked file path, and source conversation metadata.
  - **Memos** capture short-term context notes, temporary decisions, and gotchas ("keep this in mind"). Automatically tagged with project/topic `#tags` so related todos and memos surface together. Convert between Todo and Memo in one click.
- **On-Demand Conversation Digest & Safe Boundaries**:
  - AI **never** adds unrequested todos or memos on its own. Ask directly (e.g. "summarize this conversation into short todos") when you want AI to extract crisp, scannable tasks.
  - **AI Auto-Manage switch**:
    - **OFF**: Strict manual mode — AI only updates or deletes items when explicitly asked.
    - **ON**: Automatically marks tracked tasks `done` once verified complete in conversation, and reminds you about stale items when relevant.
- **Stale Task Detection**: Flags untouched active items past a configurable threshold (3 / 7 / 14 / 30 days) with quick actions: `Resume`, `Done`, `Snooze 7d`, or `Delete`.
- **One-Click Clear Completed**: Confirm and wipe finished tasks with an instant undo bar.
- **Quiet Startup Check (No Chat Spam)**: No `SessionStart` hook injecting messages into new conversations. Instead, an asynchronous check runs when the plugin starts and optionally shows a subtle local desktop notification (Windows Toast / macOS `osascript` / Linux `notify-send`) with cooldown control, or stays completely silent.
- **Direct Antigravity Integration**: From the side pane, send any item straight to the current chat, attach it as composer context, start a new conversation, or open its linked file.
- **Zero-Token UI Operations**: All manual clicks, edits, toggles, and filters talk directly to the local MCP server without calling an LLM.
- **Local-First Persistence**: Atomic `store.json` writes plus automatic human-readable `todos.md` backup (with an optional extra backup path in settings).
- **Theme & Language**: Automatically matches Antigravity light/dark theme variables and switches between Chinese and English.

## Requirements

- Node.js `>= 20`
- Antigravity with local plugin / MCP App support

## Installation

Clone the repository and run the installer script for your platform:

### Windows (PowerShell)

```powershell
git clone https://github.com/Logos-Eros/agy-todo.git
cd agy-todo
.\install.ps1
```

### macOS / Linux

```sh
git clone https://github.com/Logos-Eros/agy-todo.git
cd agy-todo
sh ./install.sh
```

The installer builds `dist/mcp-server.mjs` and the single-file `dist/app.html`, copies the plugin bundle into `~/.gemini/config/plugins/agy-todo/`, and generates `mcp_config.json` using your local `node` executable. Your data lives in `${PLUGIN_DATA}` and is preserved across upgrades.

If the side-pane entry does not appear right away, refresh **MCP Servers** or restart Antigravity once.

## Uninstall

- Windows: `.\uninstall.ps1`
- macOS / Linux: `sh ./uninstall.sh`

Personal data in `${PLUGIN_DATA}` is kept untouched by default.

## Development & Testing

```sh
npm install
npm run typecheck
npm run build
npm test
```

## License

[MIT](./LICENSE)
