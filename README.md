# 记忆守夜人（dsh-memory-warden）

> 当前版本 1.0.0 ｜ 2026-12-11 ｜ 维护：运维部阿枢 ｜ npm: dsh-memory-warden

## 一句话

**上下文快满的时候，它先把你这段对话里值得记的东西挑出来存进记忆宫殿，然后再把上下文压掉，压完在对话里告诉你。**

解决的是这个问题：聊久了上下文会满，一压缩细节就没了；重要的东西必须在那之前落到纸上。

---

## 一、它什么时候会动

三个条件同时满足才会触发：

1. **上下文到线**——默认 55%（测试区 10%，为了便于测试）
2. **会话空闲**——你刚收到回复、还没说下一句的时候，不会打断你的活
3. **过了冷却**——同一个会话 10 分钟内不重复触发

不满足就什么都不做，只记一行压力日志。

## 二、它会做哪几件事（五步，严格按顺序）

```
① 存档      把上次压缩到现在的对话原文写进 记忆/archive/
② 整理记忆  让模型提取「值得长期记住」的事实，分三层写进记忆库
③ 同步正殿  正殿有改动就同步进 AGENTS.md（否则别的会话看不到）
④ 压缩      把前段历史换成一条指针消息，原文留在存档里
⑤ 通知      在对话里说清楚：写了什么、压了多少、现在多少
```

**整理失败也照压**——原文已经存档，压缩是保命动作，不能被整理卡住。

## 三、记忆写了哪几层

| 层 | 文件 | 装什么 | 谁写 |
|---|---|---|---|
| 正殿 core | `记忆/core.md` | 身份、红线、老板偏好 | 只更新已有 key；新条目进候选区 |
| 分厅 topic | `记忆/topics/*.md` | 某人、某项目的细节 | 自动写 |
| 档案 event | `记忆/events/YYYY-MM.jsonl` | 带时间的事实与决定 | 自动写 |
| 候选 pending | `记忆/topics/pending.md` | 想进正殿的新条目 | 自动写，**等人点头** |

**正殿为什么这么严**：它每轮对话都要注入上下文，每条都在花 token、且永久生效。所以后台永远不会擅自往里塞新东西。

正殿软上限 12 条，超了会提示把次要的下沉到 topics。

## 四、你（老板）能看到什么

### 1. 对话里两条通知

```
【记忆守夜人】正在整理记忆并压缩，约 20 秒… ⏳
· 当前上下文 18.6%
· 完成后会在下面再发一条
```

```
【记忆守夜人】整理与压缩已完成 ✅
· 记忆写入 4 条
· 压掉 80 条历史消息
· 上下文 18.6% → 3.2%
· 📥 候选正殿 +2 条（共 3 条待定）：
   · 老板不喜欢被叫"您"（boss.address_style）
   要哪条回我 key，我就搬进正殿
· 可以继续对话了
```

**看到第二条 = 压缩完了，可以放心说话。** 没看到就是在跑，十几到三十秒。

失败会说清楚原因，并明确告诉你「不影响继续对话」。

### 2. 每次整理留一行账

`记忆/topics/整理记录.md`——时间 / 压力 / 写入几条 / 写了哪几条。

## 五、原文去哪找

压缩不会删东西，原文全在：

```
<工作区>\记忆\archive\session-<时间>.jsonl
```

压缩后对话里那条灰色指针会写明是哪个文件。需要细节就回那里检索。

## 六、配置（改完不用重启）

### 改哪里

| 位置 | 优先级 | 何时用 |
|---|---|---|
| `E:\dsh-home\memory-keeper\config.json` | **最高** | 平时调参数都改这里，秒生效 |
| `profile/cordis.patch.yml` 的 memory-keeper 段 | 中 | 插件基础配置，要重启 |
| `logic.cjs` 里的 `DEFAULTS` | 最低 | 默认值 |

### 主要参数

| 参数 | 当前值 | 含义 |
|---|---|---|
| `threshold` | 0.55 | 到多少自动整理（DSH 自带压缩是 0.75 兜底） |
| `selfCompactWorkspaces` | ws-test, ws-dsh | **只有这些工作区会自己压缩** |
| `selfCompactThresholds` | ws-dsh:0.55 / ws-test:0.10 | 按工作区覆盖触发线 |
| `selfCompactKeep` | 4 | 压缩时保留最后几条不压 |
| `minIntervalMs` | 10 分钟 | 同一会话冷却 |
| `maxDumpChars` | 60000 | 单次存档上限（字符） |
| `maxDialogChars` | 24000 | 送去提取的对话上限 |
| `autoExtract` | true | 关掉就只存档不整理 |
| `dryRun` | false | 打开只记账不写盘（调试用） |

**不在白名单里的工作区**：会存档、会整理记忆，但**不压缩**，压缩仍靠 DSH 自带的 0.75。

## 七、出问题怎么查

| 现象 | 先看什么 |
|---|---|
| 到线了没动静 | `pressure.jsonl` 里有没有 `groom-queued`；有但没后续看 `groom.jsonl` |
| 整理了但没压 | `groom.jsonl` 里 `self-compact` 的 `ok` 和 `reason` |
| 压完没通知 | `groom.jsonl` 里有没有 `notify` / `notify-error` |
| 正殿改了别的会话看不到 | 有没有 `resident-sync`，结果是什么 |
| 提取不出东西 | `llm-no-items` 的 `rawHead`，通常是模型不听话 |

日志位置：`E:\dsh-home\memory-keeper\`
- `pressure.jsonl` —— 压力采样、加载、重载、配置覆盖
- `groom.jsonl` —— 整理与压缩全过程
- `state.json` —— 每个会话的提取水位

## 八、改代码（不用重启）

插件拆成两层：

| 文件 | 作用 | 改了怎么办 |
|---|---|---|
| `index.js`（壳，约 6KB） | 状态、事件转发、按 mtime 重载 | 改了要**重启**（基本不用碰） |
| `logic.cjs`（逻辑，约 30KB） | 全部规则、提示词、流程 | 改了**下一条消息就生效** |

### 改完怎么上线

```bash
bash E:\ws-dsh\运维部\工具\sync-memory-keeper.sh
```

同步到 `E:\dsh-home\profiles\desktop\node_modules\dsh-memory-warden\`。

- 改 `logic.cjs` → 同步后下一条消息自动生效，**不用重启**
- 改 `index.js` → 同步后需要重启一次

热加载有保险：新文件语法写崩了，插件继续用上一版跑，只记一条 `logic-load-failed`，不会把 DSH 带崩。

### 测试

```bash
cd E:\ws-dsh\ops-tools\dsh-memory-warden
<node> test\smoke.mjs        # 16 项：整理、压缩、通知、正殿同步
<node> test\hot-reload.mjs    # 8 项：热加载是否真生效、写坏了会不会崩
```

两个全绿才算改对。离线通过 ≠ 真机通过，改了关键路径要真跑一次。

## 九、怎么回滚

```
E:\dsh-home\profiles\desktop\node_modules\dsh-memory-warden\index.js.bak-20261117-1045
```

换回旧壳 → 重启。或者把 `config.json` 里的 `selfCompactWorkspaces` 清空，立刻停掉自压缩（不用重启）。

## 十、已知限制

1. **只覆盖 2 个工作区**，其他工作区到 55% 只整理不压缩
2. **提取质量看模型**，偶尔会输出空或调用工具，失败会退避 10 分钟再试
3. **原文存档只增不删**，长期需要清理规则（数据量还小，暂时没定）
4. **压缩是异步的**，压完那一刻界面上的百分比不会自动刷新，要以下面通知里写的数字为准
5. **压缩时机在回答之后**，长任务做完可能被压缩，靠记忆和存档接续

## 十一、关键路径速查

```
源码      E:\ws-dsh\ops-tools\dsh-memory-warden\
运行副本  E:\dsh-home\profiles\desktop\node_modules\dsh-memory-warden\
运行参数  E:\dsh-home\memory-keeper\config.json
日志      E:\dsh-home\memory-keeper\{pressure,groom}.jsonl
同步脚本  E:\ws-dsh\运维部\工具\sync-memory-keeper.sh
原文存档  <工作区>\记忆\archive\
整理记录  <工作区>\记忆\topics\整理记录.md
候选正殿  <工作区>\记忆\topics\pending.md
```
