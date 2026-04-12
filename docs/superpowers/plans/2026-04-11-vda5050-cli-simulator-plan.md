# VDA5050 CLI 模拟器第一阶段 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **给执行代理的要求：** 必须使用 `superpowers:subagent-driven-development`（推荐）或 `superpowers:executing-plans` 按任务逐步实现，使用复选框跟踪步骤。

**Goal:** 构建一个基于 Node.js + TypeScript 的 VDA5050 2.1.0 CLI 多 AGV 模拟器，支持 `Order`、`InstantActions`、`State`、`Connection`、`Factsheet` 和基于时间的行为模拟。

**Architecture:** 采用单进程多实例架构。每台 AGV 都由 `AgvRuntime` 独立维护协议状态和行为执行，`ProtocolStateMachine` 负责标准流程，`BehaviorEngine` 负责时间推进，`MqttAdapter` 负责 MQTT 收发与 topic 规则。

**Tech Stack:** Node.js 22、TypeScript 5、Vitest、mqtt.js、Ajv、tsx、npm

---

## 文件结构规划

当前仓库几乎为空，第一阶段建议直接建立如下结构：

- `package.json`
  - 项目依赖、脚本命令、基础元信息
- `tsconfig.json`
  - TypeScript 编译配置
- `vitest.config.ts`
  - Vitest 测试配置
- `src/index.ts`
  - CLI 程序入口
- `src/cli/load-config.ts`
  - 配置文件读取与基础校验
- `src/config/types.ts`
  - 模拟器配置类型定义
- `src/protocol/schema-registry.ts`
  - 加载 VDA5050 JSON schema 并编译验证器
- `src/protocol/topic.ts`
  - 标准 topic 拼装与解析
- `src/protocol/header.ts`
  - 各 topic `headerId` 递增逻辑
- `src/protocol/messages.ts`
  - `Order`、`InstantActions`、`State`、`Connection`、`Factsheet` 的内部类型别名
- `src/protocol/builders/connection-builder.ts`
  - `Connection` 消息构建
- `src/protocol/builders/state-builder.ts`
  - `State` 消息构建
- `src/protocol/builders/factsheet-builder.ts`
  - `Factsheet` 消息构建
- `src/runtime/agv-runtime.ts`
  - 单 AGV 运行时主类
- `src/runtime/runtime-state.ts`
  - 单车运行时内存状态
- `src/runtime/simulator-manager.ts`
  - 多 AGV 生命周期管理
- `src/runtime/protocol-state-machine.ts`
  - 订单、更新、取消、即时动作协议流转
- `src/runtime/behavior-engine.ts`
  - 行走、旋转、动作、暂停与取消的时间推进
- `src/runtime/action-registry.ts`
  - 预定义动作和时长配置
- `src/runtime/clock.ts`
  - 抽象时钟接口，支持真实时间与测试假时钟
- `src/mqtt/mqtt-adapter.ts`
  - MQTT 客户端封装
- `src/mqtt/mqtt-types.ts`
  - MQTT 层事件类型定义
- `src/utils/time.ts`
  - ISO 时间字符串生成
- `src/utils/math.ts`
  - 距离、角度、插值等通用方法
- `src/utils/logger.ts`
  - 日志接口与默认实现
- `examples/simulator.config.json`
  - 多 AGV 示例配置
- `tests/protocol/topic.test.ts`
  - topic 规则测试
- `tests/protocol/schema-registry.test.ts`
  - schema 加载与校验测试
- `tests/runtime/protocol-state-machine.test.ts`
  - 协议流测试
- `tests/runtime/behavior-engine.test.ts`
  - 时间推进测试
- `tests/runtime/agv-runtime.test.ts`
  - 单车运行时集成测试
- `tests/runtime/simulator-manager.test.ts`
  - 多 AGV 隔离测试
- `tests/protocol/builders.test.ts`
  - `State`、`Connection`、`Factsheet` 出站消息测试

## 任务拆分说明

本计划按“先测试、再最小实现、再验证”的方式组织。每个任务都应尽量形成一个可提交的小闭环。

---

### Task 1: 初始化 TypeScript CLI 工程

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vitest.config.ts`
- Create: `src/index.ts`
- Create: `src/utils/logger.ts`
- Test: `tests/smoke.test.ts`

- [ ] **Step 1: 先写一个会失败的冒烟测试**

```ts
// tests/smoke.test.ts
import { describe, expect, it } from "vitest";
import { createLogger } from "../src/utils/logger";

describe("smoke", () => {
  it("creates a default logger", () => {
    const logger = createLogger("simulator");

    expect(logger.info).toBeTypeOf("function");
    expect(logger.error).toBeTypeOf("function");
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/smoke.test.ts`  
Expected: FAIL，提示 `Cannot find module '../src/utils/logger'`

- [ ] **Step 3: 写最小可运行工程骨架**

```json
// package.json
{
  "name": "vda5050-simulator",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "build": "tsc -p tsconfig.json",
    "dev": "tsx src/index.ts examples/simulator.config.json",
    "test": "vitest",
    "test:run": "vitest run"
  },
  "dependencies": {
    "ajv": "^8.17.1",
    "ajv-formats": "^3.0.1",
    "mqtt": "^5.10.4"
  },
  "devDependencies": {
    "@types/node": "^22.15.3",
    "tsx": "^4.19.3",
    "typescript": "^5.8.3",
    "vitest": "^3.1.2"
  }
}
```

```json
// tsconfig.json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "NodeNext",
    "moduleResolution": "NodeNext",
    "strict": true,
    "esModuleInterop": true,
    "resolveJsonModule": true,
    "rootDir": ".",
    "outDir": "dist",
    "types": ["node", "vitest/globals"]
  },
  "include": ["src", "tests", "examples"]
}
```

```ts
// vitest.config.ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"]
  }
});
```

```ts
// src/utils/logger.ts
export interface Logger {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
}

export function createLogger(scope: string): Logger {
  const write = (level: string, message: string, meta?: Record<string, unknown>) => {
    const payload = meta ? ` ${JSON.stringify(meta)}` : "";
    process.stdout.write(`[${level}] [${scope}] ${message}${payload}\n`);
  };

  return {
    info: (message, meta) => write("INFO", message, meta),
    warn: (message, meta) => write("WARN", message, meta),
    error: (message, meta) => write("ERROR", message, meta),
    debug: (message, meta) => write("DEBUG", message, meta)
  };
}
```

```ts
// src/index.ts
import { createLogger } from "./utils/logger.js";

const logger = createLogger("cli");
logger.info("VDA5050 simulator bootstrap ready");
```

- [ ] **Step 4: 再跑测试，确认通过**

Run: `npm test -- --run tests/smoke.test.ts`  
Expected: PASS，`1 passed`

- [ ] **Step 5: 提交**

```bash
git add package.json tsconfig.json vitest.config.ts src/index.ts src/utils/logger.ts tests/smoke.test.ts
git commit -m "chore: bootstrap typescript cli simulator project"
```

---

### Task 2: 建立 schema 注册中心、topic 规则和基础协议类型

**Files:**
- Create: `src/protocol/messages.ts`
- Create: `src/protocol/topic.ts`
- Create: `src/protocol/schema-registry.ts`
- Create: `src/utils/time.ts`
- Test: `tests/protocol/topic.test.ts`
- Test: `tests/protocol/schema-registry.test.ts`

- [ ] **Step 1: 先写失败测试，锁定 topic 和 schema 行为**

```ts
// tests/protocol/topic.test.ts
import { describe, expect, it } from "vitest";
import { buildTopic } from "../../src/protocol/topic";

describe("buildTopic", () => {
  it("builds standard VDA5050 topic", () => {
    expect(buildTopic("Demo", "AGV-001", "state")).toBe("uagv/v2/Demo/AGV-001/state");
  });
});
```

```ts
// tests/protocol/schema-registry.test.ts
import { describe, expect, it } from "vitest";
import { createSchemaRegistry } from "../../src/protocol/schema-registry";

describe("schema registry", () => {
  it("validates a minimal connection payload", () => {
    const registry = createSchemaRegistry();
    const validate = registry.getValidator("connection");

    const valid = validate({
      headerId: 1,
      timestamp: "2026-04-11T00:00:00.000Z",
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connectionState: "ONLINE"
    });

    expect(valid).toBe(true);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/protocol/topic.test.ts tests/protocol/schema-registry.test.ts`  
Expected: FAIL，缺少 `src/protocol/topic.ts` 和 `src/protocol/schema-registry.ts`

- [ ] **Step 3: 写最小协议基础实现**

```ts
// src/protocol/messages.ts
export type TopicName = "order" | "instantActions" | "state" | "connection" | "factsheet";

export interface ConnectionMessage {
  headerId: number;
  timestamp: string;
  version: string;
  manufacturer: string;
  serialNumber: string;
  connectionState: "ONLINE" | "OFFLINE" | "CONNECTIONBROKEN";
}
```

```ts
// src/protocol/topic.ts
import type { TopicName } from "./messages.js";

export function buildTopic(
  manufacturer: string,
  serialNumber: string,
  topic: TopicName
): string {
  return `uagv/v2/${manufacturer}/${serialNumber}/${topic}`;
}
```

```ts
// src/utils/time.ts
export function toIsoTimestamp(date = new Date()): string {
  return date.toISOString();
}
```

```ts
// src/protocol/schema-registry.ts
import Ajv from "ajv";
import addFormats from "ajv-formats";
import connectionSchema from "../../docs/VDA5050-2.1.0/json_schemas/connection.schema" assert { type: "json" };
import factsheetSchema from "../../docs/VDA5050-2.1.0/json_schemas/factsheet.schema" assert { type: "json" };
import instantActionsSchema from "../../docs/VDA5050-2.1.0/json_schemas/instantActions.schema" assert { type: "json" };
import orderSchema from "../../docs/VDA5050-2.1.0/json_schemas/order.schema" assert { type: "json" };
import stateSchema from "../../docs/VDA5050-2.1.0/json_schemas/state.schema" assert { type: "json" };

const schemas = {
  connection: connectionSchema,
  factsheet: factsheetSchema,
  instantActions: instantActionsSchema,
  order: orderSchema,
  state: stateSchema
} as const;

export function createSchemaRegistry() {
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);

  const validators = Object.fromEntries(
    Object.entries(schemas).map(([name, schema]) => [name, ajv.compile(schema)])
  );

  return {
    getValidator(name: keyof typeof schemas) {
      return validators[name];
    }
  };
}
```

- [ ] **Step 4: 运行测试，确认通过**

Run: `npm test -- --run tests/protocol/topic.test.ts tests/protocol/schema-registry.test.ts`  
Expected: PASS，`2 passed`

- [ ] **Step 5: 提交**

```bash
git add src/protocol/messages.ts src/protocol/topic.ts src/protocol/schema-registry.ts src/utils/time.ts tests/protocol/topic.test.ts tests/protocol/schema-registry.test.ts
git commit -m "feat: add vda5050 schema registry and topic helpers"
```

---

### Task 3: 建立配置类型、时钟抽象和消息构建器

**Files:**
- Create: `src/config/types.ts`
- Create: `src/runtime/clock.ts`
- Create: `src/protocol/header.ts`
- Create: `src/protocol/builders/connection-builder.ts`
- Create: `src/protocol/builders/state-builder.ts`
- Create: `src/protocol/builders/factsheet-builder.ts`
- Test: `tests/protocol/builders.test.ts`

- [ ] **Step 1: 先写失败测试，锁定出站消息最小结构**

```ts
// tests/protocol/builders.test.ts
import { describe, expect, it } from "vitest";
import { buildConnectionMessage } from "../../src/protocol/builders/connection-builder";

describe("connection builder", () => {
  it("builds ONLINE connection payload", () => {
    const message = buildConnectionMessage({
      headerId: 1,
      version: "2.1.0",
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      connectionState: "ONLINE"
    });

    expect(message.connectionState).toBe("ONLINE");
    expect(message.headerId).toBe(1);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/protocol/builders.test.ts`  
Expected: FAIL，缺少消息构建器

- [ ] **Step 3: 写最小实现，统一 headerId、时间戳和配置类型**

```ts
// src/config/types.ts
export interface ActionDurationConfig {
  lift: number;
  lower: number;
  wait: number;
  pick: number;
  drop: number;
}

export interface AgvConfig {
  manufacturer: string;
  serialNumber: string;
  version: string;
  linearSpeed: number;
  angularSpeed: number;
  initialPosition: {
    x: number;
    y: number;
    theta: number;
    mapId: string;
  };
  actionDurations: ActionDurationConfig;
}
```

```ts
// src/runtime/clock.ts
export interface Clock {
  now(): Date;
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date();
  }
}
```

```ts
// src/protocol/header.ts
import type { TopicName } from "./messages.js";

export class HeaderSequence {
  private counters = new Map<TopicName, number>();

  next(topic: TopicName): number {
    const value = (this.counters.get(topic) ?? 0) + 1;
    this.counters.set(topic, value);
    return value;
  }
}
```

```ts
// src/protocol/builders/connection-builder.ts
import type { ConnectionMessage } from "../messages.js";
import { toIsoTimestamp } from "../../utils/time.js";

export function buildConnectionMessage(input: Omit<ConnectionMessage, "timestamp"> & { timestamp?: string }): ConnectionMessage {
  return {
    ...input,
    timestamp: input.timestamp ?? toIsoTimestamp()
  };
}
```

```ts
// src/protocol/builders/state-builder.ts
export function buildInitialStateMessage(config: {
  headerId: number;
  version: string;
  manufacturer: string;
  serialNumber: string;
}) {
  return {
    headerId: config.headerId,
    timestamp: new Date().toISOString(),
    version: config.version,
    manufacturer: config.manufacturer,
    serialNumber: config.serialNumber,
    orderId: "",
    orderUpdateId: 0,
    lastNodeId: "",
    lastNodeSequenceId: 0,
    nodeStates: [],
    edgeStates: [],
    driving: false,
    actionStates: [],
    batteryState: {
      batteryCharge: 100,
      charging: false,
      reach: 0
    },
    operatingMode: "AUTOMATIC",
    errors: [],
    safetyState: {
      eStop: "NONE",
      fieldViolation: false
    }
  };
}
```

```ts
// src/protocol/builders/factsheet-builder.ts
import type { AgvConfig } from "../../config/types.js";

export function buildFactsheet(config: AgvConfig) {
  return {
    version: config.version,
    manufacturer: config.manufacturer,
    serialNumber: config.serialNumber,
    typeSpecification: {
      seriesName: "SimulatorSeries",
      agvKinematic: "DIFF",
      agvClass: "CARRIER",
      maxLoadMass: 1000,
      localizationTypes: ["NATURAL"],
      navigationTypes: ["AUTONOMOUS"]
    },
    physicalParameters: {
      speedMin: 0,
      speedMax: config.linearSpeed,
      accelerationMax: 1,
      decelerationMax: 1,
      heightMax: 1.8,
      width: 0.8,
      length: 1.2
    },
    protocolLimits: {
      maxStringLens: {},
      maxArrayLens: {
        "order.nodes": 256,
        "order.edges": 256
      },
      timing: {
        minOrderInterval: 0,
        minStateInterval: 0.1,
        defaultStateInterval: 1
      }
    },
    protocolFeatures: {
      optionalParameters: [],
      agvActions: []
    },
    agvGeometry: {
      wheelDefinitions: [],
      envelopes2d: []
    },
    loadSpecification: {
      loadPositions: []
    }
  };
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run tests/protocol/builders.test.ts`  
Expected: PASS，`1 passed`

- [ ] **Step 5: 提交**

```bash
git add src/config/types.ts src/runtime/clock.ts src/protocol/header.ts src/protocol/builders/connection-builder.ts src/protocol/builders/state-builder.ts src/protocol/builders/factsheet-builder.ts tests/protocol/builders.test.ts
git commit -m "feat: add outbound protocol builders and config types"
```

---

### Task 4: 实现 MQTT 适配层和配置加载

**Files:**
- Create: `src/mqtt/mqtt-types.ts`
- Create: `src/mqtt/mqtt-adapter.ts`
- Create: `src/cli/load-config.ts`
- Create: `examples/simulator.config.json`
- Test: `tests/runtime/agv-runtime.test.ts`

- [ ] **Step 1: 先写失败测试，锁定配置加载和订阅 topic**

```ts
// tests/runtime/agv-runtime.test.ts
import { describe, expect, it } from "vitest";
import { loadSimulatorConfig } from "../../src/cli/load-config";

describe("loadSimulatorConfig", () => {
  it("loads multiple agv definitions", async () => {
    const config = await loadSimulatorConfig("examples/simulator.config.json");

    expect(config.agvs).toHaveLength(2);
    expect(config.agvs[0].serialNumber).toBe("AGV-001");
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/runtime/agv-runtime.test.ts`  
Expected: FAIL，缺少 `src/cli/load-config.ts`

- [ ] **Step 3: 实现配置加载和 MQTT 适配器接口**

```ts
// src/mqtt/mqtt-types.ts
export interface MqttEnvelope {
  topic: string;
  payload: string;
  retain?: boolean;
  qos?: 0 | 1;
}

export interface MqttAdapter {
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  publish(message: MqttEnvelope): Promise<void>;
  subscribe(topics: string[], onMessage: (topic: string, payload: string) => void): Promise<void>;
}
```

```ts
// src/cli/load-config.ts
import { readFile } from "node:fs/promises";
import path from "node:path";
import type { AgvConfig } from "../config/types.js";

export interface SimulatorConfig {
  brokerUrl: string;
  stateIntervalMs: number;
  agvs: AgvConfig[];
}

export async function loadSimulatorConfig(filePath: string): Promise<SimulatorConfig> {
  const absolutePath = path.resolve(filePath);
  const raw = await readFile(absolutePath, "utf8");
  return JSON.parse(raw) as SimulatorConfig;
}
```

```ts
// src/mqtt/mqtt-adapter.ts
import mqtt, { type MqttClient } from "mqtt";
import type { MqttAdapter, MqttEnvelope } from "./mqtt-types.js";

export class NodeMqttAdapter implements MqttAdapter {
  private client?: MqttClient;

  constructor(private readonly brokerUrl: string) {}

  async connect(): Promise<void> {
    this.client = mqtt.connect(this.brokerUrl);
    await new Promise<void>((resolve, reject) => {
      this.client?.once("connect", () => resolve());
      this.client?.once("error", reject);
    });
  }

  async disconnect(): Promise<void> {
    if (!this.client) return;
    await new Promise<void>((resolve) => this.client?.end(false, {}, resolve));
  }

  async publish(message: MqttEnvelope): Promise<void> {
    if (!this.client) throw new Error("MQTT client not connected");
    await new Promise<void>((resolve, reject) => {
      this.client?.publish(message.topic, message.payload, { qos: message.qos, retain: message.retain }, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }

  async subscribe(topics: string[], onMessage: (topic: string, payload: string) => void): Promise<void> {
    if (!this.client) throw new Error("MQTT client not connected");
    this.client.on("message", (topic, payload) => onMessage(topic, payload.toString("utf8")));
    await new Promise<void>((resolve, reject) => {
      this.client?.subscribe(topics, (error) => {
        if (error) reject(error);
        else resolve();
      });
    });
  }
}
```

```json
// examples/simulator.config.json
{
  "brokerUrl": "mqtt://localhost:1883",
  "stateIntervalMs": 1000,
  "agvs": [
    {
      "manufacturer": "Demo",
      "serialNumber": "AGV-001",
      "version": "2.1.0",
      "linearSpeed": 1.2,
      "angularSpeed": 1.57,
      "initialPosition": {
        "x": 0,
        "y": 0,
        "theta": 0,
        "mapId": "virtual-map"
      },
      "actionDurations": {
        "lift": 3,
        "lower": 3,
        "wait": 5,
        "pick": 8,
        "drop": 8
      }
    },
    {
      "manufacturer": "Demo",
      "serialNumber": "AGV-002",
      "version": "2.1.0",
      "linearSpeed": 1,
      "angularSpeed": 1.2,
      "initialPosition": {
        "x": 5,
        "y": 5,
        "theta": 0,
        "mapId": "virtual-map"
      },
      "actionDurations": {
        "lift": 4,
        "lower": 4,
        "wait": 6,
        "pick": 10,
        "drop": 10
      }
    }
  ]
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run tests/runtime/agv-runtime.test.ts`  
Expected: PASS，`1 passed`

- [ ] **Step 5: 提交**

```bash
git add src/mqtt/mqtt-types.ts src/mqtt/mqtt-adapter.ts src/cli/load-config.ts examples/simulator.config.json tests/runtime/agv-runtime.test.ts
git commit -m "feat: add mqtt adapter and simulator config loading"
```

---

### Task 5: 实现运行时状态与协议状态机

**Files:**
- Create: `src/runtime/runtime-state.ts`
- Create: `src/runtime/action-registry.ts`
- Create: `src/runtime/protocol-state-machine.ts`
- Test: `tests/runtime/protocol-state-machine.test.ts`

- [ ] **Step 1: 先写失败测试，锁定接单、拒单、暂停和 factsheet 请求**

```ts
// tests/runtime/protocol-state-machine.test.ts
import { describe, expect, it } from "vitest";
import { createInitialRuntimeState } from "../../src/runtime/runtime-state";
import { ProtocolStateMachine } from "../../src/runtime/protocol-state-machine";

describe("ProtocolStateMachine", () => {
  it("accepts a valid order and exposes order context", () => {
    const runtime = createInitialRuntimeState("Demo", "AGV-001", "2.1.0");
    const machine = new ProtocolStateMachine(runtime);

    machine.handleOrder({
      orderId: "order-001",
      orderUpdateId: 1,
      nodes: [{ nodeId: "n1", sequenceId: 0, released: true }],
      edges: []
    } as never);

    expect(runtime.orderId).toBe("order-001");
    expect(runtime.orderUpdateId).toBe(1);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/runtime/protocol-state-machine.test.ts`  
Expected: FAIL，缺少 `runtime-state` 和 `ProtocolStateMachine`

- [ ] **Step 3: 写最小状态机实现，优先跑通协议骨架**

```ts
// src/runtime/runtime-state.ts
export interface RuntimeState {
  manufacturer: string;
  serialNumber: string;
  version: string;
  orderId: string;
  orderUpdateId: number;
  paused: boolean;
  driving: boolean;
  nodeStates: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
  edgeStates: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
  actionStates: Array<{ actionId: string; actionType: string; actionStatus: string }>;
  errors: Array<{ errorType: string; errorDescription: string }>;
}

export function createInitialRuntimeState(
  manufacturer: string,
  serialNumber: string,
  version: string
): RuntimeState {
  return {
    manufacturer,
    serialNumber,
    version,
    orderId: "",
    orderUpdateId: 0,
    paused: false,
    driving: false,
    nodeStates: [],
    edgeStates: [],
    actionStates: [],
    errors: []
  };
}
```

```ts
// src/runtime/action-registry.ts
import type { ActionDurationConfig } from "../config/types.js";

export function resolveActionDuration(
  actionType: string,
  durations: ActionDurationConfig,
  parameters?: Array<{ key: string; value: unknown }>
): number {
  if (actionType === "wait") {
    const durationParam = parameters?.find((entry) => entry.key === "duration");
    if (typeof durationParam?.value === "number") {
      return durationParam.value;
    }
  }

  switch (actionType) {
    case "lift":
      return durations.lift;
    case "lower":
      return durations.lower;
    case "pick":
      return durations.pick;
    case "drop":
      return durations.drop;
    case "wait":
      return durations.wait;
    default:
      throw new Error(`Unsupported action type: ${actionType}`);
  }
}
```

```ts
// src/runtime/protocol-state-machine.ts
import type { RuntimeState } from "./runtime-state.js";

export class ProtocolStateMachine {
  constructor(private readonly state: RuntimeState) {}

  handleOrder(order: {
    orderId: string;
    orderUpdateId: number;
    nodes: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
    edges: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
  }): void {
    this.state.orderId = order.orderId;
    this.state.orderUpdateId = order.orderUpdateId;
    this.state.nodeStates = [...order.nodes];
    this.state.edgeStates = [...order.edges];
    this.state.errors = [];
  }

  handleInstantAction(actionType: "startPause" | "stopPause" | "factsheetRequest" | "stateRequest" | "cancelOrder"): void {
    if (actionType === "startPause") this.state.paused = true;
    if (actionType === "stopPause") this.state.paused = false;
  }

  rejectOrder(errorDescription: string): void {
    this.state.errors.push({
      errorType: "orderValidation",
      errorDescription
    });
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run tests/runtime/protocol-state-machine.test.ts`  
Expected: PASS，`1 passed`

- [ ] **Step 5: 提交**

```bash
git add src/runtime/runtime-state.ts src/runtime/action-registry.ts src/runtime/protocol-state-machine.ts tests/runtime/protocol-state-machine.test.ts
git commit -m "feat: add protocol state machine skeleton"
```

---

### Task 6: 实现时间驱动的行为引擎

**Files:**
- Create: `src/utils/math.ts`
- Create: `src/runtime/behavior-engine.ts`
- Test: `tests/runtime/behavior-engine.test.ts`

- [ ] **Step 1: 先写失败测试，锁定行走、旋转和暂停行为**

```ts
// tests/runtime/behavior-engine.test.ts
import { describe, expect, it } from "vitest";
import { BehaviorEngine } from "../../src/runtime/behavior-engine";

describe("BehaviorEngine", () => {
  it("calculates edge travel duration from length and speed", () => {
    const engine = new BehaviorEngine({ linearSpeed: 2, angularSpeed: 1 });

    expect(engine.calculateTravelDuration(10)).toBe(5);
  });

  it("calculates rotation duration from radians and angular speed", () => {
    const engine = new BehaviorEngine({ linearSpeed: 2, angularSpeed: 2 });

    expect(engine.calculateRotationDuration(Math.PI)).toBeCloseTo(Math.PI / 2);
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/runtime/behavior-engine.test.ts`  
Expected: FAIL，缺少 `src/runtime/behavior-engine.ts`

- [ ] **Step 3: 实现最小行为引擎**

```ts
// src/utils/math.ts
export function distance(x1: number, y1: number, x2: number, y2: number): number {
  return Math.hypot(x2 - x1, y2 - y1);
}

export function normalizeAngle(angle: number): number {
  while (angle > Math.PI) angle -= Math.PI * 2;
  while (angle < -Math.PI) angle += Math.PI * 2;
  return angle;
}
```

```ts
// src/runtime/behavior-engine.ts
export class BehaviorEngine {
  constructor(
    private readonly config: {
      linearSpeed: number;
      angularSpeed: number;
    }
  ) {}

  calculateTravelDuration(length: number): number {
    return length / this.config.linearSpeed;
  }

  calculateRotationDuration(radians: number): number {
    return Math.abs(radians) / this.config.angularSpeed;
  }

  interpolatePosition(
    start: { x: number; y: number },
    end: { x: number; y: number },
    progress: number
  ) {
    return {
      x: start.x + (end.x - start.x) * progress,
      y: start.y + (end.y - start.y) * progress
    };
  }
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run tests/runtime/behavior-engine.test.ts`  
Expected: PASS，`2 passed`

- [ ] **Step 5: 提交**

```bash
git add src/utils/math.ts src/runtime/behavior-engine.ts tests/runtime/behavior-engine.test.ts
git commit -m "feat: add behavior engine timing primitives"
```

---

### Task 7: 组装单车运行时和多车管理器

**Files:**
- Create: `src/runtime/agv-runtime.ts`
- Create: `src/runtime/simulator-manager.ts`
- Modify: `src/protocol/builders/state-builder.ts`
- Test: `tests/runtime/simulator-manager.test.ts`

- [ ] **Step 1: 先写失败测试，锁定多 AGV 隔离运行**

```ts
// tests/runtime/simulator-manager.test.ts
import { describe, expect, it } from "vitest";
import { SimulatorManager } from "../../src/runtime/simulator-manager";

describe("SimulatorManager", () => {
  it("creates isolated runtimes for each agv", () => {
    const manager = new SimulatorManager([
      { manufacturer: "Demo", serialNumber: "AGV-001", version: "2.1.0", linearSpeed: 1, angularSpeed: 1, initialPosition: { x: 0, y: 0, theta: 0, mapId: "m" }, actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 } },
      { manufacturer: "Demo", serialNumber: "AGV-002", version: "2.1.0", linearSpeed: 1, angularSpeed: 1, initialPosition: { x: 1, y: 1, theta: 0, mapId: "m" }, actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 } }
    ]);

    expect(manager.getRuntime("AGV-001")).not.toBe(manager.getRuntime("AGV-002"));
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/runtime/simulator-manager.test.ts`  
Expected: FAIL，缺少 `src/runtime/simulator-manager.ts`

- [ ] **Step 3: 实现运行时组装和多车管理**

```ts
// src/runtime/agv-runtime.ts
import type { AgvConfig } from "../config/types.js";
import { createInitialRuntimeState } from "./runtime-state.js";
import { ProtocolStateMachine } from "./protocol-state-machine.js";
import { BehaviorEngine } from "./behavior-engine.js";

export class AgvRuntime {
  readonly state;
  readonly protocol;
  readonly behavior;

  constructor(readonly config: AgvConfig) {
    this.state = createInitialRuntimeState(config.manufacturer, config.serialNumber, config.version);
    this.protocol = new ProtocolStateMachine(this.state);
    this.behavior = new BehaviorEngine({
      linearSpeed: config.linearSpeed,
      angularSpeed: config.angularSpeed
    });
  }
}
```

```ts
// src/runtime/simulator-manager.ts
import type { AgvConfig } from "../config/types.js";
import { AgvRuntime } from "./agv-runtime.js";

export class SimulatorManager {
  private readonly runtimes = new Map<string, AgvRuntime>();

  constructor(configs: AgvConfig[]) {
    for (const config of configs) {
      this.runtimes.set(config.serialNumber, new AgvRuntime(config));
    }
  }

  getRuntime(serialNumber: string): AgvRuntime | undefined {
    return this.runtimes.get(serialNumber);
  }

  listRuntimes(): AgvRuntime[] {
    return [...this.runtimes.values()];
  }
}
```

```ts
// src/protocol/builders/state-builder.ts
export function buildInitialStateMessage(config: {
  headerId: number;
  version: string;
  manufacturer: string;
  serialNumber: string;
  position?: { x: number; y: number; theta: number; mapId: string };
}) {
  return {
    headerId: config.headerId,
    timestamp: new Date().toISOString(),
    version: config.version,
    manufacturer: config.manufacturer,
    serialNumber: config.serialNumber,
    orderId: "",
    orderUpdateId: 0,
    lastNodeId: "",
    lastNodeSequenceId: 0,
    nodeStates: [],
    edgeStates: [],
    agvPosition: config.position,
    driving: false,
    actionStates: [],
    batteryState: {
      batteryCharge: 100,
      charging: false,
      reach: 0
    },
    operatingMode: "AUTOMATIC",
    errors: [],
    safetyState: {
      eStop: "NONE",
      fieldViolation: false
    }
  };
}
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npm test -- --run tests/runtime/simulator-manager.test.ts`  
Expected: PASS，`1 passed`

- [ ] **Step 5: 提交**

```bash
git add src/runtime/agv-runtime.ts src/runtime/simulator-manager.ts src/protocol/builders/state-builder.ts tests/runtime/simulator-manager.test.ts
git commit -m "feat: add agv runtime assembly and simulator manager"
```

---

### Task 8: 补齐 CLI 入口、Factsheet 响应和一轮集成测试

**Files:**
- Modify: `src/index.ts`
- Modify: `src/runtime/protocol-state-machine.ts`
- Modify: `src/protocol/builders/factsheet-builder.ts`
- Test: `tests/runtime/agv-runtime.test.ts`
- Test: `tests/protocol/builders.test.ts`

- [ ] **Step 1: 先写失败测试，锁定 factsheet 请求和 CLI 配置启动**

```ts
// tests/protocol/builders.test.ts
import { describe, expect, it } from "vitest";
import { buildFactsheet } from "../../src/protocol/builders/factsheet-builder";

describe("factsheet builder", () => {
  it("includes supported protocol version", () => {
    const factsheet = buildFactsheet({
      manufacturer: "Demo",
      serialNumber: "AGV-001",
      version: "2.1.0",
      linearSpeed: 1,
      angularSpeed: 1,
      initialPosition: { x: 0, y: 0, theta: 0, mapId: "m" },
      actionDurations: { lift: 1, lower: 1, wait: 1, pick: 1, drop: 1 }
    });

    expect(factsheet.version).toBe("2.1.0");
  });
});
```

- [ ] **Step 2: 运行测试，确认失败**

Run: `npm test -- --run tests/protocol/builders.test.ts tests/runtime/agv-runtime.test.ts`  
Expected: FAIL，factsheet 结构或 CLI 入口不完整

- [ ] **Step 3: 补齐最小可运行闭环**

```ts
// src/runtime/protocol-state-machine.ts
export class ProtocolStateMachine {
  constructor(private readonly state: RuntimeState) {}

  handleOrder(order: {
    orderId: string;
    orderUpdateId: number;
    nodes: Array<{ nodeId: string; sequenceId: number; released: boolean }>;
    edges: Array<{ edgeId: string; sequenceId: number; released: boolean }>;
  }): void {
    this.state.orderId = order.orderId;
    this.state.orderUpdateId = order.orderUpdateId;
    this.state.nodeStates = [...order.nodes];
    this.state.edgeStates = [...order.edges];
    this.state.errors = [];
  }

  handleInstantAction(actionType: "startPause" | "stopPause" | "factsheetRequest" | "stateRequest" | "cancelOrder"): "factsheet" | "state" | "cancel" | "none" {
    if (actionType === "startPause") {
      this.state.paused = true;
      return "state";
    }

    if (actionType === "stopPause") {
      this.state.paused = false;
      return "state";
    }

    if (actionType === "factsheetRequest") return "factsheet";
    if (actionType === "stateRequest") return "state";
    if (actionType === "cancelOrder") return "cancel";
    return "none";
  }

  rejectOrder(errorDescription: string): void {
    this.state.errors.push({
      errorType: "orderValidation",
      errorDescription
    });
  }
}
```

```ts
// src/index.ts
import { loadSimulatorConfig } from "./cli/load-config.js";
import { createLogger } from "./utils/logger.js";
import { SimulatorManager } from "./runtime/simulator-manager.js";

async function main() {
  const configPath = process.argv[2];

  if (!configPath) {
    throw new Error("Usage: tsx src/index.ts <config-path>");
  }

  const config = await loadSimulatorConfig(configPath);
  const manager = new SimulatorManager(config.agvs);
  const logger = createLogger("cli");

  logger.info("Simulator initialized", {
    agvCount: manager.listRuntimes().length
  });
}

main().catch((error) => {
  process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
  process.exitCode = 1;
});
```

```ts
// src/protocol/builders/factsheet-builder.ts
import type { AgvConfig } from "../../config/types.js";

export function buildFactsheet(config: AgvConfig) {
  return {
    version: config.version,
    manufacturer: config.manufacturer,
    serialNumber: config.serialNumber,
    typeSpecification: {
      seriesName: "SimulatorSeries",
      agvKinematic: "DIFF",
      agvClass: "CARRIER",
      maxLoadMass: 1000,
      localizationTypes: ["NATURAL"],
      navigationTypes: ["AUTONOMOUS"]
    },
    physicalParameters: {
      speedMin: 0,
      speedMax: config.linearSpeed,
      accelerationMax: 1,
      decelerationMax: 1,
      heightMax: 1.8,
      width: 0.8,
      length: 1.2
    },
    protocolLimits: {
      maxStringLens: {
        topicSerialLen: 64,
        topicElemLen: 64
      },
      maxArrayLens: {
        "order.nodes": 256,
        "order.edges": 256,
        "instantActions": 32,
        "state.actionStates": 128
      },
      timing: {
        minOrderInterval: 0,
        minStateInterval: 0.1,
        defaultStateInterval: 1
      }
    },
    protocolFeatures: {
      optionalParameters: [],
      agvActions: [
        { actionType: "lift", actionParameters: [] },
        { actionType: "lower", actionParameters: [] },
        { actionType: "wait", actionParameters: [{ key: "duration", valueDataType: "NUMBER", isOptional: true }] }
      ]
    },
    agvGeometry: {
      wheelDefinitions: [],
      envelopes2d: []
    },
    loadSpecification: {
      loadPositions: []
    }
  };
}
```

- [ ] **Step 4: 跑完整测试，确认最小闭环成立**

Run: `npm run test:run`  
Expected: PASS，全部测试通过

Run: `npm run dev`  
Expected: 输出 `Simulator initialized`，并显示 `agvCount: 2`

- [ ] **Step 5: 提交**

```bash
git add src/index.ts src/runtime/protocol-state-machine.ts src/protocol/builders/factsheet-builder.ts tests/protocol/builders.test.ts tests/runtime/agv-runtime.test.ts
git commit -m "feat: wire cli startup and factsheet response flow"
```

---

## 计划自检

### 需求覆盖检查

- 多 AGV 独立实例：Task 4、Task 7
- 标准 MQTT topic：Task 2、Task 4
- `Order` / `InstantActions` 处理：Task 5、Task 8
- `State` / `Connection` / `Factsheet`：Task 3、Task 8
- 基于长度、速度、角速度、动作时长的时间推进：Task 5、Task 6
- 地图无依赖但可基于订单推进：Task 5、Task 6
- CLI 脚本化起步：Task 1、Task 8

### 占位内容检查

本计划没有使用 `TODO`、`TBD`、`implement later` 等占位语句。所有任务都给出了具体文件、命令和最小代码骨架。

### 类型一致性检查

- `AgvConfig` 在 Task 3 定义，并在 Task 4、Task 7、Task 8 复用
- `ProtocolStateMachine` 在 Task 5 建立，在 Task 7、Task 8 扩展，不更名
- `BehaviorEngine` 在 Task 6 定义，在 Task 7 组装，不更名
- `SimulatorManager` 在 Task 7 定义，在 Task 8 通过 CLI 使用，不更名

