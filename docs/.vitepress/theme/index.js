/**
 * VitePress 主题入口（对应 aurora-master/src/main.js 的组装职责）
 * 文章解析已前移至构建期虚拟模块，客户端不再挂载 Buffer 垫片（node-shims）。
 */
import Layout from './Layout.vue'
import './custom.css'

export default {
  Layout,
  enhanceApp({ app }) {
    // 剥离依赖：原 main.js 中的 vue-progressbar / APlayer / LeanCloud 初始化全部移除
    void app
  },
}
