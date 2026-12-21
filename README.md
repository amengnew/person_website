# Zhihao Meng · 个人主页

这是 Zhihao Meng 的个人网站，展示工作经历、项目、技能栈与教育背景，外加一个记录 AI 工程实践的小博客。
纯静态（HTML + CSS + JS，无构建步骤），托管在 GitHub Pages：<https://amengnew.github.io/person_website/>

## 特性

- **中英双语全覆盖**：导航栏一键切换中英文（选择保存在 `localStorage`）；首页、工作经历加粗小标题、项目详情弹窗（核心指标 / 架构流程 / 要点）与复制提示均完整同步
- **Neko 3D 可互动招财猫**：首屏默认为纯 Three.js 自研的 Neko 三花招财猫（`assets/js/cat3d.js`，零外部模型，仅 ~60 KB）：支持 360° 惯性拖拽、眼神跟随鼠标、随机眨眼/抖耳、持续招手，点击触发开心弯眼 + 3D 金币星星喷出 + 招财喵叫气泡；下方「3D / 照片」开关可切回 **Neko 本猫照片**（WebGL 不可用时自动降级，`prefers-reduced-motion` 下关闭动效）
- **简历 PDF 打印与快捷联系**：首屏支持一键「保存简历 PDF」（内置 A4 打印样式，自动隐藏导航与装饰元素）；联系区邮箱支持一键复制并显示确认状态
- **博客与阅读体验**：`blog.html` 列表页展示摘要与阅读时长，`blog/` 下三篇文章含目录、ASCII 架构图、代码示例、工程踩坑复盘与上下篇导航，全站支持深浅色主题切换
- **GSAP / ScrollTrigger 滚动动画**：依赖全部自托管于 `assets/js/`，不依赖外部 JS CDN
- **SEO 与社交分享**：每页含 `canonical`、Open Graph、Twitter Card、JSON-LD 结构化数据与 `robots.txt` + `sitemap.xml`；`assets/og-image.png`（1200×630，~76 KB）同步使用 Neko 3D 招财猫形象

## 本地预览

i18n 文案通过 `fetch()` 加载，直接用 `file://` 打开会因跨域策略无法读取 JSON，请起一个本地静态服务器：

```bash
python3 -m http.server 8000
```

浏览器打开 <http://localhost:8000>；博客页在 <http://localhost:8000/blog.html>。

## 目录结构

```text
.
├── index.html                     首页（Person JSON-LD、双语标注、3D 舞台与项目弹窗）
├── blog.html                      博客列表页（摘要、阅读时长、深浅色切换）
├── blog/
│   ├── agent-orchestration.html   Agent 编排引擎的设计思考
│   ├── rag-optimization.html      RAG 知识库的端到端优化
│   └── llm-tracing.html           LLM 全链路 Trace 实践
├── i18n/
│   ├── zh.json                    中文文案（UTF-8 with BOM，2 空格缩进）
│   └── en.json                    英文文案（UTF-8 with BOM，2 空格缩进）
├── assets/
│   ├── js/
│   │   ├── cat3d.js               首屏 Neko 3D 可互动招财猫（Three.js）
│   │   ├── three.min.js           Three.js r128（自托管）
│   │   ├── gsap.min.js            GSAP 动画库（自托管）
│   │   └── ScrollTrigger.min.js   GSAP ScrollTrigger（自托管）
│   ├── cat-hero.jpg/.webp         首屏「照片」模式与降级用 Neko 本猫照片
│   ├── og-image.png               社交分享预览图（1200×630，Neko 招财猫）
│   └── neko.svg                   neko 矢量备用素材
├── favicon.svg                    站点图标
├── styles.css                     样式、深浅色主题、博客排版与 A4 打印样式
├── script.js                      i18n / 主题 / 导航 / 双语项目弹窗 / 复制邮箱 / 喵叫气泡
├── AGENTS.md                      开发验收与 GitHub Pages 自动部署规范
├── robots.txt                     允许全站抓取并指向 sitemap
├── sitemap.xml                    5 条 URL 与最新 lastmod
├── .gitignore                     忽略系统文件与本地 3D 实验产物
└── README.md
```

## 部署规范

仓库已关联 <https://github.com/amengnew/person_website.git>，GitHub Pages 从 `main` 分支根目录自动部署到：

```text
https://amengnew.github.io/person_website/
```

无构建步骤、无 npm 依赖。每次改动并完成本地验证后直接推送至 `main` 即可上线（详见 [AGENTS.md](AGENTS.md)）。

MIT License
