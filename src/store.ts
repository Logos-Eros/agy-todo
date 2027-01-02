import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type {
  CreateItemInput,
  ItemKind,
  ItemPriority,
  ItemStatus,
  LanguageSetting,
  ListFilter,
  StaleInfo,
  StartupNotifyMode,
  StoreData,
  Subtask,
  TagRecord,
  TagSortMode,
  TagViewInfo,
  TodoItem,
  TodoSettings,
  UpdateItemInput,
  ViewState,
} from './types.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const STORE_FILENAME = 'store.json';
const MARKDOWN_FILENAME = 'todos.md';

const VALID_KINDS = new Set<ItemKind>(['todo', 'memo']);
const VALID_STATUSES = new Set<ItemStatus>(['todo', 'in_progress', 'done']);
const VALID_PRIORITIES = new Set<ItemPriority>(['high', 'medium', 'low']);
const VALID_NOTIFY_MODES = new Set<StartupNotifyMode>([
  'active_and_stale',
  'active_only',
  'silent',
]);
const VALID_LANGUAGES = new Set<LanguageSetting>(['auto', 'zh', 'en']);
const VALID_TAG_SORT_MODES = new Set<TagSortMode>(['aging', 'count']);
const AGING_HALF_LIFE_DAYS = 7;

export const DEFAULT_SETTINGS: TodoSettings = {
  aiAutoManage: true,
  staleDays: 7,
  startupNotifyMode: 'active_and_stale',
  notifyCooldownMinutes: 30,
  tagSortMode: 'aging',
  language: 'auto',
};

export function createEmptyStore(): StoreData {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    items: [],
    tagRegistry: [],
    runtime: {},
  };
}

export function resolveDataDir(
  argv: string[] = process.argv.slice(2),
  env: NodeJS.ProcessEnv = process.env,
): string {
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg.startsWith('--data-dir=')) {
      const value = arg.slice('--data-dir='.length).trim();
      if (value) return path.resolve(value);
    } else if (arg === '--data-dir' && argv[i + 1]) {
      return path.resolve(argv[i + 1].trim());
    }
  }
  const envDir = env.AGY_TODO_DATA_DIR?.trim();
  if (envDir) return path.resolve(envDir);
  return path.join(os.homedir(), '.gemini', 'config', 'plugins-data', 'agy-todo');
}

function makeId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(6).toString('hex')}`;
}

export function normalizeTags(raw?: string[]): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const cleaned = entry.trim().replace(/^#+/, '').replace(/\s+/g, '-');
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }
  return out;
}

function normalizeDateString(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return undefined;
  return new Date(parsed).toISOString().slice(0, 10);
}

function normalizeSubtasks(
  raw?: Array<string | { id?: string; text: string; done?: boolean }>,
): Subtask[] {
  if (!Array.isArray(raw)) return [];
  const out: Subtask[] = [];
  for (const entry of raw) {
    if (typeof entry === 'string') {
      const text = entry.trim();
      if (text) out.push({ id: makeId('st'), text, done: false });
    } else if (entry && typeof entry === 'object' && typeof entry.text === 'string') {
      const text = entry.text.trim();
      if (!text) continue;
      out.push({
        id: typeof entry.id === 'string' && entry.id.trim() ? entry.id.trim() : makeId('st'),
        text,
        done: Boolean(entry.done),
      });
    }
  }
  return out;
}

function normalizeOptionalText(raw?: string | null): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  return trimmed || undefined;
}

function planTag(kind: ItemKind, tags: string[], raw?: string | null): string | undefined {
  if (kind !== 'memo' || !raw) return undefined;
  const key = normalizeTags([raw])[0]?.toLowerCase();
  return tags.find((tag) => tag.toLowerCase() === key);
}

function assignPlan(items: TodoItem[], item: TodoItem, raw: string | null | undefined, nowIso: string): void {
  item.planForTag = planTag(item.kind, item.tags, raw);
  if (!item.planForTag) {
    if (raw?.trim()) throw new Error('planForTag must match a tag on a memo');
    return;
  }
  const key = item.planForTag.toLowerCase();
  for (const other of items) {
    if (other.id !== item.id && other.planForTag?.toLowerCase() === key) {
      other.planForTag = undefined;
      other.updatedAt = nowIso;
    }
  }
}

function dedupePlans(items: TodoItem[]): void {
  const seen = new Set<string>();
  for (const item of items) {
    const key = item.planForTag?.toLowerCase();
    if (!key) continue;
    if (seen.has(key)) item.planForTag = undefined;
    seen.add(key);
  }
}

function normalizeSettings(raw?: Partial<TodoSettings>): TodoSettings {
  const s = raw ?? {};
  const staleDaysNum = Number(s.staleDays);
  const cooldownNum = Number(s.notifyCooldownMinutes);
  return {
    aiAutoManage:
      typeof s.aiAutoManage === 'boolean' ? s.aiAutoManage : DEFAULT_SETTINGS.aiAutoManage,
    staleDays:
      Number.isFinite(staleDaysNum) && staleDaysNum >= 1 && staleDaysNum <= 365
        ? Math.round(staleDaysNum)
        : DEFAULT_SETTINGS.staleDays,
    startupNotifyMode:
      s.startupNotifyMode && VALID_NOTIFY_MODES.has(s.startupNotifyMode)
        ? s.startupNotifyMode
        : DEFAULT_SETTINGS.startupNotifyMode,
    notifyCooldownMinutes:
      Number.isFinite(cooldownNum) && cooldownNum >= 0 && cooldownNum <= 1440
        ? Math.round(cooldownNum)
        : DEFAULT_SETTINGS.notifyCooldownMinutes,
    tagSortMode:
      s.tagSortMode && VALID_TAG_SORT_MODES.has(s.tagSortMode)
        ? s.tagSortMode
        : DEFAULT_SETTINGS.tagSortMode,
    language:
      s.language && VALID_LANGUAGES.has(s.language) ? s.language : DEFAULT_SETTINGS.language,
    customExportPath: normalizeOptionalText(s.customExportPath),
  };
}

function normalizeTagRegistry(raw?: unknown): TagRecord[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, TagRecord>();
  const nowIso = new Date().toISOString();
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object') continue;
    const obj = entry as Partial<TagRecord>;
    if (typeof obj.name !== 'string') continue;
    const cleaned = normalizeTags([obj.name])[0];
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    const lastUsedAt =
      typeof obj.lastUsedAt === 'string' && !Number.isNaN(Date.parse(obj.lastUsedAt))
        ? obj.lastUsedAt
        : nowIso;
    const usageCount =
      typeof obj.usageCount === 'number' && Number.isFinite(obj.usageCount) && obj.usageCount >= 0
        ? Math.round(obj.usageCount)
        : 0;
    const prev = byKey.get(key);
    if (prev) {
      prev.usageCount = Math.max(prev.usageCount, usageCount);
      if (Date.parse(lastUsedAt) > Date.parse(prev.lastUsedAt)) prev.lastUsedAt = lastUsedAt;
      prev.custom = Boolean(prev.custom || obj.custom);
    } else {
      byKey.set(key, {
        name: cleaned,
        usageCount,
        lastUsedAt,
        custom: Boolean(obj.custom),
      });
    }
  }
  return [...byKey.values()];
}

function touchTags(data: StoreData, tags: string[], nowIso: string, markCustom = false): void {
  const byKey = new Map<string, TagRecord>(
    data.tagRegistry.map((r) => [r.name.toLowerCase(), r]),
  );
  for (const raw of normalizeTags(tags)) {
    const key = raw.toLowerCase();
    const existing = byKey.get(key);
    if (existing) {
      existing.usageCount += 1;
      existing.lastUsedAt = nowIso;
      if (markCustom) existing.custom = true;
    } else {
      const rec: TagRecord = {
        name: raw,
        usageCount: 1,
        lastUsedAt: nowIso,
        custom: markCustom,
      };
      data.tagRegistry.push(rec);
      byKey.set(key, rec);
    }
  }
}

export function computeTagInfos(
  items: TodoItem[],
  registry: TagRecord[],
  sortMode: TagSortMode,
  nowMs: number = Date.now(),
): TagViewInfo[] {
  const map = new Map<
    string,
    {
      name: string;
      itemCount: number;
      usageCount: number;
      lastUsedMs: number;
      itemDecaySum: number;
      custom: boolean;
    }
  >();

  for (const rec of registry) {
    const key = rec.name.toLowerCase();
    const ms = Date.parse(rec.lastUsedAt);
    map.set(key, {
      name: rec.name,
      itemCount: 0,
      usageCount: rec.usageCount,
      lastUsedMs: Number.isNaN(ms) ? nowMs : ms,
      itemDecaySum: 0,
      custom: Boolean(rec.custom),
    });
  }

  for (const item of items) {
    const touchMs = Date.parse(item.lastTouchedAt || item.updatedAt || item.createdAt);
    const validMs = Number.isNaN(touchMs) ? nowMs : touchMs;
    const days = Math.max(0, (nowMs - validMs) / MS_PER_DAY);
    const weight = item.status === 'done' ? 0.4 : 1.5;
    const decay = weight * Math.pow(0.5, days / AGING_HALF_LIFE_DAYS);

    for (const tag of item.tags) {
      const key = tag.toLowerCase();
      let entry = map.get(key);
      if (!entry) {
        entry = {
          name: tag,
          itemCount: 0,
          usageCount: 0,
          lastUsedMs: validMs,
          itemDecaySum: 0,
          custom: false,
        };
        map.set(key, entry);
      }
      entry.itemCount += 1;
      entry.itemDecaySum += decay;
      if (validMs > entry.lastUsedMs) entry.lastUsedMs = validMs;
    }
  }

  const out: TagViewInfo[] = [];
  for (const entry of map.values()) {
    const usageCount = Math.max(entry.usageCount, entry.itemCount);
    const daysSinceLast = Math.max(0, (nowMs - entry.lastUsedMs) / MS_PER_DAY);
    const recencyFactor = Math.pow(0.5, daysSinceLast / AGING_HALF_LIFE_DAYS);
    const usageBoost = (Math.min(usageCount, 20) * 0.35 + (entry.custom ? 0.5 : 0)) * recencyFactor;
    const agingScore = Math.round((entry.itemDecaySum + usageBoost) * 1000) / 1000;
    out.push({
      name: entry.name,
      itemCount: entry.itemCount,
      usageCount,
      lastUsedAt: new Date(entry.lastUsedMs).toISOString(),
      agingScore,
      custom: entry.custom,
    });
  }

  out.sort((a, b) => {
    if (sortMode === 'count') {
      if (b.itemCount !== a.itemCount) return b.itemCount - a.itemCount;
      if (b.agingScore !== a.agingScore) return b.agingScore - a.agingScore;
      return a.name.localeCompare(b.name);
    }
    if (b.agingScore !== a.agingScore) return b.agingScore - a.agingScore;
    const dt = Date.parse(b.lastUsedAt) - Date.parse(a.lastUsedAt);
    if (dt !== 0) return dt;
    return a.name.localeCompare(b.name);
  });

  return out;
}

export function createWelcomeGuideInput(lang: 'zh' | 'en' = 'zh'): CreateItemInput {
  if (lang === 'en') {
    return {
      kind: 'memo',
      title: 'Quick Start: Using agy-todo in 1 Minute',
      priority: 'medium',
      pinned: true,
      tags: ['guide'],
      notes: [
        'Welcome! This panel keeps track of everything unfinished inside Antigravity — local-only, no cloud account, no phone spam.',
        '',
        '1. Two ways to add items:',
        '   - Click "+ New" at the top right to open the quick add popup.',
        '   - Just tell AI in chat: "Add a todo: ..." or "Keep this in mind: ..." (saved as a Memo).',
        '',
        '2. Let AI organize a chat:',
        '   - Say: "Summarize this chat into short todos in agy-todo."',
        '   - AI will only create items when you ask, never behind your back.',
        '',
        '3. Keep things clean with dropdowns:',
        '   - Use the category dropdown to switch between Active / In Progress / Todo / Memos / Stale / Done.',
        '   - Open the Tags dropdown to multi-select tags, create custom tags, and toggle Aging (recent heat) vs Count sorting.',
        '',
        '4. Click any item to open its clean detail popup (read notes, check subtasks, or send it to chat). Click "Edit" in the top right of the popup to modify fields.',
        '',
        'Done reading? Check it off or delete it anytime.',
      ].join('\n'),
      subtasks: [
        'Try clicking "+ New" to create your first todo',
        'Open the Tags dropdown and switch between Aging and Count sort',
        'Open Settings to adjust stale days and test desktop notifications',
      ],
    };
  }
  return {
    kind: 'memo',
    title: '新手上手：1 分钟用懂 agy-todo',
    priority: 'medium',
    pinned: true,
    tags: ['使用指南'],
    notes: [
      '欢迎使用 agy-todo！这是一个安静的本地待办面板，只管你在反重力里还没做完的事：不联网、不推手机、不往聊天框塞刷屏提醒。',
      '',
      '一、怎么记东西',
      '- 手动记：点右上角「+ 新建」，弹出小窗口填写标题、选待办或备忘、勾选标签即可。',
      '- 嘴上说：直接在聊天里说「加个待办：xxx」或「帮我记着：xxx」（会自动存成备忘）。',
      '- 让 AI 帮你整理：聊完一段后说「帮我整理一下对话内容，生成简短待办」，AI 只会在你开口时写入，绝不擅自乱加。',
      '',
      '二、怎么找东西不花眼',
      '- 左上分类下拉框：切换「未完成 / 进行中 / 待办 / 备忘 / 久未更新 / 已完成」。',
      '- 标签下拉框：可多选勾选标签筛选、底部直接新建标签，还能切换「老化排序（近期常用靠前）」或「按数量排序」。',
      '- 放大镜按钮：平时收起，想搜关键词再点开。',
      '',
      '三、怎么用顺手的小联动',
      '- 点任意条目弹出独立查看小窗，阅读备注、勾选子步骤，还能一键「发给对话 / 挂上下文 / 新对话处理」；点小窗右上角「编辑」才会进入修改模式，防止误删。',
      '- 很久没动的任务会自动标黄提醒你：继续做、标完成、推迟 7 天或删掉。',
      '- 右上角「⚙ 设置」里可以开/关 AI 自动标完成、调滞留天数、配置启动桌面提醒和测试通知。',
      '',
      '看完这篇直接勾选完成或删掉就行，有需要也能在设置里随时重新生成。',
    ].join('\n'),
    subtasks: [
      '点右上角「+ 新建」记下你的第一条待办',
      '点开「标签」下拉框，试试新建标签和切换老化/数量排序',
      '点开右上角「⚙ 设置」，试试「测试桌面通知」',
    ],
  };
}

function normalizeItem(raw: Partial<TodoItem>, nowIso: string): TodoItem | null {
  if (!raw || typeof raw.title !== 'string' || !raw.title.trim()) return null;
  const kind: ItemKind = raw.kind && VALID_KINDS.has(raw.kind) ? raw.kind : 'todo';
  const status: ItemStatus =
    raw.status && VALID_STATUSES.has(raw.status) ? raw.status : 'todo';
  const priority: ItemPriority =
    raw.priority && VALID_PRIORITIES.has(raw.priority) ? raw.priority : 'medium';
  const createdAt = typeof raw.createdAt === 'string' && !Number.isNaN(Date.parse(raw.createdAt))
    ? raw.createdAt
    : nowIso;
  const updatedAt = typeof raw.updatedAt === 'string' && !Number.isNaN(Date.parse(raw.updatedAt))
    ? raw.updatedAt
    : createdAt;
  const lastTouchedAt =
    typeof raw.lastTouchedAt === 'string' && !Number.isNaN(Date.parse(raw.lastTouchedAt))
      ? raw.lastTouchedAt
      : updatedAt;

  const tags = normalizeTags(raw.tags);
  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : makeId(kind === 'memo' ? 'm' : 't'),
    kind,
    title: raw.title.trim(),
    status,
    priority,
    tags,
    planForTag: planTag(kind, tags, raw.planForTag),
    nextStep: normalizeOptionalText(raw.nextStep),
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    subtasks: normalizeSubtasks(raw.subtasks),
    dueDate: normalizeDateString(raw.dueDate),
    workspace: normalizeOptionalText(raw.workspace),
    filePath: normalizeOptionalText(raw.filePath),
    sourceConversationId: normalizeOptionalText(raw.sourceConversationId),
    sourceConversationTitle: normalizeOptionalText(raw.sourceConversationTitle),
    pinned: Boolean(raw.pinned),
    createdAt,
    updatedAt,
    lastTouchedAt,
    snoozedUntil:
      typeof raw.snoozedUntil === 'string' && !Number.isNaN(Date.parse(raw.snoozedUntil))
        ? raw.snoozedUntil
        : undefined,
    completedAt:
      status === 'done' &&
      typeof raw.completedAt === 'string' &&
      !Number.isNaN(Date.parse(raw.completedAt))
        ? raw.completedAt
        : status === 'done'
          ? updatedAt
          : undefined,
  };
}

export function getStaleInfo(
  item: TodoItem,
  staleDays: number,
  nowMs: number = Date.now(),
): StaleInfo {
  if (item.kind === 'memo' || item.status === 'done') {
    return { isStale: false, daysElapsed: 0, isSnoozed: false };
  }
  const refTime = Date.parse(item.lastTouchedAt || item.updatedAt || item.createdAt);
  const daysElapsed = Number.isNaN(refTime)
    ? 0
    : Math.max(0, Math.floor((nowMs - refTime) / MS_PER_DAY));
  const snoozeTime = item.snoozedUntil ? Date.parse(item.snoozedUntil) : NaN;
  const isSnoozed = !Number.isNaN(snoozeTime) && snoozeTime > nowMs;
  const isStale = !isSnoozed && daysElapsed >= Math.max(1, staleDays);
  return { isStale, daysElapsed, isSnoozed };
}

export function isDueTodayOrOverdue(item: TodoItem, nowMs: number = Date.now()): boolean {
  if (item.status === 'done' || !item.dueDate) return false;
  const today = toLocalDateString(nowMs);
  return item.dueDate <= today;
}

export function toLocalDateString(ms: number = Date.now()): string {
  const d = new Date(ms);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function priorityRank(p: ItemPriority): number {
  return p === 'high' ? 0 : p === 'medium' ? 1 : 2;
}

function statusRank(s: ItemStatus): number {
  return s === 'in_progress' ? 0 : s === 'todo' ? 1 : 2;
}

function sortItems(items: TodoItem[]): TodoItem[] {
  return [...items].sort((a, b) => {
    const sr = statusRank(a.status) - statusRank(b.status);
    if (sr !== 0) return sr;
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    const pr = priorityRank(a.priority) - priorityRank(b.priority);
    if (pr !== 0) return pr;
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt);
  });
}

function atomicWriteFile(filePath: string, content: string): void {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = path.join(
    dir,
    `.${path.basename(filePath)}.${process.pid}.${crypto.randomBytes(4).toString('hex')}.tmp`,
  );
  fs.writeFileSync(tmpPath, content, 'utf8');
  try {
    fs.renameSync(tmpPath, filePath);
  } catch {
    try {
      fs.copyFileSync(tmpPath, filePath);
    } finally {
      try {
        fs.unlinkSync(tmpPath);
      } catch {
        // ignore cleanup error
      }
    }
  }
}

export function renderMarkdownBackup(data: StoreData, nowMs: number = Date.now()): string {
  const lines: string[] = [];
  const generated = new Date(nowMs).toISOString();
  lines.push('# agy-todo');
  lines.push('');
  lines.push(`> Updated: ${generated}`);
  lines.push('');

  const items = sortItems(data.items);
  const inProgress = items.filter((i) => i.kind === 'todo' && i.status === 'in_progress');
  const todos = items.filter((i) => i.kind === 'todo' && i.status === 'todo');
  const memos = items.filter((i) => i.kind === 'memo' && i.status !== 'done');
  const done = items.filter((i) => i.status === 'done');

  const formatItem = (item: TodoItem): string[] => {
    const mark = item.status === 'done' ? 'x' : item.status === 'in_progress' ? '~' : ' ';
    const badges: string[] = [];
    if (item.pinned) badges.push('pinned');
    if (item.planForTag) badges.push(`plan:#${item.planForTag}`);
    if (item.priority === 'high') badges.push('HIGH');
    else if (item.priority === 'low') badges.push('low');
    if (item.dueDate) badges.push(`due:${item.dueDate}`);
    const stale = getStaleInfo(item, data.settings.staleDays, nowMs);
    if (stale.isStale) badges.push(`stale:${stale.daysElapsed}d`);
    const tagStr = item.tags.length > 0 ? ' ' + item.tags.map((t) => `#${t}`).join(' ') : '';
    const badgeStr = badges.length > 0 ? ` [${badges.join(', ')}]` : '';
    const out = [`- [${mark}] ${item.title}${badgeStr}${tagStr}`];
    if (item.nextStep) out.push(`  - Next step: ${item.nextStep.replace(/\r?\n/g, '\n    ')}`);
    if (item.notes.trim()) {
      for (const noteLine of item.notes.trim().split(/\r?\n/)) {
        out.push(`  - ${noteLine}`);
      }
    }
    for (const st of item.subtasks) {
      out.push(`  - [${st.done ? 'x' : ' '}] ${st.text}`);
    }
    if (item.filePath) out.push(`  - File: \`${item.filePath}\``);
    if (item.sourceConversationTitle || item.sourceConversationId) {
      const label = item.sourceConversationTitle || item.sourceConversationId;
      out.push(`  - Source: ${label} (${item.sourceConversationId || ''})`.trim());
    }
    return out;
  };

  lines.push(`## In Progress (${inProgress.length})`);
  lines.push('');
  if (inProgress.length === 0) lines.push('_None_');
  else inProgress.forEach((item) => lines.push(...formatItem(item)));
  lines.push('');

  lines.push(`## Todos (${todos.length})`);
  lines.push('');
  if (todos.length === 0) lines.push('_None_');
  else todos.forEach((item) => lines.push(...formatItem(item)));
  lines.push('');

  lines.push(`## Memos (${memos.length})`);
  lines.push('');
  if (memos.length === 0) lines.push('_None_');
  else memos.forEach((item) => lines.push(...formatItem(item)));
  lines.push('');

  lines.push(`## Completed (${done.length})`);
  lines.push('');
  if (done.length === 0) lines.push('_None_');
  else done.forEach((item) => lines.push(...formatItem(item)));
  lines.push('');

  return lines.join('\n');
}

export class TodoStore {
  readonly dataDir: string;
  readonly storePath: string;
  readonly markdownPath: string;

  constructor(dataDir: string) {
    this.dataDir = path.resolve(dataDir);
    this.storePath = path.join(this.dataDir, STORE_FILENAME);
    this.markdownPath = path.join(this.dataDir, MARKDOWN_FILENAME);
  }

  load(): StoreData {
    try {
      if (!fs.existsSync(this.storePath)) {
        return createEmptyStore();
      }
      const rawText = fs.readFileSync(this.storePath, 'utf8');
      if (!rawText.trim()) return createEmptyStore();
      const parsed = JSON.parse(rawText) as Partial<StoreData>;
      const nowIso = new Date().toISOString();
      const items = Array.isArray(parsed.items)
        ? parsed.items
            .map((entry) => normalizeItem(entry as Partial<TodoItem>, nowIso))
            .filter((x): x is TodoItem => x !== null)
        : [];
      dedupePlans(items);
      const tagRegistry = normalizeTagRegistry((parsed as Partial<StoreData>).tagRegistry);
      const lastClearedCompleted = Array.isArray(parsed.runtime?.lastClearedCompleted)
        ? parsed.runtime.lastClearedCompleted
            .map((entry) => normalizeItem(entry as Partial<TodoItem>, nowIso))
            .filter((x): x is TodoItem => x !== null)
        : undefined;
      return {
        version: 1,
        settings: normalizeSettings(parsed.settings),
        items,
        tagRegistry,
        runtime: {
          lastStartupNotifyAt:
            typeof parsed.runtime?.lastStartupNotifyAt === 'string'
              ? parsed.runtime.lastStartupNotifyAt
              : undefined,
          lastClearedCompleted:
            lastClearedCompleted && lastClearedCompleted.length > 0
              ? lastClearedCompleted
              : undefined,
        },
      };
    } catch (err) {
      console.error('[agy-todo] Failed to load store.json:', err);
      return createEmptyStore();
    }
  }

  save(data: StoreData, nowMs: number = Date.now()): void {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const payload = JSON.stringify(data, null, 2) + '\n';
    atomicWriteFile(this.storePath, payload);
    const md = renderMarkdownBackup(data, nowMs);
    try {
      atomicWriteFile(this.markdownPath, md);
    } catch (err) {
      console.error('[agy-todo] Failed to write todos.md backup:', err);
    }
    const customPath = data.settings.customExportPath;
    if (customPath && path.resolve(customPath) !== this.markdownPath) {
      try {
        atomicWriteFile(path.resolve(customPath), md);
      } catch (err) {
        console.error('[agy-todo] Failed to write custom export backup:', err);
      }
    }
  }

  computeViewState(nowMs: number = Date.now()): ViewState {
    const data = this.load();
    const items = sortItems(data.items);
    const staleMap: Record<string, StaleInfo> = {};
    const tagSet = new Set<string>();

    let todoCount = 0;
    let inProgressCount = 0;
    let memoCount = 0;
    let doneCount = 0;
    let staleCount = 0;
    let dueTodayOrOverdueCount = 0;

    for (const item of items) {
      const info = getStaleInfo(item, data.settings.staleDays, nowMs);
      staleMap[item.id] = info;
      for (const tag of item.tags) tagSet.add(tag);

      if (item.status === 'done') {
        doneCount += 1;
      } else {
        if (item.kind === 'memo') memoCount += 1;
        else if (item.status === 'in_progress') inProgressCount += 1;
        else todoCount += 1;
        if (info.isStale) staleCount += 1;
        if (isDueTodayOrOverdue(item, nowMs)) dueTodayOrOverdueCount += 1;
      }
    }

    const cleared = data.runtime.lastClearedCompleted ?? [];
    const tagInfos = computeTagInfos(items, data.tagRegistry, data.settings.tagSortMode, nowMs);

    return {
      items,
      settings: data.settings,
      staleMap,
      allTags: tagInfos.map((t) => t.name),
      tagInfos,
      stats: {
        totalActive: todoCount + inProgressCount + memoCount,
        todoCount,
        inProgressCount,
        memoCount,
        doneCount,
        staleCount,
        dueTodayOrOverdueCount,
      },
      canUndoClear: cleared.length > 0,
      clearedCount: cleared.length,
      dataDir: this.dataDir,
      markdownPath: this.markdownPath,
      generatedAt: new Date(nowMs).toISOString(),
    };
  }

  filterItems(filter: ListFilter = {}, nowMs: number = Date.now()): {
    items: TodoItem[];
    staleMap: Record<string, StaleInfo>;
    settings: TodoSettings;
    stats: ViewState['stats'];
  } {
    const view = this.computeViewState(nowMs);
    const kind = filter.kind ?? 'all';
    const status = filter.status ?? 'active';
    const tagLower = filter.tag?.trim().replace(/^#+/, '').toLowerCase() || '';
    const queryLower = filter.query?.trim().toLowerCase() || '';

    const filtered = view.items.filter((item) => {
      if (kind !== 'all' && item.kind !== kind) return false;
      if (status === 'active' && item.status === 'done') return false;
      if (status !== 'active' && status !== 'all' && item.status !== status) return false;
      if (filter.staleOnly && !view.staleMap[item.id]?.isStale) return false;
      if (tagLower && !item.tags.some((t) => t.toLowerCase() === tagLower)) return false;
      if (queryLower) {
        const hay = [
          item.title,
          item.notes,
          item.nextStep ?? '',
          item.tags.join(' '),
          item.subtasks.map((s) => s.text).join(' '),
          item.filePath ?? '',
          item.workspace ?? '',
          item.sourceConversationTitle ?? '',
        ]
          .join('\n')
          .toLowerCase();
        if (!hay.includes(queryLower)) return false;
      }
      return true;
    });

    return {
      items: filtered,
      staleMap: view.staleMap,
      settings: view.settings,
      stats: view.stats,
    };
  }

  addItem(input: CreateItemInput, nowMs: number = Date.now()): TodoItem {
    const title = input.title?.trim();
    if (!title) throw new Error('Title is required');
    const data = this.load();
    const nowIso = new Date(nowMs).toISOString();
    const kind: ItemKind = input.kind && VALID_KINDS.has(input.kind) ? input.kind : 'todo';
    const status: ItemStatus =
      input.status && VALID_STATUSES.has(input.status) ? input.status : 'todo';
    const priority: ItemPriority =
      input.priority && VALID_PRIORITIES.has(input.priority) ? input.priority : 'medium';

    const item: TodoItem = {
      id: makeId(kind === 'memo' ? 'm' : 't'),
      kind,
      title,
      status,
      priority,
      tags: normalizeTags(input.tags),
      notes: typeof input.notes === 'string' ? input.notes : '',
      nextStep: normalizeOptionalText(input.nextStep),
      subtasks: normalizeSubtasks(input.subtasks),
      dueDate: normalizeDateString(input.dueDate),
      workspace: normalizeOptionalText(input.workspace),
      filePath: normalizeOptionalText(input.filePath),
      sourceConversationId: normalizeOptionalText(input.sourceConversationId),
      sourceConversationTitle: normalizeOptionalText(input.sourceConversationTitle),
      pinned: Boolean(input.pinned),
      createdAt: nowIso,
      updatedAt: nowIso,
      lastTouchedAt: nowIso,
      completedAt: status === 'done' ? nowIso : undefined,
    };
    assignPlan(data.items, item, input.planForTag, nowIso);
    data.items.unshift(item);
    touchTags(data, item.tags, nowIso);
    this.save(data, nowMs);
    return item;
  }

  updateItem(input: UpdateItemInput, nowMs: number = Date.now()): TodoItem {
    return this.applyUpdate(this.load(), input, nowMs);
  }

  private applyUpdate(data: StoreData, input: UpdateItemInput, nowMs: number): TodoItem {
    const idx = data.items.findIndex((x) => x.id === input.id);
    if (idx === -1) throw new Error(`Item not found: ${input.id}`);
    const current = data.items[idx];
    const nowIso = new Date(nowMs).toISOString();

    const next: TodoItem = { ...current };
    if (input.kind && VALID_KINDS.has(input.kind)) next.kind = input.kind;
    if (typeof input.title === 'string') {
      const trimmed = input.title.trim();
      if (!trimmed) throw new Error('Title cannot be empty');
      next.title = trimmed;
    }
    if (input.status && input.status !== current.status && VALID_STATUSES.has(input.status)) {
      next.status = input.status;
      if (input.status === 'done') {
        next.completedAt = nowIso;
        next.snoozedUntil = undefined;
      } else {
        next.completedAt = undefined;
      }
    }
    if (input.priority && VALID_PRIORITIES.has(input.priority)) next.priority = input.priority;
    if (input.tags !== undefined) {
      const nextTags = normalizeTags(input.tags);
      next.tags = nextTags;
      touchTags(data, nextTags, nowIso);
    }
    if (input.planForTag !== undefined) {
      assignPlan(data.items, next, input.planForTag, nowIso);
    } else {
      next.planForTag = planTag(next.kind, next.tags, current.planForTag);
    }
    if (input.notes !== undefined) next.notes = typeof input.notes === 'string' ? input.notes : '';
    if (input.nextStep !== undefined) next.nextStep = normalizeOptionalText(input.nextStep);
    let checkedSubtask = false;
    if (input.subtasks !== undefined) {
      // MCP clients may omit ids when resending the whole list.
      const unmatched = new Map(current.subtasks.map((st) => [st.id, st]));
      for (const st of input.subtasks) if (st.id) unmatched.delete(st.id);
      next.subtasks = normalizeSubtasks(input.subtasks.map((st) => {
        if (st.id) return st;
        const prev = [...unmatched.values()].find((s) => s.text === st.text.trim());
        if (!prev) return st;
        unmatched.delete(prev.id);
        return { ...st, id: prev.id };
      }));
      const wasDone = new Set(current.subtasks.filter((s) => s.done).map((s) => s.id));
      checkedSubtask = next.subtasks.some((s) => s.done && !wasDone.has(s.id));
    }
    if (input.dueDate !== undefined) next.dueDate = normalizeDateString(input.dueDate);
    if (input.workspace !== undefined) next.workspace = normalizeOptionalText(input.workspace);
    if (input.filePath !== undefined) next.filePath = normalizeOptionalText(input.filePath);
    if (input.sourceConversationId !== undefined) {
      next.sourceConversationId = normalizeOptionalText(input.sourceConversationId);
    }
    if (input.sourceConversationTitle !== undefined) {
      next.sourceConversationTitle = normalizeOptionalText(input.sourceConversationTitle);
    }
    if (typeof input.pinned === 'boolean') next.pinned = input.pinned;

    if (typeof input.snoozeDays === 'number' && Number.isFinite(input.snoozeDays) && input.snoozeDays > 0) {
      next.snoozedUntil = new Date(nowMs + Math.round(input.snoozeDays) * MS_PER_DAY).toISOString();
    } else if (input.snoozedUntil !== undefined) {
      next.snoozedUntil =
        input.snoozedUntil && !Number.isNaN(Date.parse(input.snoozedUntil))
          ? input.snoozedUntil
          : undefined;
    }

    next.updatedAt = nowIso;
    const progressed = input.touch === true || checkedSubtask || next.nextStep !== current.nextStep ||
      (next.status === 'in_progress' && current.status !== next.status);
    if (progressed) {
      next.lastTouchedAt = nowIso;
      if (input.snoozedUntil === undefined && input.snoozeDays === undefined) {
        next.snoozedUntil = undefined;
      }
    }

    data.items[idx] = next;
    this.save(data, nowMs);
    return next;
  }

  deleteItem(id: string, nowMs: number = Date.now()): TodoItem {
    const data = this.load();
    const idx = data.items.findIndex((x) => x.id === id);
    if (idx === -1) throw new Error(`Item not found: ${id}`);
    const [removed] = data.items.splice(idx, 1);
    this.save(data, nowMs);
    return removed;
  }

  toggleSubtask(itemId: string, subtaskId: string, nowMs: number = Date.now()): TodoItem {
    const data = this.load();
    const idx = data.items.findIndex((x) => x.id === itemId);
    if (idx === -1) throw new Error(`Item not found: ${itemId}`);
    const item = data.items[idx];
    const sub = item.subtasks.find((s) => s.id === subtaskId);
    if (!sub) throw new Error(`Subtask not found: ${subtaskId}`);
    const subtasks = item.subtasks.map((s) => s === sub ? { ...s, done: !s.done } : s);
    return this.applyUpdate(data, { id: itemId, subtasks }, nowMs);
  }

  convertItemKind(id: string, targetKind?: ItemKind, nowMs: number = Date.now()): TodoItem {
    const data = this.load();
    const idx = data.items.findIndex((x) => x.id === id);
    if (idx === -1) throw new Error(`Item not found: ${id}`);
    const item = data.items[idx];
    const nextKind: ItemKind =
      targetKind && VALID_KINDS.has(targetKind)
        ? targetKind
        : item.kind === 'memo'
          ? 'todo'
          : 'memo';
    return this.applyUpdate(data, { id, kind: nextKind }, nowMs);
  }

  snoozeItem(id: string, days: number = 7, nowMs: number = Date.now()): TodoItem {
    const safeDays = Math.max(1, Math.min(365, Math.round(days)));
    return this.updateItem({ id, snoozeDays: safeDays }, nowMs);
  }

  clearCompleted(nowMs: number = Date.now()): { removedCount: number } {
    const data = this.load();
    const completed = data.items.filter((i) => i.status === 'done');
    if (completed.length === 0) return { removedCount: 0 };
    data.runtime.lastClearedCompleted = completed;
    data.items = data.items.filter((i) => i.status !== 'done');
    this.save(data, nowMs);
    return { removedCount: completed.length };
  }

  undoClearCompleted(nowMs: number = Date.now()): { restoredCount: number } {
    const data = this.load();
    const backup = data.runtime.lastClearedCompleted ?? [];
    if (backup.length === 0) return { restoredCount: 0 };
    const existingIds = new Set(data.items.map((i) => i.id));
    let restoredCount = 0;
    for (const item of backup) {
      if (!existingIds.has(item.id)) {
        data.items.push(item);
        restoredCount += 1;
      }
    }
    dedupePlans(data.items);
    data.runtime.lastClearedCompleted = undefined;
    this.save(data, nowMs);
    return { restoredCount };
  }

  addCustomTag(name: string, nowMs: number = Date.now()): string {
    const cleaned = normalizeTags([name])[0];
    if (!cleaned) throw new Error('Tag name is required');
    const data = this.load();
    touchTags(data, [cleaned], new Date(nowMs).toISOString(), true);
    this.save(data, nowMs);
    return cleaned;
  }

  deleteCustomTag(name: string, nowMs: number = Date.now()): boolean {
    const key = name.trim().replace(/^#+/, '').toLowerCase();
    if (!key) return false;
    const data = this.load();
    const before = data.tagRegistry.length;
    data.tagRegistry = data.tagRegistry.filter((r) => r.name.toLowerCase() !== key);
    if (data.tagRegistry.length !== before) {
      this.save(data, nowMs);
      return true;
    }
    return false;
  }

  addWelcomeGuide(lang?: 'zh' | 'en', nowMs: number = Date.now()): TodoItem {
    const resolved: 'zh' | 'en' =
      lang ??
      (() => {
        const pref = this.load().settings.language;
        if (pref === 'zh' || pref === 'en') return pref;
        const sysLocale =
          Intl.DateTimeFormat().resolvedOptions().locale ||
          process.env.LC_ALL ||
          process.env.LANG ||
          'zh';
        return sysLocale.toLowerCase().startsWith('zh') ? 'zh' : 'en';
      })();
    return this.addItem(createWelcomeGuideInput(resolved), nowMs);
  }

  seedWelcomeIfFresh(lang?: 'zh' | 'en', nowMs: number = Date.now()): TodoItem | null {
    if (fs.existsSync(this.storePath)) return null;
    return this.addWelcomeGuide(lang, nowMs);
  }

  updateSettings(patch: Partial<TodoSettings>, nowMs: number = Date.now()): TodoSettings {
    const data = this.load();
    const merged: Partial<TodoSettings> = {
      ...data.settings,
      ...patch,
    };
    if (patch.customExportPath !== undefined) {
      merged.customExportPath = patch.customExportPath || undefined;
    }
    data.settings = normalizeSettings(merged);
    this.save(data, nowMs);
    return data.settings;
  }

  markStartupNotified(nowMs: number = Date.now()): void {
    const data = this.load();
    data.runtime.lastStartupNotifyAt = new Date(nowMs).toISOString();
    this.save(data, nowMs);
  }
}
