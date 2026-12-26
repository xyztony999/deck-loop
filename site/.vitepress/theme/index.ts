import DefaultTheme from 'vitepress/theme-without-fonts'
import type { Theme } from 'vitepress'
import SiteLayout from './components/SiteLayout.vue'
import SiteHome from './components/SiteHome.vue'
import PluginVersion from './components/PluginVersion.vue'
import SearchButton from './components/SearchButton.vue'
import NotFoundView from './components/NotFoundView.vue'
import './tokens.css'
import './style.css'

const theme: Theme = {
  extends: DefaultTheme,
  Layout: SiteLayout,
  enhanceApp({ app }) {
    app.component('home-custom', SiteHome)
    app.component('PluginVersion', PluginVersion)
    app.component('SearchButton', SearchButton)
    app.component('NotFoundView', NotFoundView)
    // 代码块「复制」按钮：复制后「已复制」按设计保持 1.5 秒后恢复（VitePress 默认 2 秒）
    if (typeof window !== 'undefined') {
      window.addEventListener('click', (event) => {
        const target = event.target
        if (target instanceof Element && target.matches('div[class*="language-"] > button.copy')) {
          window.setTimeout(() => target.classList.remove('copied'), 1500)
        }
      })
    }
  },
}

export default theme
