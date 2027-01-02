import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';
import { z } from 'zod';
import type {
  ItemKind,
  ItemPriority,
  ItemStatus,
  LanguageSetting,
  StartupNotifyMode,
  TagSortMode,
  TodoItem,
  ViewState,
} from '../types.js';

type FilterTab = 'active' | 'in_progress' | 'todo' | 'memo' | 'stale' | 'done';

const I18N = {
  zh: {
    activeCount: (n: number) => `${n}`,
    newBtn: '+ 新建',
    refresh: '刷新',
    refreshed: '已同步最新状态',
    settings: '设置',
    searchPlaceholder: '搜索标题、备注、标签…',
    quickPlaceholder: '随手记一下… #标签',
    viewMemo: '查看',
    nextStep: '下一步',
    pendingStep: '未完成步骤',
    think: '想想下一步',
    rethink: '重新想想',
    discuss: '继续讨论',
    readFirst: '请优先读取关联文件',
    plan: '规划头',
    setPlan: '设为标签规划头',
    unsetPlan: '取消规划头',
    noPlan: '不设为规划头',
    thinkPrompt: '帮我想下一步。只讨论，不执行，也不要改动或批量新增待办。卡点不清楚时，先问一个关键问题。比较 2～3 个方向的取舍，最后只建议一个低成本、能验证的下一步，或评估是否值得放弃。',
    discussPrompt: '请结合这条规划头继续讨论，先核对当前方向和卡点。未经确认不要执行或改动待办。',
    tabActive: '未完成',
    tabInProgress: '进行中',
    tabTodo: '待办',
    tabMemo: '备忘',
    tabStale: '久未更新',
    tabDone: '已完成',
    tagsBtn: '标签',
    tagsSelected: (n: number) => `标签 (${n})`,
    sortAging: '老化热度',
    sortCount: '按数量',
    clearSelection: '清空',
    noTags: '还没有标签，在下方添加一个',
    newTagPlaceholder: '输入新标签…',
    addTagBtn: '添加',
    delTagTitle: '移除自定义标签',
    staleBanner: (n: number) => `有 ${n} 项任务久未更新`,
    viewStale: '查看',
    doneSummary: (n: number) => `共 ${n} 项已完成`,
    clearDone: '一键清空',
    confirmClearDone: (n: number) => `确认删除 ${n} 项?`,
    empty: '这里很安静，暂时没有条目。',
    kindTodo: '待办',
    kindMemo: '备忘',
    prioHigh: '高优',
    prioMedium: '中优',
    prioLow: '低优',
    statusTodo: '待办',
    statusInProgress: '进行中',
    statusDone: '已完成',
    staleTag: (d: number) => `滞留 ${d} 天`,
    overdue: '逾期',
    dueToday: '今日',
    pinned: '置顶',
    continueBtn: '继续做',
    doneBtn: '完成',
    snoozeBtn: '推迟7天',
    sendChat: '发给对话',
    attachCtx: '挂上下文',
    newChat: '新对话处理',
    openFile: '打开文件',
    saveBtn: '保存',
    cancelBtn: '取消',
    createBtn: '创建',
    deleteBtn: '删除',
    closeBtn: '关闭',
    toTodo: '转为待办',
    toMemo: '转为备忘',
    createTitle: '新建条目',
    fieldTitle: '标题',
    titlePlaceholder: '简短写下要做的事…',
    fieldKind: '类型',
    fieldStatus: '状态',
    fieldPriority: '优先级',
    fieldDue: '截止日期',
    fieldTags: '标签',
    tagsPlaceholder: '多个用逗号或空格分隔',
    fieldFile: '关联文件路径',
    fieldNotes: '备注 / 进展',
    notesPlaceholder: '可选，记录背景或做到哪一步',
    fieldSubtasks: '子步骤',
    addSubtaskPlaceholder: '新增子步骤…',
    addBtn: '添加',
    undoCleared: (n: number) => `已删除 ${n} 项已完成`,
    undoBtn: '撤销',
    ctxAttached: '已挂为输入框上下文',
    sentToChat: '已发送到当前对话',
    openedNewChat: '已在新对话中发起',
    fileOpenFailed: '当前视图不支持直接打开文件',
    sourcePrefix: '来源',
    settingsTitle: '设置',
    setAiAuto: 'AI 智能托管',
    setAiAutoDesc: '允许 AI 把已验证完成的任务标为完成，并在查看时提醒久未更新的项（绝不擅自新增）。',
    setStaleDays: '滞留阈值（天）',
    setStaleDaysDesc: '待办连续这么多天没有推进时提醒，备忘不参与。',
    setNotifyMode: '启动时桌面提醒',
    setNotifyModeDesc: '仅在 Antigravity 启动时检测，不打扰对话。',
    notifyActiveAndStale: '进行中与滞留（推荐）',
    notifyActiveOnly: '仅进行中',
    notifySilent: '纯安静（不弹通知）',
    setCooldown: '通知冷却（分钟）',
    setCooldownDesc: '防止短时间重启重复提醒。',
    setLang: '界面语言',
    langAuto: '跟随系统',
    setExportPath: '额外 Markdown 备份路径',
    setExportDesc: '留空则只保存到插件数据目录。',
    testNotify: '测试桌面通知',
    testingNotify: '正在发送…',
    insertGuide: '插入上手指南',
    guideInserted: '已插入新手上手指南备忘',
    dataDirLabel: '数据目录',
    mdBackupLabel: 'Markdown 备份',
    aiTipOn: 'AI 托管已开启（点设置管理）',
    aiTipOff: 'AI 托管已关闭（点设置管理）',
    moreTitle: '查看详情',
    editBtn: '编辑',
    confirmDeleteBtn: '确认删除?',
    savedMsg: '已保存',
  },
  en: {
    activeCount: (n: number) => `${n}`,
    newBtn: '+ New',
    refresh: 'Refresh',
    refreshed: 'Synced latest state',
    settings: 'Settings',
    searchPlaceholder: 'Search title, notes, tags…',
    quickPlaceholder: 'Quick note… #tag',
    viewMemo: 'View',
    nextStep: 'Next step',
    pendingStep: 'Pending subtask',
    think: 'Think through next step',
    rethink: 'Rethink',
    discuss: 'Continue discussion',
    readFirst: 'Please read the linked file first',
    plan: 'Tag plan',
    setPlan: 'Set as tag plan',
    unsetPlan: 'Remove tag plan',
    noPlan: 'No tag plan',
    thinkPrompt: 'Help me think through the next step. Discuss only. Do not execute, change items or create a backlog. If the blocker is unclear, ask one key question first. Compare the trade-offs of 2–3 directions, then suggest just one low-cost, testable next step or assess whether to drop this.',
    discussPrompt: 'Continue discussing this tag plan. Check the current direction and blockers first. Wait for confirmation before acting or changing items.',
    tabActive: 'Active',
    tabInProgress: 'In Progress',
    tabTodo: 'Todo',
    tabMemo: 'Memos',
    tabStale: 'Stale',
    tabDone: 'Done',
    tagsBtn: 'Tags',
    tagsSelected: (n: number) => `Tags (${n})`,
    sortAging: 'Aging',
    sortCount: 'Count',
    clearSelection: 'Clear',
    noTags: 'No tags yet. Add one below.',
    newTagPlaceholder: 'New tag name…',
    addTagBtn: 'Add',
    delTagTitle: 'Remove custom tag',
    staleBanner: (n: number) => `${n} item(s) untouched for a while`,
    viewStale: 'Review',
    doneSummary: (n: number) => `${n} completed item(s)`,
    clearDone: 'Clear all',
    confirmClearDone: (n: number) => `Delete ${n}?`,
    empty: 'All quiet here — no items yet.',
    kindTodo: 'Todo',
    kindMemo: 'Memo',
    prioHigh: 'High',
    prioMedium: 'Medium',
    prioLow: 'Low',
    statusTodo: 'Todo',
    statusInProgress: 'In Progress',
    statusDone: 'Done',
    staleTag: (d: number) => `Stale ${d}d`,
    overdue: 'Overdue',
    dueToday: 'Today',
    pinned: 'Pinned',
    continueBtn: 'Resume',
    doneBtn: 'Done',
    snoozeBtn: 'Snooze 7d',
    sendChat: 'Send to Chat',
    attachCtx: 'Attach Context',
    newChat: 'New Chat',
    openFile: 'Open File',
    saveBtn: 'Save',
    cancelBtn: 'Cancel',
    createBtn: 'Create',
    deleteBtn: 'Delete',
    closeBtn: 'Close',
    toTodo: 'Make Todo',
    toMemo: 'Make Memo',
    createTitle: 'New Item',
    fieldTitle: 'Title',
    titlePlaceholder: 'Short and clear title…',
    fieldKind: 'Type',
    fieldStatus: 'Status',
    fieldPriority: 'Priority',
    fieldDue: 'Due date',
    fieldTags: 'Tags',
    tagsPlaceholder: 'Comma or space separated',
    fieldFile: 'Linked file path',
    fieldNotes: 'Notes / Progress',
    notesPlaceholder: 'Optional background or current step',
    fieldSubtasks: 'Subtasks',
    addSubtaskPlaceholder: 'Add a subtask…',
    addBtn: 'Add',
    undoCleared: (n: number) => `Cleared ${n} completed item(s)`,
    undoBtn: 'Undo',
    ctxAttached: 'Attached as composer context',
    sentToChat: 'Sent to current conversation',
    openedNewChat: 'Started in a new conversation',
    fileOpenFailed: 'Cannot open file from this view',
    sourcePrefix: 'Source',
    settingsTitle: 'Settings',
    setAiAuto: 'AI Auto-Manage',
    setAiAutoDesc: 'Allow AI to mark verified tasks done and flag stale items (never adds unasked).',
    setStaleDays: 'Stale threshold (days)',
    setStaleDaysDesc: 'Flag active todos after this many days without progress. Memos are excluded.',
    setNotifyMode: 'Startup reminder',
    setNotifyModeDesc: 'Checked asynchronously on startup, zero chat spam.',
    notifyActiveAndStale: 'In progress & stale (Recommended)',
    notifyActiveOnly: 'In progress only',
    notifySilent: 'Silent (no notification)',
    setCooldown: 'Cooldown (min)',
    setCooldownDesc: 'Prevents repeated alerts on quick restarts.',
    setLang: 'Language',
    langAuto: 'Auto',
    setExportPath: 'Extra Markdown backup path',
    setExportDesc: 'Leave empty to sync only inside plugin data dir.',
    testNotify: 'Test notification',
    testingNotify: 'Sending…',
    insertGuide: 'Insert quick guide',
    guideInserted: 'Quick-start guide memo added',
    dataDirLabel: 'Data dir',
    mdBackupLabel: 'Markdown backup',
    aiTipOn: 'AI Auto-Manage: ON (open Settings)',
    aiTipOff: 'AI Auto-Manage: OFF (open Settings)',
    moreTitle: 'View details',
    editBtn: 'Edit',
    confirmDeleteBtn: 'Confirm?',
    savedMsg: 'Saved',
  },
} as const;

let state: ViewState | null = null;
let activeTab: FilterTab = 'active';
let selectedTags: string[] = [];
let searchQuery = '';
let searchOpen = false;
let quickDraft = '';
let quickSaving = false;
const collapsedPlans = new Set<string>();
let tagDropdownOpen = false;
let createModalOpen = false;
let detailItemId: string | null = null;
let detailEditing = false;
let confirmDeleteId: string | null = null;
let settingsOpen = false;
let confirmClearDone = false;
let toastTimer: number | null = null;
let toastMessage = '';
let toastShowUndo = false;
let toastMemoId = '';
let hostLocale = '';
let canMessage = false;
let canContext = false;
let lastDigest = '';
let syncing = false;
let notifyFeedback: { ok: boolean; text: string } | null = null;
let testingNotify = false;

// Draft state for New Item modal
let createDraft = {
  kind: 'todo' as ItemKind,
  title: '',
  priority: 'medium' as ItemPriority,
  dueDate: '',
  tags: [] as string[],
  extraTags: '',
  notes: '',
  nextStep: '',
  planForTag: '',
};

const app = new App({ name: 'agy-todo', version: '1.0.0' }, {});

function stateDigest(v: ViewState): string {
  return JSON.stringify({
    items: v.items,
    staleMap: v.staleMap,
    tagInfos: v.tagInfos,
    settings: v.settings,
    canUndoClear: v.canUndoClear,
  });
}

function isUserEditing(): boolean {
  if (settingsOpen || createModalOpen || tagDropdownOpen || detailItemId !== null) return true;
  const active = document.activeElement;
  if (active?.id === 'quick-note') return quickSaving || Boolean(quickDraft);
  return Boolean(active && active.matches('input, textarea, select'));
}

function getLang(): 'zh' | 'en' {
  const pref = state?.settings.language ?? 'auto';
  if (pref === 'zh' || pref === 'en') return pref;
  const loc = (hostLocale || navigator.language || 'en').toLowerCase();
  return loc.startsWith('zh') ? 'zh' : 'en';
}

function t() {
  return I18N[getLang()];
}

function esc(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseTagsInput(raw: string): string[] {
  return raw
    .split(/[,\s，；;]+/)
    .map((s) => s.trim().replace(/^#+/, ''))
    .filter(Boolean);
}

function dedupeTags(tags: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of tags) {
    const clean = raw.trim().replace(/^#+/, '');
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function parseTitle(raw: string, tags: string[]) {
  const inlineTag = /(?:^|\s)#([^\s#,，]+)/g;
  const inline = Array.from(raw.matchAll(inlineTag), (m) => m[1]);
  return {
    title: raw.replace(inlineTag, '').trim() || raw.trim(),
    tags: dedupeTags([...tags, ...inline]),
  };
}

function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function showToast(msg: string, showUndo = false, durationMs = 3600, memoId = ''): void {
  toastMessage = msg;
  toastShowUndo = showUndo;
  toastMemoId = memoId;
  if (toastTimer !== null) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastMessage = '';
    toastShowUndo = false;
    toastMemoId = '';
    toastTimer = null;
    document.querySelector('.toast-bar')?.remove();
  }, durationMs);
  render();
}

function applyResult(res: { structuredContent?: unknown }): void {
  const sc = res?.structuredContent as (ViewState & { initialFilter?: FilterTab; initialTag?: string }) | undefined;
  if (!sc || !Array.isArray(sc.items)) return;
  state = sc;
  lastDigest = stateDigest(sc);
  if (sc.initialFilter) activeTab = sc.initialFilter;
  if (typeof sc.initialTag === 'string' && sc.initialTag.trim()) {
    selectedTags = [sc.initialTag.trim().replace(/^#+/, '')];
  }
  render();
}

type AppState = ViewState & { createdId?: string };

async function callAppTool(name: string, args: Record<string, unknown> = {}): Promise<AppState | null> {
  try {
    const res = await app.callServerTool({ name, arguments: args });
    if (res.isError) {
      const msg = Array.isArray(res.content) && res.content[0]?.type === 'text' ? res.content[0].text : 'Action failed';
      showToast(String(msg));
      return null;
    }
    const sc = res.structuredContent as ViewState | undefined;
    if (sc && Array.isArray(sc.items)) {
      state = sc;
      lastDigest = stateDigest(sc);
      render();
      return sc;
    }
    return null;
  } catch (err) {
    showToast(err instanceof Error ? err.message : String(err));
    return null;
  }
}

async function syncState(options: { force?: boolean; notify?: boolean } = {}): Promise<void> {
  if (syncing) return;
  syncing = true;
  try {
    const res = await app.callServerTool({ name: 'app_get_state', arguments: {} });
    if (res.isError) return;
    const sc = res.structuredContent as ViewState | undefined;
    if (!sc || !Array.isArray(sc.items)) return;
    const nextDigest = stateDigest(sc);
    if (options.force || nextDigest !== lastDigest) {
      if (!options.force && isUserEditing()) return;
      state = sc;
      lastDigest = nextDigest;
      render();
    }
    if (options.notify) showToast(t().refreshed, false, 1800);
  } catch {
    // Silent background sync error
  } finally {
    syncing = false;
  }
}

function formatItemPayload(item: TodoItem, action = ''): string {
  const l = t();
  const stale = state?.staleMap[item.id];
  const lines = [`[${item.kind === 'memo' ? l.kindMemo : l.kindTodo}] ${item.title}`];
  lines.push(`${l.fieldStatus}: ${item.status} | ${l.fieldPriority}: ${item.priority}`);
  if (item.tags.length) lines.push(`${l.fieldTags}: ${item.tags.map((tag) => `#${tag}`).join(' ')}`);
  if (item.planForTag) lines.push(`${l.plan}: #${item.planForTag}`);
  if (item.dueDate) lines.push(`${l.fieldDue}: ${item.dueDate}`);
  if (stale?.isStale) lines.push(l.staleTag(stale.daysElapsed));
  if (item.filePath) lines.push(`${l.readFirst}: ${item.filePath}`);
  if (item.nextStep) lines.push(`${l.nextStep}: ${item.nextStep}`);
  if (item.notes.trim()) lines.push(`${l.fieldNotes}:\n${item.notes.trim()}`);
  if (item.subtasks.length) {
    lines.push(l.fieldSubtasks);
    for (const st of item.subtasks) lines.push(`- [${st.done ? 'x' : ' '}] ${st.text}`);
  }
  lines.push(`(agy-todo id: ${item.id})`);
  if (action === 'think') lines.push('', l.thinkPrompt);
  if (action === 'discuss') lines.push('', l.discussPrompt);
  return lines.join('\n');
}

function toFileUri(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/');
  if (/^[a-zA-Z]:\//.test(normalized)) return `file:///${encodeURI(normalized)}`;
  return `file://${encodeURI(normalized.startsWith('/') ? normalized : `/${normalized}`)}`;
}

function isTagSelected(tag: string): boolean {
  const key = tag.toLowerCase();
  return selectedTags.some((s) => s.toLowerCase() === key);
}

function getFilteredItems(): TodoItem[] {
  if (!state) return [];
  const q = searchQuery.trim().toLowerCase();
  const selKeys = new Set(selectedTags.map((s) => s.toLowerCase()));
  return state.items.filter((item) => {
    if (activeTab === 'active' && item.status === 'done') return false;
    if (activeTab === 'in_progress' && (item.kind !== 'todo' || item.status !== 'in_progress')) return false;
    if (activeTab === 'todo' && (item.kind !== 'todo' || item.status === 'done')) return false;
    if (activeTab === 'memo' && (item.kind !== 'memo' || item.status === 'done')) return false;
    if (activeTab === 'stale' && !state!.staleMap[item.id]?.isStale) return false;
    if (activeTab === 'done' && item.status !== 'done') return false;
    if (selKeys.size > 0 && !item.tags.some((tg) => selKeys.has(tg.toLowerCase()))) return false;
    if (q) {
      const hay = [
        item.title,
        item.notes,
        item.nextStep ?? '',
        item.tags.join(' '),
        item.subtasks.map((s) => s.text).join(' '),
        item.filePath ?? '',
        item.sourceConversationTitle ?? '',
      ]
        .join('\n')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderTagPopover(): string {
  if (!tagDropdownOpen || !state) return '';
  const l = t();
  const sortMode = state.settings.tagSortMode ?? 'aging';
  const tagInfos = state.tagInfos ?? [];

  return `
    <div class="tag-popover" id="tag-popover">
      <div class="popover-head">
        <div class="seg-group">
          <button class="seg-btn ${sortMode === 'aging' ? 'active' : ''}" data-action="set-tag-sort" data-sort="aging">${esc(l.sortAging)}</button>
          <button class="seg-btn ${sortMode === 'count' ? 'active' : ''}" data-action="set-tag-sort" data-sort="count">${esc(l.sortCount)}</button>
        </div>
        ${selectedTags.length > 0 ? `<button class="link-btn" data-action="clear-tags">${esc(l.clearSelection)}</button>` : ''}
      </div>
      <div class="tag-options-list">
        ${tagInfos.length === 0 ? `<div class="muted" style="padding:8px 4px;text-align:center">${esc(l.noTags)}</div>` : tagInfos.map((info) => {
          const checked = isTagSelected(info.name);
          const canDelete = info.custom && info.itemCount === 0;
          return `
            <div class="tag-option-row ${checked ? 'checked' : ''}" data-action="toggle-tag" data-tag="${esc(info.name)}">
              <span class="tag-check">${checked ? '✓' : ''}</span>
              <span class="tag-option-name">#${esc(info.name)}</span>
              <span class="tag-option-count">${info.itemCount}</span>
              ${canDelete ? `<button class="tag-option-del" data-action="del-custom-tag" data-tag="${esc(info.name)}" title="${esc(l.delTagTitle)}">×</button>` : ''}
            </div>
          `;
        }).join('')}
      </div>
      <div class="popover-add-row">
        <input id="new-tag-input" class="input-sm" style="flex:1" placeholder="${esc(l.newTagPlaceholder)}" />
        <button class="btn-sm accent" data-action="add-custom-tag">${esc(l.addTagBtn)}</button>
      </div>
    </div>
  `;
}

function renderNextStep(item: TodoItem): string {
  if (item.nextStep) {
    return `<div class="next-step"><strong>${esc(t().nextStep)}</strong> ${esc(item.nextStep)}</div>`;
  }
  const pending = item.subtasks.find((st) => !st.done);
  return pending && item.status !== 'done'
    ? `<div class="muted pending-step">${esc(t().pendingStep)} · ${esc(pending.text)}</div>` : '';
}

function planOptions(tags: string[], current = '', quick = false): string {
  const l = t();
  const empty = quick ? (current ? l.unsetPlan : l.setPlan) : l.noPlan;
  return `<option value="" ${quick && !current ? 'disabled selected' : ''}>${esc(empty)}</option>` +
    tags.map((tag) => {
      const selected = tag.toLowerCase() === current.toLowerCase();
      const label = quick && selected ? `${l.plan} · #${tag}` : `#${tag}`;
      return `<option value="${esc(tag)}" ${selected ? 'selected' : ''}>${esc(label)}</option>`;
    }).join('');
}

function renderPlanPicker(item: TodoItem): string {
  if (item.kind !== 'memo' || !item.tags.length) return '';
  return `<select class="select-sm plan-picker" data-plan-id="${esc(item.id)}" aria-label="${esc(t().setPlan)}">
    ${planOptions(item.tags, item.planForTag, true)}
  </select>`;
}

function renderPlanningFields(nextStep = '', planForTag = ''): string {
  return `
    <label class="field">
      <span class="field-label">${esc(t().nextStep)}</span>
      <textarea class="textarea-sm step-input" data-field="nextStep" rows="2">${esc(nextStep)}</textarea>
    </label>
    <label class="field" id="plan-field" hidden>
      <span class="field-label">${esc(t().setPlan)}</span>
      <select class="select-sm" data-field="planForTag" data-initial="${esc(planForTag)}"></select>
    </label>
  `;
}

function renderThinkButton(item: TodoItem, stale = false): string {
  return canMessage
    ? `<button class="${stale ? 'btn-sm' : 'link-btn think-btn'}" data-action="think" data-id="${esc(item.id)}">${esc(stale ? t().rethink : t().think)}</button>`
    : '';
}

function renderPlan(item: TodoItem): string {
  const l = t();
  const expanded = !collapsedPlans.has(item.id);
  return `
    <section class="tag-plan">
      <button class="plan-title" data-action="toggle-plan" data-id="${esc(item.id)}" aria-expanded="${expanded}">
        <span>${expanded ? '▾' : '▸'} ${esc(l.plan)} · #${esc(item.planForTag)}</span> ${esc(item.title)}
      </button>
      ${expanded ? `
        ${item.notes.trim() ? `<div class="plan-notes">${esc(item.notes.trim())}</div>` : ''}
        ${renderNextStep(item)}
        <div class="drawer-actions">
          ${renderThinkButton(item)}
          ${canMessage ? `<button class="link-btn" data-action="discuss" data-id="${esc(item.id)}">${esc(l.discuss)}</button>` : ''}
          <button class="link-btn" data-action="open-detail" data-id="${esc(item.id)}">${esc(l.moreTitle)}</button>
          <button class="link-btn" data-action="unset-plan" data-id="${esc(item.id)}">${esc(l.unsetPlan)}</button>
        </div>
      ` : ''}
    </section>
  `;
}

function renderStaleActions(item: TodoItem): string {
  const l = t();
  return `
    <div class="item-quick-stale">
      <button class="btn-sm accent" data-action="resume" data-id="${esc(item.id)}">${esc(l.continueBtn)}</button>
      ${renderThinkButton(item, true)}
      ${!canMessage ? `<button class="btn-sm success" data-action="mark-done" data-id="${esc(item.id)}">${esc(l.doneBtn)}</button>` : ''}
      <button class="btn-sm warn" data-action="snooze" data-id="${esc(item.id)}">${esc(l.snoozeBtn)}</button>
    </div>
  `;
}

function renderCard(item: TodoItem): string {
  const l = t();
  const stale = state?.staleMap[item.id];
  const checkClass = item.status === 'done' ? 'done' : item.status === 'in_progress' ? 'in_progress' : '';
  const checkGlyph = item.status === 'done' ? '✓' : item.status === 'in_progress' ? '●' : '';
  const today = todayStr();
  const isOverdue = Boolean(item.status !== 'done' && item.dueDate && item.dueDate < today);
  const isDueToday = Boolean(item.status !== 'done' && item.dueDate && item.dueDate === today);

  const badges: string[] = [];
  if (item.pinned) badges.push(`<span class="badge">${esc(l.pinned)}</span>`);
  if (item.kind === 'memo') badges.push(`<span class="badge memo">${esc(l.kindMemo)}</span>`);
  if (item.status === 'in_progress' && item.kind === 'todo') {
    badges.push(`<span class="badge in_progress">${esc(l.statusInProgress)}</span>`);
  }
  if (item.priority === 'high') badges.push(`<span class="badge high">${esc(l.prioHigh)}</span>`);
  if (stale?.isStale) badges.push(`<span class="badge stale">${esc(l.staleTag(stale.daysElapsed))}</span>`);
  if (item.dueDate) {
    const dueLabel = isOverdue ? `${l.overdue} ${item.dueDate}` : isDueToday ? l.dueToday : item.dueDate;
    badges.push(`<span class="badge ${isOverdue ? 'due-overdue' : ''}">${esc(dueLabel)}</span>`);
  }
  if (item.subtasks.length > 0) {
    const doneSub = item.subtasks.filter((s) => s.done).length;
    badges.push(`<span class="badge">${doneSub}/${item.subtasks.length}</span>`);
  }
  for (const tag of item.tags.slice(0, 3)) {
    badges.push(`<button class="tag-chip ${isTagSelected(tag) ? 'active' : ''}" data-action="toggle-tag" data-tag="${esc(tag)}">#${esc(tag)}</button>`);
  }
  if (item.tags.length > 3) {
    badges.push(`<span class="badge">+${item.tags.length - 3}</span>`);
  }

  if (!stale?.isStale && canMessage) badges.push(renderThinkButton(item));
  if (item.kind === 'memo' && item.tags.length) badges.push(renderPlanPicker(item));

  return `
    <article class="item-card kind-${item.kind} priority-${item.priority} ${item.status === 'done' ? 'done' : ''}" data-action="open-detail" data-id="${esc(item.id)}">
      <div class="item-main">
        <button class="check-btn ${checkClass}" data-action="cycle-status" data-id="${esc(item.id)}" title="${esc(item.status)}">${checkGlyph}</button>
        <div class="item-body">
          <div class="item-title-row">
            <div class="item-title">${esc(item.title)}</div>
            <button class="more-btn" data-action="open-detail" data-id="${esc(item.id)}" title="${esc(l.moreTitle)}">⋯</button>
          </div>
          ${renderNextStep(item)}
          ${badges.length > 0 ? `<div class="item-badges">${badges.join('')}</div>` : ''}
          ${stale?.isStale ? renderStaleActions(item) : ''}
        </div>
      </div>
    </article>
  `;
}

function renderDetailModal(): string {
  if (!detailItemId || !state) return '';
  const item = state.items.find((x) => x.id === detailItemId);
  if (!item) return '';

  const l = t();
  const stale = state.staleMap[item.id];
  const today = todayStr();
  const isOverdue = Boolean(item.status !== 'done' && item.dueDate && item.dueDate < today);
  const isDueToday = Boolean(item.status !== 'done' && item.dueDate && item.dueDate === today);
  const statusLabel = item.status === 'done' ? l.statusDone : item.status === 'in_progress' ? l.statusInProgress : l.statusTodo;
  const prioLabel = item.priority === 'high' ? l.prioHigh : item.priority === 'low' ? l.prioLow : l.prioMedium;
  const delLabel = confirmDeleteId === item.id ? l.confirmDeleteBtn : l.deleteBtn;

  if (detailEditing) {
    return `
      <div class="modal-backdrop" data-action="close-detail-backdrop">
        <div class="modal-card detail-modal-card" data-editor-for="${esc(item.id)}">
          <div class="modal-header">
            <div class="modal-title">${esc(l.editBtn)} · ${esc(item.kind === 'memo' ? l.kindMemo : l.kindTodo)}</div>
            <button class="icon-btn" data-action="close-detail">×</button>
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldTitle)}</span>
            <input class="input-sm" data-field="title" value="${esc(item.title)}" />
          </div>
          <div class="editor-grid">
            <div class="field">
              <span class="field-label">${esc(l.fieldKind)}</span>
              <select class="select-sm" data-field="kind">
                <option value="todo" ${item.kind === 'todo' ? 'selected' : ''}>${esc(l.kindTodo)}</option>
                <option value="memo" ${item.kind === 'memo' ? 'selected' : ''}>${esc(l.kindMemo)}</option>
              </select>
            </div>
            <div class="field">
              <span class="field-label">${esc(l.fieldStatus)}</span>
              <select class="select-sm" data-field="status">
                <option value="todo" ${item.status === 'todo' ? 'selected' : ''}>${esc(l.statusTodo)}</option>
                <option value="in_progress" ${item.status === 'in_progress' ? 'selected' : ''}>${esc(l.statusInProgress)}</option>
                <option value="done" ${item.status === 'done' ? 'selected' : ''}>${esc(l.statusDone)}</option>
              </select>
            </div>
            <div class="field">
              <span class="field-label">${esc(l.fieldPriority)}</span>
              <select class="select-sm" data-field="priority">
                <option value="high" ${item.priority === 'high' ? 'selected' : ''}>${esc(l.prioHigh)}</option>
                <option value="medium" ${item.priority === 'medium' ? 'selected' : ''}>${esc(l.prioMedium)}</option>
                <option value="low" ${item.priority === 'low' ? 'selected' : ''}>${esc(l.prioLow)}</option>
              </select>
            </div>
            <div class="field">
              <span class="field-label">${esc(l.fieldDue)}</span>
              <input class="input-sm" type="date" data-field="dueDate" value="${esc(item.dueDate ?? '')}" />
            </div>
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldTags)}</span>
            <input class="input-sm" data-field="tags" value="${esc(item.tags.join(', '))}" placeholder="${esc(l.tagsPlaceholder)}" />
          </div>
          ${renderPlanningFields(item.nextStep, item.planForTag)}
          <div class="field">
            <span class="field-label">${esc(l.fieldFile)}</span>
            <input class="input-sm" data-field="filePath" value="${esc(item.filePath ?? '')}" placeholder="C:\\path\\to\\file.ts" />
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldNotes)}</span>
            <textarea class="textarea-sm" style="min-height:110px" data-field="notes">${esc(item.notes)}</textarea>
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldSubtasks)}</span>
            <div class="subtask-list">
              ${item.subtasks.map((st) => `
                <div class="subtask-row">
                  <button class="check-btn ${st.done ? 'done' : ''}" data-action="toggle-subtask" data-id="${esc(item.id)}" data-sub-id="${esc(st.id)}">${st.done ? '✓' : ''}</button>
                  <span class="subtask-text ${st.done ? 'done' : ''}">${esc(st.text)}</span>
                  <button class="btn-sm danger" data-action="del-subtask" data-id="${esc(item.id)}" data-sub-id="${esc(st.id)}">×</button>
                </div>
              `).join('')}
            </div>
            <div class="inline-add-row">
              <input class="input-sm" style="flex:1" data-subtask-input="${esc(item.id)}" placeholder="${esc(l.addSubtaskPlaceholder)}" />
              <button class="btn-sm" data-action="add-subtask" data-id="${esc(item.id)}">${esc(l.addBtn)}</button>
            </div>
          </div>
          <div class="modal-footer">
            <button class="btn-text" data-action="cancel-detail-edit">${esc(l.cancelBtn)}</button>
            <button class="btn-primary" data-action="save-edit" data-id="${esc(item.id)}">${esc(l.saveBtn)}</button>
          </div>
        </div>
      </div>
    `;
  }

  const linkActions: string[] = [];
  if (canMessage) {
    if (stale?.isStale) {
      linkActions.push(`<button class="btn-sm success" data-action="mark-done" data-id="${esc(item.id)}">${esc(l.doneBtn)}</button>`);
    }
    linkActions.push(`<button class="btn-sm" data-action="send-chat" data-id="${esc(item.id)}">${esc(l.sendChat)}</button>`);
    linkActions.push(`<button class="btn-sm" data-action="new-chat" data-id="${esc(item.id)}">${esc(l.newChat)}</button>`);
  }
  if (canContext) {
    linkActions.push(`<button class="btn-sm" data-action="attach-ctx" data-id="${esc(item.id)}">${esc(l.attachCtx)}</button>`);
  }

  const subDone = item.subtasks.filter((s) => s.done).length;

  return `
    <div class="modal-backdrop" data-action="close-detail-backdrop">
      <div class="modal-card detail-modal-card">
        <div class="modal-header">
          <div class="detail-header-left">
            <span class="badge ${item.kind === 'memo' ? 'memo' : ''}">${esc(item.kind === 'memo' ? l.kindMemo : l.kindTodo)}</span>
            <button class="status-pill-btn ${item.status}" data-action="cycle-status" data-id="${esc(item.id)}">${esc(statusLabel)}</button>
            ${item.pinned ? `<span class="badge">★ ${esc(l.pinned)}</span>` : ''}
          </div>
          <div class="detail-header-right">
            <button class="btn-sm accent" data-action="enter-detail-edit">${esc(l.editBtn)}</button>
            <button class="icon-btn" data-action="close-detail">×</button>
          </div>
        </div>

        <div class="detail-title ${item.status === 'done' ? 'done' : ''}">${esc(item.title)}</div>

        <div class="detail-meta">
          <span class="badge ${item.priority === 'high' ? 'high' : ''}">${esc(prioLabel)}</span>
          ${stale?.isStale ? `<span class="badge stale">${esc(l.staleTag(stale.daysElapsed))}</span>` : ''}
          ${item.dueDate ? `<span class="badge ${isOverdue ? 'due-overdue' : ''}">${esc(isOverdue ? `${l.overdue} ${item.dueDate}` : isDueToday ? l.dueToday : item.dueDate)}</span>` : ''}
          ${item.tags.map((tag) => `<span class="tag-chip">#${esc(tag)}</span>`).join('')}
        </div>

        ${renderNextStep(item)}
        <div class="drawer-actions">
          ${stale?.isStale ? renderStaleActions(item) : renderThinkButton(item)}
          ${renderPlanPicker(item)}
        </div>

        ${item.notes.trim() ? `<div class="detail-notes">${esc(item.notes.trim())}</div>` : ''}

        ${item.subtasks.length > 0 ? `
          <div class="detail-section">
            <div class="detail-section-title">${esc(l.fieldSubtasks)} (${subDone}/${item.subtasks.length})</div>
            <div class="subtask-list">
              ${item.subtasks.map((st) => `
                <div class="subtask-row">
                  <button class="check-btn ${st.done ? 'done' : ''}" data-action="toggle-subtask" data-id="${esc(item.id)}" data-sub-id="${esc(st.id)}">${st.done ? '✓' : ''}</button>
                  <span class="subtask-text ${st.done ? 'done' : ''}">${esc(st.text)}</span>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        ${item.filePath || item.sourceConversationTitle ? `
          <div class="detail-section">
            ${item.filePath ? `
              <div class="detail-source">
                <span>${esc(item.filePath)}</span>
                <button class="btn-sm" data-action="open-file" data-path="${esc(item.filePath)}">${esc(l.openFile)}</button>
              </div>
            ` : ''}
            ${item.sourceConversationTitle ? `<div class="muted">${esc(l.sourcePrefix)}: ${esc(item.sourceConversationTitle)}</div>` : ''}
          </div>
        ` : ''}

        <div class="detail-footer">
          <div class="detail-footer-group">${linkActions.join('')}</div>
          <div class="detail-footer-group">
            <button class="btn-sm" data-action="convert-kind" data-id="${esc(item.id)}">${esc(item.kind === 'memo' ? l.toTodo : l.toMemo)}</button>
            <button class="btn-sm" data-action="toggle-pin" data-id="${esc(item.id)}">${esc(item.pinned ? '★' : '☆')}</button>
            <button class="btn-sm danger" data-action="delete" data-id="${esc(item.id)}">${esc(delLabel)}</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function renderCreateModal(): string {
  if (!createModalOpen || !state) return '';
  const l = t();
  const tagInfos = state.tagInfos ?? [];
  return `
    <div class="modal-backdrop" data-action="close-create-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-title">${esc(l.createTitle)}</div>
          <button class="icon-btn" data-action="close-create">×</button>
        </div>
        <div class="field">
          <span class="field-label">${esc(l.fieldTitle)}</span>
          <input id="create-title" class="input-sm" value="${esc(createDraft.title)}" placeholder="${esc(l.titlePlaceholder)}" />
        </div>
        <div class="editor-grid">
          <div class="field">
            <span class="field-label">${esc(l.fieldKind)}</span>
            <select id="create-kind" class="select-sm">
              <option value="todo" ${createDraft.kind === 'todo' ? 'selected' : ''}>${esc(l.kindTodo)}</option>
              <option value="memo" ${createDraft.kind === 'memo' ? 'selected' : ''}>${esc(l.kindMemo)}</option>
            </select>
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldPriority)}</span>
            <select id="create-priority" class="select-sm">
              <option value="high" ${createDraft.priority === 'high' ? 'selected' : ''}>${esc(l.prioHigh)}</option>
              <option value="medium" ${createDraft.priority === 'medium' ? 'selected' : ''}>${esc(l.prioMedium)}</option>
              <option value="low" ${createDraft.priority === 'low' ? 'selected' : ''}>${esc(l.prioLow)}</option>
            </select>
          </div>
          <div class="field">
            <span class="field-label">${esc(l.fieldDue)}</span>
            <input id="create-due" class="input-sm" type="date" value="${esc(createDraft.dueDate)}" />
          </div>
        </div>
        <div class="field">
          <span class="field-label">${esc(l.fieldTags)}</span>
          ${tagInfos.length > 0 ? `
            <div class="tag-pick-list">
              ${tagInfos.slice(0, 12).map((info) => {
                const active = createDraft.tags.some((tg) => tg.toLowerCase() === info.name.toLowerCase());
                return `<button class="tag-chip ${active ? 'active' : ''}" data-action="toggle-create-tag" data-tag="${esc(info.name)}">#${esc(info.name)}</button>`;
              }).join('')}
            </div>
          ` : ''}
          <input id="create-tags" class="input-sm" value="${esc(createDraft.extraTags)}" placeholder="${esc(l.tagsPlaceholder)}" />
        </div>
        ${renderPlanningFields(createDraft.nextStep, createDraft.planForTag)}
        <div class="field">
          <span class="field-label">${esc(l.fieldNotes)}</span>
          <textarea id="create-notes" class="textarea-sm" placeholder="${esc(l.notesPlaceholder)}">${esc(createDraft.notes)}</textarea>
        </div>
        <div class="modal-footer">
          <button class="btn-text" data-action="close-create">${esc(l.cancelBtn)}</button>
          <button class="btn-primary" data-action="submit-create">${esc(l.createBtn)}</button>
        </div>
      </div>
    </div>
  `;
}

function renderSettingsModal(): string {
  if (!settingsOpen || !state) return '';
  const l = t();
  const s = state.settings;
  return `
    <div class="modal-backdrop" data-action="close-settings-backdrop">
      <div class="modal-card">
        <div class="modal-header">
          <div class="modal-title">${esc(l.settingsTitle)}</div>
          <button class="icon-btn" data-action="close-settings">×</button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">${esc(l.setAiAuto)}</span>
            <span class="setting-desc">${esc(l.setAiAutoDesc)}</span>
          </div>
          <button class="switch-pill ${s.aiAutoManage ? 'on' : ''}" data-action="toggle-ai">
            <span class="switch-dot"></span>${esc(s.aiAutoManage ? 'ON' : 'OFF')}
          </button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">${esc(l.setStaleDays)}</span>
            <span class="setting-desc">${esc(l.setStaleDaysDesc)}</span>
          </div>
          <select class="select-sm" data-setting="staleDays">
            ${[3, 7, 14, 30].map((d) => `<option value="${d}" ${s.staleDays === d ? 'selected' : ''}>${d}</option>`).join('')}
          </select>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">${esc(l.setNotifyMode)}</span>
            <span class="setting-desc">${esc(l.setNotifyModeDesc)}</span>
          </div>
          <select class="select-sm" data-setting="startupNotifyMode">
            <option value="active_and_stale" ${s.startupNotifyMode === 'active_and_stale' ? 'selected' : ''}>${esc(l.notifyActiveAndStale)}</option>
            <option value="active_only" ${s.startupNotifyMode === 'active_only' ? 'selected' : ''}>${esc(l.notifyActiveOnly)}</option>
            <option value="silent" ${s.startupNotifyMode === 'silent' ? 'selected' : ''}>${esc(l.notifySilent)}</option>
          </select>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">${esc(l.setCooldown)}</span>
            <span class="setting-desc">${esc(l.setCooldownDesc)}</span>
          </div>
          <input class="input-sm" style="width:68px" type="number" min="0" max="1440" data-setting="notifyCooldownMinutes" value="${s.notifyCooldownMinutes}" />
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">${esc(l.setLang)}</span>
          </div>
          <select class="select-sm" data-setting="language">
            <option value="auto" ${s.language === 'auto' ? 'selected' : ''}>${esc(l.langAuto)}</option>
            <option value="zh" ${s.language === 'zh' ? 'selected' : ''}>中文</option>
            <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
          </select>
        </div>

        <div class="field">
          <span class="field-label">${esc(l.setExportPath)}</span>
          <div class="inline-add-row">
            <input class="input-sm" style="flex:1" id="custom-export-input" value="${esc(s.customExportPath ?? '')}" placeholder="E:\\Notes\\agy-todo.md" />
            <button class="btn-sm accent" data-action="save-export-path">${esc(l.saveBtn)}</button>
          </div>
          <span class="setting-desc">${esc(l.setExportDesc)}</span>
        </div>

        <div class="drawer-actions">
          <button class="btn-sm" data-action="test-notify" ${testingNotify ? 'disabled' : ''}>${esc(testingNotify ? l.testingNotify : l.testNotify)}</button>
          <button class="btn-sm" data-action="insert-guide">${esc(l.insertGuide)}</button>
        </div>

        ${notifyFeedback ? `<div class="notify-status ${notifyFeedback.ok ? 'ok' : 'err'}">${esc(notifyFeedback.text)}</div>` : ''}

        <div class="path-note">
          <div>${esc(l.dataDirLabel)}: ${esc(state.dataDir)}</div>
          <div>${esc(l.mdBackupLabel)}: ${esc(state.markdownPath)}</div>
        </div>
      </div>
    </div>
  `;
}

function render(): void {
  const root = document.getElementById('root');
  if (!root) return;
  if (!state) {
    root.innerHTML = `<div class="empty-state">Loading agy-todo…</div>`;
    return;
  }

  const l = t();
  const { stats, settings } = state;
  const plan = selectedTags.length === 1
    ? state.items.find((item) => item.planForTag && isTagSelected(item.planForTag))
    : undefined;
  const items = getFilteredItems().filter((item) => item.id !== plan?.id);
  const refocusQuick = document.activeElement?.id === 'quick-note';
  // Subtasks save immediately and redraw the modal. Keep unsaved fields intact.
  const editor = detailEditing ? root.querySelector<HTMLElement>('[data-editor-for]') : null;
  const draft = new Map<string, string>();
  if (editor && editor.dataset.editorFor === detailItemId) {
    editor.querySelectorAll<HTMLInputElement>('[data-field]').forEach((el) => {
      draft.set(el.dataset.field!, el.value);
    });
  }

  const tabOptions: Array<{ key: FilterTab; label: string; count: number }> = [
    { key: 'active', label: l.tabActive, count: stats.totalActive },
    { key: 'in_progress', label: l.tabInProgress, count: stats.inProgressCount },
    { key: 'todo', label: l.tabTodo, count: stats.todoCount },
    { key: 'memo', label: l.tabMemo, count: stats.memoCount },
    { key: 'stale', label: l.tabStale, count: stats.staleCount },
    { key: 'done', label: l.tabDone, count: stats.doneCount },
  ];

  const tagBtnLabel =
    selectedTags.length > 0 ? l.tagsSelected(selectedTags.length) : l.tagsBtn;
  const clearBtnLabel = confirmClearDone ? l.confirmClearDone(stats.doneCount) : l.clearDone;

  root.innerHTML = `
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark">✓</span>
        <span class="brand-title">agy-todo</span>
        <span class="brand-dot ${settings.aiAutoManage ? 'on' : ''}" title="${esc(settings.aiAutoManage ? l.aiTipOn : l.aiTipOff)}"></span>
        <span class="brand-count">${esc(l.activeCount(stats.totalActive))}</span>
      </div>
      <div class="topbar-actions">
        <button class="btn-primary" data-action="open-create">${esc(l.newBtn)}</button>
        <button class="icon-btn" data-action="refresh" title="${esc(l.refresh)}">↻</button>
        <button class="icon-btn" data-action="open-settings" title="${esc(l.settings)}">⚙</button>
      </div>
    </header>

    <div class="filter-bar">
      <select id="category-select" class="select-filter">
        ${tabOptions.map((tb) => `<option value="${tb.key}" ${activeTab === tb.key ? 'selected' : ''}>${esc(tb.label)} (${tb.count})</option>`).join('')}
      </select>
      <div class="tag-dropdown-wrap">
        <button class="tag-dropdown-btn ${tagDropdownOpen ? 'open' : ''} ${selectedTags.length > 0 ? 'has-selection' : ''}" data-action="toggle-tag-dropdown">
          <span>${esc(tagBtnLabel)}</span><span>${tagDropdownOpen ? '▴' : '▾'}</span>
        </button>
        ${renderTagPopover()}
      </div>
      <button class="icon-btn ${searchOpen || searchQuery ? 'active' : ''}" data-action="toggle-search" title="${esc(l.searchPlaceholder)}">🔍</button>
    </div>

    <input id="quick-note" class="input-sm quick-note" value="${esc(quickDraft)}" placeholder="${esc(l.quickPlaceholder)}"
      aria-label="${esc(l.quickPlaceholder)}" autocomplete="off" ${quickSaving ? 'readonly' : ''} />

    ${searchOpen || searchQuery ? `
      <div class="search-collapse">
        <input id="search-input" class="search-input" value="${esc(searchQuery)}" placeholder="${esc(l.searchPlaceholder)}" />
        ${searchQuery ? `<button class="icon-btn" data-action="clear-search">×</button>` : ''}
      </div>
    ` : ''}

    ${selectedTags.length > 0 ? `
      <div class="selected-tags-row">
        ${selectedTags.map((tg) => `<button class="tag-chip active removable" data-action="toggle-tag" data-tag="${esc(tg)}">#${esc(tg)} ×</button>`).join('')}
        ${selectedTags.length > 1 ? `<button class="link-btn" data-action="clear-tags">${esc(l.clearSelection)}</button>` : ''}
      </div>
    ` : ''}

    ${stats.staleCount > 0 && activeTab !== 'stale' ? `
      <div class="banner-row stale">
        <span>${esc(l.staleBanner(stats.staleCount))}</span>
        <button class="btn-sm warn" data-action="switch-tab" data-tab="stale">${esc(l.viewStale)}</button>
      </div>
    ` : ''}

    ${activeTab === 'done' && stats.doneCount > 0 ? `
      <div class="banner-row done-bar">
        <span>${esc(l.doneSummary(stats.doneCount))}</span>
        <button class="btn-sm danger" data-action="clear-done">${esc(clearBtnLabel)}</button>
      </div>
    ` : ''}

    <main class="list">
      ${plan ? renderPlan(plan) : ''}
      ${items.length > 0 || plan ? items.map(renderCard).join('') : `
        <div class="empty-state">
          <div>${esc(l.empty)}</div>
          <button class="btn-sm accent" data-action="open-create">${esc(l.newBtn)}</button>
        </div>
      `}
    </main>

    ${toastMessage ? `
      <div class="toast-bar" role="status">
        <span>${esc(toastMessage)}</span>
        ${toastMemoId ? `<button class="btn-sm accent" data-action="view-memo" data-id="${esc(toastMemoId)}">${esc(l.viewMemo)}</button>` : ''}
        ${toastShowUndo && state.canUndoClear ? `<button class="btn-sm accent" data-action="undo-clear">${esc(l.undoBtn)}</button>` : ''}
      </div>
    ` : ''}

    ${renderCreateModal()}
    ${renderDetailModal()}
    ${renderSettingsModal()}
  `;

  if (draft.size) {
    root.querySelectorAll<HTMLInputElement>('[data-editor-for] [data-field]').forEach((el) => {
      const value = draft.get(el.dataset.field!);
      if (value === undefined) return;
      if (el.dataset.field === 'planForTag') el.dataset.initial = value;
      else el.value = value;
    });
  }
  bindEvents(root);
  if (refocusQuick) document.getElementById('quick-note')?.focus();
}

function captureCreateDraft(): void {
  const titleEl = document.getElementById('create-title') as HTMLInputElement | null;
  const kindEl = document.getElementById('create-kind') as HTMLSelectElement | null;
  const prioEl = document.getElementById('create-priority') as HTMLSelectElement | null;
  const dueEl = document.getElementById('create-due') as HTMLInputElement | null;
  const tagsEl = document.getElementById('create-tags') as HTMLInputElement | null;
  const notesEl = document.getElementById('create-notes') as HTMLTextAreaElement | null;
  if (titleEl) createDraft.title = titleEl.value;
  if (kindEl) createDraft.kind = (kindEl.value as ItemKind) || 'todo';
  if (prioEl) createDraft.priority = (prioEl.value as ItemPriority) || 'medium';
  if (dueEl) createDraft.dueDate = dueEl.value;
  if (tagsEl) createDraft.extraTags = tagsEl.value;
  if (notesEl) createDraft.notes = notesEl.value;
  createDraft.nextStep = document.querySelector<HTMLTextAreaElement>('[data-field="nextStep"]')?.value ?? '';
  createDraft.planForTag = document.querySelector<HTMLSelectElement>('[data-field="planForTag"]')?.value ?? '';
}

function resetCreateDraft(): void {
  createDraft = {
    kind: activeTab === 'memo' ? 'memo' : 'todo',
    title: '',
    priority: 'medium',
    dueDate: '',
    tags: [...selectedTags],
    extraTags: '',
    notes: '',
    nextStep: '',
    planForTag: '',
  };
}

async function submitCreateModal(): Promise<void> {
  captureCreateDraft();
  const rawTitle = createDraft.title.trim();
  if (!rawTitle) {
    (document.getElementById('create-title') as HTMLInputElement | null)?.focus();
    return;
  }
  const next = await callAppTool('app_create_item', {
    ...parseTitle(rawTitle, [...createDraft.tags, ...parseTagsInput(createDraft.extraTags)]),
    kind: createDraft.kind,
    priority: createDraft.priority,
    dueDate: createDraft.dueDate.trim() || undefined,
    notes: createDraft.notes,
    nextStep: createDraft.nextStep,
    planForTag: createDraft.planForTag || undefined,
  });
  if (next) {
    createModalOpen = false;
    render();
  }
}

async function submitQuickNote(): Promise<void> {
  if (quickSaving || !quickDraft.trim()) return;
  quickSaving = true;
  const input = document.querySelector<HTMLInputElement>('#quick-note');
  if (input) input.readOnly = true;
  const result = await callAppTool('app_create_item', {
    kind: 'memo',
    ...parseTitle(quickDraft.trim(), selectedTags.length === 1 ? selectedTags : []),
  });
  quickSaving = false;
  if (result) quickDraft = '';
  if (result?.createdId && !getFilteredItems().some((item) => item.id === result.createdId)) {
    showToast(`${t().savedMsg} ·`, false, 4500, result.createdId);
  } else {
    render();
  }
}

async function submitNewTag(): Promise<void> {
  const input = document.getElementById('new-tag-input') as HTMLInputElement | null;
  const name = input?.value.trim().replace(/^#+/, '') ?? '';
  if (!name) return;
  const next = await callAppTool('app_add_tag', { name });
  if (next) {
    if (!isTagSelected(name)) selectedTags = dedupeTags([...selectedTags, name]);
    render();
    (document.getElementById('new-tag-input') as HTMLInputElement | null)?.focus();
  }
}

function bindPlanFields(root: HTMLElement): void {
  const field = root.querySelector<HTMLElement>('#plan-field');
  const select = field?.querySelector('select');
  const kind = root.querySelector<HTMLSelectElement>('#create-kind, [data-field="kind"]');
  const tags = root.querySelector<HTMLInputElement>('#create-tags, [data-field="tags"]');
  const title = root.querySelector<HTMLInputElement>('#create-title');
  if (!field || !select || !kind || !tags) return;
  const refresh = () => {
    const extra = parseTagsInput(tags.value);
    const options = title ? parseTitle(title.value, [...createDraft.tags, ...extra]).tags : dedupeTags(extra);
    field.hidden = kind.value !== 'memo' || !options.length;
    select.innerHTML = planOptions(field.hidden ? [] : options, select.value || select.dataset.initial);
    delete select.dataset.initial;
  };
  refresh();
  kind.addEventListener('change', refresh);
  tags.addEventListener('input', refresh);
  title?.addEventListener('input', refresh);
}

function bindEvents(root: HTMLElement): void {
  bindPlanFields(root);
  root.querySelectorAll<HTMLSelectElement>('[data-plan-id]').forEach((picker) => {
    picker.addEventListener('click', (ev) => ev.stopPropagation());
    picker.addEventListener('change', async () => {
      await callAppTool('app_update_item', { id: picker.dataset.planId, planForTag: picker.value || null });
    });
  });

  const quick = root.querySelector<HTMLInputElement>('#quick-note');
  quick?.addEventListener('input', () => { quickDraft = quick.value; });
  quick?.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.isComposing || ev.keyCode === 229 || ev.repeat) return;
    ev.preventDefault();
    void submitQuickNote();
  });
  const catSel = document.getElementById('category-select') as HTMLSelectElement | null;
  catSel?.addEventListener('change', () => {
    activeTab = (catSel.value as FilterTab) || 'active';
    confirmClearDone = false;
    render();
  });

  const searchEl = document.getElementById('search-input') as HTMLInputElement | null;
  searchEl?.addEventListener('input', () => {
    const pos = searchEl.selectionStart ?? searchEl.value.length;
    searchQuery = searchEl.value;
    render();
    const nextSearch = document.getElementById('search-input') as HTMLInputElement | null;
    if (nextSearch) {
      nextSearch.focus();
      nextSearch.setSelectionRange(pos, pos);
    }
  });

  const newTagEl = document.getElementById('new-tag-input') as HTMLInputElement | null;
  newTagEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      void submitNewTag();
    }
  });

  const createTitleEl = document.getElementById('create-title') as HTMLInputElement | null;
  createTitleEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      void submitCreateModal();
    }
  });
  const createNotesEl = document.getElementById('create-notes') as HTMLTextAreaElement | null;
  createNotesEl?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      void submitCreateModal();
    }
  });

  root.querySelectorAll<HTMLElement>('[data-setting]').forEach((el) => {
    el.addEventListener('change', async () => {
      const key = el.getAttribute('data-setting');
      if (!key) return;
      const val = (el as HTMLInputElement | HTMLSelectElement).value;
      if (key === 'staleDays' || key === 'notifyCooldownMinutes') {
        const num = Number(val);
        if (Number.isFinite(num)) await callAppTool('app_update_settings', { [key]: num });
      } else {
        await callAppTool('app_update_settings', {
          [key]: val as StartupNotifyMode | LanguageSetting,
        });
      }
    });
  });

  root.querySelectorAll<HTMLElement>('[data-action]').forEach((el) => {
    el.addEventListener('click', async (ev) => {
      const action = el.getAttribute('data-action');
      const id = el.getAttribute('data-id') ?? '';
      if (!action) return;

      if (
        (action === 'close-settings-backdrop' ||
          action === 'close-create-backdrop' ||
          action === 'close-detail-backdrop') &&
        ev.target !== el
      ) {
        return;
      }
      ev.stopPropagation();

      if (action === 'open-create') {
        tagDropdownOpen = false;
        resetCreateDraft();
        createModalOpen = true;
        render();
        window.setTimeout(() => {
          (document.getElementById('create-title') as HTMLInputElement | null)?.focus();
        }, 0);
      } else if (action === 'close-create' || action === 'close-create-backdrop') {
        createModalOpen = false;
        render();
      } else if (action === 'toggle-create-tag') {
        captureCreateDraft();
        const tag = el.getAttribute('data-tag') ?? '';
        const key = tag.toLowerCase();
        if (createDraft.tags.some((tg) => tg.toLowerCase() === key)) {
          createDraft.tags = createDraft.tags.filter((tg) => tg.toLowerCase() !== key);
        } else {
          createDraft.tags = dedupeTags([...createDraft.tags, tag]);
        }
        render();
      } else if (action === 'submit-create') {
        await submitCreateModal();
      } else if (action === 'toggle-tag-dropdown') {
        tagDropdownOpen = !tagDropdownOpen;
        render();
      } else if (action === 'set-tag-sort') {
        const sort = (el.getAttribute('data-sort') as TagSortMode) || 'aging';
        await callAppTool('app_update_settings', { tagSortMode: sort });
      } else if (action === 'toggle-tag') {
        const tag = el.getAttribute('data-tag') ?? '';
        if (!tag) return;
        const key = tag.toLowerCase();
        if (selectedTags.some((s) => s.toLowerCase() === key)) {
          selectedTags = selectedTags.filter((s) => s.toLowerCase() !== key);
        } else {
          selectedTags = dedupeTags([...selectedTags, tag]);
        }
        render();
      } else if (action === 'clear-tags') {
        selectedTags = [];
        render();
      } else if (action === 'add-custom-tag') {
        await submitNewTag();
      } else if (action === 'del-custom-tag') {
        const tag = el.getAttribute('data-tag') ?? '';
        selectedTags = selectedTags.filter((s) => s.toLowerCase() !== tag.toLowerCase());
        await callAppTool('app_delete_tag', { name: tag });
      } else if (action === 'toggle-search') {
        searchOpen = !searchOpen;
        render();
        if (searchOpen) {
          window.setTimeout(() => {
            (document.getElementById('search-input') as HTMLInputElement | null)?.focus();
          }, 0);
        }
      } else if (action === 'clear-search') {
        searchQuery = '';
        render();
      } else if (action === 'view-memo') {
        const item = state?.items.find((i) => i.id === id);
        if (!item?.tags.some(isTagSelected)) selectedTags = [];
        activeTab = 'memo';
        searchQuery = '';
        tagDropdownOpen = false;
        confirmClearDone = false;
        toastMessage = '';
        toastMemoId = '';
        render();
        root.querySelector(`article[data-id="${CSS.escape(id)}"]`)?.scrollIntoView({ block: 'nearest' });
      } else if (action === 'toggle-plan') {
        if (collapsedPlans.has(id)) collapsedPlans.delete(id);
        else collapsedPlans.add(id);
        render();
      } else if (action === 'unset-plan') {
        await callAppTool('app_update_item', { id, planForTag: null });
      } else if (action === 'switch-tab') {
        activeTab = (el.getAttribute('data-tab') as FilterTab) || 'active';
        confirmClearDone = false;
        render();
      } else if (action === 'refresh') {
        await syncState({ force: true, notify: true });
      } else if (action === 'open-settings') {
        tagDropdownOpen = false;
        settingsOpen = true;
        render();
      } else if (action === 'close-settings' || action === 'close-settings-backdrop') {
        settingsOpen = false;
        render();
      } else if (action === 'toggle-ai' && state) {
        await callAppTool('app_update_settings', { aiAutoManage: !state.settings.aiAutoManage });
      } else if (action === 'save-export-path') {
        const input = document.getElementById('custom-export-input') as HTMLInputElement | null;
        const val = input?.value.trim() ?? '';
        await callAppTool('app_update_settings', { customExportPath: val || null });
      } else if (action === 'test-notify') {
        testingNotify = true;
        notifyFeedback = null;
        render();
        try {
          const res = await app.callServerTool({ name: 'app_test_startup_notify', arguments: {} });
          const sc = res.structuredContent as {
            notifyTestResult?: { dispatched?: boolean; detail?: string };
          } | undefined;
          const ok = Boolean(sc?.notifyTestResult?.dispatched);
          const detail = sc?.notifyTestResult?.detail || (ok ? 'Notification sent.' : 'Failed.');
          notifyFeedback = { ok, text: detail };
          showToast(detail, false, 5200);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          notifyFeedback = { ok: false, text: msg };
          showToast(msg, false, 5200);
        } finally {
          testingNotify = false;
          render();
        }
      } else if (action === 'insert-guide') {
        const next = await callAppTool('app_seed_guide', {});
        if (next) showToast(t().guideInserted, false, 3000);
      } else if (action === 'cycle-status' && state) {
        const item = state.items.find((x) => x.id === id);
        if (!item) return;
        const nextStatus: ItemStatus =
          item.kind === 'memo'
            ? item.status === 'done' ? 'todo' : 'done'
            : item.status === 'todo' ? 'in_progress' : item.status === 'in_progress' ? 'done' : 'todo';
        await callAppTool('app_update_item', { id, status: nextStatus });
      } else if (action === 'resume') {
        await callAppTool('app_update_item', { id, status: 'in_progress', touch: true });
      } else if (action === 'mark-done') {
        await callAppTool('app_update_item', { id, status: 'done' });
      } else if (action === 'snooze') {
        await callAppTool('app_snooze_item', { id, days: 7 });
      } else if (action === 'delete') {
        if (confirmDeleteId !== id) {
          confirmDeleteId = id;
          render();
          window.setTimeout(() => {
            if (confirmDeleteId === id) {
              confirmDeleteId = null;
              render();
            }
          }, 4000);
          return;
        }
        confirmDeleteId = null;
        if (detailItemId === id) {
          detailItemId = null;
          detailEditing = false;
        }
        await callAppTool('app_delete_item', { id });
      } else if (action === 'open-detail') {
        tagDropdownOpen = false;
        detailItemId = id;
        detailEditing = false;
        confirmDeleteId = null;
        render();
      } else if (action === 'close-detail' || action === 'close-detail-backdrop') {
        detailItemId = null;
        detailEditing = false;
        confirmDeleteId = null;
        render();
      } else if (action === 'enter-detail-edit') {
        detailEditing = true;
        confirmDeleteId = null;
        render();
      } else if (action === 'cancel-detail-edit') {
        detailEditing = false;
        render();
      } else if (action === 'convert-kind') {
        await callAppTool('app_convert_kind', { id });
      } else if (action === 'toggle-pin' && state) {
        const item = state.items.find((x) => x.id === id);
        if (item) await callAppTool('app_update_item', { id, pinned: !item.pinned });
      } else if (action === 'save-edit') {
        const box = root.querySelector(`[data-editor-for="${CSS.escape(id)}"]`);
        if (!box) return;
        const val = (sel: string) =>
          (box.querySelector(`[data-field="${sel}"]`) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null)?.value ?? '';
        const title = val('title').trim();
        const item = state?.items.find((i) => i.id === id);
        if (!title || !item) return;
        const nextStep = val('nextStep').trim();
        const planForTag = val('planForTag');
        const next = await callAppTool('app_update_item', {
          id,
          title,
          kind: val('kind') as ItemKind,
          status: val('status') === item.status ? undefined : val('status'),
          nextStep: nextStep === (item.nextStep ?? '').replace(/\r\n?/g, '\n') ? undefined : nextStep || null,
          planForTag: planForTag === (item.planForTag ?? '') ? undefined : planForTag || null,
          priority: val('priority') as ItemPriority,
          dueDate: val('dueDate').trim() || null,
          tags: parseTagsInput(val('tags')),
          filePath: val('filePath').trim() || null,
          notes: val('notes'),
        });
        if (next) {
          detailEditing = false;
          showToast(t().savedMsg, false, 1800);
        }
      } else if (action === 'toggle-subtask') {
        const subId = el.getAttribute('data-sub-id') ?? '';
        await callAppTool('app_toggle_subtask', { itemId: id, subtaskId: subId });
      } else if (action === 'del-subtask' && state) {
        const subId = el.getAttribute('data-sub-id') ?? '';
        const item = state.items.find((x) => x.id === id);
        if (!item) return;
        await callAppTool('app_update_item', {
          id,
          subtasks: item.subtasks.filter((s) => s.id !== subId),
        });
      } else if (action === 'add-subtask' && state) {
        const input = root.querySelector(`[data-subtask-input="${CSS.escape(id)}"]`) as HTMLInputElement | null;
        const text = input?.value.trim() ?? '';
        const item = state.items.find((x) => x.id === id);
        if (!text || !item) return;
        await callAppTool('app_update_item', {
          id,
          subtasks: [...item.subtasks, { text, done: false }],
        });
      } else if (action === 'clear-done' && state) {
        if (!confirmClearDone) {
          confirmClearDone = true;
          render();
          window.setTimeout(() => {
            if (confirmClearDone) {
              confirmClearDone = false;
              render();
            }
          }, 4000);
          return;
        }
        const count = state.stats.doneCount;
        confirmClearDone = false;
        const next = await callAppTool('app_clear_completed', {});
        if (next) showToast(t().undoCleared(count), true, 8000);
      } else if (action === 'undo-clear') {
        toastMessage = '';
        toastShowUndo = false;
        await callAppTool('app_undo_clear_completed', {});
      } else if ((action === 'send-chat' || action === 'think' || action === 'discuss') && state) {
        const item = state.items.find((x) => x.id === id);
        if (!item) return;
        try {
          await app.sendMessage({
            role: 'user',
            content: [{ type: 'text', text: formatItemPayload(item, action) }],
          });
          showToast(t().sentToChat);
        } catch (err) {
          showToast(err instanceof Error ? err.message : String(err));
        }
      } else if (action === 'new-chat' && state) {
        const item = state.items.find((x) => x.id === id);
        if (!item) return;
        await app.sendMessage({
          role: 'user',
          content: [{ type: 'text', text: formatItemPayload(item) }],
          _meta: { 'com.google.antigravity/message': { target: 'new' } },
        } as unknown as Parameters<App['sendMessage']>[0]);
        showToast(t().openedNewChat);
      } else if (action === 'attach-ctx' && state) {
        const item = state.items.find((x) => x.id === id);
        if (!item) return;
        await app.updateModelContext({
          content: [
            {
              type: 'text',
              text: formatItemPayload(item),
              _meta: {
                'com.google.antigravity/ui': {
                  label: `agy-todo: ${item.title.slice(0, 28)}`,
                },
              },
            } as unknown as { type: 'text'; text: string },
          ],
        });
        showToast(t().ctxAttached);
      } else if (action === 'open-file') {
        const filePath = el.getAttribute('data-path') ?? '';
        if (!filePath) return;
        try {
          const resp = await app.request(
            {
              method: 'com.google.antigravity/toggle-aux-pane',
              params: { tabType: 'fileView', uri: toFileUri(filePath) },
            },
            z.object({ isError: z.boolean().optional() }).passthrough(),
          );
          if (resp.isError) showToast(t().fileOpenFailed);
        } catch {
          showToast(t().fileOpenFailed);
        }
      }
    });
  });
}

document.addEventListener('click', (ev) => {
  if (!tagDropdownOpen) return;
  const target = ev.target as HTMLElement | null;
  if (target && (target.closest('.tag-dropdown-wrap') || target.closest('#tag-popover'))) return;
  tagDropdownOpen = false;
  render();
});

document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape') return;
  if (tagDropdownOpen) {
    tagDropdownOpen = false;
    render();
  } else if (detailItemId !== null) {
    detailItemId = null;
    detailEditing = false;
    confirmDeleteId = null;
    render();
  } else if (createModalOpen) {
    createModalOpen = false;
    render();
  } else if (settingsOpen) {
    settingsOpen = false;
    render();
  }
});

async function boot(): Promise<void> {
  app.ontoolresult = (result) => applyResult(result);
  app.onhostcontextchanged = (ctx) => {
    if (ctx.theme) applyDocumentTheme(ctx.theme);
    if (ctx.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
    if (ctx.locale) {
      hostLocale = ctx.locale;
      render();
    }
  };

  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) applyDocumentTheme(ctx.theme);
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  if (ctx?.locale) hostLocale = ctx.locale;

  const caps = app.getHostCapabilities();
  canMessage = Boolean(caps?.message);
  canContext = Boolean(caps?.updateModelContext);

  if (state) {
    render();
  }
  await syncState({ force: true });

  window.addEventListener('focus', () => {
    void syncState();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void syncState();
  });
  window.setInterval(() => {
    if (document.visibilityState === 'visible' && !isUserEditing()) void syncState();
  }, 4000);
}

boot().catch((err) => {
  const root = document.getElementById('root');
  if (root) {
    root.innerHTML = `<div class="empty-state">Failed to connect agy-todo: ${esc(err instanceof Error ? err.message : String(err))}</div>`;
  }
});
