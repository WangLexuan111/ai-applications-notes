(function () {
  'use strict';

  var DATA = window.SEARCH_DATA || [];

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function escapeRegExp(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function buildOverlay() {
    var el = document.createElement('div');
    el.className = 'search-overlay';
    el.setAttribute('hidden', '');
    el.innerHTML =
      '<div class="search-panel" role="dialog" aria-modal="true" aria-label="搜索笔记">' +
        '<div class="search-panel-head">' +
          '<span>🔍</span>' +
          '<input type="text" placeholder="输入关键词，如：神经网络 / 过拟合 / RAG…" autocomplete="off">' +
          '<button type="button" class="close">Esc</button>' +
        '</div>' +
        '<div class="search-results"></div>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  var overlay = buildOverlay();
  var input = overlay.querySelector('input');
  var resultsBox = overlay.querySelector('.search-results');
  var closeBtn = overlay.querySelector('.close');

  function openSearch() {
    overlay.removeAttribute('hidden');
    input.value = '';
    resultsBox.innerHTML = '<div class="search-hint">输入关键词开始检索全部笔记、问题与探索内容</div>';
    setTimeout(function () { input.focus(); }, 10);
  }

  function closeSearch() {
    overlay.setAttribute('hidden', '');
  }

  function makeSnippet(text, q, range) {
    range = range || 70;
    var idx = text.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) {
      return text.slice(0, 160) + (text.length > 160 ? '…' : '');
    }
    var start = Math.max(0, idx - range);
    var end = Math.min(text.length, idx + q.length + range);
    var snippet = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
    var re = new RegExp('(' + escapeRegExp(q) + ')', 'gi');
    return snippet.replace(re, '<mark>$1</mark>');
  }

  function runSearch(q) {
    q = (q || '').trim();
    if (!q) {
      resultsBox.innerHTML = '<div class="search-hint">输入关键词开始检索全部笔记、问题与探索内容</div>';
      return;
    }
    var ql = q.toLowerCase();
    var scored = [];
    DATA.forEach(function (doc) {
      var title = doc.title || '';
      var summary = doc.summary || '';
      var content = doc.content || '';
      var tags = (doc.tags || []).join(' ');
      var score = 0;
      var t = title.toLowerCase();
      var tCount = t.split(ql).length - 1;
      var sCount = summary.toLowerCase().split(ql).length - 1;
      var cCount = content.toLowerCase().split(ql).length - 1;
      var tagCount = tags.toLowerCase().split(ql).length - 1;
      if (tCount + sCount + cCount + tagCount === 0) return;
      score += tCount * 200;
      score += tagCount * 80;
      score += sCount * 20;
      score += Math.min(cCount, 30);
      scored.push({ doc: doc, score: score });
    });
    scored.sort(function (a, b) { return b.score - a.score; });
    if (!scored.length) {
      resultsBox.innerHTML = '<div class="search-hint">没有找到与“' + escapeHtml(q) + '”相关的内容，试试其它关键词。</div>';
      return;
    }
    resultsBox.innerHTML = scored.slice(0, 30).map(function (item) {
      var d = item.doc;
      var snippetSource = d.summary && d.summary.toLowerCase().indexOf(ql) !== -1
        ? d.summary
        : d.content;
      return '<a class="result-item" href="' + escapeHtml(d.url) + '?q=' + encodeURIComponent(q) + '">' +
        '<div class="r-meta">' + escapeHtml(d.section) + '</div>' +
        '<div class="r-title">' + escapeHtml(d.title).replace(new RegExp('(' + escapeRegExp(q) + ')', 'gi'), '<mark>$1</mark>') + '</div>' +
        '<div class="r-snippet">' + makeSnippet(snippetSource, q, 55) + '</div>' +
      '</a>';
    }).join('');
  }

  var timer = null;
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { runSearch(input.value); }, 80);
  });

  overlay.addEventListener('click', function (e) {
    if (e.target === overlay) closeSearch();
  });
  closeBtn.addEventListener('click', closeSearch);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !overlay.hasAttribute('hidden')) {
      closeSearch();
    }
    if ((e.key === '/' && document.activeElement !== input) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
      if (overlay.hasAttribute('hidden')) {
        e.preventDefault();
        openSearch();
      }
    }
  });

  // 顶栏与首页的搜索入口
  document.querySelectorAll('[data-open-search]').forEach(function (btn) {
    btn.addEventListener('click', openSearch);
  });
  var heroInput = document.querySelector('.hero-search');
  if (heroInput) {
    heroInput.addEventListener('focus', openSearch);
  }

  // 移动端目录
  var toggle = document.querySelector('[data-sidebar-toggle]');
  var sidebar = document.querySelector('.sidebar');
  if (toggle && sidebar) {
    toggle.addEventListener('click', function () {
      sidebar.classList.toggle('open');
    });
  }

  // 从搜索结果跳转后，在页面内高亮关键词
  function highlightOnPage() {
    var params = new URLSearchParams(location.search);
    var q = params.get('q');
    if (!q) return;
    var article = document.querySelector('.article');
    if (!article) return;
    var walker = document.createTreeWalker(article, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        var parent = node.parentNode;
        if (!parent || ['SCRIPT', 'STYLE', 'MARK', 'PRE', 'CODE'].indexOf(parent.tagName) !== -1) {
          return NodeFilter.FILTER_REJECT;
        }
        return node.nodeValue.toLowerCase().indexOf(q.toLowerCase()) !== -1
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT;
      },
    });
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (node) {
      var re = new RegExp('(' + escapeRegExp(q) + ')', 'gi');
      var frag = document.createDocumentFragment();
      var text = node.nodeValue;
      var last = 0;
      text.replace(re, function (m, p, offset) {
        if (offset > last) frag.appendChild(document.createTextNode(text.slice(last, offset)));
        var mark = document.createElement('mark');
        mark.style.background = '#ffe58f';
        mark.textContent = p;
        frag.appendChild(mark);
        last = offset + m.length;
        return m;
      });
      if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
      node.parentNode.replaceChild(frag, node);
    });
  }
  highlightOnPage();
})();
