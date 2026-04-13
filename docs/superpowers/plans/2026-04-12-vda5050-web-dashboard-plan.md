# VDA5050 Web Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **给执行代理的要求：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐步实现，使用复选框跟踪步骤。

**Goal:** 在现有 VDA5050 模拟器进程内增加一个一体化的 Ant Design Web 看板，用于实时查看多 AGV 状态、协议事件和执行细节。

**Architecture:** 采用单进程一体化方案，在现有模拟器基础上增加 dashboard store、HTTP API、WebSocket 推送和一个 Ant Design 单页应用。`SimulatorManager` 负责向 dashboard store 提供快照与事件，前端通过 HTTP 拉首屏、通过 WebSocket 接收增量更新。

**Tech Stack:** Node.js 22、TypeScript 5、Vite、React 18、Ant Design 5、WebSocket、Vitest、npm

---

## 文件结构规划

建议新增以下结构：

- `src/server/dashboard-store.ts`
  - 聚合 AGV 快照和最近事件
- `src/server/http-server.ts`
  - HTTP API 和静态资源服务
- `src/server/ws-server.ts`
  - WebSocket 推送层
- `src/server/types.ts`
  - Web 看板 API / 事件类型
- `src/dashboard/main.tsx`
  - 前端入口
- `src/dashboard/app.tsx`
  - 主页面
- `src/dashboard/api.ts`
  - 前端 HTTP / WebSocket 封装
- `src/dashboard/types.ts`
  - 前端类型定义
- `src/dashboard/components/status-bar.tsx`
  - 顶部全局状态栏
- `src/dashboard/components/agv-table.tsx`
  - AGV 列表
- `src/dashboard/components/agv-detail.tsx`
  - AGV 详情区
- `src/dashboard/components/event-timeline.tsx`
  - 事件流
- `src/dashboard/styles.css`
  - 页面样式
- `vite.dashboard.config.ts`
  - 前端构建配置
- `tests/server/dashboard-store.test.ts`
  - store 测试
- `tests/server/http-server.test.ts`
  - API 测试
- `tests/server/ws-server.test.ts`
  - WebSocket 测试

已有文件可能需要修改：

- `src/runtime/simulator-manager.ts`
  - 向 dashboard store 写入快照和事件
- `src/runtime/agv-runtime.ts`
  - 暴露更稳定的快照读取接口
- `src/index.ts`
  - 集成 HTTP 服务和 WebSocket 服务
- `package.json`
  - 增加前端依赖和构建脚本

---

### Task 1: 建立 Dashboard Store

**Files:**
- Create: `src/server/types.ts`
- Create: `src/server/dashboard-store.ts`
- Test: `tests/server/dashboard-store.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";

describe("DashboardStore", () => {
  it("stores agv snapshots and recent events", () => {
    const store = new DashboardStore();

    store.updateAgv({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: false,
      paused: false,
      orderId: "",
      orderUpdateId: 0,
      lastNodeId: "",
      position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    store.pushEvent({
      type: "state",
      topic: "uagv/v2/Demo/AGV-001/state",
      serialNumber: "AGV-001",
      timestamp: "2026-04-12T00:00:00.000Z",
      summary: "state published"
    });

    expect(store.listAgvs()).toHaveLength(1);
    expect(store.listEvents()).toHaveLength(1);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/dashboard-store.test.ts`  
Expected: FAIL，缺少 `dashboard-store.ts`

- [ ] **Step 3: 写最小实现**

```ts
// src/server/types.ts
export interface AgvSummary {
  manufacturer: string;
  serialNumber: string;
  connected: boolean;
  driving: boolean;
  paused: boolean;
  orderId: string;
  orderUpdateId: number;
  lastNodeId: string;
  position: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  errorCount: number;
}

export interface DashboardEvent {
  type: string;
  topic: string;
  serialNumber: string;
  timestamp: string;
  summary: string;
}
```

```ts
// src/server/dashboard-store.ts
import type { AgvSummary, DashboardEvent } from "./types.js";

export class DashboardStore {
  private readonly agvs = new Map<string, AgvSummary>();
  private readonly events: DashboardEvent[] = [];
  private readonly maxEvents = 200;

  updateAgv(snapshot: AgvSummary): void {
    this.agvs.set(snapshot.serialNumber, snapshot);
  }

  getAgv(serialNumber: string): AgvSummary | undefined {
    return this.agvs.get(serialNumber);
  }

  listAgvs(): AgvSummary[] {
    return [...this.agvs.values()];
  }

  pushEvent(event: DashboardEvent): void {
    this.events.unshift(event);
    if (this.events.length > this.maxEvents) {
      this.events.length = this.maxEvents;
    }
  }

  listEvents(): DashboardEvent[] {
    return [...this.events];
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/dashboard-store.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/types.ts src/server/dashboard-store.ts tests/server/dashboard-store.test.ts
git commit -m "feat: add dashboard store"
```

---

### Task 2: 让 SimulatorManager 写入快照和事件

**Files:**
- Modify: `src/runtime/simulator-manager.ts`
- Modify: `src/runtime/agv-runtime.ts`
- Modify: `src/server/dashboard-store.ts`
- Test: `tests/server/dashboard-store.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";
import { SimulatorManager } from "../../src/runtime/simulator-manager.js";

describe("SimulatorManager -> DashboardStore", () => {
  it("writes agv snapshots into the dashboard store", () => {
    const store = new DashboardStore();
    const manager = new SimulatorManager(
      [
        {
          manufacturer: "Demo",
          serialNumber: "AGV-001",
          version: "2.1.0",
          linearSpeed: 1,
          angularSpeed: 1,
          initialPosition: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
          actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
        }
      ],
      undefined,
      undefined,
      1000,
      store
    );

    expect(store.listAgvs()).toHaveLength(1);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/dashboard-store.test.ts`  
Expected: FAIL，`SimulatorManager` 还不支持注入 store

- [ ] **Step 3: 写最小实现**

实现要求：

- `SimulatorManager` 可选注入 `DashboardStore`
- 初始化时写入 AGV 摘要
- 收到 `order` / `instantActions` / 发布 `state` / 发布 `connection` 时写事件
- `AgvRuntime` 提供稳定的摘要快照接口，例如 `getSummary()`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/dashboard-store.test.ts tests/runtime/simulator-manager.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/runtime/simulator-manager.ts src/runtime/agv-runtime.ts src/server/dashboard-store.ts tests/server/dashboard-store.test.ts
git commit -m "feat: bridge simulator state into dashboard store"
```

---

### Task 3: 实现 HTTP API

**Files:**
- Create: `src/server/http-server.ts`
- Test: `tests/server/http-server.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { createHttpHandler } from "../../src/server/http-server.js";
import { DashboardStore } from "../../src/server/dashboard-store.js";

describe("http api", () => {
  it("returns agv list", async () => {
    const store = new DashboardStore();
    store.updateAgv({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: false,
      paused: false,
      orderId: "",
      orderUpdateId: 0,
      lastNodeId: "",
      position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    const handler = createHttpHandler(store, "mqtt://localhost:1883");
    const response = await handler(new Request("http://localhost/api/agvs"));

    expect(response.status).toBe(200);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/http-server.test.ts`  
Expected: FAIL，缺少 `http-server.ts`

- [ ] **Step 3: 写最小实现**

接口至少包含：

- `GET /api/health`
- `GET /api/agvs`
- `GET /api/agvs/:serialNumber`
- `GET /api/events`

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/http-server.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/http-server.ts tests/server/http-server.test.ts
git commit -m "feat: add dashboard http api"
```

---

### Task 4: 实现 WebSocket 推送

**Files:**
- Create: `src/server/ws-server.ts`
- Test: `tests/server/ws-server.test.ts`

- [ ] **Step 1: 先写失败测试**

```ts
import { describe, expect, it } from "vitest";
import { DashboardStore } from "../../src/server/dashboard-store.js";
import { DashboardWsHub } from "../../src/server/ws-server.js";

describe("ws server", () => {
  it("broadcasts agv snapshot events", () => {
    const store = new DashboardStore();
    const hub = new DashboardWsHub(store);

    const messages: unknown[] = [];
    hub.addConnection({
      send(data: string) {
        messages.push(JSON.parse(data));
      }
    } as never);

    hub.broadcastSnapshot({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connected: true,
      driving: false,
      paused: false,
      orderId: "",
      orderUpdateId: 0,
      lastNodeId: "",
      position: { x: 0, y: 0, theta: 0, mapId: "virtual-map" },
      errorCount: 0
    });

    expect(messages).toHaveLength(1);
  });
});
```

- [ ] **Step 2: 运行测试确认失败**

Run: `npm run test:run -- tests/server/ws-server.test.ts`  
Expected: FAIL

- [ ] **Step 3: 写最小实现**

实现要求：

- 支持 WebSocket 连接注册
- 支持推送 `agv.snapshot`
- 支持推送 `sim.event`
- 支持新连接时发送当前快照

- [ ] **Step 4: 跑测试确认通过**

Run: `npm run test:run -- tests/server/ws-server.test.ts`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add src/server/ws-server.ts tests/server/ws-server.test.ts
git commit -m "feat: add dashboard websocket hub"
```

---

### Task 5: 接入前端构建链路和 Ant Design 页面骨架

**Files:**
- Modify: `package.json`
- Create: `vite.dashboard.config.ts`
- Create: `src/dashboard/main.tsx`
- Create: `src/dashboard/app.tsx`
- Create: `src/dashboard/api.ts`
- Create: `src/dashboard/types.ts`
- Create: `src/dashboard/styles.css`
- Create: `src/dashboard/components/status-bar.tsx`
- Create: `src/dashboard/components/agv-table.tsx`
- Create: `src/dashboard/components/agv-detail.tsx`
- Create: `src/dashboard/components/event-timeline.tsx`

- [ ] **Step 1: 先写最小前端 smoke 测试或构建检查**

可以用构建验证代替单元测试：

Run: `npm run build:dashboard`  
Expected: FAIL，缺少前端构建链路

- [ ] **Step 2: 增加依赖和脚本**

需要增加：

- `react`
- `react-dom`
- `antd`
- `vite`
- `@vitejs/plugin-react`

增加脚本：

- `dev:dashboard`
- `build:dashboard`

- [ ] **Step 3: 搭建最小页面骨架**

页面至少包含：

- 顶部状态栏
- 左侧 AGV 表格
- 右侧详情卡片
- 底部事件流

- [ ] **Step 4: 跑前端构建确认通过**

Run: `npm run build:dashboard`  
Expected: PASS

- [ ] **Step 5: 提交**

```bash
git add package.json vite.dashboard.config.ts src/dashboard
git commit -m "feat: scaffold antd dashboard frontend"
```

---

### Task 6: 接通页面到 HTTP / WebSocket 数据流

**Files:**
- Modify: `src/dashboard/api.ts`
- Modify: `src/dashboard/app.tsx`
- Modify: `src/dashboard/components/*.tsx`
- Modify: `src/index.ts`
- Modify: `src/server/http-server.ts`
- Modify: `src/server/ws-server.ts`

- [ ] **Step 1: 先写最小联通验证**

目标：

- 页面启动后能拉取 `GET /api/agvs`
- 页面建立 WebSocket
- 页面接收到 `agv.snapshot` 和 `sim.event`

- [ ] **Step 2: 实现数据接入**

实现要求：

- 首屏拉快照
- WebSocket 增量更新
- 切换 AGV 行更新右侧详情

- [ ] **Step 3: 运行构建和现有测试**

Run: `npm run test:run`  
Expected: PASS

Run: `npm run build`  
Expected: PASS

Run: `npm run build:dashboard`  
Expected: PASS

- [ ] **Step 4: 提交**

```bash
git add src/index.ts src/server src/dashboard
git commit -m "feat: connect dashboard frontend with simulator backend"
```

---

## 计划自检

### 需求覆盖检查

- 一体化部署：Task 3、Task 4、Task 6
- HTTP API：Task 3
- WebSocket 推送：Task 4
- Ant Design 单页：Task 5
- AGV 列表、详情、事件流：Task 5、Task 6
- 与现有 `SimulatorManager` 衔接：Task 2、Task 6

### 占位内容检查

本计划没有使用 `TODO`、`TBD`、`implement later` 等占位语句。所有任务都给出了文件范围、验证方式和目标结构。

### 类型一致性检查

- `DashboardStore` 在 Task 1 定义，在 Task 2、Task 3、Task 4、Task 6 复用
- `AgvSummary` / `DashboardEvent` 在 Task 1 定义，并作为后端和前端共享模型基础
- `createHttpHandler` 在 Task 3 定义，在 Task 6 接入
- `DashboardWsHub` 在 Task 4 定义，在 Task 6 接入
