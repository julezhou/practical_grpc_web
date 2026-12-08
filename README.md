# Vue 3 + Vite 响应式基础模板

基于 Vue 3、Vite、TypeScript、Element Plus 的移动优先响应式模板。

## 环境要求
- Node.js 20.19+ 或 22.12+
- npm 10+
- 建议使用 Chrome / Edge 开发

## 启动
```bash
npm install
npm run dev
```

构建：
```bash
npm run build
npm run preview
```

## 目录结构
```text
src/
├── assets/
├── components/
│   ├── AppHeader.vue
│   ├── AppSidebar.vue
│   ├── ResponsiveDialog.vue
│   └── ResponsiveTable.vue
├── composables/
│   └── useResponsive.ts
├── layouts/
│   └── AdminLayout.vue
├── router/
│   └── index.ts
├── styles/
│   ├── common.css
│   ├── element-plus.css
│   ├── reset.css
│   ├── responsive.css
│   └── variables.css
├── views/
│   └── DashboardView.vue
├── App.vue
└── main.ts
```

## 响应式约定
- 手机：小于 768px
- 平板：768px–1023px
- 桌面：大于等于 1024px
- 大屏：大于等于 1600px
- 普通布局优先使用 CSS Media Queries；仅在确实需要切换交互/DOM 结构时使用 `useResponsive()`
- 不给页面主体设置固定宽度；使用 `width: 100%`、`max-width`、Flex 和 Grid
- 触摸目标建议至少 44×44 CSS px
- 不使用 `user-scalable=no`
- 表格在手机端使用卡片呈现，不强行压缩所有列

## 适配检查
建议至少检查 320、375、430、768、1024、1440、1920 CSS px。
真实设备还应检查软键盘、横竖屏、安全区域、Safari 地址栏和触摸操作。

## 自定义
- 设计变量统一放在 `src/styles/variables.css`
- 断点统一放在 `src/styles/responsive.css`（CSS 变量不能直接用于媒体查询，因此断点在媒体查询中保持统一）
- 页面业务组件放在 `src/views/`
