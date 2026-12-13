# ResumeMD

ResumeMD 是一个纯前端简历编辑工具，支持 Markdown 编辑和表单编辑两种模式。编辑内容默认保存在当前浏览器中，可导出 Markdown、JSON 或通过浏览器打印为 PDF。

两种编辑模式分别保存各自的内容，切换模式不会转换或同步简历。

在线访问：<https://zwenrenmuyuanzyj.me/resume-md/>

该地址来自用户站点仓库的 GitHub Pages 自定义域名配置：`username.github.io` 绑定了 `zwenrenmuyuanzyj.me`，本项目作为子路径发布到 `/resume-md/`。

## 功能特性

- Markdown 模式：使用 Markdown 编写简历，支持 GFM 表格、列表、链接等语法。
- 表单模式：通过表单维护个人信息、教育经历、实习经历、项目经历和自由内容区块。
- 实时预览：按 A4 纸张尺寸排版，随预览区域缩放，拖动分栏不会改变简历换行。
- 头像支持：支持上传 JPG、PNG、WebP 图片，并自动压缩处理。
- 主题与排版：支持主题色、区块间距、段落间距、列表项间距和行高调整。
- 导入导出：Markdown 模式支持 `.md`，表单模式支持 `.json`。
- PDF 导出：基于浏览器打印功能生成 PDF。
- 本地保存：编辑内容自动保存到浏览器 `localStorage`，离开页面时补写最新修改；保存失败时会提示下载备份。

打印时建议使用 A4 纸张、100% 缩放并关闭浏览器页眉页脚，最终分页以打印预览为准。

小屏下使用「预览简历」和「返回编辑」切换视图，两个视图都可以直接导出 PDF。导入、主题色、Markdown 头像等操作在「更多」中。

## 导入与数据恢复

- 导入时会先校验文件，确认后才替换当前模式的内容。空文件会被拒绝。
- 表单只接受[当前 JSON 结构](src/types/schema.ts)，不会迁移旧数据。区块、同一区块内的条目、头部信息各自的 ID 必须非空且唯一。头部信息必须恰好出现一次，布局最多三行。
- 表单中把头部信息从「链接」改为「文本」时会清除链接地址，保留标签和显示内容。
- 本地表单无法读取时，恢复面板会保留原文。建议先「下载原始数据」保存 `original-resume.json`，再点「导入简历」选择修复后的文件或已有的 JSON 备份，无需先重置。
- 文件通过校验、确认导入且浏览器写入成功后，才会替换原文。取消、文件无效或写入失败时都可以重新尝试。只有决定放弃原文时，才使用「放弃原始数据并重置」并再次确认。
- 如果另一个标签页已修改或重置表单，恢复面板会停止替换。本页仍可下载原文，直到载入本地版本、关闭或刷新页面。
- 简历保存失败时，可以备份当前的 Markdown 或表单，也可以重试保存。
- 检测到其他标签页修改了同一份简历时，当前页会暂停该份简历的自动保存。请先下载本页副本，再选择「载入本地版本」。两份修改不会自动合并。
- 排版设置单独保存。无法读取时使用默认值，个别选项缺失或超出范围时保留其他有效选项。偏好设置写入失败只影响下次打开时的显示，不阻塞简历编辑。

## 更新时保护已有简历

Markdown 原文和表单 JSON 分别使用固定的存储键 `resumemd:content` 和 `resumemd:schema`。页面启动时只读取这两份数据。日常编辑会自动保存，从恢复面板确认导入时会立即写入表单。

升级测试从首次配置 GitHub Pages 的版本开始，使用[固定样本](tests/fixtures/pages-33cff9e.json)验证已有简历能否继续编辑、刷新和导出。将来若必须更改简历格式，应先验证已发布版本的数据能无损转成新格式，并在写回前保留原件。

## 隐私说明

ResumeMD 是静态前端应用，不需要登录，也不会将简历内容上传到服务器。公开访问的页面和 GitHub 仓库只包含工具本身，不包含浏览器中填写的简历内容。

本机上传的头像会嵌入简历。外部头像和正文图片默认不发起请求，预览会显示来源域名。点击加载后，浏览器才会向该网站请求对应图片。刷新页面后需重新确认。导出 PDF 前请先加载需要的图片，下载的 Markdown 和 JSON 会保留原始图片地址。

为了避免数据丢失，建议定期使用“下载 .md”或“下载 .json”导出备份。更换设备、清理浏览器数据、使用隐私模式，或浏览器存储异常时，本地内容可能无法恢复。

## 技术栈

- React 18
- TypeScript
- Vite
- CodeMirror
- react-markdown
- remark-gfm
- react-resizable-panels

## 本地开发

建议使用 Node.js 24。按锁文件安装依赖后启动开发服务。

```bash
npm ci
npm run dev
```

默认开发地址：

```text
http://localhost:7788/resume-md/
```

## 回归测试

首次运行前安装 Playwright 对应的无头 Chromium。升级 Playwright 后如提示缺少浏览器，可重新运行安装命令。

```bash
npx playwright install --only-shell chromium
npm test
```

`npm test` 会自动构建项目，并在 `127.0.0.1:4173` 启动临时预览服务。测试使用独立浏览器上下文和模拟数据，覆盖双模式导入导出、数据恢复、头像上传、外部图片和小屏打印。

## 构建与预览

生产构建：

```bash
npm run build
```

本地预览构建产物：

```bash
npm run preview
```

## GitHub Pages 部署

推送到 `main` 分支后，GitHub Actions 使用 Node.js 24 安装依赖并运行构建和浏览器测试。任一步失败都会停止本次发布。

```bash
npm ci
npx playwright install --with-deps --only-shell chromium
npm test
```

构建产物 `dist/` 会发布到 GitHub Pages。由于用户站点仓库 `username.github.io` 已绑定自定义域名，本项目的访问地址不是 `https://username.github.io/resume-md/`，而是：

```text
https://zwenrenmuyuanzyj.me/resume-md/
```

其中 `zwenrenmuyuanzyj.me` 来自用户站点仓库的自定义域名配置，`/resume-md/` 对应当前仓库的 Pages 发布路径。

当前 Vite 配置使用：

```ts
base: '/resume-md/'
```

这个配置用于确保构建后的 CSS 和 JS 资源从 `/resume-md/assets/...` 加载，避免在子路径部署时出现资源 404。如果后续部署到域名根路径，需要将 `base` 改为 `/`。
