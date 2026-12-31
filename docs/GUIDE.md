# agy-todo Quick-Start Guide

A plain-language guide for first-time users — no jargon, just how to get the most out of `agy-todo` in about a minute.

## What is it for?

When you juggle several conversations in Antigravity, it is easy to lose track of what is still unfinished or what detail you wanted to remember.

`agy-todo` is a quiet checklist that lives in your right side pane:
- Local-only: no account, no cloud sync, no phone push notifications.
- Manual clicks, filters, and edits cost **zero model tokens**.
- On first launch, a pinned quick-start Memo appears automatically. Check it off or delete it whenever you are done.

---

## 1. Opening the panel

- Click **`agy-todo`** in the right auxiliary pane (`+` or overflow menu).
- Or type in any chat: **"Open agy-todo"**.

---

## 2. Adding todos and memos

Pick whichever feels fastest:

1. **Click `+ New` (top right)**  
   A small popup lets you enter a short title, choose **Todo** (action item) or **Memo** (context note), pick or add `#tags`, and optionally set a priority, due date, or notes.
2. **Ask in chat**
   - Action item: *"Add a todo: test the auth refresh endpoint, high priority, tag #backend."*
   - Short-term note: *"Keep this in mind: legacy clients still send X-Auth-Token, tag #backend."* (Saved as a **Memo**.)
3. **Summarize a long chat on demand**  
   Say: *"Summarize this conversation into short todos in agy-todo."*  
   AI will **never** sneak items into your list unless you ask.

---

## 3. Finding things without clutter

The top filter bar stays on one clean row:

- **Category dropdown (left)**: Switch between `Active`, `In Progress`, `Todo`, `Memos`, `Stale`, and `Done`.
- **Tags dropdown (center)**:
  - Check **multiple tags** at once to filter.
  - Add custom tags directly from the input at the bottom of the dropdown.
  - Toggle sort order at the top:
    - **Aging** (default): tags with recent activity and active items float to the top, while idle tags gradually decay down (inspired by OS aging).
    - **Count**: simple sort by number of linked items.
- **Search button (right)**: Collapsed by default to save space — click `🔍` when you need it.

---

## 4. Card actions & chat integration

- Cards stay minimal by default (checkbox, title, compact badges).
- Click the checkbox to cycle Todos (`Todo → In Progress → Done`) or toggle Memos.
- Click any item to open a dedicated **detail popup** (read-only view by default — safe from accidental deletes; check off subtasks directly, click **`Edit`** in the top right to modify fields or add/remove subtasks, and find **`Todo ↔ Memo`**, **`Pin`**, **`Delete`** with confirm, plus Antigravity actions: **Send to Chat**, **Attach Context**, **New Chat**, **Open File**).

---

## 5. Stale reminders, cleanup & desktop alerts

- **Stale reminders**: Active items untouched past your threshold (default 7 days; change to 3 / 7 / 14 / 30 in Settings) are highlighted with quick buttons: `Resume`, `Done`, or `Snooze 7d`.
- **Clear completed**: Switch the category dropdown to `Done` and click **`Clear all`** (two-click confirm, plus an Undo bar).
- **Startup desktop reminder**: Open **`⚙ Settings`** to choose `In progress & stale`, `In progress only`, or `Silent`. Click **`Test notification`** to see the exact delivery status.
  - If Windows reports *Delivered to Action Center* but no popup banner appeared, check Windows **System → Notifications → Antigravity** and Do Not Disturb / Focus Assist.

---

## Where is my data stored?

- Everything lives locally inside the plugin data directory (exact path shown at the bottom of **`⚙ Settings`**).
- Primary storage is atomic `store.json`, plus an automatically synced `todos.md` you can read in any text editor.
- You can set an extra Markdown backup path (for example, inside your Obsidian vault or synced folder) in Settings.
- Upgrading or uninstalling the plugin keeps your data untouched.
