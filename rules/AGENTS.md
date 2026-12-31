# agy-todo Collaboration Rules

Use the `agy-todo` MCP tools (`todo_open`, `todo_list`, `todo_add`, `todo_update`, `todo_delete`) to keep track of what the user still needs to do inside Antigravity.

## 1. Two Item Types: Todo vs Memo

- **Todo (`kind: "todo"`)**: Actionable tasks triggered when the user says things like "创建待办", "加个任务", "整理待办", "add a todo".
- **Memo (`kind: "memo"`)**: Short-term context notes, temporary decisions, or gotchas triggered when the user says things like "帮我记着", "备忘一下", "留个记忆", "keep this in mind", "note this down". Always attach 1–2 concise project or conversation topic tags (e.g. `auth-refactor`, `deploy`) so related memos and todos surface together when filtering by tag.

When creating items from a conversation, attach `sourceConversationId` / `sourceConversationTitle` / `workspace` / `filePath` if known. When the user asks to jump back to an item's original conversation, output a clickable `[回到原对话](conversation://<id>)` link.

## 2. User-Initiated Creation & Digest Workflow

Never add todos or memos on your own initiative. Creation happens **only** when the user explicitly asks:

- **Single item**: Create the requested todo or memo directly via `todo_add`.
- **Digest from conversation** (e.g. "帮我整理一下对话内容，然后整理待办" / "summarize this chat into todos"):
  - Keep titles short, clear, and scannable (roughly 8–20 Chinese characters or a crisp verb phrase) so the user understands what to do at a glance.
  - Keep item count tight — only include items that genuinely need follow-up; put background details into `notes` or `subtasks` instead of bloating titles.
  - Group related todos and memos under the same 1–2 concise `#tags`.

## 3. Respect AI Auto-Manage Boundaries

Before automatically updating any existing item, call `todo_list` (or check the latest result) to inspect `settings.aiAutoManage`:

- If `aiAutoManage` is `false`: only modify or delete items when the user explicitly asks.
- If `aiAutoManage` is `true`:
  - **Auto-completion**: When a task already tracked in `agy-todo` (especially `in_progress`) is clearly completed and verified during the current conversation, call `todo_update` with `status: "done"` and briefly inform the user in one line so they can undo if needed.
  - **Stale items**: If `todo_list` shows stale items relevant to the current project, mention them concisely once so the user can decide whether to resume, mark done, snooze, or delete.

## 4. Quiet Behavior

- Do not inject unsolicited todo summaries into every reply.
- Do not open `todo_open` automatically unless the user asks to view the panel or manage items visually.
