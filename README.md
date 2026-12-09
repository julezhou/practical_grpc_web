# practical_grpc_web

蓝牙代理项目的 Web 控制台。基于 Vue 3 + Vite + TypeScript + Element Plus，通过 Java 网关调用 Python gRPC Agent，提供设备扫描、连接、特征值读写、通知订阅和事件日志的可视化操作界面。

## 系统链路

```text
practical_grpc_web  →  practical_grpc_java  →  practical_grpc_python  →  BLE 设备
     REST/WS              HTTP + gRPC              gRPC + bleak
```

- Web 不直接连接 Python gRPC 服务。
- Java 网关默认监听 `http://127.0.0.1:8000`。
- Python Agent 默认监听 `127.0.0.1:50051`。
- Web 开发服务器默认运行在 `http://localhost:3000`。

详细设计见 [`docs/设计说明.md`](docs/设计说明.md)。

## 环境要求

- Node.js 20.19+ 或 22.12+
- npm 10+
- Java 网关与 Python Agent（可选；未启动时自动使用演示数据）

## 启动

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

代码检查与格式化：

```bash
npm run format:check
npm run format
```

## 环境变量

公共配置在 `.env`，开发配置在 `.env.development`。

| 变量 | 默认值 | 说明 |
| --- | --- | --- |
| `VITE_APP_TITLE` | 蓝牙代理控制台 | 页面标题 |
| `VITE_API_BASE_URL` | `/api` | REST 基础路径 |
| `VITE_PROXY_TARGET` | `http://127.0.0.1:8000` | Vite 代理目标（Java 网关） |
| `VITE_WS_URL` | 空 | 显式 WebSocket 地址；留空时推导 `ws(s)://当前host/ws` |
| `VITE_WS_EVENT_TOPIC` | `/receive/events` | 事件订阅主题 |
| `VITE_API_TIMEOUT` | `15000` | 请求超时（毫秒） |
| `VITE_USE_MOCK` | development 为 `true` | 后端不可用时启用演示数据 |
| `VITE_PORT` | `3000` | 开发服务器端口 |

Vite 已配置 `/api` 与 `/ws` 代理，开发时无需填写完整后端地址。

## 页面功能

| 路由 | 页面 | 功能 |
| --- | --- | --- |
| `/` | 工作台 | 网关状态、代理版本、设备统计、最近事件 |
| `/devices` | 设备中心 | 设置扫描时长、扫描、连接/断开、选择设备 |
| `/communication` | 通信控制 | 写特征值、订阅/取消订阅、十六进制/文本数据监听 |
| `/events` | 事件日志 | 按类型/来源过滤事件流，查看操作日志 |
| `/extensions` | 拓展功能（一级菜单） | 功能总览，卡片入口与标签页切换子功能 |
| `/extensions/architecture` | 架构设计 | 调用链、前端模块、数据流向 |
| `/extensions/api` | 接口映射 | 网关接口清单、实时事件约定 |

旧地址 `/architecture` 会自动跳转到 `/extensions/architecture`。

## Java 网关接口

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| GET | `/agent/info/health` | 健康检查与蓝牙状态 |
| GET | `/agent/device/startScan?timeout=10` | 扫描设备 |
| POST | `/agent/device/connectDevice` | 连接设备 |
| POST | `/agent/device/disconnectDevice` | 断开设备 |
| POST | `/agent/device/writeCharacteristic` | 写入特征值 |
| POST | `/agent/device/subscribeCharacteristic` | 订阅通知 |
| POST | `/agent/device/unsubscribeCharacteristic` | 取消订阅 |

请求体示例：

```json
{
  "address": "AA:BB:CC:DD:EE:01",
  "characteristicUuid": "00002a19-0000-1000-8000-00805f9b34fb",
  "dataHex": "AA010000",
  "response": true
}
```

## 事件通道

Web 使用原生 WebSocket + 轻量 STOMP 客户端连接 Java 网关 `/ws`，默认订阅 `/receive/events`，同时订阅 `/receive/messages` 作为兼容主题。

当前 Java 项目的 `WebSocketController` 只实现了消息回声，尚未把 Python `EventService` 的流事件转发到 `/receive/events`。因此：

- Java 网关在线但未转发事件时，Web 保持正常 REST 操作，事件区可显示本地操作反馈；
- 开发模式开启 `VITE_USE_MOCK=true` 时，会生成模拟事件，便于完整演示；
- 收到真实事件后，模拟事件会自动停止。

## Mock 模式

当健康接口请求失败且 `VITE_USE_MOCK=true` 时，前端自动切换到演示数据源：

- 顶部显示“演示数据”标签；
- 设备中心提供三台模拟设备；
- 连接、写入、订阅等操作返回模拟结果；
- 事件日志按 5 秒间隔生成模拟事件。

该模式仅用于前端演示，不会请求真实蓝牙硬件。

## 目录结构

```text
src/
├── api/                 # REST 客户端与 Mock 数据
├── components/          # 布局组件与响应式组件
├── composables/         # 全局状态与事件流客户端
├── layouts/             # 后台布局
├── router/              # 路由配置
├── styles/              # 全局样式与设计变量
├── types/               # 类型定义
├── utils/               # HEX 工具与中文映射
├── views/               # 业务页面（含拓展功能子页面）
├── App.vue
└── main.ts
```

## 响应式约定

- 手机：小于 768px，单列布局，导航常驻底部且只显示一级菜单；进入“拓展功能”后可在页内标签切换子功能；
- 平板：768px–1023px，双列卡片，保留侧边栏；
- 桌面：大于等于 1024px，多列布局，侧边栏显示“拓展功能”子菜单；
- 触摸目标建议至少 44×44 CSS px；
- 设计变量集中在 `src/styles/variables.css`，断点集中在 `src/styles/responsive.css`。

## 中文映射

页面不直接展示后端枚举值。事件类型、事件来源、日志级别、通道状态、数据来源等在 `src/utils/labels.ts` 统一映射为中文，示例数据也使用中文名称。接口路径等技术标识保留原值，便于与网关对照。
