import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const serverEntry = path.join(rootDir, 'dist', 'mcp-server.mjs');

class McpTestClient {
  constructor(dataDir, extraArgs = []) {
    this.proc = spawn(
      process.execPath,
      [serverEntry, `--data-dir=${dataDir}`, '--no-startup-notify', ...extraArgs],
      { stdio: ['pipe', 'pipe', 'pipe'] },
    );
    this.nextId = 1;
    this.pending = new Map();
    this.buffer = '';
    this.stderr = '';

    this.proc.stdout.setEncoding('utf8');
    this.proc.stdout.on('data', (chunk) => {
      this.buffer += chunk;
      while (true) {
        const nl = this.buffer.indexOf('\n');
        if (nl === -1) break;
        const line = this.buffer.slice(0, nl).trim();
        this.buffer = this.buffer.slice(nl + 1);
        if (!line) continue;
        let msg;
        try {
          msg = JSON.parse(line);
        } catch (err) {
          throw new Error(`Invalid JSON from MCP stdout: ${line}\n${err}`);
        }
        if (msg.id !== undefined && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(`RPC error ${msg.error.code}: ${msg.error.message}`));
          else resolve(msg.result);
        }
      }
    });

    this.proc.stderr.setEncoding('utf8');
    this.proc.stderr.on('data', (chunk) => {
      this.stderr += chunk;
    });
  }

  request(method, params = {}) {
    const id = this.nextId++;
    const payload = JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n';
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Timeout waiting for ${method}. stderr:\n${this.stderr}`));
      }, 10000);
      this.pending.set(id, {
        resolve: (val) => {
          clearTimeout(timer);
          resolve(val);
        },
        reject: (err) => {
          clearTimeout(timer);
          reject(err);
        },
      });
      this.proc.stdin.write(payload);
    });
  }

  notify(method, params = {}) {
    this.proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  }

  async close() {
    this.proc.stdin.end();
    await new Promise((resolve) => {
      const timer = setTimeout(() => {
        this.proc.kill();
        resolve();
      }, 1500);
      this.proc.once('exit', () => {
        clearTimeout(timer);
        resolve();
      });
    });
  }
}

test('agy-todo seeds welcome guide on fresh install', async (t) => {
  assert.ok(fs.existsSync(serverEntry), 'dist/mcp-server.mjs must exist (run npm run build first)');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-todo-seed-'));
  const client = new McpTestClient(tmpDir);

  t.after(async () => {
    await client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  await client.request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'agy-todo-seed-test', version: '1.0.0' },
  });
  client.notify('notifications/initialized', {});

  const listRes = await client.request('tools/call', {
    name: 'todo_list',
    arguments: { status: 'all' },
  });
  assert.equal(listRes.structuredContent.items.length, 1);
  assert.equal(listRes.structuredContent.items[0].kind, 'memo');
  assert.equal(listRes.structuredContent.items[0].pinned, true);
});

test('agy-todo MCP App end-to-end protocol & workflow', async (t) => {
  assert.ok(fs.existsSync(serverEntry), 'dist/mcp-server.mjs must exist (run npm run build first)');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-todo-test-'));
  const client = new McpTestClient(tmpDir, ['--no-welcome-seed']);

  t.after(async () => {
    await client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  // 1. Handshake
  const initRes = await client.request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'agy-todo-test', version: '1.0.0' },
  });
  assert.equal(initRes.serverInfo.name, 'agy-todo');
  assert.ok(initRes.capabilities.tools);
  assert.ok(initRes.capabilities.resources);
  client.notify('notifications/initialized', {});

  // 2. Tools list & MCP App metadata
  const listToolsRes = await client.request('tools/list', {});
  const toolMap = new Map(listToolsRes.tools.map((tool) => [tool.name, tool]));
  assert.ok(toolMap.has('todo_open'));
  assert.ok(toolMap.has('todo_list'));
  assert.ok(toolMap.has('todo_add'));
  assert.ok(!toolMap.has('todo_suggest'));
  assert.ok(toolMap.has('todo_update'));
  assert.ok(toolMap.has('todo_delete'));

  const openTool = toolMap.get('todo_open');
  assert.equal(openTool._meta?.ui?.resourceUri, 'ui://agy-todo/app.html');
  const entrypoints = openTool._meta?.['com.google.antigravity/ui']?.entrypoints ?? [];
  assert.ok(entrypoints.some((e) => e.type === 'aux_pane' && e.hideFloatingComposer === true));
  assert.ok(!entrypoints.some((e) => e.type === 'global'));

  const appGetStateTool = toolMap.get('app_get_state');
  assert.deepEqual(appGetStateTool?._meta?.ui?.visibility, ['app']);

  // 3. UI Resource
  const readRes = await client.request('resources/read', { uri: 'ui://agy-todo/app.html' });
  assert.equal(readRes.contents.length, 1);
  assert.equal(readRes.contents[0].mimeType, 'text/html;profile=mcp-app');
  const html = readRes.contents[0].text;
  assert.ok(html.length > 1000, 'UI HTML must be non-empty bundled document');
  assert.ok(!/<script[^>]+src=/i.test(html), 'UI HTML must not reference external scripts');
  assert.ok(!/<link[^>]+rel=["']stylesheet["']/i.test(html), 'UI HTML must not reference external stylesheets');

  // 4. Add todo and memo
  const addTodo = await client.request('tools/call', {
    name: 'todo_add',
    arguments: {
      title: 'Finish auth refactor',
      kind: 'todo',
      status: 'in_progress',
      priority: 'high',
      tags: ['#auth', 'backend'],
      notes: 'Halfway through token refresh',
      subtasks: ['Update middleware', 'Run integration tests'],
    },
  });
  const todoId = addTodo.structuredContent.item.id;
  assert.equal(addTodo.structuredContent.item.kind, 'todo');
  assert.deepEqual(addTodo.structuredContent.item.tags, ['auth', 'backend']);

  const addMemo = await client.request('tools/call', {
    name: 'todo_add',
    arguments: {
      title: 'Remember legacy clients still send X-Auth-Token',
      kind: 'memo',
      tags: ['auth'],
    },
  });
  const memoId = addMemo.structuredContent.item.id;
  assert.equal(addMemo.structuredContent.item.kind, 'memo');

  // 5. Filter by tag returns both todo and memo
  const tagList = await client.request('tools/call', {
    name: 'todo_list',
    arguments: { tag: 'auth', status: 'active' },
  });
  assert.equal(tagList.structuredContent.items.length, 2);
  assert.equal(tagList.structuredContent.settings.aiAutoManage, true);

  // 6. Custom tags & Aging vs Count sorting
  await client.request('tools/call', {
    name: 'app_add_tag',
    arguments: { name: '#custom-temp' },
  });
  let stateAfterTag = await client.request('tools/call', { name: 'app_get_state', arguments: {} });
  assert.ok(stateAfterTag.structuredContent.tagInfos.some((ti) => ti.name === 'custom-temp' && ti.custom === true));

  await client.request('tools/call', {
    name: 'app_delete_tag',
    arguments: { name: 'custom-temp' },
  });
  stateAfterTag = await client.request('tools/call', { name: 'app_get_state', arguments: {} });
  assert.ok(!stateAfterTag.structuredContent.tagInfos.some((ti) => ti.name === 'custom-temp'));

  // Toggle settings cleanly
  const disabledRes = await client.request('tools/call', {
    name: 'app_update_settings',
    arguments: { aiAutoManage: false, staleDays: 5, tagSortMode: 'count' },
  });
  assert.equal(disabledRes.structuredContent.settings.aiAutoManage, false);
  assert.equal(disabledRes.structuredContent.settings.staleDays, 5);
  assert.equal(disabledRes.structuredContent.settings.tagSortMode, 'count');
  assert.equal(disabledRes.structuredContent.tagInfos[0].name, 'auth');

  // Re-enable and verify aging sort puts a newly touched tag above a 20-day-old tag
  await client.request('tools/call', {
    name: 'app_update_settings',
    arguments: { aiAutoManage: true, tagSortMode: 'aging' },
  });
  const freshTagItem = await client.request('tools/call', {
    name: 'todo_add',
    arguments: { title: 'Fresh tag check', tags: ['hot'] },
  });
  const oldTagStorePath = path.join(tmpDir, 'store.json');
  const agedStore = JSON.parse(fs.readFileSync(oldTagStorePath, 'utf8'));
  const oldTs = new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString();
  for (const it of agedStore.items) {
    if (it.id !== freshTagItem.structuredContent.item.id) {
      it.lastTouchedAt = oldTs;
      it.updatedAt = oldTs;
    }
  }
  for (const rec of agedStore.tagRegistry ?? []) {
    if (rec.name !== 'hot') rec.lastUsedAt = oldTs;
  }
  fs.writeFileSync(oldTagStorePath, JSON.stringify(agedStore, null, 2), 'utf8');

  const agingState = await client.request('tools/call', { name: 'app_get_state', arguments: {} });
  assert.equal(agingState.structuredContent.tagInfos[0].name, 'hot');
  await client.request('tools/call', {
    name: 'app_update_settings',
    arguments: { tagSortMode: 'count' },
  });
  const countState = await client.request('tools/call', { name: 'app_get_state', arguments: {} });
  assert.equal(countState.structuredContent.tagInfos[0].name, 'auth');

  // 7. Convert memo <-> todo
  const convRes = await client.request('tools/call', {
    name: 'app_convert_kind',
    arguments: { id: memoId, targetKind: 'todo' },
  });
  const converted = convRes.structuredContent.items.find((i) => i.id === memoId);
  assert.equal(converted.kind, 'todo');

  // 8. Complete, clear completed, and undo
  await client.request('tools/call', {
    name: 'todo_update',
    arguments: { id: todoId, status: 'done' },
  });
  const clearedRes = await client.request('tools/call', {
    name: 'app_clear_completed',
    arguments: {},
  });
  assert.equal(clearedRes.structuredContent.stats.doneCount, 0);
  assert.equal(clearedRes.structuredContent.canUndoClear, true);

  const undoRes = await client.request('tools/call', {
    name: 'app_undo_clear_completed',
    arguments: {},
  });
  assert.equal(undoRes.structuredContent.stats.doneCount, 1);
  assert.equal(undoRes.structuredContent.canUndoClear, false);

  // 9. Stale detection & snooze
  const storePath = path.join(tmpDir, 'store.json');
  const rawStore = JSON.parse(fs.readFileSync(storePath, 'utf8'));
  const oldIso = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();
  const target = rawStore.items.find((i) => i.id === memoId);
  target.lastTouchedAt = oldIso;
  target.updatedAt = oldIso;
  fs.writeFileSync(storePath, JSON.stringify(rawStore, null, 2), 'utf8');

  const staleState = await client.request('tools/call', {
    name: 'app_get_state',
    arguments: {},
  });
  assert.equal(staleState.structuredContent.staleMap[memoId].isStale, true);
  assert.ok(staleState.structuredContent.staleMap[memoId].daysElapsed >= 9);

  const snoozed = await client.request('tools/call', {
    name: 'app_snooze_item',
    arguments: { id: memoId, days: 7 },
  });
  assert.equal(snoozed.structuredContent.staleMap[memoId].isStale, false);
  assert.equal(snoozed.structuredContent.staleMap[memoId].isSnoozed, true);

  // 10. Markdown backup synced
  const mdPath = path.join(tmpDir, 'todos.md');
  assert.ok(fs.existsSync(mdPath));
  const mdText = fs.readFileSync(mdPath, 'utf8');
  assert.ok(mdText.includes('Finish auth refactor'));
  assert.ok(mdText.includes('#auth'));
  assert.ok(!mdText.includes('Pending AI Suggestions'));
});
