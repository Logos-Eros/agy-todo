export type ItemKind = 'todo' | 'memo';
export type ItemStatus = 'todo' | 'in_progress' | 'done';
export type ItemPriority = 'high' | 'medium' | 'low';
export type StartupNotifyMode = 'active_and_stale' | 'active_only' | 'silent';
export type LanguageSetting = 'auto' | 'zh' | 'en';
export type TagSortMode = 'aging' | 'count';

export interface TagRecord {
  name: string;
  usageCount: number;
  lastUsedAt: string;
  custom?: boolean;
}

export interface TagViewInfo {
  name: string;
  itemCount: number;
  usageCount: number;
  lastUsedAt: string;
  agingScore: number;
  custom: boolean;
}

export interface Subtask {
  id: string;
  text: string;
  done: boolean;
}

export interface TodoItem {
  id: string;
  kind: ItemKind;
  title: string;
  status: ItemStatus;
  priority: ItemPriority;
  tags: string[];
  notes: string;
  nextStep?: string;
  planForTag?: string;
  subtasks: Subtask[];
  dueDate?: string;
  workspace?: string;
  filePath?: string;
  sourceConversationId?: string;
  sourceConversationTitle?: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  lastTouchedAt: string;
  snoozedUntil?: string;
  completedAt?: string;
}

export interface TodoSettings {
  aiAutoManage: boolean;
  staleDays: number;
  startupNotifyMode: StartupNotifyMode;
  notifyCooldownMinutes: number;
  tagSortMode: TagSortMode;
  language: LanguageSetting;
  customExportPath?: string;
}

export interface RuntimeMeta {
  lastStartupNotifyAt?: string;
  lastClearedCompleted?: TodoItem[];
}

export interface StoreData {
  version: 1;
  settings: TodoSettings;
  items: TodoItem[];
  tagRegistry: TagRecord[];
  runtime: RuntimeMeta;
}

export interface StaleInfo {
  isStale: boolean;
  daysElapsed: number;
  isSnoozed: boolean;
}

export interface ViewStats {
  totalActive: number;
  todoCount: number;
  inProgressCount: number;
  memoCount: number;
  doneCount: number;
  staleCount: number;
  dueTodayOrOverdueCount: number;
}

export interface ViewState {
  items: TodoItem[];
  settings: TodoSettings;
  staleMap: Record<string, StaleInfo>;
  allTags: string[];
  tagInfos: TagViewInfo[];
  stats: ViewStats;
  canUndoClear: boolean;
  clearedCount: number;
  dataDir: string;
  markdownPath: string;
  generatedAt: string;
}

export interface CreateItemInput {
  kind?: ItemKind;
  title: string;
  status?: ItemStatus;
  priority?: ItemPriority;
  tags?: string[];
  notes?: string;
  nextStep?: string;
  planForTag?: string;
  subtasks?: Array<string | { id?: string; text: string; done?: boolean }>;
  dueDate?: string;
  workspace?: string;
  filePath?: string;
  sourceConversationId?: string;
  sourceConversationTitle?: string;
  pinned?: boolean;
}

export interface UpdateItemInput {
  id: string;
  kind?: ItemKind;
  title?: string;
  status?: ItemStatus;
  priority?: ItemPriority;
  tags?: string[];
  notes?: string;
  nextStep?: string | null;
  planForTag?: string | null;
  subtasks?: Array<{ id?: string; text: string; done?: boolean }>;
  dueDate?: string | null;
  workspace?: string | null;
  filePath?: string | null;
  sourceConversationId?: string | null;
  sourceConversationTitle?: string | null;
  pinned?: boolean;
  snoozedUntil?: string | null;
  snoozeDays?: number;
  touch?: boolean;
}

export interface ListFilter {
  kind?: ItemKind | 'all';
  status?: ItemStatus | 'active' | 'all';
  tag?: string;
  staleOnly?: boolean;
  query?: string;
}
