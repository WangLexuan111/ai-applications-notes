# 人工智能应用 · 学习笔记

这是我在“人工智能应用”课程学习过程中整理的一份系统笔记，同时也是一个完整的 Git 项目：笔记内容以静态网站的形式呈现，内置全文检索，并通过 GitHub Pages 发布，方便随时查看和搜索。

## 在线访问

部署后可通过以下地址访问：

```
https://wanglexuan111.github.io/ai-applications-notes/
```

GitHub 仓库：https://github.com/WangLexuan111/ai-applications-notes

## 内容结构

- **课程笔记**（12 讲）：从人工智能导论、机器学习基础、深度学习，到计算机视觉、自然语言处理、大语言模型、推荐系统、语音、强化学习、工程实践与负责任的人工智能。
- **问题与思考**：学习过程中提出的问题与初步思考。
- **自由探索**：六条可以动手复现的探索路线。

每个专题末尾都附有“思考题”，带着问题阅读效果更好。

## 全文检索

- 点击右上角搜索框，或按 `/`（或 `Ctrl+K`）打开搜索。
- 关键词会在所有笔记的标题、正文和标签中查找，并高亮命中内容。
- 从搜索结果跳转后，页面会自动高亮关键词。

## 本地构建与预览

项目零依赖，仅需 Node.js：

```bash
# 生成静态页面与检索索引
node build.js

# 本地预览（用任意静态服务器，例如）
npx serve .
```

## 目录结构

```
.
├── content/            # 内容源（带元信息的 HTML 片段）
│   ├── index.html
│   ├── questions.html
│   ├── explore.html
│   ├── about.html
│   └── notes/          # 12 个专题笔记
├── css/style.css       # 样式
├── js/app.js           # 前端交互与全文检索
├── js/search-data.js   # 由 build.js 生成的检索索引
├── build.js            # 构建脚本（零依赖）
├── notes/              # 生成的笔记页面
├── index.html          # 生成的首页
└── README.md
```

修改 `content/` 下的内容后，重新运行 `node build.js` 即可同步更新页面与检索索引。

## 部署到 GitHub Pages

1. 将本仓库推送到 GitHub。
2. 在仓库的 **Settings → Pages** 中，把 Source 设为 `Deploy from a branch`，分支选择 `main`，目录选择 `/ (root)`。
3. 保存后，GitHub 会自动构建并发布，稍候即可通过上面的地址访问。

## 许可

笔记内容与代码仅供学习交流使用。
