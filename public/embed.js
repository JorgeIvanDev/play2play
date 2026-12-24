/*
 * PLAY2PLAY widget loader. MIT license.
 * No cookies, no tracking, no dependencies. It never reads the page around it.
 *
 *   <div data-play2play="your-key" data-theme="dark"></div>
 *   <script async src="https://<play2play>/embed.js"></script>
 *
 * Added the <div> after this script ran? Call window.Play2Play.mount().
 */
(function () {
  'use strict';
  var script = document.currentScript;
  if (!script || !script.src) return;
  var origin = new URL(script.src).origin;
  var options = ['layout', 'theme', 'corners', 'accent'];
  var frames = [];

  function mount() {
    document.querySelectorAll('[data-play2play]').forEach(function (slot) {
      if (slot.hasAttribute('data-play2play-ready')) return;
      var key = slot.getAttribute('data-play2play');
      if (!/^[a-z][a-z0-9-]{2,30}$/.test(key)) {
        console.warn('PLAY2PLAY: "' + key + '" is not a widget key. Copy the snippet again.');
        return;
      }
      slot.setAttribute('data-play2play-ready', '');

      var url = new URL('/embed/' + key, origin);
      options.forEach(function (name) {
        var value = slot.getAttribute('data-' + name);
        if (value) url.searchParams.set(name, value);
      });

      var frame = document.createElement('iframe');
      frame.title = 'Kids’ sports funding, checked by PLAY2PLAY';
      frame.loading = 'lazy';
      frame.referrerPolicy = 'no-referrer';
      frame.setAttribute(
        'sandbox',
        'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox',
      );
      var height = slot.getAttribute('data-layout') === 'strip' ? 150 : 380;
      frame.style.cssText = 'display:block;width:100%;border:0;height:' + height + 'px';
      frame.src = url.href;
      slot.replaceChildren(frame);
      frames.push(frame);
    });
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== origin || !event.data || event.data.type !== 'play2play:height') return;
    var height = Number(event.data.height);
    if (!(height > 0)) return;
    frames.forEach(function (frame) {
      if (frame.contentWindow === event.source) frame.style.height = Math.min(height, 1200) + 'px';
    });
  });

  window.Play2Play = { mount: mount };
  mount();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
})();
