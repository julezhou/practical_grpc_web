/// <reference types="vite/client" />

/** Vite 环境变量类型声明：避免 import.meta.env 任意属性都为 any */
interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string
  readonly VITE_APP_ENV?: string
  readonly VITE_API_BASE_URL?: string
  readonly VITE_API_TIMEOUT?: string
  readonly VITE_PROXY_TARGET?: string
  readonly VITE_WS_URL?: string
  readonly VITE_WS_TOPIC?: string
  readonly VITE_WS_SEND_PREFIX?: string
  readonly VITE_PORT?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
