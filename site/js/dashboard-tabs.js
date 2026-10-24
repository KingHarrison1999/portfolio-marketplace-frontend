// Account / seller / admin section nav (.dashboard-nav). On desktop it's the
// sidebar; at 768px and below sass/Layout/_dashboard.scss lays the same links
// out as a sideways-scrolling tab bar under the header. This script only
// helps the tab bar:
// - fades whichever edge has more tabs beyond it (.has-more-start /
//   .has-more-end), so a cut-off row reads as "scroll for more"
// - scrolls the current page's tab into view (e.g. admin "Ad Spaces", near
//   the end of a long row)
// Nothing changes on desktop, where the list doesn't overflow sideways.
(function () {
  const nav = document.querySelector('.dashboard-nav');
  if (!nav) return;

  let queued = false;
  function update() {
    queued = false;
    const max = nav.scrollWidth - nav.clientWidth;
    nav.classList.toggle('has-more-start', max > 1 && nav.scrollLeft > 1);
    nav.classList.toggle('has-more-end', max > 1 && nav.scrollLeft < max - 1);
  }
  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(update);
  }

  nav.addEventListener('scroll', queue, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(queue).observe(nav);
  else window.addEventListener('resize', queue);
  // js/auth.js hides "Log out" once it knows the visitor is signed out,
  // which changes the row's length without resizing the nav itself.
  new MutationObserver(queue).observe(nav, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('load', queue);

  const active = nav.querySelector('a.active');
  if (active && nav.scrollWidth > nav.clientWidth) {
    // Only the row scrolls (not the page): centre the tab inside it.
    const left = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    nav.scrollLeft = Math.max(0, left);
  }
  update();
})();
