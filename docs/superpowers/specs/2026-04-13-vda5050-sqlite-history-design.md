# VDA5050 SQLite 持久化与历史查询设计

## 目标

在现有模拟器和 Web 看板基础上增加一个本地 SQLite 持久化层，用于保存：

- 协议事件流
- AGV 周期 `State` 快照

并对外提供查询接口，最终让前端可以按条件筛选历史数据。

第一版目标是：

- 使用单文件 SQLite 数据库
- 启动时自动建表
- 运行时自动写入事件与状态快照
- 提供基础查询 HTTP API
- 在前端事件页增加筛选与查询能力

## 非目标

第一版不包含以下能力：

- 多用户权限管理
- 复杂报表系统
- 数据库迁移框架
- 云端数据库
- 高并发写入优化
- 轨迹回放动画

## 整体方案

采用“本地 SQLite 单文件 + repository 分层”的方案。

新增一层 `storage` 模块，专门负责数据库写入和查询，避免 `SimulatorManager` 直接操作 SQL。

结构建议如下：

- `src/storage/sqlite.ts`
  - 创建数据库连接
  - 建表
  - 提供基础执行能力
- `src/storage/event-repository.ts`
  - 事件写入和查询
- `src/storage/state-snapshot-repository.ts`
  - `State` 快照写入和查询
- `src/server/history-api.ts`
  - 历史查询 HTTP API

## 数据范围

本次持久化包括两类数据。

### 1. 事件流

对应当前 `DashboardStore` 中的事件流，包括：

- `connection`
- `order`
- `instantActions`
- `state`
- `factsheet`

记录目的：

- 联调排障
- 历史检索
- 协议事件审计

### 2. `State` 快照

对应 AGV 周期推送的 `State` 消息。

记录目的：

- 历史状态查询
- 轨迹追溯
- 订单执行过程复盘

## 表结构设计

第一版建议使用两张主表。

### 表 1：`events`

字段：

- `id` INTEGER PRIMARY KEY AUTOINCREMENT
- `timestamp` TEXT NOT NULL
- `serial_number` TEXT NOT NULL
- `event_type` TEXT NOT NULL
- `topic` TEXT NOT NULL
- `summary` TEXT NOT NULL
- `payload_json` TEXT NOT NULL

索引建议：

- `idx_events_serial_number`
- `idx_events_event_type`
- `idx_events_timestamp`

设计理由：

- 保留原始 payload，便于以后扩展
- 常用筛选字段单独建索引

### 表 2：`state_snapshots`

字段：

- `id` INTEGER PRIMARY KEY AUTOINCREMENT
- `timestamp` TEXT NOT NULL
- `serial_number` TEXT NOT NULL
- `order_id` TEXT NOT NULL
- `order_update_id` INTEGER NOT NULL
- `driving` INTEGER NOT NULL
- `paused` INTEGER
- `last_node_id` TEXT NOT NULL
- `last_node_sequence_id` INTEGER NOT NULL
- `position_x` REAL
- `position_y` REAL
- `position_theta` REAL
- `payload_json` TEXT NOT NULL

索引建议：

- `idx_states_serial_number`
- `idx_states_order_id`
- `idx_states_timestamp`

设计理由：

- 同时保留结构化字段与原始 JSON
- 便于按 AGV、订单、时间范围查询

## 数据库文件位置

建议默认路径：

- `data/simulator.db`

理由：

- 与源码分离
- 易于备份
- 后续可在 `.gitignore` 中忽略

如果目录不存在，启动时自动创建。

## 写入时机

### 事件写入时机

以下场景写入 `events`：

- 发布 `connection`
- 收到 `order`
- 收到 `instantActions`
- 发布 `state`
- 发布 `factsheet`
- 重要拒绝/错误事件

### `State` 快照写入时机

以下场景写入 `state_snapshots`：

- 周期性 `State` 发布时
- `stateRequest` 导致的即时 `State` 发布时
- 关键状态变化时触发的 `State` 发布时

## 与现有模块的衔接

现有 `SimulatorManager` 已经在写：

- `DashboardStore` 的 AGV 快照
- `DashboardStore` 的事件流

本次新增的 SQLite 持久化建议在同一位置接入：

- `SimulatorManager` 继续作为写入触发点
- 一次事件发生时，同时：
  - 更新 `DashboardStore`
  - 写入 SQLite

这样可以保持：

- 内存态给实时页面使用
- SQLite 给历史查询使用

## 查询接口设计

第一版建议提供以下接口。

### `GET /api/history/events`

查询参数：

- `serialNumber`
- `type`
- `topic`
- `from`
- `to`
- `limit`
- `offset`

返回：

- 事件列表
- 总数

### `GET /api/history/events/:id`

用途：

- 查看单条事件的完整 payload

### `GET /api/history/states`

查询参数：

- `serialNumber`
- `orderId`
- `from`
- `to`
- `limit`
- `offset`

返回：

- `State` 快照列表
- 总数

### `GET /api/history/states/:id`

用途：

- 查看单条状态快照的完整 payload

## 前端设计

第一版只接入事件页的历史查询。

### `Events` 页增强

顶部增加筛选栏：

- AGV 下拉框
- 事件类型下拉框
- 时间范围选择器
- 查询按钮
- 重置按钮

中间表格：

- 支持分页
- 支持点击查看详情

事件详情可使用 `Drawer`：

- 显示完整 payload JSON

### `State History` 页

第一版先不做独立页面，但后续预留接口。

## 后端实现顺序

建议按以下顺序推进：

1. 建立 SQLite 基础模块
2. 建表逻辑
3. event repository
4. state snapshot repository
5. 将写入动作挂到 `SimulatorManager`
6. 历史查询 API
7. 前端事件页筛选

## 风险与边界

### 1. 写入频率

`State` 快照是高频数据，如果后面 AGV 数量多、周期短，SQLite 文件会增长较快。

第一版先接受这个成本，后面再考虑：

- 保留天数
- 定期清理
- 限制采样频率

### 2. JSON 查询能力

SQLite 主要承担基础持久化和简单筛选，不建议第一版在 SQL 层做复杂 JSON 条件查询。

### 3. 前端筛选范围

第一版只做“事件历史筛选”，不要一开始就把所有历史能力塞到页面里。

## 结论

本次 SQLite 方案的核心思路是：

- 实时数据走内存 store
- 历史数据走 SQLite
- 模拟器主链路不变
- 通过 repository 层把持久化能力整齐地插入进去

这样可以在不破坏当前模拟器主结构的前提下，快速获得：

- 本地持久化
- 可查询历史
- 前端可筛选的事件流
