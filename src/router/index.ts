import { createRouter, createWebHistory } from 'vue-router'
import type { Component } from 'vue'
import type { RouteRecordRaw } from 'vue-router'
import AdminLayout from '@/layouts/AdminLayout.vue'
import { EXTENSION_NAV, PRIMARY_NAV } from '@/constants/navigation'

/** 五个一级业务页面按需加载，首屏只下载当前页面代码 */
const DashboardView = () => import('@/views/DashboardView.vue')
const BluetoothScanView = () => import('@/views/BluetoothScanView.vue')
const DeviceManagementView = () => import('@/views/DeviceManagementView.vue')
const CommunicationView = () => import('@/views/CommunicationView.vue')
const ExtensionsView = () => import('@/views/ExtensionsView.vue')

/**
 * 拓展功能页面自动发现：
 * 文件名由导航 key 推导，例如 uuid-query -> UuidQueryView.vue。
 * 新增拓展入口时只需在 navigation.ts 加一项并创建对应文件，无需改路由表。
 */
const extensionModules = import.meta.glob('../views/extension/*.vue')

function extensionComponentLoader(key: string): () => Promise<Component> {
  const fileName = `${key
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('')}View.vue`
  const modulePath = `../views/extension/${fileName}`
  const loader = extensionModules[modulePath]

  if (!loader) {
    throw new Error(`拓展功能页面不存在：${modulePath}`)
  }

  return loader as () => Promise<Component>
}

/** 拓展功能二级路由统一由导航配置生成 */
const extensionRoutes: RouteRecordRaw[] = EXTENSION_NAV.map((item) => ({
  path: item.path.replace('/extensions/', ''),
  name: item.key,
  component: extensionComponentLoader(item.key),
  meta: {
    title: item.title,
    // 二级页面仍然高亮一级“拓展功能”
    navKey: 'extensions',
    group: 'extensions',
  },
}))

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    component: AdminLayout,
    children: [
      { path: '', redirect: '/dashboard' },
      {
        path: 'dashboard',
        name: PRIMARY_NAV[0].key,
        component: DashboardView,
        meta: { title: PRIMARY_NAV[0].title, navKey: PRIMARY_NAV[0].key },
      },
      {
        path: 'bluetooth-scan',
        name: PRIMARY_NAV[1].key,
        component: BluetoothScanView,
        meta: { title: PRIMARY_NAV[1].title, navKey: PRIMARY_NAV[1].key },
      },
      {
        path: 'management',
        name: PRIMARY_NAV[2].key,
        component: DeviceManagementView,
        meta: { title: PRIMARY_NAV[2].title, navKey: PRIMARY_NAV[2].key },
      },
      {
        path: 'communication',
        name: PRIMARY_NAV[3].key,
        component: CommunicationView,
        meta: { title: PRIMARY_NAV[3].title, navKey: PRIMARY_NAV[3].key },
      },
      {
        path: 'extensions',
        name: PRIMARY_NAV[4].key,
        component: ExtensionsView,
        meta: { title: PRIMARY_NAV[4].title, navKey: PRIMARY_NAV[4].key },
      },
      ...extensionRoutes,
    ],
  },
  // 旧地址统一回到工作台，避免重构后残留死链
  { path: '/:pathMatch(.*)*', redirect: '/dashboard' },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  // 每次路由切换都回到顶部，手机端体验更自然
  scrollBehavior: () => ({ top: 0 }),
})

export default router
