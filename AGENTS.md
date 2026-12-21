# AGENTS.md — 个人网站维护与部署规范

本文件约定本仓库的开发、验证与自动部署流程，供后续 AI Agent 与协作者遵循。

## 1. 部署规范（GitHub Pages）

- **远程仓库**：`https://github.com/amengnew/person_website.git`
- **部署方式**：GitHub Pages 从 `main` 分支根目录自动部署
- **线上地址**：`https://amengnew.github.io/person_website/`
- **强制流程**：**每次修改代码并完成本地测试验证后，直接执行 `git add`、`git commit` 并 `git push origin main` 完成部署**（无需再次询问确认，除非涉及删除数据、强推历史等高风险操作）。

```bash
git status
git add <intended-files>
git commit -m "<conventional-message>"
git push origin main
```

## 2. 发布前验收清单

- 起本地静态服务（`python3 -m http.server 8000` 或 Node HTTP 服务）检查页面（因 i18n JSON 通过 `fetch()` 加载，不能仅用 `file://` 打开）。
- 验证：
  - 页面加载与核心交互正常，浏览器控制台零报错；
  - 浅色 / 深色主题切换正常；
  - 中英文切换正常；
  - 涉及 3D 招财猫（`assets/js/cat3d.js`）改动时，检查渲染效果与点击/拖拽交互。
- 检查 `git status` 与暂存文件，**严禁提交**临时产物、大体积 3D 实验文件或原始私照（`neko/`、`neko3d/`、`cat-sculpture.*`、`_probe.html`、`.img2threejs/` 均已在 `.gitignore` 中忽略）。

## 3. 项目维护约定

- **技术栈**：纯静态原生三件套（HTML + CSS + JS），无构建步骤、无 npm 依赖。
- **双语同步（i18n）**：
  - 增删改页面文案时，同步更新 `index.html`（中文兜底）、`i18n/zh.json` 和 `i18n/en.json`，保持 key 一一对应。
  - `i18n/*.json` 保持 **UTF-8 with BOM + 2 空格缩进**。
- **博客与 SEO**：
  - 新增或修改博客文章时，同步更新 `blog/*.html` 正文与元数据、`blog.html` 列表、文章间上一篇 / 下一篇导航、`sitemap.xml` 的 `lastmod`（以及首页 JSON-LD / `<time datetime>`）。
- **静态资源**：
  - 依赖库（`three.min.js`、`gsap.min.js`、`ScrollTrigger.min.js`）均自托管于 `assets/js/`，不引入外部 JS CDN。
