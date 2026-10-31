/**
 * 让 giscus 使用本站自建的「雾与夜」配色
 *
 * Redefine 的 giscus 模板把主题硬编码为 preferred_color_scheme，
 * 无法直接引用自定义 CSS。而 giscus 支持在运行时通过 postMessage
 * 切换主题（theme 可以是任意可访问的 CSS URL）。
 *
 * 这里监听 iframe 的出现与暗色模式切换，主动下发主题。
 */
(function () {
  'use strict';

  var LIGHT = 'https://zarathustra929-lab.github.io/css/giscus-light.css';
  var DARK = 'https://zarathustra929-lab.github.io/css/giscus-dark.css';

  function isDark() {
    var root = document.documentElement;
    var body = document.body;
    return (
      root.classList.contains('dark') ||
      (body && body.classList.contains('dark')) ||
      root.getAttribute('data-theme') === 'dark'
    );
  }

  function applyTheme() {
    var iframe = document.querySelector('iframe.giscus-frame');
    if (!iframe || !iframe.contentWindow) return;

    try {
      iframe.contentWindow.postMessage(
        { giscus: { setConfig: { theme: isDark() ? DARK : LIGHT } } },
        'https://giscus.app'
      );
    } catch (e) {
      /* iframe 尚未同源可写时静默失败，下一轮会重试 */
    }
  }

  // iframe 是异步插入的，用 MutationObserver 捕捉
  var observer = new MutationObserver(function () {
    if (document.querySelector('iframe.giscus-frame')) {
      applyTheme();
    }
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      observer.observe(document.body, { childList: true, subtree: true });
    });
  }

  // 兜底：giscus 加载较慢时补发几次
  [800, 2000, 4000].forEach(function (delay) {
    setTimeout(applyTheme, delay);
  });

  // 跟随明暗切换
  var themeObserver = new MutationObserver(applyTheme);
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme'],
  });
  if (document.body) {
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
  }
})();
