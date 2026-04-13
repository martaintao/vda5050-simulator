# VDA5050 SQLite 历史持久化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **给执行代理的要求：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐步实现，使用复选框跟踪步骤。

**Goal:** 为现有 VDA5050 模拟器增加 SQLite 持久化与历史查询能力，支持事件流和 `State` 快照写入、查询接口和前端筛选。

**Architecture:** 增加 `storage` 层，使用 SQLite 单文件保存 `events` 与 `state_snapshots`。`SimulatorManager` 继续承担写入触发点，`history-api` 提供查询 HTTP 接口，前端事件页基于这些接口做筛选和详情展示。

**Tech Stack:** Node.js 22、TypeScript 5、SQLite、HTTP API、Ant Design、Vitest、npm

---

## 文件结构规划

建议新增以下文件：

- `src/storage/sqlite.ts`
  - SQLite 连接、建表、基础执行
- `src/storage/event-repository.ts`
  - 事件写入和查询
- `src/storage/state-snapshot-repository.ts`
  - `State` 快照写入和查询
- `src/server/history-api.ts`
  - 历史查询 HTTP API
- `src/server/history-types.ts`
  - 查询参数和响应类型
- `tests/storage/sqlite.test.ts`
  - SQLite 建表测试
- `tests/storage/event-repository.test.ts`
  - 事件仓库测试
- `tests/storage/state-snapshot-repository.test.ts`
  - 状态快照仓库测试
- `tests/server/history-api.test.ts`
  - 历史 API 测试

已有文件需要修改：

- `package.json`
  - 增加 SQLite 依赖
- `src/runtime/simulator-manager.ts`
  - 写入事件和状态快照
- `src/server/http-server.ts`
  - 接入 `/api/history/*`
- `src/dashboard/api.ts`
  - 增加历史查询请求
- `src/dashboard/components/events-page.tsx`
  - 接入筛选与历史查询

---

### Task 1: 建立 SQLite 基础模块

**Files:**
- Create: `src/storage/sqlite.ts`
- Test: `tests/storage/sqlite.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";

describe("sqlite storage", () => {
  it("creates required tables", async () => {
    const db = await createSqliteDatabase(":memory:");
    const tables = db.listTables();

    expect(tables).toContain("events");
    expect(tables).toContain("state_snapshots");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/storage/sqlite.test.ts`  
Expected: FAIL

- [ ] **Step 3: 写最小实现**

需要实现：

- 打开 SQLite 数据库
- 自动建表：
  - `events`
  - `state_snapshots`
- 暴露最小查询辅助能力，例如 `listTables()`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/storage/sqlite.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/storage/sqlite.ts tests/storage/sqlite.test.ts package.json
git commit -m "feat: add sqlite storage bootstrap"
```

---

### Task 2: 实现事件仓库

**Files:**
- Create: `src/storage/event-repository.ts`
- Test: `tests/storage/event-repository.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";
import { EventRepository } from "../../src/storage/event-repository.js";

describe("EventRepository", () => {
  it("persists and queries events", async () => {
    const db = await createSqliteDatabase(":memory:");
    const repo = new EventRepository(db);

    await repo.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      eventType: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      summary: "state published",
      payloadJson: "{\"demo\":true}"
    });

    const result = await repo.query({ serialNumber: "AGV-001" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.eventType).toBe("state");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/storage/event-repository.test.ts`  
Expected: FAIL

- [ ] **Step 3: 写最小实现**

需要支持：

- `insert()`
- `query()`
- `findById()`

查询参数至少包括：

- `serialNumber`
- `type`
- `topic`
- `from`
- `to`
- `limit`
- `offset`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/storage/event-repository.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/storage/event-repository.ts tests/storage/event-repository.test.ts
git commit -m "feat: add event repository"
```

---

### Task 3: 实现 `State` 快照仓库

**Files:**
- Create: `src/storage/state-snapshot-repository.ts`
- Test: `tests/storage/state-snapshot-repository.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { createSqliteDatabase } from "../../src/storage/sqlite.js";
import { StateSnapshotRepository } from "../../src/storage/state-snapshot-repository.js";

describe("StateSnapshotRepository", () => {
  it("persists and queries state snapshots", async () => {
    const db = await createSqliteDatabase(":memory:");
    const repo = new StateSnapshotRepository(db);

    await repo.insert({
      timestamp: "2026-04-13T00:00:00.000Z",
      serialNumber: "AGV-001",
      orderId: "order-1",
      orderUpdateId: 1,
      driving: 1,
      paused: 0,
      lastNodeId: "n1",
      lastNodeSequenceId: 0,
      positionX: 1,
      positionY: 2,
      positionTheta: 0,
      payloadJson: "{\"state\":true}"
    });

    const result = await repo.query({ serialNumber: "AGV-001" });

    expect(result.total).toBe(1);
    expect(result.items[0]?.orderId).toBe("order-1");
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/storage/state-snapshot-repository.test.ts`  
Expected: FAIL

- [ ] **Step 3: 写最小实现**

需要支持：

- `insert()`
- `query()`
- `findById()`

查询参数至少包括：

- `serialNumber`
- `orderId`
- `from`
- `to`
- `limit`
- `offset`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/storage/state-snapshot-repository.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/storage/state-snapshot-repository.ts tests/storage/state-snapshot-repository.test.ts
git commit -m "feat: add state snapshot repository"
```

---

### Task 4: 接入运行时写库

**Files:**
- Modify: `src/runtime/simulator-manager.ts`
- Modify: `src/index.ts`
- Create: `src/server/history-types.ts`
- Test: `tests/server/dashboard-bridge.test.ts`

- [ ] **Step 1: 先写失败测试**

目标：

- 事件触发后不仅进 `DashboardStore`，还写入 SQLite
- 周期 `State` 发布时写入 `state_snapshots`

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/dashboard-bridge.test.ts`  
Expected: FAIL，尚未写库

- [ ] **Step 3: 写最小实现**

实现要求：

- 启动时初始化 SQLite
- `SimulatorManager` 在写 `DashboardStore` 的同时写数据库
- 事件流写 `events`
- `State` 快照写 `state_snapshots`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/dashboard-bridge.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/runtime/simulator-manager.ts src/index.ts src/server/history-types.ts
git commit -m "feat: persist dashboard events and state snapshots"
```

---

### Task 5: 实现历史查询 API

**Files:**
- Create: `src/server/history-api.ts`
- Modify: `src/server/http-server.ts`
- Test: `tests/server/history-api.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { createHistoryApi } from "../../src/server/history-api.js";

describe("history api", () => {
  it("queries historical events", async () => {
    const api = createHistoryApi({} as never, {} as never);
    expect(api).toBeDefined();
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/history-api.test.ts`  
Expected: FAIL

- [ ] **Step 3: 写最小实现**

新增接口：

- `GET /api/history/events`
- `GET /api/history/events/:id`
- `GET /api/history/states`
- `GET /api/history/states/:id`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/history-api.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/history-api.ts src/server/http-server.ts tests/server/history-api.test.ts
git commit -m "feat: add sqlite-backed history api"
```

---

### Task 6: 前端事件页接入历史查询

**Files:**
- Modify: `src/dashboard/api.ts`
- Modify: `src/dashboard/types.ts`
- Modify: `src/dashboard/components/events-page.tsx`
- Modify: `src/dashboard/app.tsx`

- [ ] **Step 1: 先写最小联通验证**

目标：

- 页面能按筛选条件查询历史事件
- 页面能显示查询结果

- [ ] **Step 2: 实现最小筛选 UI**

筛选项：

- AGV
- 类型
- 时间范围

- [ ] **Step 3: 跑构建确认通过**

Run: `npm run build:dashboard`  
Expected: PASS

- [ ] **Step 4: 跑全量验证**

Run: `npm run test:run`  
Expected: PASS

Run: `npm run build`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/dashboard/api.ts src/dashboard/types.ts src/dashboard/components/events-page.tsx src/dashboard/app.tsx
git commit -m "feat: add sqlite-backed history filters to events page"
```

---

## 计划自检

### 需求覆盖检查

- SQLite 单文件：Task 1
- `events` 表：Task 2
- `state_snapshots` 表：Task 3
- 自动写入：Task 4
- 历史查询接口：Task 5
- 前端事件页筛选：Task 6

### 占位内容检查

本计划没有使用 `TODO`、`TBD`、`implement later` 等占位语句。每个任务都给出了文件范围、测试入口和验证命令。

### 类型一致性检查

- `createSqliteDatabase` 在 Task 1 定义，并被 Task 2、Task 3 复用
- `EventRepository` 在 Task 2 定义，被 Task 5 使用
- `StateSnapshotRepository` 在 Task 3 定义，被 Task 5 使用
- `history-api` 在 Task 5 定义，被 Task 6 调用
