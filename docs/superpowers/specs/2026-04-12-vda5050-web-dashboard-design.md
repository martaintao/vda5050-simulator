# VDA5050 一体化 Web 看板设计

## 目标

在现有 CLI 模拟器基础上增加一个一体化 Web 看板，用于实时查看多台 AGV 的运行状态、协议事件和执行细节。

第一版 Web 看板以“监控优先”为目标，不在页面中直接下发 `Order` 或 `InstantActions`，而是先解决以下问题：

- 能在浏览器中查看多台 AGV 的实时状态
- 能查看每台 AGV 的当前位置、运行状态、当前订单、动作状态和错误
- 能查看最近的协议事件流，方便联调与排障
- 不拆成独立前后端项目，而是在模拟器进程中一体化提供 HTTP、WebSocket 和页面资源

## 非目标

第一版不包含以下能力：

- 页面内直接下发 `Order`
- 页面内直接下发 `InstantActions`
- 用户权限系统
- 历史数据持久化
- 多页面复杂导航
- 独立部署的前端应用

## 架构方案

第一版采用“单进程一体化”架构。

同一个 Node 服务同时承担 4 类职责：

1. 模拟器运行时
2. HTTP API
3. WebSocket 实时推送
4. Ant Design 页面静态资源服务

这样做的原因是：

- 启动简单，便于本地联调
- 能直接复用现有运行时对象，不必再做进程间同步
- 页面获取状态快照和事件流最直接

## 整体结构

建议新增以下模块：

- `src/server/http-server.ts`
  - 创建 HTTP 服务，暴露 API 和静态资源
- `src/server/ws-server.ts`
  - 维护 WebSocket 连接并推送 AGV 快照与事件
- `src/server/dashboard-store.ts`
  - 聚合当前 AGV 快照与最近事件，用于 HTTP 和 WebSocket 读取
- `src/dashboard/`
  - 前端页面源码
- `src/dashboard/app.tsx`
  - Ant Design 入口页面
- `src/dashboard/components/`
  - 页面组件

现有 `SimulatorManager` 继续作为运行时主入口，Web 层只读取和订阅其状态变化，不重复实现执行逻辑。

## 数据流

数据流分成两条：

### 1. HTTP 首屏快照

浏览器打开页面时：

1. 页面请求 `GET /api/health`
2. 页面请求 `GET /api/agvs`
3. 页面请求 `GET /api/events`
4. 渲染初始界面

### 2. WebSocket 实时更新

页面建立 WebSocket 后：

1. 服务端推送所有 AGV 当前快照
2. 后续每当 AGV 状态变化或事件发生时推送更新
3. 前端合并更新并刷新页面

这样可以确保：

- 首次加载快
- 连接实时通道前也能看到当前状态
- WebSocket 重连后能快速恢复

## HTTP 接口设计

第一版建议提供以下接口。

### `GET /api/health`

用途：

- 前端判断服务是否正常

响应示例：

```json
{
  "status": "ok",
  "brokerUrl": "mqtt://localhost:1883",
  "agvCount": 2
}
```

### `GET /api/agvs`

用途：

- 获取所有 AGV 摘要列表

响应字段建议包括：

- `manufacturer`
- `serialNumber`
- `connected`
- `driving`
- `paused`
- `orderId`
- `orderUpdateId`
- `lastNodeId`
- `position`
- `errorCount`

### `GET /api/agvs/:serialNumber`

用途：

- 获取单台 AGV 的完整状态快照

响应字段建议包括：

- 基本身份信息
- 当前运行状态
- `nodeStates`
- `edgeStates`
- `actionStates`
- `errors`
- 最近一次 `State`
- 最近一次 `Connection`

### `GET /api/events`

用途：

- 获取最近一批事件日志

事件建议包含：

- 时间
- 车辆标识
- 事件类型
- topic
- 简要摘要

## WebSocket 事件设计

第一版建议推送以下 3 类事件。

### `agv.snapshot`

用于：

- 推送某台 AGV 的完整快照

适合在：

- 页面首次连接
- 大状态变化后

### `agv.delta`

用于：

- 推送某台 AGV 的轻量变化

适合在：

- `driving` / `paused` / `position` 变化时

### `sim.event`

用于：

- 推送协议事件摘要

例如：

- 收到 `order`
- 收到 `instantActions`
- 发布 `state`
- 发布 `connection`
- 拒绝更新单

## 页面设计

第一版页面采用单页监控布局，使用 Ant Design 作为 UI 框架。

### 页面区域

#### 顶部状态栏

显示全局摘要：

- broker 地址
- AGV 总数
- 在线数
- 运行中数量
- 暂停数量
- 错误数量
- 最近更新时间

#### 左侧 AGV 列表

使用 `Table` 展示 AGV 摘要。

列建议包括：

- 车号
- 连接状态
- 运行状态
- 当前订单
- 最后节点
- 坐标
- 错误数

点击行后更新右侧详情区。

#### 右侧详情区

使用 `Card + Tabs + Descriptions` 展示单车详情。

建议分为 5 个标签页：

1. 概览
2. 节点
3. 边
4. 动作
5. 错误

#### 底部事件流

使用 `Timeline` 或 `List` 展示最近事件。

每条事件建议显示：

- 时间
- 车辆
- topic
- 事件类型
- 摘要

## 视觉方向

视觉风格建议走“工业监控台”路线：

- 以 Ant Design 组件为主
- 颜色克制，避免花哨主题
- 运行状态、暂停、错误、断连需要高对比度
- 重点强调信息层级与可读性

状态颜色建议：

- 在线：绿色
- 运行中：蓝色
- 暂停：橙色
- 错误：红色
- 断连：灰色

## 与现有代码的衔接方式

第一版不重构现有模拟器核心，而是在其上加一层观测接口。

需要补的桥接能力：

- `SimulatorManager` 暴露 AGV 摘要快照
- `SimulatorManager` 暴露最近事件流
- 每次 `order` / `instantActions` / `state` / `connection` 时写入事件
- Web 层读取这些数据

这意味着：

- 现有执行逻辑保持不动
- Web 看板主要是消费现有状态
- 风险低，适合现在这个阶段继续推进

## 实现顺序建议

建议按以下顺序开发：

1. 建立 dashboard store
2. 让 `SimulatorManager` 写入快照和事件
3. 实现 HTTP API
4. 实现 WebSocket 推送
5. 建立 Ant Design 单页布局
6. 接入 AGV 列表
7. 接入 AGV 详情
8. 接入事件流
9. 完善启动入口与文档

## 风险与边界

### 1. 前端构建复杂度

如果直接在现有工程中引入 React + Ant Design，需要补前端构建链路。

处理建议：

- 第一版优先使用 Vite
- 与现有 TypeScript 后端共存

### 2. 状态同步边界

当前运行时对象较偏内部，需要补一层稳定快照模型，避免页面直接耦合内部细节。

### 3. 页面与模拟器耦合

一体化方案虽然简单，但未来若要独立部署前端，需要再拆 API 边界。

## 结论

第一版 Web 看板建议做成：

- 一体化部署
- Ant Design 单页
- 监控优先
- HTTP + WebSocket 混合数据流

其核心目标不是“可操作控制台”，而是“多车实时监控与联调可观测性”。

等这一版稳定后，再继续做页面内下发 `Order` / `InstantActions` 会更稳。
