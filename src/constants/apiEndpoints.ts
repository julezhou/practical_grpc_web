/** 接口说明条目，供“拓展功能 / 接口映射”页面渲染 */
export interface EndpointDoc {
  /** 前端能力名称 */
  name: string
  /** Java 控制器 */
  controller: string
  /** HTTP 方法或 WebSocket */
  method: 'GET' | 'POST' | 'WS'
  /** 完整后端路径（不含 /api 代理前缀） */
  path: string
  /** 关键参数说明 */
  params: string
  /** 返回数据说明 */
  result: string
  /** 当前实现状态说明 */
  note: string
}

/**
 * 所有接口以 Java 控制器源码为准。
 * 标记为“桩实现”的接口会返回成功，但后端暂未把请求下发到 MQTT。
 *
 * 名词约定：
 * - BleDeviceController / BleDeviceUuidController 操作的是“预设设备”（台账配置）；
 * - AgentCommandController / AgentDeviceController 操作的是“蓝牙设备”（扫描发现的真实设备）。
 */
export const ENDPOINT_DOCS: EndpointDoc[] = [
  {
    name: '分页查询预设设备',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/selectPage',
    params: 'pageNum、pageSize、deviceName、deviceMac、isAutoConnect（可选）',
    result: 'PageVo<BleDeviceVo>：total + data[]（Long 字段为字符串）',
    note: 'isAutoConnect 不传时查询全部；名称/地址模糊匹配，自动连接按值过滤',
  },
  {
    name: '查询预设设备列表',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/selectList',
    params: 'deviceName、deviceMac、isAutoConnect（可选）',
    result: 'R<List<BleDeviceVo>>（Long 字段为字符串）',
    note: '不分页；isAutoConnect 不传时一次查全部，无需 true/false 两次请求合并',
  },
  {
    name: '查询预设设备详情',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/selectById',
    params: 'id（Long → 字符串）',
    result: 'R<BleDeviceDetailVo>：预设设备字段 + bleDeviceUuidList',
    note: '已实现联查 UUID 子表；id 超出 JS 安全整数，前后端均按字符串传递',
  },
  {
    name: '新增预设设备',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/insert',
    params:
      'deviceName、deviceMac（选填）、isAutoConnect、deviceDescription、bleDeviceUuidList[0].uuid ...',
    result: 'R<Boolean>',
    note: '主键为 Long（JSON 输出为字符串）；后端回填主键到 UUID 的 device_id，可一次提交完整配置',
  },
  {
    name: '修改预设设备与 UUID',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/update',
    params:
      'id（Long → 字符串，必填）、deviceName、deviceMac（选填）、isAutoConnect、deviceDescription、bleDeviceUuidList[0].uuid ...',
    result: 'R<Boolean>',
    note: 'id 为空直接返回 false；UUID 先删后插，后端按该 id 覆盖每行的 device_id',
  },
  {
    name: '删除预设设备',
    controller: 'BleDeviceController',
    method: 'GET',
    path: '/bleDevice/delete',
    params: 'id（Long → 字符串）',
    result: 'R<Boolean>',
    note: '后端先删预设设备再删 UUID；若 UUID 表无记录会返回 false，需刷新确认实际结果',
  },
  {
    name: '按预设设备与类型查 UUID',
    controller: 'BleDeviceUuidController',
    method: 'GET',
    path: '/bleDeviceUuid/selectByDeviceAndType',
    params: 'deviceId（Long → 字符串）、uuidType',
    result: 'R<BleDeviceUuidVo>',
    note: '底层 selectJoinOne 只返回一条；同一预设设备+类型存在多条时会报错',
  },
  {
    name: '开始扫描',
    controller: 'AgentCommandController',
    method: 'POST',
    path: '/agent/command/startScan',
    params: 'AgScanCommandBo JSON：durationSeconds、serviceUuids、namePrefix 等',
    result: 'R<Void>',
    note: '桩实现：当前仅记录日志，未转换为 MQTT 命令',
  },
  {
    name: '停止扫描',
    controller: 'AgentCommandController',
    method: 'GET',
    path: '/agent/command/stopScan',
    params: 'scanId',
    result: 'R<Void>',
    note: '桩实现',
  },
  {
    name: '连接蓝牙设备',
    controller: 'AgentDeviceController',
    method: 'POST',
    path: '/agent/device/connectDevice',
    params: 'AgConnectDeviceBo JSON：deviceId、timeoutMs、autoSubscribeNotifications',
    result: 'R<Void>',
    note: '桩实现',
  },
  {
    name: '断开蓝牙设备',
    controller: 'AgentDeviceController',
    method: 'GET',
    path: '/agent/device/disconnectDevice',
    params: 'deviceId',
    result: 'R<Void>',
    note: '桩实现',
  },
  {
    name: '读写特征值与通知',
    controller: 'AgentCommandController',
    method: 'POST',
    path: '/agent/command/{readCharacteristic|writeCharacteristic|enableNotification|disableNotification}',
    params: '对应 BO 的 JSON；写入 data 为字节数组',
    result: 'R<Void>',
    note: '桩实现：未下发到 Python Agent',
  },
  {
    name: 'STOMP 消息回声',
    controller: 'WebSocketController',
    method: 'WS',
    path: '/ws',
    params: 'SEND /send/messages；SUBSCRIBE /receive/messages',
    result: '字符串：服务器已收到: xxx',
    note: '已实现回声；蓝牙设备事件尚未转发到 /receive/events',
  },
]
