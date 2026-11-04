/**
 * 组合式 Store，替代 aurora-master/src/store.js 的 Vuex
 * 仅保留本地运行所需的全局状态（文章总数 / 主题面板开关 / 顶部进度条）
 * GitHub Issues 与 LeanCloud 相关 action 全部剥离
 */
import { reactive } from 'vue'
import { isMobile as isMobileFn } from './utils'
// v2 停用看板娘：不再引入提示资源或安排提示定时任务，公共页面状态保持原有调用方式。
export const store = reactive({
  totalCount: 0,
  showPanel: false,
  progress: 0,
  progressShow: false,
  // 对应原 Vue.prototype.$isMobile = Vue.observable({ value: isMobile() })
  // 初始为 false 保证 SSR 与首帧渲染一致，挂载后由 Layout 更新
  isMobile: false,
})

/**
 * 更新移动端状态（窗口 resize 时由 Layout 调用）
 */
export const updateMobileState = () => {
  store.isMobile = isMobileFn()
}

/**
 * 设置文章总数
 */
export const setTotalCount = (totalCount) => {
  store.totalCount = totalCount
}

/**
 * 设置是否显示看板
 */
export const setShowPanel = (status) => {
  store.showPanel = status
}

/**
 * 顶部进度条（替代 vue-progressbar，配色 #b28fce / 4px 与原配置一致）
 */
export const progressStart = () => {
  store.progress = 0
  store.progressShow = true
}

export const progressSet = (percent) => {
  if (!store.progressShow) store.progressShow = true
  store.progress = Math.max(0, Math.min(100, percent))
}

export const progressFinish = () => {
  store.progress = 100
  setTimeout(() => {
    store.progressShow = false
  }, 500)
  setTimeout(() => {
    store.progress = 0
  }, 1000)
}
