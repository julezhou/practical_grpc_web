# practical_grpc_web

蓝牙代理控制台前端，基于 Vue 3 + TypeScript + Vite + Element Plus。

本项目为 v2.0 完全重构版本：一级导航固定为 **工作台、设备中心、设备管理、通信控制、拓展功能** 5 项；所有工具型页面统一放入拓展功能九宫格；PC 侧边栏与手机底部标签共用同一份导航配置。

## 名词定义

| 名词         | 含义                                                                 | 归属                                                       |
| ------------ | -------------------------------------------------------------------- | ---------------------------------------------------------- |
| **预设设备** | `BleDeviceController` / `BleDeviceUuidController` 管理的台账配置数据 | 设备管理（增删改）、设备中心（只读浏览）、工作台统计       |
| **蓝牙设备** | Python Agent 扫描发现的真实周边设备，以 MAC / deviceId 标识          | 通信控制（扫描、连接、断开、GATT 读写）                     |

预设设备是数据库里的"配置"，蓝牙设备是运行时的"物理设备"，两者通过 MAC 关联。界面中"设备管理"只操作预设设备，"通信控制"只操作蓝牙设备，"设备中心"是预设设备的只读浏览。该定义同时展示在「拓展功能 / 字段字典」页。

## 快速开始

```bash
npm install
npm run dev
```

默认访问 `http://localhost:3000`。开发服务器会把 `/api` 与 `/ws` 代理到 `http://127.0.0.1:8000`，因此请先启动 Java 网关。

其他命令：

```bash
npm run typecheck  # 类型检查
npm run lint       # ESLint
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览构建产物
```

## 目录速览

```text
src/
├── api/          # HTTP 接口层：URL、查询串、信封解包、请求日志
├── components/   # 无业务通用组件
├── composables/  # 预设设备状态、蓝牙设备连接回填、WebSocket、请求日志、响应式状态
├── config/       # 环境配置集中入口
├── constants/    # 导航、字典、接口说明
├── layouts/      # 响应式页面外壳
├── plugins/      # Element Plus 注册
├── router/       # 路由装配（拓展页自动发现）
├── styles/       # 变量、重置、全局布局
├── types/        # Java BO/VO 的 TS 契约
├── utils/        # HEX 与格式化纯函数
└── views/        # 页面组件
```

## 重要说明

- 前端只调用 Java 网关，不直接访问 MQTT 或 Python Agent。
- 预设设备接口严格按 `BleDeviceController` 与 `BleDeviceUuidController` 实现；“设备管理”页采用「列表 + 新增/编辑共用表单弹窗」结构，支持一次提交预设设备与 UUID 配置；“设备中心”为只读浏览。
- 预设设备主键是雪花 Long，后端序列化为字符串，前端 `id` / `deviceId` 一律用 `string` 承接，避免 JSON 数字丢精度。
- `isAutoConnect` 为可选筛选：不传时一次查全部，传 true/false 时按值过滤，不再发两次请求合并。
- 连接蓝牙设备后按“连接事件 → deviceId → 台账 MAC”的优先级回填预设设备表单 MAC，保存后写入台账。
- Agent 命令接口（操作蓝牙设备）在 Java 侧当前为桩实现，页面会明确提示。
- Web 与 Java 之间蓝牙实时通信统一走原生 WebSocket `/ws`（JSON 文本帧，不使用 STOMP）：`channel=events` 推送 Agent 实时事件，`channel=echo` 为文本回声，`channel=system` 为连接与心跳状态。
- 模块调用关系与每个功能的数据交互详见 [`docs/架构与数据交互.md`](docs/架构与数据交互.md)。
