// build.js —— 从 content/ 生成静态站点与全文检索索引（零依赖，Node 即可运行）
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const CONTENT = path.join(ROOT, 'content');
const NOTES_DIR = path.join(CONTENT, 'notes');
const OUT_NOTES = path.join(ROOT, 'notes');

const SITE_NAME = '人工智能应用 · 学习笔记';

function slugify(text) {
  return String(text)
    .trim()
    .toLowerCase()
    .replace(/[（(）)【】\[\]《》<>《》,，。.?？！!：:；;、"'“”‘’`~·\s/\\]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function stripTags(html) {
  return String(html)
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function addHeadingIds(html) {
  let out = html.replace(/<(h[23])([^>]*)>([\s\S]*?)<\/\1>/gi, (m, tag, attrs, inner) => {
    if (/\bid=/.test(attrs)) return m;
    const plain = stripTags(inner);
    const id = slugify(plain) || 'sec';
    return `<${tag}${attrs} id="${id}">${inner}</${tag}>`;
  });
  return out;
}

function parseFrontMatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('缺少 front matter');
  const meta = {};
  for (const raw of m[1].split(/\r?\n/)) {
    const idx = raw.indexOf(':');
    if (idx === -1) continue;
    const key = raw.slice(0, idx).trim();
    let val = raw.slice(idx + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) {
      val = val.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (/^".*"$/.test(val)) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }
  return { meta, body: m[2] };
}

function readPage(file) {
  const text = fs.readFileSync(file, 'utf8');
  const { meta, body } = parseFrontMatter(text);
  return { ...meta, body, file };
}

const pages = [];

// 首页与独立页面
const rootPages = ['index.html', 'questions.html', 'explore.html', 'about.html'];
for (const name of rootPages) {
  const p = readPage(path.join(CONTENT, name));
  p.slug = name.replace(/\.html$/, '');
  pages.push(p);
}

// 课程笔记
const notes = fs.readdirSync(NOTES_DIR)
  .filter((f) => f.endsWith('.html'))
  .sort()
  .map((f) => {
    const p = readPage(path.join(NOTES_DIR, f));
    p.slug = f.replace(/\.html$/, '');
    p.type = 'note';
    return p;
  })
  .sort((a, b) => Number(a.order || 0) - Number(b.order || 0));
pages.push(...notes);

const pageBySlug = Object.fromEntries(pages.map((p) => [p.slug, p]));

function noteLabel(p) {
  const n = Number(p.order || 0);
  const num = n ? String(n).padStart(2, '0') + ' · ' : '';
  return num + p.title;
}

function renderNav(currentSlug, rel) {
  const home = `<a href="${rel}index.html" class="${currentSlug === 'index' ? 'active' : ''}">🏠 首页</a>`;
  const noteLinks = notes.map((p) => {
    const cls = currentSlug === p.slug ? 'active' : '';
    return `<a href="${rel}notes/${p.slug}.html" class="${cls}">${noteLabel(p)}</a>`;
  }).join('\n');
  const extra = [
    ['questions', '❓ 问题与思考'],
    ['explore', '🧭 自由探索'],
    ['about', 'ℹ️ 关于本站'],
  ].map(([slug, label]) => {
    const cls = currentSlug === slug ? 'active' : '';
    return `<a href="${rel}${slug}.html" class="${cls}">${label}</a>`;
  }).join('\n');
  return `<nav class="side-nav">
  <div class="nav-group">${home}</div>
  <div class="nav-group">
    <div class="nav-title">课程笔记</div>
    ${noteLinks}
  </div>
  <div class="nav-group">${extra}</div>
</nav>`;
}

function tagsRow(tags, rel) {
  if (!tags || !tags.length) return '';
  return `<div class="tags">${tags.map((t) => `<span class="tag">${t}</span>`).join('')}</div>`;
}

function renderPage(p, rel) {
  const css = `${rel}css/style.css`;
  const isHome = p.type === 'home';
  const isNote = p.type === 'note';
  const body = addHeadingIds(p.body);

  let extraHead = '';
  if (isHome) {
    const cards = notes.map((n) => {
      const tags = (n.tags || []).map((t) => `<span class="tag">${t}</span>`).join('');
      return `<a class="topic-card" href="${rel}notes/${n.slug}.html">
        <div class="topic-num">${String(n.order).padStart(2, '0')}</div>
        <div class="topic-body">
          <h3>${n.title}</h3>
          <p>${n.summary || ''}</p>
          <div class="tags">${tags}</div>
        </div>
      </a>`;
    }).join('');
    extraHead = `<section class="topic-section"><h2>课程笔记目录</h2><div class="topic-grid">${cards}</div></section>`;
  }

  const nav = renderNav(p.slug, rel);
  const tagRow = isNote ? tagsRow(p.tags, rel) : '';
  const titleBlock = isHome
    ? ''
    : isNote
    ? `<header class="page-head">
        <div class="kicker">第 ${String(p.order).padStart(2, '0')} 讲</div>
        <h1>${p.title}</h1>
        ${tagRow}
      </header>`
    : `<header class="page-head"><h1>${p.title}</h1></header>`;

  let prevNext = '';
  if (isNote) {
    const i = notes.findIndex((x) => x.slug === p.slug);
    const prev = notes[i - 1];
    const next = notes[i + 1];
    const parts = [];
    if (prev) parts.push(`<a class="pn prev" href="${rel}notes/${prev.slug}.html"><span>上一讲</span>${prev.title}</a>`);
    if (next) parts.push(`<a class="pn next" href="${rel}notes/${next.slug}.html"><span>下一讲</span>${next.title}</a>`);
    prevNext = `<nav class="prev-next">${parts.join('')}</nav>`;
  }

  const description = p.summary || p.title || SITE_NAME;

  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${isHome ? SITE_NAME : p.title + ' · ' + SITE_NAME}</title>
<meta name="description" content="${description}">
<link rel="stylesheet" href="${css}">
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><text y='.9em' font-size='90'>🤖</text></svg>">
</head>
<body>
<header class="site-header">
  <a class="brand" href="${rel}index.html"><span class="brand-logo">🤖</span><span class="brand-text">AI 应用笔记</span></a>
  <button class="search-open" type="button" data-open-search><span class="search-glyph">🔍</span><span class="search-placeholder">搜索笔记内容…</span><kbd>/</kbd></button>
</header>
<div class="layout">
  <button class="sidebar-toggle" type="button" data-sidebar-toggle aria-label="目录">☰</button>
  <aside class="sidebar">${nav}</aside>
  <main class="content" data-page="${p.type || 'page'}">
    <article class="article">
      ${titleBlock}
      ${body}
      ${extraHead}
      ${prevNext}
    </article>
  </main>
</div>
<script src="${rel}js/search-data.js"></script>
<script src="${rel}js/app.js"></script>
</body>
</html>
`;
}

function buildSearchData() {
  const entries = [];
  const sectionMap = {
    index: '首页',
    questions: '问题与思考',
    explore: '自由探索',
    about: '关于',
  };
  for (const p of pages) {
    const section = p.type === 'note' ? '课程笔记' : (sectionMap[p.slug] || '其他');
    const url = p.type === 'note' ? `notes/${p.slug}.html` : `${p.slug}.html`;
    entries.push({
      id: p.slug,
      title: p.title,
      url,
      section,
      tags: p.tags || [],
      summary: p.summary || '',
      content: stripTags(addHeadingIds(p.body)),
    });
  }
  return entries;
}

function main() {
  // 清理生成目录（仅限项目内 notes/ 目录与生成的根页面）
  if (fs.existsSync(OUT_NOTES)) fs.rmSync(OUT_NOTES, { recursive: true, force: true });
  fs.mkdirSync(OUT_NOTES, { recursive: true });

  for (const p of pages) {
    const rel = p.type === 'note' ? '../' : '';
    const html = renderPage(p, rel);
    const out = p.type === 'note'
      ? path.join(OUT_NOTES, `${p.slug}.html`)
      : path.join(ROOT, `${p.slug}.html`);
    fs.writeFileSync(out, html, 'utf8');
  }

  const data = buildSearchData();
  const js = `window.SEARCH_DATA = ${JSON.stringify(data, null, 2)};\n`;
  fs.writeFileSync(path.join(ROOT, 'js', 'search-data.js'), js, 'utf8');

  console.log(`✅ 生成完成：${pages.length} 个页面，检索索引 ${data.length} 条`);
}

main();
