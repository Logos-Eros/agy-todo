import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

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
  assert.equal(listRes.structuredContent.items[0].planForTag, undefined);
});

async function testStore(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-todo-progress-'));
  const client = new McpTestClient(dir, ['--no-welcome-seed']);
  t.after(async () => {
    await client.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  await client.request('initialize', {
    protocolVersion: '2025-03-26',
    capabilities: {},
    clientInfo: { name: 'agy-todo-progress-test', version: '1.0.0' },
  });
  client.notify('notifications/initialized');
  const call = async (name, args = {}) => {
    const result = await client.request('tools/call', { name, arguments: args });
    if (result.isError) throw new Error(result.content[0].text);
    return result.structuredContent;
  };
  const file = path.join(dir, 'store.json');
  const load = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const save = (data) => fs.writeFileSync(file, JSON.stringify(data), 'utf8');
  const markdown = () => fs.readFileSync(path.join(dir, 'todos.md'), 'utf8');
  return { dir, call, load, save, markdown };
}

test('old memos stay out of panel, MCP, backup and startup stale counts', async (t) => {
  const { dir, call, load, save, markdown } = await testStore(t);
  const old = new Date(Date.now() - 12 * 86400000).toISOString();
  save({
    version: 1,
    items: [
      { id: 'memo', title: 'Old memo', kind: 'memo', updatedAt: old, pinned: true },
      { id: 'todo', title: 'Old todo', kind: 'todo', updatedAt: old },
    ],
  });
  const view = await call('app_get_state');
  assert.equal(view.stats.staleCount, 1);
  assert.equal(view.staleMap.memo.isStale, false);
  assert.equal(view.staleMap.todo.daysElapsed, 12);
  assert.deepEqual((await call('todo_list', { staleOnly: true })).items.map((i) => i.id), ['todo']);
  const edited = await call('todo_update', { id: 'memo', notes: 'Still useful' });
  assert.equal(edited.item.lastTouchedAt, old);
  assert.equal(load().version, 1);
  assert.doesNotMatch(markdown(), /Old memo.*stale:/);
  assert.match(markdown(), /Old todo.*stale:12d/);

  // Exercise notification selection without sending a desktop notification.
  const bundle = await build({
    stdin: {
      contents: "export { TodoStore } from './src/store.ts'; export { evaluateStartupSummary } from './src/startup-notify.ts';",
      resolveDir: rootDir,
    },
    bundle: true, platform: 'node', format: 'esm', write: false,
  });
  const { TodoStore, evaluateStartupSummary } = await import(
    'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64')
  );
  const store = new TodoStore(dir);
  const summary = evaluateStartupSummary(store);
  assert.equal(summary.staleCount, 1);
  assert.match(summary.body, /Old todo/);
  assert.doesNotMatch(summary.body, /Old memo/);
  await call('todo_update', { id: 'todo', snoozeDays: 1 });
  assert.equal(evaluateStartupSummary(store).shouldNotify, false);
  assert.equal(evaluateStartupSummary(store, { now: Date.now() + 2 * 86400000 }).staleCount, 1);
});

test('edits and both snooze routes preserve progress, only real advances reset it', async (t) => {
  const { call, load, save, markdown } = await testStore(t);
  const { item } = await call('todo_add', {
    title: 'Review', nextStep: ' Read spec ', subtasks: ['Read', 'Test'],
  });
  const { id } = item;
  const old = '2020-01-01T00:00:00.000Z';
  const age = () => {
    const data = load();
    data.items[0].updatedAt = data.items[0].lastTouchedAt = old;
    save(data);
  };
  const check = async (name, args, progress) => {
    age();
    await call(name, args);
    const updated = load().items[0];
    assert.notEqual(updated.updatedAt, old);
    assert.equal(updated.lastTouchedAt, progress ? updated.updatedAt : old, JSON.stringify(args));
    return updated;
  };
  assert.equal(load().items[0].nextStep, 'Read spec');
  assert.match(markdown(), /Next step: Read spec/);
  const snoozed = await check('todo_update', { id, snoozeDays: 7 }, false);
  assert.ok(Date.parse(snoozed.snoozedUntil) > Date.now());
  const edit = await check('app_update_item', {
    id, status: 'todo', title: 'Review API', priority: 'low', tags: ['test'],
    pinned: true, dueDate: '2030-01-02', notes: 'Context', nextStep: 'Read spec',
  }, false);
  assert.equal(edit.snoozedUntil, snoozed.snoozedUntil);
  assert.equal((await check('todo_update', { id, status: 'in_progress' }, true)).snoozedUntil, undefined);
  const appSnooze = await check('app_snooze_item', { id, days: 7 }, false);
  assert.ok(Date.parse(appSnooze.snoozedUntil) > Date.now());
  const unchanged = await check('todo_update', { id, status: 'in_progress', notes: 'Edit' }, false);
  assert.equal(unchanged.snoozedUntil, appSnooze.snoozedUntil);
  const resume = await check('app_update_item', { id, status: 'in_progress', touch: true }, true);
  assert.equal(resume.snoozedUntil, undefined);
  const toggle = { itemId: id, subtaskId: item.subtasks[0].id };
  await check('app_toggle_subtask', toggle, true);
  await check('app_toggle_subtask', toggle, false);
  const subtasks = [{ text: 'Read', done: true }, { text: 'Test' }];
  await check('todo_update', { id, subtasks }, true);
  await check('todo_update', { id, subtasks }, false);
  await check('app_update_item', { id, subtasks: [...subtasks, { text: 'New' }] }, false);
  await check('app_update_item', { id, nextStep: 'Run smoke tests' }, true);
  assert.match(markdown(), /Next step: Run smoke tests/);
  assert.equal((await call('todo_list', { query: 'smoke' })).items[0].id, id);
  await check('todo_update', { id, nextStep: 'Verify output' }, true);
  assert.equal((await call('app_get_state')).items[0].nextStep, 'Verify output');
  await call('todo_update', { id, nextStep: null });
  assert.doesNotMatch(markdown(), /Next step:/);
  assert.equal(load().items[0].subtasks.length, 3);
});

test('explicit memo plans are unique per tag, independent of pins, and safe across undo', async (t) => {
  const { call, load, save, markdown } = await testStore(t);
  const first = (await call('todo_add', {
    kind: 'memo', title: 'First', tags: ['API'], pinned: true, planForTag: '#api',
  })).item;
  assert.equal(first.planForTag, 'API');
  const data = load();
  const old = '2020-01-01T00:00:00.000Z';
  data.items[0].lastTouchedAt = data.items[0].updatedAt = old;
  save(data);
  const view = await call('app_create_item', {
    kind: 'memo', title: 'Second', tags: ['api', 'UI'], nextStep: 'Draft', planForTag: 'API',
  });
  const id = view.createdId;
  const replaced = view.items.find((i) => i.id === first.id);
  assert.equal(replaced.planForTag, undefined);
  assert.equal(replaced.pinned, true);
  assert.equal(replaced.lastTouchedAt, old);
  assert.notEqual(replaced.updatedAt, old);
  const second = view.items.find((i) => i.id === id);
  assert.equal(second.planForTag, 'api');
  assert.equal(second.nextStep, 'Draft');
  assert.equal(second.pinned, false);
  assert.match(markdown(), /Second.*plan:#api/);
  await call('app_update_item', { id, planForTag: 'ui' });
  const plan = await call('todo_update', { id: first.id, planForTag: 'api' });
  assert.equal(plan.item.lastTouchedAt, old);
  assert.equal(plan.state.items.filter((i) => i.planForTag).length, 2);
  await assert.rejects(call('todo_update', { id, planForTag: 'missing' }), /planForTag/);
  await assert.rejects(call('todo_add', { title: 'Todo', tags: ['api'], planForTag: 'api' }), /planForTag/);
  await call('todo_update', { id: first.id, status: 'done' });
  await call('app_clear_completed');
  await call('app_update_item', { id, planForTag: 'api' });
  const restored = await call('app_undo_clear_completed');
  assert.deepEqual(restored.items.filter((i) => i.planForTag).map((i) => i.id), [id]);
  assert.equal((await call('todo_update', { id, planForTag: null })).item.planForTag, undefined);
  await call('app_update_item', { id, planForTag: 'UI' });
  assert.equal((await call('todo_update', { id, tags: ['api'] })).item.planForTag, undefined);
  await call('todo_update', { id, planForTag: 'api' });
  await call('app_convert_kind', { id });
  assert.equal(load().items.find((i) => i.id === id).planForTag, undefined);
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
