import { computed, reactive } from 'vue'
import { deviceApi } from '@/api'
import type {
  BleDeviceCreatePayload,
  BleDeviceDetailVo,
  BleDevicePageQuery,
  BleDeviceUpdatePayload,
  BleDeviceVo,
} from '@/types/device'

/**
 * 预设设备共享状态。
 *
 * 只管理 BleDeviceController 返回的台账数据，与扫描发现的“蓝牙设备”无关。
 * 不使用 Pinia：模块级 reactive 单例已足够覆盖“多个页面共享预设设备列表”的需求，
 * 同时让状态层只依赖 API 层，不依赖任何具体页面。
 *
 * 关于 isAutoConnect：
 * 后端 BleDeviceService 对该字段使用条件过滤（值为 null 时自动跳过），
 * 因此“查全部”时只要不传该参数即可，一次请求完成，不再需要 true/false 两路合并。
 *
 * 关于 ID 类型：
 * 预设设备主键是雪花 Long，前端一律用 string 承接，避免数值精度丢失。
 */

interface DeviceState {
  /** 当前页展示的数据（设备管理分页使用，工作台/表单下拉使用 allItems） */
  pageItems: BleDeviceVo[]
  /** 不分页的轻量列表，供工作台统计与表单下拉使用 */
  allItems: BleDeviceVo[]
  total: number
  loading: boolean
  detailLoading: boolean
  error: string
  query: BleDevicePageQuery
  /** 当前操作的预设设备详情 */
  detail: BleDeviceDetailVo | null
  /** 当前选中的预设设备 ID（Long → string） */
  selectedId: string | null
}

const state = reactive<DeviceState>({
  pageItems: [],
  allItems: [],
  total: 0,
  loading: false,
  detailLoading: false,
  error: '',
  query: {
    pageNum: 1,
    pageSize: 10,
    deviceName: '',
    deviceMac: '',
    isAutoConnect: null,
  },
  detail: null,
  selectedId: null,
})

/**
 * 查询匹配的预设设备列表（不分页）。
 *
 * isAutoConnect 为 null / undefined 时不携带该参数，后端默认查询全部；
 * 只有明确筛选 true / false 时才作为查询条件传入。
 */
async function fetchDevices(
  name = '',
  mac = '',
  isAutoConnect?: boolean | null,
): Promise<BleDeviceVo[]> {
  return deviceApi.selectList({
    deviceName: name,
    deviceMac: mac,
    ...(isAutoConnect === null || isAutoConnect === undefined ? {} : { isAutoConnect }),
  })
}

/**
 * 分页加载预设设备。
 *
 * 统一走 selectPage：后端对 isAutoConnect 为 null 时会跳过该条件，
 * 所以“全部 / 自动 / 手动”三种筛选都只需一次请求。
 */
async function loadPage(): Promise<void> {
  state.loading = true
  state.error = ''
  try {
    const { pageNum, pageSize, deviceName, deviceMac, isAutoConnect } = state.query

    const result = await deviceApi.selectPage({
      pageNum,
      pageSize,
      deviceName,
      deviceMac,
      isAutoConnect,
    })
    state.pageItems = result.items
    state.total = result.total
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备列表加载失败'
    state.pageItems = []
    state.total = 0
  } finally {
    state.loading = false
  }
}

/**
 * 加载不带分页的预设设备列表，供工作台统计与表单下拉使用。
 * 不传 isAutoConnect，一次 selectList 拉回全部。
 */
async function loadAll(): Promise<void> {
  state.error = ''
  try {
    state.allItems = await fetchDevices()
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备列表加载失败'
    state.allItems = []
  }
}

/** 加载单台预设设备详情，包含 UUID 子表；id 为 Long 对应的字符串 */
async function loadDetail(id: string): Promise<BleDeviceDetailVo | null> {
  state.detailLoading = true
  state.error = ''
  try {
    const detail = await deviceApi.selectById(id)
    state.detail = detail
    state.selectedId = detail ? id : null
    return detail
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备详情加载失败'
    state.detail = null
    return null
  } finally {
    state.detailLoading = false
  }
}

/**
 * 新增预设设备（含完整 UUID 列表）；成功后刷新列表与下拉数据。
 *
 * 后端 insert 会回填 UUID 的 device_id，因此这里直接提交表单里的全部 UUID，
 * 不再需要二次保存。接口只返回 Boolean，不返回新 ID，故以刷新列表方式让用户看到结果。
 */
async function createDevice(payload: BleDeviceCreatePayload): Promise<boolean> {
  state.error = ''
  try {
    const success = await deviceApi.insert(payload)
    if (success) {
      await loadPage()
      await loadAll()
    }
    return success
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备新增失败'
    return false
  }
}

/**
 * 覆盖式保存预设设备与 UUID 列表；成功后重新拉取详情，保证界面显示最新数据。
 * 后端会校验 id 非空（Long，前端以 string 传递），并用该 id 覆盖每条 UUID 的 device_id。
 */
async function saveDetail(payload: BleDeviceUpdatePayload): Promise<boolean> {
  state.error = ''
  try {
    const success = await deviceApi.update(payload)
    if (success) {
      await loadDetail(payload.id)
      await loadAll()
    }
    return success
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备保存失败'
    return false
  }
}

/** 删除预设设备；成功后同步刷新列表、下拉数据与本地详情 */
async function removeDevice(id: string): Promise<boolean> {
  state.error = ''
  try {
    const success = await deviceApi.delete(id)
    if (success) {
      await loadPage()
      await loadAll()
      if (state.selectedId === id) {
        state.selectedId = null
        state.detail = null
      }
    }
    return success
  } catch (error) {
    state.error = error instanceof Error ? error.message : '预设设备删除失败'
    return false
  }
}

/** 重置分页查询条件并回到第一页 */
function resetQuery(): void {
  state.query.pageNum = 1
  state.query.deviceName = ''
  state.query.deviceMac = ''
  state.query.isAutoConnect = null
}

/** 预设设备总数：工作台直接使用该计算属性，不重复请求接口 */
const deviceCount = computed(() => state.allItems.length)
const autoConnectCount = computed(() => state.allItems.filter((item) => item.isAutoConnect).length)

export function useDeviceStore() {
  return {
    state,
    deviceCount,
    autoConnectCount,
    loadPage,
    loadAll,
    loadDetail,
    createDevice,
    saveDetail,
    removeDevice,
    resetQuery,
  }
}
