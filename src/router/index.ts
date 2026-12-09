import { createRouter, createWebHistory } from 'vue-router'
import AdminLayout from '@/layouts/AdminLayout.vue'
import DashboardView from '@/views/DashboardView.vue'
import DeviceView from '@/views/DeviceView.vue'
import CommunicationView from '@/views/CommunicationView.vue'
import EventLogView from '@/views/EventLogView.vue'
import ExtensionsView from '@/views/ExtensionsView.vue'
import ArchitectureView from '@/views/ArchitectureView.vue'
import ApiReferenceView from '@/views/ApiReferenceView.vue'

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
