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
| Think through the next step ("帮我想下一步", "重新想想") | `todo_list` if needed | Discuss only. Leave the item and its reminder untouched. |
| Save progress ("保存进展") | `todo_update` | Set `nextStep` on the existing item to one agreed, concrete action. Use `null` to clear it on request. |
| Set / remove a tag plan ("设为标签规划头", "取消规划头") | `todo_update` | Set `planForTag` to one of this memo's tags or `null`. This replaces any previous plan for the tag, independently of pinning. |
| Resume / complete / edit / snooze | `todo_update` | For explicit resume pass `status: "in_progress", touch: true`. For completion use `status: "done"`. For snooze use `snoozeDays: 7`. |
| Delete item or clear completed | `todo_delete` | Pass `id` for one item, or `clearCompleted: true` to clear all completed items (undo snapshot saved). |

## Planning and progress

Read the linked file first when available. Use notes, next step, subtasks and stale days to identify the blocker. Ask one key question if needed, compare 2–3 directions with trade-offs, and propose just one low-cost, testable next step or assess whether to drop the task. Do not execute, bulk-create tasks or update progress during discussion.

When asked to save progress, confirm the target and action if unclear. Preserve notes and subtask IDs. A changed `nextStep`, entering `in_progress`, checking off a subtask or explicitly resuming records progress. Editing metadata or snoozing leaves the progress date alone. Memos are excluded from stale checks.

## Source Traceability

When known, populate `workspace`, `filePath`, `sourceConversationId`, and `sourceConversationTitle`. If the user wants to revisit the original conversation for an item, read its `sourceConversationId` and render `[回到原对话](conversation://<id>)`.

## Safety & Noise Discipline

- Never create items unless the user explicitly asks to add or organize them from the conversation.
- When `aiAutoManage` is `true` and a tracked item is completed and verified in the current turn, mark it `done` via `todo_update` and mention the update in one brief sentence.
- Do not fabricate IDs, dates, or completion states.
