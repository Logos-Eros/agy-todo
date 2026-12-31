---
name: agy-todo
description: Manage local personal todos and memos in Antigravity via the agy-todo MCP App plugin, respecting AI Auto-Manage boundaries, stale reminders, and project/conversation tagging.
---

# agy-todo Skill

Use this skill when the user wants to track personal todos or short-term memos inside Antigravity, review stale items, clear completed tasks, or open the interactive `agy-todo` panel.

## Tool Routing

| User Intent | Tool | Notes |
| --- | --- | --- |
| Open panel / view visually | `todo_open` | Opens `agy-todo` in the side pane (`aux_pane`). Optional `filter` (`active`, `in_progress`, `todo`, `memo`, `stale`, `done`) and `tag`. |
| Check remaining / stale / tagged items | `todo_list` | Always returns `settings.aiAutoManage`. |
| Explicit todo request ("创建待办", "加个任务") | `todo_add` | `kind: "todo"`, set `priority` / `tags` / `dueDate` / `notes` / `subtasks` as provided. |
| Explicit memo request ("帮我记着", "备忘一下") | `todo_add` | `kind: "memo"`, automatically attach project/topic `tags` so it groups with related todos. |
| Organize chat into todos ("帮我整理一下对话内容并整理待办") | `todo_add` | Extract only real follow-ups with crisp, scannable titles (8–20 Chinese chars) and details in `notes`/`subtasks`. |
| Resume / complete / edit / snooze | `todo_update` | Pass `status: "in_progress"` or `"done"`, or `snoozeDays: 7`. |
| Delete item or clear completed | `todo_delete` | Pass `id` for one item, or `clearCompleted: true` to clear all completed items (undo snapshot saved). |

## Source Traceability

When known, populate `workspace`, `filePath`, `sourceConversationId`, and `sourceConversationTitle`. If the user wants to revisit the original conversation for an item, read its `sourceConversationId` and render `[回到原对话](conversation://<id>)`.

## Safety & Noise Discipline

- Never create items unless the user explicitly asks to add or organize them from the conversation.
- When `aiAutoManage` is `true` and a tracked item is completed and verified in the current turn, mark it `done` via `todo_update` and mention the update in one brief sentence.
- Do not fabricate IDs, dates, or completion states.
