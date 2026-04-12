# VDA5050 Simulator

一个基于 `Node.js + TypeScript` 的 `VDA5050 2.1.0` AGV 模拟器，用于调度系统联调、协议验证和流程演练。

当前版本已经支持：

- 多 AGV 独立实例
- 标准 MQTT topic 路由
- `connection` 在线/离线与 last will 配置
- `Order` 接收与执行
- 基础 `Order Update`
- `InstantActions` 接收
- `State` 发布
- `Factsheet` 发布
- 自动周期 `State` 更新
- 起点节点动作、边动作、多边连续执行

## 当前状态

这不是一个“只会回消息”的协议桩，而是已经具备基础执行语义的模拟器。

当前已具备：

- `stateRequest`
- `factsheetRequest`
- `startPause`
- `stopPause`
- `cancelOrder`
- 节点动作串行执行
- 行走时间推进
- 边动作执行
- 多边连续执行
- 自动 `tick()` 推进并自动上报 `State`

当前还未完整实现：

- `connection` 的异常断开联调验证
- 完整 `Order Update` 连续性语义
- 更细粒度的错误处理和拒单语义
- 完整 blockingType 并发动作语义

## 环境要求

- Node.js 20+
- npm 10+
- 一个可用的 MQTT broker，例如 Mosquitto / EMQX

## 安装依赖

```bash
npm install
```

## 常用命令

运行测试：

```bash
npm run test:run
```

构建：

```bash
npm run build
```

开发模式启动：

```bash
npm run dev -- examples/simulator.config.json
```

运行构建产物：

```bash
node dist/src/index.js
```

注意：

- 当前 CLI 入口会真正连接 MQTT broker
- 如果 broker 没有启动，运行时会连接失败

## 快速开始

### 1. 启动 MQTT broker

例如本地使用 Mosquitto：

```bash
mosquitto
```

### 2. 启动模拟器

```bash
npm run dev -- examples/simulator.config.json
```

启动后，模拟器会：

- 读取配置
- 创建多台 AGV
- 连接 MQTT broker
- 订阅每台 AGV 的 `order` / `instantActions`
- 自动按周期推进执行
- 自动发布 `State`

## 配置文件

示例配置：

- [examples/simulator.config.json](/Users/haitao/sourcecode/vda5050-simulator/examples/simulator.config.json)
- [examples/messages/README.md](/Users/haitao/sourcecode/vda5050-simulator/examples/messages/README.md)

核心字段：

- `brokerUrl`
  - MQTT broker 地址
- `stateIntervalMs`
  - 自动推进和自动 `State` 发布周期，单位毫秒
- `agvs`
  - AGV 列表

每台 AGV 当前主要配置：

- `manufacturer`
- `serialNumber`
- `version`
- `linearSpeed`
- `angularSpeed`
- `initialPosition`
- `actionDurations`

## MQTT Topic 结构

当前使用标准 topic 结构：

```text
uagv/v2/{manufacturer}/{serialNumber}/{topic}
```

例如：

```text
uagv/v2/Demo/AGV-001/order
uagv/v2/Demo/AGV-001/instantActions
uagv/v2/Demo/AGV-001/state
uagv/v2/Demo/AGV-001/factsheet
```

当前已接入 topic：

- `connection`
- `order`
- `instantActions`
- `state`
- `factsheet`

## 使用示例

### 请求当前状态

向 `uagv/v2/Demo/AGV-001/instantActions` 发送：

```json
{
  "headerId": 1,
  "timestamp": "2026-04-12T00:00:00.000Z",
  "version": "2.1.0",
  "manufacturer": "Demo",
  "serialNumber": "AGV-001",
  "actions": [
    {
      "actionId": "state-1",
      "actionType": "stateRequest",
      "blockingType": "NONE"
    }
  ]
}
```

### 请求 factsheet

向 `uagv/v2/Demo/AGV-001/instantActions` 发送：

```json
{
  "headerId": 2,
  "timestamp": "2026-04-12T00:00:01.000Z",
  "version": "2.1.0",
  "manufacturer": "Demo",
  "serialNumber": "AGV-001",
  "actions": [
    {
      "actionId": "factsheet-1",
      "actionType": "factsheetRequest",
      "blockingType": "NONE"
    }
  ]
}
```

### 发送一条可执行订单

向 `uagv/v2/Demo/AGV-001/order` 发送：

```json
{
  "headerId": 1,
  "timestamp": "2026-04-12T00:00:00.000Z",
  "version": "2.1.0",
  "manufacturer": "Demo",
  "serialNumber": "AGV-001",
  "orderId": "order-1",
  "orderUpdateId": 1,
  "nodes": [
    {
      "nodeId": "n1",
      "sequenceId": 0,
      "released": true,
      "nodePosition": {
        "x": 0,
        "y": 0,
        "theta": 0,
        "mapId": "virtual-map"
      },
      "actions": [
        {
          "actionId": "wait-1",
          "actionType": "wait",
          "blockingType": "HARD",
          "actionParameters": [
            {
              "key": "duration",
              "value": 2
            }
          ]
        }
      ]
    },
    {
      "nodeId": "n2",
      "sequenceId": 2,
      "released": true,
      "nodePosition": {
        "x": 10,
        "y": 0,
        "theta": 0,
        "mapId": "virtual-map"
      }
    }
  ],
  "edges": [
    {
      "edgeId": "e1",
      "sequenceId": 1,
      "released": true,
      "startNodeId": "n1",
      "endNodeId": "n2",
      "length": 10,
      "actions": []
    }
  ]
}
```

### 查看 `State` 上报

```bash
mosquitto_sub -t 'uagv/v2/Demo/AGV-001/state'
```

### 查看 `Connection` 上报

```bash
mosquitto_sub -t 'uagv/v2/Demo/AGV-001/connection'
```

### 直接从文件发送测试报文

例如发送基础订单：

```bash
mosquitto_pub -t 'uagv/v2/Demo/AGV-001/order' -f examples/messages/orders/basic-order.json
```

例如发送暂停指令：

```bash
mosquitto_pub -t 'uagv/v2/Demo/AGV-001/instantActions' -f examples/messages/instant-actions/start-pause.json
```

### 使用 `mosquitto_pub` 发送 `stateRequest`

```bash
mosquitto_pub -t 'uagv/v2/Demo/AGV-001/instantActions' -m '{
  "headerId": 1,
  "timestamp": "2026-04-12T00:00:00.000Z",
  "version": "2.1.0",
  "manufacturer": "Demo",
  "serialNumber": "AGV-001",
  "actions": [
    {
      "actionId": "state-1",
      "actionType": "stateRequest",
      "blockingType": "NONE"
    }
  ]
}'
```

### 使用 `mosquitto_pub` 发送 `factsheetRequest`

```bash
mosquitto_pub -t 'uagv/v2/Demo/AGV-001/instantActions' -m '{
  "headerId": 2,
  "timestamp": "2026-04-12T00:00:01.000Z",
  "version": "2.1.0",
  "manufacturer": "Demo",
  "serialNumber": "AGV-001",
  "actions": [
    {
      "actionId": "factsheet-1",
      "actionType": "factsheetRequest",
      "blockingType": "NONE"
    }
  ]
}'
```

## 当前执行模型

当前执行模型是轻量级时间推进：

- 节点动作先执行
- 然后车辆沿边推进
- 到达终点后执行边动作
- 多边订单会连续推进
- `SimulatorManager` 会自动周期调用 `tick()`
- 每次推进后自动发布新的 `State`

## 文档

更详细的说明见：

- [docs/项目架构说明.md](/Users/haitao/sourcecode/vda5050-simulator/docs/项目架构说明.md)
- [docs/使用说明.md](/Users/haitao/sourcecode/vda5050-simulator/docs/使用说明.md)

## 当前验证结果

当前版本已经通过：

- `npm run test:run`
  - 8 个测试文件
  - 29 个测试全部通过
- `npm run build`

## 后续建议

推荐下一步继续补：

1. `connection` topic 与 last will
2. 更完整的 `Order Update`
3. 更完整的错误处理与拒单
4. Web 管理界面

如果你是拿这个项目去接调度系统，这一版已经可以开始做基础联调。
