import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { runStartupCheck, testDesktopNotification } from './startup-notify.js';
import { resolveDataDir, TodoStore } from './store.js';
import type { TodoItem, ViewState } from './types.js';

const APP_URI = 'ui://agy-todo/app.html';
const APP_MIME = 'text/html;profile=mcp-app';
const APP_ONLY_META = { ui: { visibility: ['app'] } };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const kindSchema = z.enum(['todo', 'memo']);
const statusSchema = z.enum(['todo', 'in_progress', 'done']);
const prioritySchema = z.enum(['high', 'medium', 'low']);
const notifyModeSchema = z.enum(['active_and_stale', 'active_only', 'silent']);
const tagSortModeSchema = z.enum(['aging', 'count']);
const languageSchema = z.enum(['auto', 'zh', 'en']);
const planningFields = {
  nextStep: z.string().optional().describe('One concrete next action. Changing it counts as progress.'),
  planForTag: z.string().optional().describe('Designate this memo as the plan for one of its tags, replacing any previous plan.'),
};
const planningUpdates = {
  nextStep: planningFields.nextStep.nullable().describe('One next action, or null to clear. A change counts as progress.'),
  planForTag: planningFields.planForTag.nullable().describe('One tag on this memo to plan for, or null to unset. Replaces the previous plan.'),
  touch: z.boolean().optional().describe('True only for an explicit Resume, even when already in progress.'),
};
const subtaskInputSchema = z.object({
  id: z.string().optional(),
  text: z.string().min(1),
  done: z.boolean().optional(),
});

function loadAppHtml(): string {
  const overridePath = process.env.AGY_TODO_APP_HTML?.trim();
  const candidates = overridePath
    ? [path.resolve(overridePath)]
    : [path.join(__dirname, 'app.html'), path.join(__dirname, '..', 'dist', 'app.html')];

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
  }
  return `<!doctype html><html lang="en"><body><p>agy-todo UI bundle not found. Run <code>npm run build</code>.</p></body></html>`;
}

function summarizeViewForModel(view: ViewState): string {
  const { stats, settings } = view;
  const lines: string[] = [
    `agy-todo summary: ${stats.inProgressCount} in progress, ${stats.todoCount} todo, ${stats.memoCount} memos, ${stats.staleCount} stale, ${stats.doneCount} completed.`,
    `Settings: aiAutoManage=${settings.aiAutoManage}, staleDays=${settings.staleDays}, startupNotifyMode=${settings.startupNotifyMode}.`,
  ];
  const topActive = view.items.filter((i) => i.status !== 'done').slice(0, 10);
  if (topActive.length > 0) {
    lines.push('Active items (top 10):');
    for (const item of topActive) {
      const stale = view.staleMap[item.id];
      const staleTag = stale?.isStale ? ` [stale ${stale.daysElapsed}d]` : '';
      const tags = item.tags.length > 0 ? ' ' + item.tags.map((t) => `#${t}`).join(' ') : '';
      lines.push(
        `- [${item.id}] (${item.kind}/${item.status}/${item.priority}) ${item.title}${staleTag}${tags}`,
      );
    }
  }
  return lines.join('\n');
}

function formatItemLine(item: TodoItem, staleInfo?: { isStale: boolean; daysElapsed: number }): string {
  const tags = item.tags.length > 0 ? ' ' + item.tags.map((t) => `#${t}`).join(' ') : '';
  const due = item.dueDate ? ` [due:${item.dueDate}]` : '';
  const stale = staleInfo?.isStale ? ` [stale:${staleInfo.daysElapsed}d]` : '';
  const plan = item.planForTag ? ` [plan:#${item.planForTag}]` : '';
  const step = item.nextStep ? `\n  Next step: ${item.nextStep}` : '';
  return `[${item.id}] (${item.kind}/${item.status}/${item.priority}) ${item.title}${due}${stale}${tags}${plan}${step}`;
}

function stateResult(store: TodoStore, text: string) {
  const view = store.computeViewState();
  return {
    content: [{ type: 'text' as const, text }],
    structuredContent: view as unknown as Record<string, unknown>,
  };
}

function createServer(store: TodoStore): McpServer {
  const server = new McpServer({
    name: 'agy-todo',
    version: '1.0.0',
  });

  server.registerResource(
    'agy-todo-ui',
    APP_URI,
    {
      title: 'agy-todo UI',
      description: 'Interactive local-first todo and memo panel for Antigravity.',
      mimeType: APP_MIME,
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
    async () => ({
      contents: [
        {
          uri: APP_URI,
          mimeType: APP_MIME,
          text: loadAppHtml(),
          _meta: {
            ui: {
              prefersBorder: false,
            },
          },
        },
      ],
    }),
  );

  // Entrypoint tool for aux_pane view (zero required args).
  server.registerTool(
    'todo_open',
    {
      title: 'agy-todo',
      description:
        'Open the interactive agy-todo panel showing personal todos, memos, and stale task alerts.',
      inputSchema: {
        filter: z.enum(['active', 'in_progress', 'todo', 'memo', 'stale', 'done']).optional(),
        tag: z.string().optional(),
      },
      _meta: {
        ui: { resourceUri: APP_URI },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'aux_pane', title: 'agy-todo', hideFloatingComposer: true },
          ],
        },
      },
    },
    async (args) => {
      const view = store.computeViewState();
      const summary = summarizeViewForModel(view);
      return {
        content: [{ type: 'text' as const, text: summary }],
        structuredContent: {
          ...view,
          initialFilter: args.filter,
          initialTag: args.tag,
        } as unknown as Record<string, unknown>,
      };
    },
  );

  // Model-facing tools.
  server.registerTool(
    'todo_list',
    {
      title: 'List todos and memos',
      description:
        'Query agy-todo items (todos and memos) with filters. Always returns current settings including aiAutoManage.',
      inputSchema: {
        kind: z.enum(['todo', 'memo', 'all']).optional(),
        status: z.enum(['todo', 'in_progress', 'done', 'active', 'all']).optional(),
        tag: z.string().optional(),
        staleOnly: z.boolean().optional().describe('Only active, unsnoozed todos without recent progress.'),
        query: z.string().optional(),
      },
    },
    async (args) => {
      const filtered = store.filterItems(args);
      const lines = [
        `Found ${filtered.items.length} item(s).`,
        `Settings: aiAutoManage=${filtered.settings.aiAutoManage}, staleDays=${filtered.settings.staleDays}.`,
      ];
      for (const item of filtered.items) {
        lines.push(`- ${formatItemLine(item, filtered.staleMap[item.id])}`);
      }
      return {
        content: [{ type: 'text' as const, text: lines.join('\n') }],
        structuredContent: filtered as unknown as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    'todo_add',
    {
      title: 'Add a todo or memo',
      description:
        'Create a formal todo or memo directly in agy-todo. Use kind="memo" when the user says things like "帮我记着 / keep this in mind" and attach relevant project/conversation tags.',
      inputSchema: {
        title: z.string().min(1),
        kind: kindSchema.optional(),
        status: statusSchema.optional(),
        priority: prioritySchema.optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
        ...planningFields,
        subtasks: z.array(z.union([z.string(), subtaskInputSchema])).optional(),
        dueDate: z.string().optional(),
        workspace: z.string().optional(),
        filePath: z.string().optional(),
        sourceConversationId: z.string().optional(),
        sourceConversationTitle: z.string().optional(),
        pinned: z.boolean().optional(),
      },
    },
    async (args) => {
      const item = store.addItem(args);
      return {
        content: [
          {
            type: 'text' as const,
            text: `Created ${item.kind}: ${formatItemLine(item)}`,
          },
        ],
        structuredContent: {
          item,
          state: store.computeViewState(),
        } as unknown as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    'todo_update',
    {
      title: 'Update a todo or memo',
      description:
        'Update an existing item\'s status, title, priority, tags, notes, subtasks, due date, kind, or snooze duration.',
      inputSchema: {
        id: z.string().min(1),
        kind: kindSchema.optional(),
        title: z.string().min(1).optional(),
        status: statusSchema.optional(),
        priority: prioritySchema.optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
        ...planningUpdates,
        subtasks: z.array(subtaskInputSchema).optional(),
        dueDate: z.string().nullable().optional(),
        workspace: z.string().nullable().optional(),
        filePath: z.string().nullable().optional(),
        sourceConversationId: z.string().nullable().optional(),
        sourceConversationTitle: z.string().nullable().optional(),
        pinned: z.boolean().optional(),
        snoozeDays: z.number().int().positive().max(365).optional(),
        snoozedUntil: z.string().nullable().optional(),
      },
    },
    async (args) => {
      const item = store.updateItem(args);
      return {
        content: [{ type: 'text' as const, text: `Updated: ${formatItemLine(item)}` }],
        structuredContent: {
          item,
          state: store.computeViewState(),
        } as unknown as Record<string, unknown>,
      };
    },
  );

  server.registerTool(
    'todo_delete',
    {
      title: 'Delete a todo or clear completed items',
      description:
        'Delete a single item by id, or pass clearCompleted=true to remove all completed items (with undo snapshot saved).',
      inputSchema: {
        id: z.string().optional(),
        clearCompleted: z.boolean().optional(),
      },
    },
    async (args) => {
      if (args.clearCompleted) {
        const res = store.clearCompleted();
        return stateResult(
          store,
          `Cleared ${res.removedCount} completed item(s). Undo snapshot is available in the UI.`,
        );
      }
      if (!args.id?.trim()) {
        return {
          isError: true,
          content: [{ type: 'text' as const, text: 'Provide either id or clearCompleted=true.' }],
        };
      }
      const removed = store.deleteItem(args.id.trim());
      return stateResult(store, `Deleted: ${formatItemLine(removed)}`);
    },
  );

  // App-only tools (hidden from model, direct zero-token UI actions).
  server.registerTool(
    'app_get_state',
    {
      title: 'App: Get state',
      description: 'Return full agy-todo view state for the UI.',
      inputSchema: {},
      _meta: APP_ONLY_META,
    },
    async () => stateResult(store, 'State loaded.'),
  );

  server.registerTool(
    'app_create_item',
    {
      title: 'App: Create item',
      description: 'Create a todo or memo from the UI.',
      inputSchema: {
        title: z.string().min(1),
        kind: kindSchema.optional(),
        status: statusSchema.optional(),
        priority: prioritySchema.optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
        ...planningFields,
        subtasks: z.array(z.union([z.string(), subtaskInputSchema])).optional(),
        dueDate: z.string().optional(),
        filePath: z.string().optional(),
        pinned: z.boolean().optional(),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const item = store.addItem(args);
      const result = stateResult(store, `Created ${item.id}`);
      result.structuredContent.createdId = item.id;
      return result;
    },
  );

  server.registerTool(
    'app_update_item',
    {
      title: 'App: Update item',
      description: 'Update an item from the UI.',
      inputSchema: {
        id: z.string().min(1),
        kind: kindSchema.optional(),
        title: z.string().min(1).optional(),
        status: statusSchema.optional(),
        priority: prioritySchema.optional(),
        tags: z.array(z.string()).optional(),
        notes: z.string().optional(),
        ...planningUpdates,
        subtasks: z.array(subtaskInputSchema).optional(),
        dueDate: z.string().nullable().optional(),
        filePath: z.string().nullable().optional(),
        pinned: z.boolean().optional(),
        snoozeDays: z.number().int().positive().max(365).optional(),
        snoozedUntil: z.string().nullable().optional(),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const item = store.updateItem(args);
      return stateResult(store, `Updated ${item.id}`);
    },
  );

  server.registerTool(
    'app_delete_item',
    {
      title: 'App: Delete item',
      description: 'Delete an item from the UI.',
      inputSchema: {
        id: z.string().min(1),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const removed = store.deleteItem(args.id);
      return stateResult(store, `Deleted ${removed.id}`);
    },
  );

  server.registerTool(
    'app_toggle_subtask',
    {
      title: 'App: Toggle subtask',
      description: 'Toggle a subtask checkbox.',
      inputSchema: {
        itemId: z.string().min(1),
        subtaskId: z.string().min(1),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const item = store.toggleSubtask(args.itemId, args.subtaskId);
      return stateResult(store, `Toggled subtask in ${item.id}`);
    },
  );

  server.registerTool(
    'app_convert_kind',
    {
      title: 'App: Convert item kind',
      description: 'Convert between todo and memo.',
      inputSchema: {
        id: z.string().min(1),
        targetKind: kindSchema.optional(),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const item = store.convertItemKind(args.id, args.targetKind);
      return stateResult(store, `Converted ${item.id} to ${item.kind}`);
    },
  );

  server.registerTool(
    'app_snooze_item',
    {
      title: 'App: Snooze stale item',
      description: 'Snooze stale warning for N days.',
      inputSchema: {
        id: z.string().min(1),
        days: z.number().int().positive().max(365).optional(),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const item = store.snoozeItem(args.id, args.days ?? 7);
      return stateResult(store, `Snoozed ${item.id}`);
    },
  );

  server.registerTool(
    'app_clear_completed',
    {
      title: 'App: Clear completed items',
      description: 'Remove all completed items and keep an undo snapshot.',
      inputSchema: {},
      _meta: APP_ONLY_META,
    },
    async () => {
      const res = store.clearCompleted();
      return stateResult(store, `Cleared ${res.removedCount} completed item(s).`);
    },
  );

  server.registerTool(
    'app_undo_clear_completed',
    {
      title: 'App: Undo clear completed',
      description: 'Restore the most recently cleared completed items.',
      inputSchema: {},
      _meta: APP_ONLY_META,
    },
    async () => {
      const res = store.undoClearCompleted();
      return stateResult(store, `Restored ${res.restoredCount} completed item(s).`);
    },
  );

  server.registerTool(
    'app_add_tag',
    {
      title: 'App: Add custom tag',
      description: 'Register a custom tag in the tag list.',
      inputSchema: {
        name: z.string().min(1),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const tag = store.addCustomTag(args.name);
      return stateResult(store, `Added tag #${tag}.`);
    },
  );

  server.registerTool(
    'app_delete_tag',
    {
      title: 'App: Delete custom tag',
      description: 'Remove a custom tag from the registry (if unused, it disappears from the dropdown).',
      inputSchema: {
        name: z.string().min(1),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const removed = store.deleteCustomTag(args.name);
      return stateResult(store, removed ? `Removed tag #${args.name}.` : `Tag #${args.name} not in registry.`);
    },
  );

  server.registerTool(
    'app_seed_guide',
    {
      title: 'App: Insert quick-start guide memo',
      description: 'Insert a friendly quick-start guide memo into the list.',
      inputSchema: {},
      _meta: APP_ONLY_META,
    },
    async () => {
      const item = store.addWelcomeGuide();
      return stateResult(store, `Added guide memo ${item.id}.`);
    },
  );

  server.registerTool(
    'app_update_settings',
    {
      title: 'App: Update settings',
      description: 'Persist agy-todo settings.',
      inputSchema: {
        aiAutoManage: z.boolean().optional(),
        staleDays: z.number().int().min(1).max(365).optional(),
        startupNotifyMode: notifyModeSchema.optional(),
        notifyCooldownMinutes: z.number().int().min(0).max(1440).optional(),
        tagSortMode: tagSortModeSchema.optional(),
        language: languageSchema.optional(),
        customExportPath: z.string().nullable().optional(),
      },
      _meta: APP_ONLY_META,
    },
    async (args) => {
      const patch = {
        ...args,
        customExportPath:
          args.customExportPath === null ? undefined : args.customExportPath,
      };
      store.updateSettings(patch);
      return stateResult(store, 'Settings updated.');
    },
  );

  server.registerTool(
    'app_test_startup_notify',
    {
      title: 'App: Test startup notification',
      description: 'Trigger a one-off local desktop notification preview with diagnostic status.',
      inputSchema: {},
      _meta: APP_ONLY_META,
    },
    async () => {
      const res = testDesktopNotification(store);
      return {
        content: [
          {
            type: 'text' as const,
            text: res.detail,
          },
        ],
        structuredContent: {
          ...store.computeViewState(),
          notifyTestResult: res,
        } as unknown as Record<string, unknown>,
      };
    },
  );

  return server;
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const disableStartupNotify =
    argv.includes('--no-startup-notify') || process.env.AGY_TODO_NO_STARTUP_NOTIFY === '1';
  const disableWelcomeSeed =
    argv.includes('--no-welcome-seed') || process.env.AGY_TODO_NO_WELCOME_SEED === '1';
  const dataDir = resolveDataDir(argv, process.env);
  const store = new TodoStore(dataDir);
  if (!disableWelcomeSeed) {
    try {
      store.seedWelcomeIfFresh();
    } catch (err) {
      console.error('[agy-todo] Failed to seed welcome guide:', err);
    }
  }
  const server = createServer(store);
  const transport = new StdioServerTransport();

  await server.connect(transport);
  console.error(`[agy-todo] MCP server ready (dataDir=${store.dataDir})`);

  if (!disableStartupNotify) {
    const timer = setTimeout(() => {
      try {
        runStartupCheck(store);
      } catch (err) {
        console.error('[agy-todo] Startup check error:', err);
      }
    }, 1500);
    timer.unref();
  }
}

main().catch((err) => {
  console.error('[agy-todo] Fatal error:', err);
  process.exit(1);
});
