import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vitepress'

/** 构建期读取 marketplace.json（版本号唯一事实源；读不到即构建失败） */
function readMarketplaceVersion(): string {
  const candidates = [
    path.resolve(process.cwd(), 'marketplace.json'),
    path.resolve(process.cwd(), '..', 'marketplace.json'),
  ]
  for (const file of candidates) {
    if (!existsSync(file)) continue
    const parsed = JSON.parse(readFileSync(file, 'utf8')) as {
      plugins?: Array<{ version?: string }>
    }
    const version = parsed.plugins?.[0]?.version
    if (typeof version === 'string' && version.length > 0) return version
  }
  throw new Error('无法从 marketplace.json 读取插件版本号（构建期必需）')
}

const pluginVersion = readMarketplaceVersion()

const guideSidebar = [
  {
    text: '开始使用',
    items: [
      { text: '指南首页', link: '/guide/' },
      { text: '快速开始', link: '/guide/start.html' },
      { text: '连接远程账号', link: '/guide/connect.html' },
    ],
  },
  {
    text: '创作',
    items: [
      { text: '创作流程', link: '/guide/workflow.html' },
      { text: '素材、品牌规范与话术', link: '/guide/assets.html' },
      { text: '版本树', link: '/guide/versions.html' },
      { text: '预览、定稿与导出', link: '/guide/export.html' },
    ],
  },
  {
    text: 'Web 管理站',
    items: [
      { text: 'Web 管理站 · 概览与登录注册', link: '/guide/web/' },
      { text: 'Web 管理站 · 创作物', link: '/guide/web/deck.html' },
      { text: 'Web 管理站 · 素材库', link: '/guide/web/assets.html' },
      { text: 'Web 管理站 · 导出交付', link: '/guide/web/deliver.html' },
      { text: 'Web 管理站 · 设置与连接授权', link: '/guide/web/settings.html' },
    ],
  },
  {
    text: '本地与排障',
    items: [
      { text: '本地模式与数据目录', link: '/guide/local.html' },
      { text: '常见问题', link: '/guide/faq.html' },
      { text: '故障排查', link: '/guide/troubleshooting.html' },
    ],
  },
]

const apiSidebar = [
  {
    text: '概览',
    items: [
      { text: 'API 参考概览', link: '/api/' },
      { text: '内容契约', link: '/api/content-contract.html' },
    ],
  },
  {
    text: 'MCP 工具',
    items: [
      { text: 'MCP 工具总表', link: '/api/mcp/' },
      { text: '创作物', link: '/api/mcp/deck.html' },
      { text: '版本', link: '/api/mcp/version.html' },
      { text: '素材与品牌规范', link: '/api/mcp/asset.html' },
      { text: '导出与预览', link: '/api/mcp/deliver.html' },
      { text: '连接与管理站', link: '/api/mcp/connection.html' },
    ],
  },
  {
    text: 'REST 端点',
    items: [
      { text: 'REST 端点总表', link: '/api/rest/' },
      { text: '账号、同步与个人 API token', link: '/api/rest/auth.html' },
      { text: '创作物、字典与选择池', link: '/api/rest/deck.html' },
      { text: '版本、agent 直写与字典', link: '/api/rest/version.html' },
      { text: '导出、放映与字典', link: '/api/rest/deliver.html' },
      { text: '素材、品牌规范、话术、选择池、字典与文件流', link: '/api/rest/asset.html' },
      { text: '错误码', link: '/api/rest/errors.html' },
    ],
  },
]

const selfHostSidebar = [
  {
    text: '自部署',
    items: [
      { text: '自部署概览', link: '/self-host/' },
      { text: '数据库与服务端', link: '/self-host/server.html' },
      { text: '网关与域名', link: '/self-host/gateway.html' },
      { text: '验证与运维', link: '/self-host/operations.html' },
    ],
  },
]

export default defineConfig({
  lang: 'zh-CN',
  title: 'deck-loop',
  titleTemplate: ':title · deck-loop',
  description:
    'deck-loop 官网与文档：安装、连接远程账号、创作流程、API 参考与自部署指南。',
  appearance: false,
  // URL 保留 .html 后缀（不启用 cleanUrls），产物可被任意静态服务器直接读取
  cleanUrls: false,
  // README.md 是维护者说明，不发布到站点（DR-05 模板骨架）
  srcExclude: ['README.md', 'scripts/**'],
  head: [
    ['link', { rel: 'icon', href: '/brand/favicon.ico' }],
    ['link', { rel: 'icon', type: 'image/png', href: '/brand/favicon.png' }],
    ['link', { rel: 'apple-touch-icon', href: '/brand/apple-touch-icon.png' }],
    ['meta', { name: 'theme-color', content: '#141414' }],
    ['meta', { property: 'og:type', content: 'website' }],
    ['meta', { property: 'og:title', content: 'deck-loop' }],
    [
      'meta',
      {
        property: 'og:description',
        content: 'deck-loop 官网与文档：安装、连接远程账号、创作流程、API 参考与自部署指南。',
      },
    ],
    ['meta', { property: 'og:image', content: 'https://deckloop.tonyxyz.cn/brand/og-image.png' }],
    ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ],
  sitemap: {
    hostname: 'https://deckloop.tonyxyz.cn',
  },
  vite: {
    // 版本号构建期注入（页脚与关于页显示；正文不写死版本）
    define: {
      __DL_PLUGIN_VERSION__: JSON.stringify(pluginVersion),
    },
  },
  themeConfig: {
    logo: { src: '/brand/logo-full.png', alt: 'deck-loop' },
    siteTitle: false,
    nav: [
      { text: '指南', link: '/guide/' },
      { text: 'API 参考', link: '/api/' },
      { text: '自部署', link: '/self-host/' },
      { text: '关于', link: '/about.html' },
    ],
    sidebar: {
      '/guide/': guideSidebar,
      '/api/': apiSidebar,
      '/self-host/': selfHostSidebar,
    },
    outline: {
      level: [2, 3],
      label: '本页内容',
    },
    returnToTopLabel: '返回顶部',
    skipToContentLabel: '跳到内容',
    sidebarMenuLabel: '导航菜单',
    editLink: {
      pattern: 'https://github.com/xyztony999/deck-loop/edit/main/site/:path',
      text: '在 GitHub 上编辑此页',
    },
    docFooter: {
      prev: '上一页',
      next: '下一页',
    },
    socialLinks: [
      {
        icon: 'github',
        link: 'https://github.com/xyztony999/deck-loop',
        ariaLabel: 'GitHub 仓库',
      },
    ],
    notFound: {
      title: '页面不存在',
      quote: '这个地址没有对应页面。可以搜索，或从下面的入口重新开始。',
      linkLabel: '返回首页',
      linkText: '返回首页',
    },
    search: {
      provider: 'local',
      options: {
        detailedView: false,
        disableQueryPersistence: true,
        translations: {
          button: {
            buttonText: '搜索',
            buttonAriaLabel: '搜索',
          },
          modal: {
            displayDetails: '显示详细列表',
            resetButtonTitle: '重置搜索',
            backButtonTitle: '返回',
            noResultsText: '没有结果',
            footer: {
              selectText: '选择',
              selectKeyAriaLabel: '回车',
              navigateText: '导航',
              navigateUpKeyAriaLabel: '上箭头',
              navigateDownKeyAriaLabel: '下箭头',
              closeText: '关闭',
              closeKeyAriaLabel: 'Esc',
            },
          },
        },
        miniSearch: {
          options: {
            // 注意：tokenize / processTerm 会被序列化后在浏览器里还原执行，必须自包含，不能引用外部变量
            tokenize: (text: string): string[] => {
              const cjk = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff]/
              const out: string[] = []
              let buf = ''
              const flush = (): void => {
                if (!buf) return
                if (cjk.test(buf[0])) {
                  if (buf.length === 1) {
                    out.push(buf)
                  } else {
                    for (let i = 0; i < buf.length - 1; i += 1) {
                      out.push(buf.slice(i, i + 2))
                    }
                  }
                } else {
                  const lower = buf.toLowerCase()
                  for (const segment of lower.split(/\s+/)) {
                    if (!segment) continue
                    for (const part of segment.split('/')) {
                      if (!part) continue
                      const pieces = part.split(/[-_]+/).filter((piece) => piece.length > 0)
                      for (const piece of pieces) out.push(piece)
                      if (pieces.length > 1 && /^[a-z0-9]+(?:[-_][a-z0-9]+)+$/.test(part)) {
                        out.push(part)
                      }
                    }
                  }
                }
                buf = ''
              }
              for (const ch of text) {
                if (buf ? cjk.test(ch) === cjk.test(buf[0]) : cjk.test(ch)) {
                  buf += ch
                } else {
                  flush()
                  buf = ch
                }
              }
              flush()
              return out
            },
            processTerm: (term: string): string | null => {
              const lower = term.toLowerCase()
              return lower.length > 0 ? lower : null
            },
          },
          searchOptions: {
            fuzzy: 0.2,
            prefix: true,
            boost: { title: 4, text: 2, titles: 1 },
          },
        },
      },
    },
  },
})
