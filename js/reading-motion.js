/**
 * 阅读动效
 *
 * 两件事：
 *   1. 文字滚动浮现 —— 正文段落滚入视口时轻轻上浮，像书页被翻开
 *   2. 首页标题视差 —— 向下滚动时标题缓慢上移淡出
 *
 * 设计约束：
 *   - 尊重系统「减弱动态效果」，开启时整体关闭
 *   - 只操作 transform / opacity，不触发布局重排
 *   - 脚本失效时正文照常显示（class 由本脚本添加，不预先隐藏）
 *   - 加密文章解密后重新接管动态插入的内容
 */
(function () {
  'use strict';

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }

  /* ------------------------------------------------------------
   *  文字滚动浮现
   * ------------------------------------------------------------ */

  var observer = null;

  function getObserver() {
    if (observer || !('IntersectionObserver' in window)) return observer;

    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          observer.unobserve(entry.target);
        }
      });
    }, {
      // 元素露出约 8% 且进入视口下缘 6% 以上时触发
      rootMargin: '0px 0px -6% 0px',
      threshold: 0.08
    });

    return observer;
  }

  function setupRise(root) {
    var io = getObserver();
    if (!io) return;

    // .markdown-body 是文章正文容器；page 类页面用 .page-template-content
    var containers = root
      ? [root]
      : Array.prototype.slice.call(document.querySelectorAll('.markdown-body'));

    containers.forEach(function (container) {
      if (!container || container.closest('.callout')) return;

      var children = Array.prototype.slice.call(container.children);
      var viewportHeight = window.innerHeight;

      children.forEach(function (el) {
        // 已经处理过就跳过
        if (el.classList.contains('rise')) return;

        // 折叠块内部是隐藏的，等展开时再说
        if (el.tagName === 'DETAILS') {
          el.addEventListener('toggle', function () {
            if (el.open) {
              Array.prototype.slice.call(el.querySelectorAll('.content > *')).forEach(function (inner) {
                inner.classList.add('rise', 'is-in');
              });
            }
          });
        }

        var top = el.getBoundingClientRect().top;

        // 首屏内的元素直接可见，不加动画，避免页面载入时闪一下
        if (top < viewportHeight * 0.92) {
          el.classList.add('rise', 'is-in');
        } else {
          el.classList.add('rise');
          io.observe(el);
        }
      });
    });
  }

  /* ------------------------------------------------------------
   *  首页标题视差
   *
   *  滚动时标题以 0.22 的系数上移，并在 0.75 屏高处淡出完毕。
   *  用 requestAnimationFrame 合帧，避免滚动卡顿。
   * ------------------------------------------------------------ */

  function setupBannerParallax() {
    var content = document.querySelector('.home-banner-container .content');
    if (!content) return;

    var ticking = false;
    var limit = window.innerHeight * 0.75;

    function update() {
      ticking = false;
      var y = window.scrollY;

      // 视差走到终点后保持淡出，避免滚到文章列表时标题突然闪回。
      var progress = Math.min(1, Math.max(0, y / limit));
      content.style.transform = 'translateY(' + (progress * limit * 0.22).toFixed(2) + 'px)';
      content.style.opacity = String((1 - progress).toFixed(3));
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });

    window.addEventListener('resize', function () {
      limit = window.innerHeight * 0.75;
      update();
    }, { passive: true });

    update();
  }

  /* ------------------------------------------------------------
   *  初始化
   * ------------------------------------------------------------ */

  function init() {
    setupRise();
    setupBannerParallax();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // 加密文章解锁后，对新插入的正文重新应用动效
  window.addEventListener('hexo-blog-decrypt', function () {
    window.setTimeout(function () {
      var decrypted = document.querySelector('#hexo-blog-encrypt');
      if (!decrypted) {
        setupRise();
        return;
      }
      // 解密后的结构内部不一定带 .markdown-body，直接以容器为根
      setupRise(decrypted);
    }, 120);
  });
})();
