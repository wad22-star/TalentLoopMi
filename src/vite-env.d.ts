/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MAP_API_KEY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// 高德地图全局类型声明
declare global {
  interface Window {
    initAMap?: () => void
    AMap?: any
  }
}

