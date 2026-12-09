import { createRouter, createWebHistory } from 'vue-router'
import AdminLayout from '@/layouts/AdminLayout.vue'

// 页面按需加载：首屏只下载当前页面代码，避免一次性解析全部组件造成切换卡顿
const DashboardView = () => import('@/views/DashboardView.vue')
const DeviceView = () => import('@/views/DeviceView.vue')
const CommunicationView = () => import('@/views/CommunicationView.vue')
const EventLogView = () => import('@/views/extension/EventLogView.vue')
const ExtensionsView = () => import('@/views/ExtensionsView.vue')
const ArchitectureView = () => import('@/views/extension/ArchitectureView.vue')
const ApiReferenceView = () => import('@/views/extension/ApiReferenceView.vue')

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: AdminLayout,
      children: [
        { path: '', name: 'dashboard', component: DashboardView, meta: { title: '工作台' } },
        { path: 'devices', name: 'devices', component: DeviceView, meta: { title: '设备中心' } },
        {
          path: 'communication',
          name: 'communication',
          component: CommunicationView,
          meta: { title: '通信控制' },
        },
        {
          path: 'extensions',
          name: 'extensions',
          component: ExtensionsView,
          meta: { title: '拓展功能', group: 'extensions' },
        },
        {
          path: 'extensions/architecture',
          name: 'architecture',
          component: ArchitectureView,
          meta: { title: '架构设计', group: 'extensions' },
        },
        {
          path: 'extensions/api',
          name: 'api-reference',
          component: ApiReferenceView,
          meta: { title: '接口映射', group: 'extensions' },
        },
        {
          path: 'extensions/events',
          name: 'log-events',
          component: EventLogView,
          meta: { title: '事件日志', group: 'extensions' },
        },
        { path: 'architecture', redirect: '/extensions/architecture' },
      ],
    },
  ],
})

export default router
