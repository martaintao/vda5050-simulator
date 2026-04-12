# 测试报文示例

本目录提供可直接用于联调的 MQTT 测试报文。

目录说明：

- `instant-actions/`
  - 即时动作报文，例如 `stateRequest`、`factsheetRequest`、`startPause`、`stopPause`、`cancelOrder`
- `orders/`
  - 订单报文，例如基础订单、带节点动作订单、带边动作订单、多边订单、更新单

默认目标车辆：

- `manufacturer = Demo`
- `serialNumber = AGV-001`

默认 topic：

- `uagv/v2/Demo/AGV-001/instantActions`
- `uagv/v2/Demo/AGV-001/order`

建议联调时同时订阅：

- `uagv/v2/Demo/AGV-001/state`
- `uagv/v2/Demo/AGV-001/factsheet`
- `uagv/v2/Demo/AGV-001/connection`
