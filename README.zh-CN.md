# agy-todo

[English](./README.md) | 简体中文 | [新手上手指南](./docs/GUIDE.zh-CN.md)

一个安静、纯本机的 [Antigravity](https://antigravity.google/) 个人**待办与备忘**插件，基于原生 **MCP App** 构建。

帮你记住反重力里还有哪些事没做完——不需要第三方账号、不推手机通知、不往新对话里塞提醒刷屏。

## 核心特性

- **极简专注的右侧面板**：顶部收拢为单行筛选栏（分类下拉框 + 支持多选、自建标签与「老化热度 / 按数量」排序的标签下拉框 + 可折叠搜索）。新建条目使用独立小窗口，卡片默认收起次要按钮，减少视觉干扰。
- **开箱自带新手指南**：首次安装自动生成一条通俗人话的「新手上手」备忘，仓库内另附完整图文说明 [`docs/GUIDE.zh-CN.md`](./docs/GUIDE.zh-CN.md)。
- **双类型条目：待办（Todos）+ 备忘（Memos）**：
  - **待办**：记录明确要做的任务（`待办` → `进行中` → `已完成`），支持优先级、子步骤、截止日期、备注、关联文件路径和来源对话线索。
  - **备忘**：当你在对话里说“帮我记着 / 备忘一下”时创建，用来记录临时约定、阶段结论或踩过的坑。自动打上项目/对话 `#标签`，点一下标签即可把相关待办和备忘一起串出来回忆；支持一键在待办和备忘之间互转。
- **按需对话整理与 AI 托管护栏**：
  - AI **绝不**擅自新增待办或主动弹窗塞建议。需要时由你直接说「帮我整理一下对话内容，然后整理待办」，AI 会提炼简短直白、条数克制的待办/备忘。
  - **AI 智能托管开关**：
    - **关闭**：严格指令模式，AI 只在你明确要求时才修改或删除条目。
    - **开启**：当前对话里把某条进行中的任务做完并验证后，自动标为已完成并简短告知；查看时提醒久未更新的滞留项。
- **滞留任务检测**：未完成项超过设定天数（3 / 7 / 14 / 30 天）未改动时高亮提醒，提供 `继续做` / `完成` / `推迟 7 天` / `删除` 快捷按钮，帮你判断是遗忘了还是忘记删了。
- **一键清空已完成**：带二次确认与底部撤销条，防误删。
- **安静的启动检测（不污染对话流）**：不使用 `SessionStart` 钩子往新对话里插消息。改为在插件启动时后台异步检测，可选三档策略：`提醒进行中与滞留`、`仅提醒进行中`、`纯安静模式`（配合冷却时间防止重复弹窗），通知走本机桌面原生通道（Windows Toast / macOS `osascript` / Linux `notify-send`），绝不推手机。
- **反重力深度联动**：在右侧辅助栏可一键将待办/备忘「发给对话」「挂上下文」「新对话处理」或「打开关联文件」。
- **界面操作零 Token 消耗**：手动勾选、编辑、筛选、切换开关均直连本地 MCP Server，不调用大模型。
- **本地原子存储 + Markdown 备份**：主数据使用原子写入的 `store.json`，每次变更自动同步可读的 `todos.md`（支持在设置里额外指定备份路径）。
- **主题与双语自适应**：自动跟随 Antigravity 浅色/深色主题变量，界面支持中文 / English 自动识别与手动切换。

## 环境要求

- Node.js `>= 20`
- 支持本地插件与 MCP App 的 Antigravity 客户端

## 安装方法

克隆仓库后运行对应平台的安装脚本：

### Windows（PowerShell）

```powershell
git clone https://github.com/Logos-Eros/agy-todo.git
cd agy-todo
.\install.ps1
```

### macOS / Linux

```sh
git clone https://github.com/Logos-Eros/agy-todo.git
cd agy-todo
sh ./install.sh
```

脚本会自动构建 `dist/mcp-server.mjs` 和单文件 `dist/app.html`，复制到 `~/.gemini/config/plugins/agy-todo/`，并自动生成适配当前 `node` 路径的 `mcp_config.json`。个人数据保存在插件持久目录 `${PLUGIN_DATA}` 中，升级或重装不会丢失。

如果右侧 `+` 菜单没有立刻出现入口，请刷新 **MCP Servers** 或重启一次 Antigravity。

## 卸载方法

- Windows：`.\uninstall.ps1`
- macOS / Linux：`sh ./uninstall.sh`

卸载默认保留 `${PLUGIN_DATA}` 中的个人数据文件。

## 开发与测试

```sh
npm install
npm run typecheck
npm run build
npm test
```

## 开源协议

[MIT](./LICENSE)
