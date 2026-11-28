// The one shared site header (masthead nav bar + off-canvas menu) and the
// floating search button -- markup lives here and nowhere else. Same
// pattern as js/site-footer.js: every page includes this as a plain
// (non-deferred) script exactly where the header belongs, near the top of
// <body>:
//
//   <script src="js/masthead.js"></script>      (or ../js/... in a subfolder)
//
// It runs synchronously and inserts the header in place of its own <script>
// tag (the floating search button and its panel go at the end of <body>).
// Links are resolved against this script's own URL, so the same markup
// works from root pages and subfolder pages (account/, admin/, checkout/,
// seller/, shared/) alike. Styles: Styles/masthead.css on every page, plus
// the older bar/toggle/off-canvas rules in home.css (index.html) and
// sass/Components/_masthead.scss (everywhere else).
//
// It also owns, for every page:
// - the light/dark theme: applies the stored choice as soon as it runs (no
//   flash of the wrong theme) and wires the toggle (this replaced js/theme.js)
// - the right-hand controls: "Sell Now" (1024px and wider; in the phone menu
//   below that), then the theme toggle (769px and wider; at the bottom of
//   the hamburger menu at 768px and below), cart (with a count badge,
//   window.MarketplaceCart.refreshCount), log in / account and hamburger
//   icons, each with a tooltip (.has-tooltip + data-tooltip, styled in
//   masthead.css)
// - the site-wide toast (window.MarketplaceToast.show), e.g. "Added to your
//   cart" from the product cards' quick-add buttons
// - the category nav: one link per top-level category from
//   GET /api/categories (needs js/auth.js on the page), each with a hover /
//   focus dropdown of its subcategories, plus "Browse All". Below 1024px the
//   links are hidden and the hamburger opens the off-canvas menu, which holds
//   the same tree as an accordion. Nothing is hard-coded: if the request
//   fails, only "Browse All" shows. The tree is also shared with
//   js/shop-filters.js as window.MarketplaceCategories.
// - the floating "Search for..." button and its search panel (category +
//   text -> browse.html?q=...&category_id=...). Below 1024px the panel swaps
//   the category select for the shared filters (js/shop-filters.js, loaded
//   here on pages that don't include it). On index.html the button stays
//   hidden while the hero search form (#hero-search-form) is on screen.
//   A page opts out of the button and panel entirely (they're never added)
//   with an attribute on its script tag; the header itself is unchanged:
//
//   <script src="../js/masthead.js" data-no-floating-search></script>
//
// Listings sit in leaf categories and the API matches category_id exactly,
// so every category link sends its whole subtree as repeated category_id
// params (the browse page and API OR them together).
(function () {
  const THEME_KEY = 'marketplace-theme';
  const DESKTOP_QUERY = '(min-width: 1024px)';
  const script = document.currentScript;
  if (!script) return;

  const root = script.src.replace(/js\/masthead\.js(\?.*)?$/, '');
  // Header logo, used in the bar and the phone menu. To use a logo file, swap
  // this for e.g. `<img src="${root}Images/logo.svg" alt="InSeason" />`.
  const LOGO = 'InSeason';
  const floatingSearch =!script.hasAttribute('data-no-floating-search');

  try {
    if (localStorage.getItem(THEME_KEY) === 'dark') document.body.classList.add('theme-dark');
  } catch (e) {
    // Storage unavailable -- stay on the default light theme.
  }

  // The theme toggle's sun / moon knob: the bar has one toggle and, at 768px
  // and below (where the bar's is hidden), the phone menu has another.
  const toggleKnob = `
          <span class="toggle-knob">
            <svg class="toggle-icon sun-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="12" cy="12" r="4"></circle>
              <line x1="12" y1="2" x2="12" y2="4"></line>
              <line x1="12" y1="20" x2="12" y2="22"></line>
              <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
              <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
              <line x1="2" y1="12" x2="4" y2="12"></line>
              <line x1="20" y1="12" x2="22" y2="12"></line>
              <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
              <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
            </svg>
            <svg class="toggle-icon moon-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
            </svg>
          </span>
`;

  const markup = `
  <header class="masthead">
    <div class="bar">
      <a href="${root}index.html" class="logo">${LOGO}</a>
      <nav class="masthead-nav" aria-label="Shop by category">
        <ul class="masthead-nav-list" id="masthead-nav-list">
          <li class="masthead-nav-item"><a class="masthead-nav-link" href="${root}browse.html">Browse All</a></li>
        </ul>
      </nav>
      <div class="right">
        <a href="${root}login.html?next=sell" class="sell-now-btn" data-sell-now>Sell Now</a>
        <button class="mode-toggle pill-toggle has-tooltip" aria-pressed="false" aria-label="Switch to dark mode" data-tooltip="Switch to dark mode">
${toggleKnob}        </button>
        <a href="${root}cart.html" class="masthead-icon masthead-cart has-tooltip" id="masthead-cart-link" aria-label="Cart" data-tooltip="Cart"><i class="fa-solid fa-cart-shopping" aria-hidden="true"></i><span class="cart-count" id="masthead-cart-count" hidden></span></a>
        <a href="${root}login.html" class="masthead-icon has-tooltip" id="masthead-account-link" aria-label="Log in" data-tooltip="Log in"><i class="fa-solid fa-user" aria-hidden="true"></i></a>
        <button class="hamburger has-tooltip" id="hamburger-1" aria-label="Menu" data-tooltip="Menu" aria-expanded="false" aria-controls="offcanvas">
          <i class="fa-solid fa-bars" aria-hidden="true"></i>
        </button>
      </div>
    </div>
  </header>

  <div class="offcanvas" id="offcanvas">
    <div class="panel" role="dialog" aria-modal="true" aria-label="Menu">
      <button class="close" aria-label="Close menu">✕</button>
      <a href="${root}index.html" class="logo offcanvas-logo">${LOGO}</a>
      <a href="${root}login.html?next=sell" class="sell-now-btn offcanvas-sell-now" data-sell-now>Sell Now</a>
      <nav class="mobile-nav" aria-label="Shop by category">
        <ul id="mobile-nav-menu"></ul>
      </nav>
      <div class="offcanvas-links">
        <a href="${root}browse.html"><i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Browse All</a>
        <a href="${root}cart.html"><i class="fa-solid fa-cart-shopping" aria-hidden="true"></i> Cart</a>
        <a href="${root}login.html" id="offcanvas-account-link"><i class="fa-solid fa-user" aria-hidden="true"></i> <span>Log in</span></a>
      </div>
      <div class="offcanvas-theme">
        <button class="mode-toggle pill-toggle" aria-pressed="false" aria-label="Switch to dark mode">
${toggleKnob}        </button>
      </div>
    </div>
  </div>

  <div class="site-toast" id="site-toast" role="status" aria-live="polite" hidden></div>`;

  const searchMarkup = `
  <button type="button" class="floating-search-btn" id="floating-search-btn" aria-haspopup="dialog" aria-expanded="false" aria-controls="search-panel">
    <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
    <span class="floating-search-label">Search for...</span>
  </button>

  <div class="search-panel" id="search-panel" role="dialog" aria-labelledby="search-panel-title" hidden>
    <div class="search-panel-head">
      <h2 class="search-panel-title" id="search-panel-title">Search</h2>
      <button type="button" class="search-panel-close" aria-label="Close search"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
    </div>
    <form class="search-panel-form" id="search-panel-form" role="search">
      <label class="search-panel-field search-panel-category-field">
        <span>Category</span>
        <select id="search-panel-category">
          <option value="">All categories</option>
        </select>
      </label>
      <label class="search-panel-field">
        <span>Search for</span>
        <input type="search" id="search-panel-input" placeholder="Dresses, boots, bags..." autocomplete="off" />
      </label>
      <div class="search-panel-filters" id="search-panel-filters"></div>
      <button type="submit" class="search-panel-submit">Search</button>
      <a class="search-panel-clear" id="search-panel-clear" href="${root}browse.html" hidden>Clear all</a>
    </form>
  </div>`;

  // The pages that load this script with `defer` hold the header's space with a placeholder.
  const placeholder = script.previousElementSibling;
  if (placeholder && placeholder.classList.contains('masthead-placeholder')) placeholder.remove();
  script.insertAdjacentHTML('beforebegin', markup);

  // First focusable element on the page (before the announcement banner), so
  // keyboard users can jump past the header to <main id="main">. Styled in
  // masthead.css: off-screen until focused.
  document.body.insertAdjacentHTML('afterbegin', '<a class="skip-link" href="#main">Skip to main content</a>');

  function wireTheme() {
    // The bar's toggle and the phone menu's: CSS shows one or the other.
    const toggles = document.querySelectorAll('.masthead .mode-toggle, .offcanvas .mode-toggle');
    if (toggles.length === 0) return;
    const sync = () => {
      const isDark = document.body.classList.contains('theme-dark');
      const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';
      toggles.forEach((toggle) => {
        toggle.setAttribute('aria-pressed', String(isDark));
        toggle.setAttribute('aria-label', label);
        if (toggle.classList.contains('has-tooltip')) toggle.dataset.tooltip = label;
      });
    };
    const onClick = (e) => {
      e.preventDefault();
      const isDark = document.body.classList.toggle('theme-dark');
      try {
        localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
      } catch (err) {
        // Storage unavailable -- the toggle still works for this page load.
      }
      sync();
    };
    toggles.forEach((toggle) => toggle.addEventListener('click', onClick));
    sync();
  }

  // Cart count on the header's cart icon: the total quantity in the signed-in
  // visitor's cart (GET /api/cart), hidden when empty or signed out. Other
  // scripts call window.MarketplaceCart.refreshCount() after changing the
  // cart (js/shop-card.js, js/listing.js, js/cart.js).
  async function refreshCartCount() {
    const badge = document.getElementById('masthead-cart-count');
    const link = document.getElementById('masthead-cart-link');
    if (!badge || !window.MarketplaceAuth) return;
    let count = 0;
    try {
      const session = await window.MarketplaceAuth.getSession();
      if (session) {
        const res = await window.MarketplaceAuth.fetchWithAuth('/api/cart');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const body = await res.json();
        count = (body.items || []).reduce((sum, item) => sum + (item.quantity || 0), 0);
      }
    } catch (err) {
      console.warn('masthead: failed to load the cart count.', err);
      return;
    }
    badge.textContent = count > 99 ? '99+' : String(count);
    badge.hidden = count === 0;
    const label = count > 0 ? `Cart, ${count} ${count === 1 ? 'item' : 'items'}` : 'Cart';
    link.setAttribute('aria-label', label);
    link.dataset.tooltip = label;
  }

  // A short confirmation at the bottom of the screen, e.g. "Added to your
  // cart". Optional link (text + href). Replaces any toast already showing.
  let toastTimer = 0;
  function showToast(message, { type = 'success', link = null, duration = 3500 } = {}) {
    const toast = document.getElementById('site-toast');
    if (!toast) return;
    toast.replaceChildren();
    const icon = document.createElement('i');
    icon.className = type === 'error' ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-circle-check';
    icon.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.textContent = message;
    toast.append(icon, text);
    if (link) {
      const a = document.createElement('a');
      a.href = link.href;
      a.textContent = link.text;
      toast.appendChild(a);
    }
    toast.className = `site-toast site-toast-${type}`;
    toast.hidden = false;
    // Next frame, so the slide-in transition runs from the hidden state.
    requestAnimationFrame(() => toast.classList.add('is-visible'));
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toast.classList.remove('is-visible');
      toastTimer = setTimeout(() => (toast.hidden = true), 250);
    }, duration);
  }

  window.MarketplaceCart = { refreshCount: refreshCartCount, root };
  window.MarketplaceToast = { show: showToast };

  // "Sell Now" (bar and phone menu) is a plain link to log in, so it works
  // before this runs; once the auth state is known it points at the seller
  // area or the "Become a Seller" settings instead.
  async function syncSellNow() {
    if (!window.MarketplaceAuth) return;
    const destination = await window.MarketplaceAuth.getSellDestination();
    document.querySelectorAll('[data-sell-now]').forEach((a) => {
      a.href = `${root}${destination}`;
    });
  }

  // Signed in: the person icon reads "Account" and goes to the dashboard.
  async function syncAccountLink() {
    if (!window.MarketplaceAuth) return;
    const session = await window.MarketplaceAuth.getSession();
    if (!session) return;
    const icon = document.getElementById('masthead-account-link');
    icon.href = `${root}account/dashboard.html`;
    icon.setAttribute('aria-label', 'Account');
    icon.dataset.tooltip = 'Account';
    const menuLink = document.getElementById('offcanvas-account-link');
    menuLink.href = icon.href;
    menuLink.querySelector('span').textContent = 'Account';
  }

  function wireMenu() {
    const oc = document.getElementById('offcanvas');
    const closeBtn = oc.querySelector('.close');
    const hamburger = document.getElementById('hamburger-1');

    function openMenu() {
      oc.classList.add('open');
      hamburger.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
      closeBtn.focus();
    }

    function closeMenu() {
      if (!oc.classList.contains('open')) return;
      oc.classList.remove('open');
      hamburger.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
      if (hamburger.offsetParent) hamburger.focus();
    }

    hamburger.addEventListener('click', openMenu);
    closeBtn.addEventListener('click', closeMenu);
    oc.addEventListener('click', (e) => {
      if (e.target === oc) closeMenu();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeMenu();
    });
    // The hamburger disappears at desktop width; don't leave the menu open
    // (and the page scroll-locked) behind it.
    window.matchMedia(DESKTOP_QUERY).addEventListener('change', (e) => {
      if (e.matches) closeMenu();
    });
  }

  function browseUrl(params) {
    const qs = params ? params.toString() : '';
    return `${root}browse.html${qs ? `?${qs}` : ''}`;
  }

  function categoryUrl(ids) {
    const params = new URLSearchParams();
    for (const id of ids) params.append('category_id', id);
    return browseUrl(params);
  }

  // The groups under each top-level category (Men, Women) in this order;
  // anything else follows alphabetically.
  const GROUP_ORDER = ['Clothing', 'Shoes', 'Accessories', 'Bags'];

  // Each group's subcategories in this order (the database has no ordering
  // column). Clothing differs by top-level category (women-specific first);
  // the other groups are the same for both. A subcategory added later that
  // isn't listed goes after the listed ones, alphabetically, with "Other"
  // always last.
  const SUBCATEGORY_ORDER = {
    'men/Clothing': ['Hoodies & Jumpers', 'Jackets & Coats', 'Jeans & Trousers', 'Knitwear', 'Shirts & T-Shirts', 'Sportswear', 'Underwear'],
    'women/Clothing': ['Dresses', 'Skirts', 'Blouses & Tops', 'Hoodies & Jumpers', 'Jackets & Coats', 'Jeans & Trousers', 'Knitwear', 'Shirts & T-Shirts', 'Sportswear', 'Underwear'],
    Shoes: ['Boots', 'Dress Shoes', 'Loafers', 'Sandals & Slippers', 'Sneakers'],
    Accessories: ['Belts', 'Gloves & Scarves', 'Hats', 'Jewellery', 'Sunglasses'],
    Bags: ['Backpacks', 'Belt Bags', 'Shoulder Bags', 'Tote Bags'],
  };

  // order: the names to put first, in that order (GROUP_ORDER, a
  // SUBCATEGORY_ORDER list, or none). "Other" always goes last.
  function compareCategories(a, b, order = []) {
    const isOther = (cat) => cat.name === 'Other';
    if (isOther(a) !== isOther(b)) return isOther(a) ? 1 : -1;
    const rank = (cat) => {
      const i = order.indexOf(cat.name);
      return i === -1 ? order.length : i;
    };
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return a.name.localeCompare(b.name);
  }

  // GET /api/categories as a tree. Rejects if the request fails or is empty.
  async function fetchCategoryTree() {
    if (!window.MarketplaceAuth) throw new Error('js/auth.js not loaded');
    const res = await window.MarketplaceAuth.fetchWithAuth('/api/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const categories = (await res.json()).categories || [];
    if (categories.length === 0) throw new Error('no categories');
    return buildCategoryTree(categories);
  }

  // Category rows as a tree: top-level categories in the given order, and
  // each category's children in display order.
  function buildCategoryTree(categories) {
    const byId = new Map(categories.map((cat) => [cat.id, cat]));
    const childrenByParent = new Map();
    for (const cat of categories) {
      if (!cat.parent_id) continue;
      if (!childrenByParent.has(cat.parent_id)) childrenByParent.set(cat.parent_id, []);
      childrenByParent.get(cat.parent_id).push(cat);
    }
    for (const [parentId, kids] of childrenByParent) {
      const parent = byId.get(parentId);
      let order = [];
      if (parent && !parent.parent_id) {
        order = GROUP_ORDER;
      } else if (parent) {
        const top = byId.get(parent.parent_id);
        order = SUBCATEGORY_ORDER[`${top && top.slug}/${parent.name}`] || SUBCATEGORY_ORDER[parent.name] || [];
      }
      kids.sort((a, b) => compareCategories(a, b, order));
    }
    const children = (cat) => childrenByParent.get(cat.id) || [];
    // Every id in a category's subtree, the category itself included.
    const subtreeIds = (cat) => [cat.id, ...children(cat).flatMap(subtreeIds)];
    // The top-level category a category sits under (itself if top-level).
    const topOf = (cat) => {
      let node = cat;
      while (node.parent_id && byId.has(node.parent_id)) node = byId.get(node.parent_id);
      return node;
    };
    return { topLevel: categories.filter((cat) => !cat.parent_id), children, subtreeIds, byId, topOf };
  }

  // The tree for other scripts (js/shop-filters.js), so a page fetches
  // categories once. Settles after init() below runs the request; rejects
  // if it fails.
  let settleCategories;
  window.MarketplaceCategories = new Promise((resolve, reject) => {
    settleCategories = { resolve, reject };
  });
  // Callers handle the rejection themselves; this just keeps an unused
  // promise from reporting it as unhandled.
  window.MarketplaceCategories.catch(() => {});

  function link(href, text, className) {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = text;
    if (className) a.className = className;
    return a;
  }

  // --- Desktop nav: one link per top-level category, each with a dropdown
  // of second-level groups (Clothing, Shoes...) and their third level. ---

  function buildNav(tree) {
    const list = document.getElementById('masthead-nav-list');
    const browseAll = list.lastElementChild;

    tree.topLevel.forEach((top, i) => {
      const li = document.createElement('li');
      if (tree.children(top).length === 0) {
        li.className = 'masthead-nav-item';
        li.appendChild(link(categoryUrl(tree.subtreeIds(top)), top.name, 'masthead-nav-link'));
        list.insertBefore(li, browseAll);
        return;
      }
      li.className = 'masthead-nav-item has-dropdown';

      const panelId = `masthead-dropdown-${i}`;
      const topLink = link(categoryUrl(tree.subtreeIds(top)), top.name, 'masthead-nav-link');
      topLink.setAttribute('aria-expanded', 'false');
      topLink.setAttribute('aria-controls', panelId);
      topLink.insertAdjacentHTML('beforeend', ' <i class="fa-solid fa-chevron-down" aria-hidden="true"></i>');
      li.appendChild(topLink);

      const dropdown = document.createElement('div');
      dropdown.className = 'masthead-dropdown';
      dropdown.id = panelId;

      const grid = document.createElement('div');
      grid.className = 'masthead-dropdown-grid';
      for (const group of tree.children(top)) {
        const col = document.createElement('div');
        col.className = 'masthead-dropdown-col';
        col.appendChild(link(categoryUrl(tree.subtreeIds(group)), group.name, 'masthead-dropdown-heading'));
        const leaves = tree.children(group);
        if (leaves.length > 0) {
          const ul = document.createElement('ul');
          for (const leaf of leaves) {
            const leafLi = document.createElement('li');
            leafLi.appendChild(link(categoryUrl(tree.subtreeIds(leaf)), leaf.name));
            ul.appendChild(leafLi);
          }
          col.appendChild(ul);
        }
        grid.appendChild(col);
      }
      dropdown.appendChild(grid);
      dropdown.appendChild(link(topLink.href, `Shop all ${top.name}`, 'masthead-dropdown-all'));
      li.appendChild(dropdown);

      list.insertBefore(li, browseAll);
    });

    wireDropdowns(list);
  }

  function wireDropdowns(list) {
    const items = Array.from(list.querySelectorAll('.has-dropdown'));
    let closeTimer = null;
    let lastPointer = 'mouse';
    // Set while focus is moved back to a top link programmatically (Escape),
    // so that focus doesn't immediately re-open the dropdown just closed.
    let suppressFocusOpen = false;

    const topLinkOf = (li) => li.querySelector('.masthead-nav-link');
    const dropdownOf = (li) => li.querySelector('.masthead-dropdown');
    const isOpen = (li) => li.classList.contains('open');

    function open(li) {
      clearTimeout(closeTimer);
      items.forEach((other) => other !== li && close(other, true));
      li.classList.add('open');
      topLinkOf(li).setAttribute('aria-expanded', 'true');
    }

    // instant: switching Men -> Women swaps panels without a cross-fade.
    function close(li, instant) {
      if (!isOpen(li)) return;
      const panel = dropdownOf(li);
      if (instant) panel.style.transition = 'none';
      li.classList.remove('open');
      if (instant) {
        panel.offsetWidth; // flush styles so the change lands un-animated
        panel.style.transition = '';
      }
      topLinkOf(li).setAttribute('aria-expanded', 'false');
    }

    const closeAll = () => items.forEach((li) => close(li));

    for (const li of items) {
      const topLink = topLinkOf(li);

      li.addEventListener('mouseenter', () => open(li));
      li.addEventListener('mouseleave', () => {
        clearTimeout(closeTimer);
        closeTimer = setTimeout(() => close(li), 150);
      });

      li.addEventListener('focusin', () => {
        if (suppressFocusOpen) return;
        open(li);
      });
      li.addEventListener('focusout', (e) => {
        if (!li.contains(e.relatedTarget)) close(li);
      });

      li.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && isOpen(li)) {
          e.preventDefault();
          close(li);
          suppressFocusOpen = true;
          topLink.focus();
          suppressFocusOpen = false;
        } else if (e.key === 'ArrowDown' && e.target === topLink) {
          // Re-open after Escape, and jump into the dropdown.
          e.preventDefault();
          open(li);
          const first = dropdownOf(li).querySelector('a');
          if (first) first.focus();
        }
      });

      // Touch has no hover: the first tap on a closed top link opens its
      // dropdown instead of navigating; a second tap follows the link.
      topLink.addEventListener('pointerdown', (e) => {
        lastPointer = e.pointerType;
      });
      topLink.addEventListener('click', (e) => {
        if (lastPointer === 'touch' && !li.dataset.touchOpened) {
          e.preventDefault();
          open(li);
          li.dataset.touchOpened = '1';
        }
      });
      li.addEventListener('mouseleave', () => delete li.dataset.touchOpened);
    }

    document.addEventListener('click', (e) => {
      if (!list.contains(e.target)) {
        closeAll();
        items.forEach((li) => delete li.dataset.touchOpened);
      }
    });
  }

  // --- Off-canvas menu: the same tree as a two-level accordion. ---

  let accordionCount = 0;

  function accordionItem(label, allHref, allText, bodyChildren, level) {
    const li = document.createElement('li');
    li.className = `accordion-item level-${level}`;
    const bodyId = `mobile-nav-acc-${accordionCount++}`;

    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'accordion-toggle';
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', bodyId);
    toggle.textContent = label;
    toggle.insertAdjacentHTML('beforeend', '<i class="fa-solid fa-chevron-down" aria-hidden="true"></i>');

    const body = document.createElement('ul');
    body.className = 'accordion-body';
    body.id = bodyId;
    body.hidden = true;
    const allLi = document.createElement('li');
    allLi.appendChild(link(allHref, allText, 'accordion-all'));
    body.appendChild(allLi);
    bodyChildren.forEach((child) => body.appendChild(child));

    toggle.addEventListener('click', () => {
      const expanded = toggle.getAttribute('aria-expanded') === 'true';
      toggle.setAttribute('aria-expanded', String(!expanded));
      body.hidden = expanded;
    });

    li.appendChild(toggle);
    li.appendChild(body);
    return li;
  }

  function buildMobileNav(tree) {
    const menu = document.getElementById('mobile-nav-menu');
    menu.innerHTML = '';
    for (const top of tree.topLevel) {
      if (tree.children(top).length === 0) {
        const li = document.createElement('li');
        li.appendChild(link(categoryUrl(tree.subtreeIds(top)), top.name));
        menu.appendChild(li);
        continue;
      }
      const groups = tree.children(top).map((group) => {
        const leaves = tree.children(group);
        const groupHref = categoryUrl(tree.subtreeIds(group));
        if (leaves.length === 0) {
          const li = document.createElement('li');
          li.appendChild(link(groupHref, group.name));
          return li;
        }
        const leafItems = leaves.map((leaf) => {
          const li = document.createElement('li');
          li.appendChild(link(categoryUrl(tree.subtreeIds(leaf)), leaf.name));
          return li;
        });
        return accordionItem(group.name, groupHref, `All ${group.name}`, leafItems, 2);
      });
      menu.appendChild(accordionItem(top.name, categoryUrl(tree.subtreeIds(top)), `Shop all ${top.name}`, groups, 1));
    }
  }

  // --- Floating search button + panel ---

  function fillSearchCategories(tree) {
    const select = document.getElementById('search-panel-category');
    if (!select) return;
    // Indent each level under its parent; the value carries the subtree.
    const add = (cat, depth) => {
      const option = new Option(`${'   '.repeat(depth)}${cat.name}`, tree.subtreeIds(cat).join(','));
      select.appendChild(option);
      tree.children(cat).forEach((child) => add(child, depth + 1));
    };
    tree.topLevel.forEach((top) => add(top, 0));
  }

  // Loads one of the shared scripts the search panel's filters need, unless
  // the page already includes it (index.html and browse.html do). Resolves
  // once it has run.
  function loadSharedScript(name, globalName) {
    if (window[globalName]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      let tag = document.querySelector(`script[src$="js/${name}"]`);
      if (!tag) {
        tag = document.createElement('script');
        tag.src = `${root}js/${name}`;
        tag.async = false; // keep shop-card.js ahead of shop-filters.js
        document.head.appendChild(tag);
      }
      tag.addEventListener('load', () => resolve());
      tag.addEventListener('error', () => reject(new Error(`failed to load ${name}`)));
    });
  }

  function loadSharedStyles() {
    if (document.querySelector('link[href$="Styles/shop-filters.css"]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `${root}Styles/shop-filters.css`;
    document.head.appendChild(link);
  }

  const onBrowsePage = () => /\/browse\.html$/.test(window.location.pathname);

  function wireFloatingSearch() {
    document.body.insertAdjacentHTML('beforeend', searchMarkup);
    const btn = document.getElementById('floating-search-btn');
    const panel = document.getElementById('search-panel');
    const form = document.getElementById('search-panel-form');
    const input = document.getElementById('search-panel-input');
    const select = document.getElementById('search-panel-category');
    const filtersHost = document.getElementById('search-panel-filters');
    const clearLink = document.getElementById('search-panel-clear');
    const closeBtn = panel.querySelector('.search-panel-close');
    const desktop = window.matchMedia(DESKTOP_QUERY);

    // Below 1024px the panel also holds the Category / Price Range /
    // Condition filters (at 1024px and wider they're in the page sidebars,
    // and the panel is search only). They're loaded the first time the
    // button is pointed at, focused or opened -- not on every page load,
    // since mounting them fetches listings to find the conditions in use.
    let filters = null;
    let filtersLoading = null;
    function ensureFilters() {
      if (!filtersLoading) {
        loadSharedStyles();
        filtersLoading = Promise.all([loadSharedScript('shop-card.js', 'ShopCard'), loadSharedScript('shop-filters.js', 'ShopFilters')])
          .then(() => {
            filters = window.ShopFilters.mount(filtersHost, { idPrefix: 'search-panel-filters' });
            if (isOpen()) prefill();
          })
          .catch((err) => console.warn('masthead: search panel filters unavailable.', err));
      }
      return filtersLoading;
    }
    btn.addEventListener('pointerenter', ensureFilters, { once: true });
    btn.addEventListener('focus', ensureFilters, { once: true });

    // On browse.html the panel opens with the search and filters already
    // applied there, plus a "Clear all" link.
    function prefill() {
      if (!onBrowsePage()) return;
      const params = new URLSearchParams(window.location.search);
      input.value = params.get('q') || '';
      const applied = filters ? window.ShopFilters.fromParams(params) : null;
      if (applied) filters.setState(applied);
      clearLink.hidden = !params.get('q') && (!applied || window.ShopFilters.isEmpty(applied));
    }

    const isOpen = () => !panel.hidden;

    function openPanel() {
      ensureFilters();
      prefill();
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      btn.classList.add('is-active');
      input.focus();
    }

    function closePanel({ returnFocus = true } = {}) {
      if (!isOpen()) return;
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
      btn.classList.remove('is-active');
      if (returnFocus) btn.focus();
      dodge();
    }

    btn.addEventListener('click', () => (isOpen() ? closePanel() : openPanel()));
    closeBtn.addEventListener('click', () => closePanel());
    panel.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePanel();
      }
    });
    document.addEventListener('click', (e) => {
      if (isOpen() && !panel.contains(e.target) && !btn.contains(e.target)) closePanel({ returnFocus: false });
    });
    // Tabbing out of the panel closes it too (it isn't modal).
    panel.addEventListener('focusout', (e) => {
      if (e.relatedTarget && !panel.contains(e.relatedTarget) && e.relatedTarget !== btn) {
        closePanel({ returnFocus: false });
      }
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const params = new URLSearchParams();
      const q = input.value.trim();
      if (q) params.set('q', q);
      if (desktop.matches || !filters) {
        if (select.value) select.value.split(',').forEach((id) => params.append('category_id', id));
      } else {
        window.ShopFilters.toParams(filters.getState(), params);
      }
      // Keep browse.html's sort order.
      const sort = onBrowsePage() && new URLSearchParams(window.location.search).get('sort');
      if (sort) params.set('sort', sort);
      window.location.href = browseUrl(params);
    });

    // Step aside (fade out) while something clickable scrolls underneath the
    // button: listing.html's Buy / Add to Cart buttons on phones, and the
    // homepage's Buy Now / Sell Now buttons, the Sell panel's headline (it
    // sits near the panel's bottom edge), Popular This Week arrows and photo
    // card labels ("New Arrivals", "Winter"...).
    const obstacles = Array.from(
      document.querySelectorAll(
        '.purchase-panel-actions, .home-split .split-btn, .split-sell .split-title, .popular-week .carousel-btn, .photo-card-label',
      ),
    );
    // No scroll listener: an IntersectionObserver whose root is shrunk (by
    // a negative rootMargin) to the button's box plus a little padding
    // reports which obstacles are under the button, so scrolling costs no
    // JS or layout work. The browser also catches obstacles that move without
    // a scroll (listing.html fills in the product asynchronously). The box
    // comes from offset* values, which ignore the button's hide/show
    // transform; it's rebuilt when the window resizes.
    const blocked = new Set();
    function dodge() {
      if (isOpen()) return;
      btn.classList.toggle('is-dodging', blocked.size > 0);
    }
    if (obstacles.length > 0 && 'IntersectionObserver' in window) {
      let observer = null;
      const observe = () => {
        if (observer) observer.disconnect();
        blocked.clear();
        const pad = 12;
        const vw = document.documentElement.clientWidth;
        const vh = document.documentElement.clientHeight;
        const top = btn.offsetTop - pad;
        const left = btn.offsetLeft - pad;
        const bottom = vh - (btn.offsetTop + btn.offsetHeight + pad);
        const right = vw - (btn.offsetLeft + btn.offsetWidth + pad);
        observer = new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (entry.isIntersecting && entry.boundingClientRect.width > 0) blocked.add(entry.target);
              else blocked.delete(entry.target);
            }
            dodge();
          },
          { rootMargin: `${-top}px ${-right}px ${-bottom}px ${-left}px` },
        );
        obstacles.forEach((el) => observer.observe(el));
      };
      let resizeQueued = false;
      window.addEventListener('resize', () => {
        if (resizeQueued) return;
        resizeQueued = true;
        requestAnimationFrame(() => {
          resizeQueued = false;
          observe();
        });
      });
      observe();
    }

    // Rise above the footer: once the copyright bar is on screen the button
    // lifts (CSS transitions `bottom`) to sit the usual gap above the top of
    // the footer, so it never covers any of it. The lift is measured from the
    // page end, where scrolling stops, so it doesn't depend on scroll position.
    const footer = document.querySelector('.site-footer');
    const bar = footer && footer.querySelector('.hk-footer');
    if (bar && 'IntersectionObserver' in window) {
      let barVisible = false;
      const headerClearance = 80; // sticky header plus a gap
      const lift = () => {
        let bottom = '';
        let hide = false;
        if (barVisible) {
          const base = parseFloat(getComputedStyle(btn).getPropertyValue('--fsb-base')) || 20;
          const footerTop = footer.getBoundingClientRect().top + window.scrollY;
          const fromEnd = document.documentElement.scrollHeight - footerTop + base;
          // A footer taller than the screen can't be cleared (the button would end
          // up over the sticky header), so hide it there instead of pinning it.
          const room = window.innerHeight - btn.offsetHeight - base - headerClearance;
          if (fromEnd <= room) bottom = `${fromEnd}px`;
          else hide = true;
        }
        btn.style.setProperty('--fsb-bottom', bottom);
        btn.classList.toggle('is-footer-hidden', hide && !isOpen());
      };
      new IntersectionObserver((entries) => {
        barVisible = entries[entries.length - 1].isIntersecting;
        lift();
      }).observe(bar);
      window.addEventListener('resize', lift);
    }

    // Homepage: the hero already has a search bar, so the floating button
    // only appears once that bar has scrolled out of view.
    const heroSearch = document.getElementById('hero-search-form');
    if (heroSearch && 'IntersectionObserver' in window) {
      btn.classList.add('is-hidden');
      new IntersectionObserver((entries) => {
        const heroVisible = entries[entries.length - 1].isIntersecting;
        btn.classList.toggle('is-hidden', heroVisible);
        if (heroVisible) closePanel({ returnFocus: false });
      }).observe(heroSearch);
    }
  }

  // Shown when GET /api/categories fails (backend down, or a local dev
  // origin the production CORS allow-list rejects), so the nav keeps its
  // dropdowns. A snapshot of the live rows as [id, name, slug, parent_id].
  // shortcut: snapshot taken 2026-10-28; refresh it when categories change.
  const FALLBACK_CATEGORIES = [
    ['2afba1fe-9efd-4834-b8df-e24052b761d3', 'Accessories', 'women-accessories', '860eb4d2-a873-4ec4-8c40-a05705170e2d'],
    ['f07d7da3-5113-40dc-a418-73bc0ff11e10', 'Accessories', 'men-accessories', 'e32f0f79-47b0-4d94-a8fa-d532f3ac7190'],
    ['bdcb78be-022f-4464-a6bf-02fb7cdef93c', 'Backpacks', 'men-bags-backpacks', 'a537d48b-7e1a-421b-8023-2c8f09903193'],
    ['e151dc39-0148-448e-829b-737b6580ccf6', 'Backpacks', 'women-bags-backpacks', 'a94ece36-dddf-4fc6-87ae-1fb6095cbb6e'],
    ['a537d48b-7e1a-421b-8023-2c8f09903193', 'Bags', 'men-bags', 'e32f0f79-47b0-4d94-a8fa-d532f3ac7190'],
    ['a94ece36-dddf-4fc6-87ae-1fb6095cbb6e', 'Bags', 'women-bags', '860eb4d2-a873-4ec4-8c40-a05705170e2d'],
    ['ef05a100-6cd0-4940-9600-82cc4e716402', 'Belt Bags', 'men-bags-belt-bags', 'a537d48b-7e1a-421b-8023-2c8f09903193'],
    ['a9a99650-726c-49d9-bc3b-8f3aa41582a4', 'Belt Bags', 'women-bags-belt-bags', 'a94ece36-dddf-4fc6-87ae-1fb6095cbb6e'],
    ['0054b8cf-3a75-491f-b4c3-ca3e9e45cd0f', 'Belts', 'men-accessories-belts', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['0a6e6362-33fb-4f9e-8c57-e7fc7de79e3a', 'Belts', 'women-accessories-belts', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['cf9aeda3-2c89-4253-b01e-06f436feae01', 'Blouses & Tops', 'women-clothing-blouses-and-tops', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['b4ca7cdb-d48c-4f95-8c2b-2950a9c6d7be', 'Boots', 'men-shoes-boots', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['fd6cd2f6-b71f-444b-87e8-b7713eee4220', 'Boots', 'women-shoes-boots', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['3b8b2ff8-3659-49fd-84b8-ea6875af7830', 'Clothing', 'women-clothing', '860eb4d2-a873-4ec4-8c40-a05705170e2d'],
    ['9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4', 'Clothing', 'men-clothing', 'e32f0f79-47b0-4d94-a8fa-d532f3ac7190'],
    ['8b40f266-e2b4-4127-90ad-0e71fa7edc97', 'Dress Shoes', 'men-shoes-dress-shoes', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['94109411-6634-4523-a210-4a8d12cf4808', 'Dress Shoes', 'women-shoes-dress-shoes', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['816cc387-d2c8-49a0-836c-af1938796c63', 'Dresses', 'women-clothing-dresses', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['0dc59340-ac3b-49bc-9363-3547fb65b01e', 'Gloves & Scarves', 'men-accessories-gloves-and-scarves', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['cc1eda20-6a90-433e-b391-9089a301427f', 'Gloves & Scarves', 'women-accessories-gloves-and-scarves', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['be7e65ee-46e6-4762-85e8-7251fc62ebe6', 'Hats', 'women-accessories-hats', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['3f30b89b-79dc-4eb9-8178-0772a7f21716', 'Hats', 'men-accessories-hats', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['f2148f15-3b04-40e6-803d-4e995baed56a', 'Hoodies & Jumpers', 'men-clothing-hoodies-and-jumpers', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['2fd6690f-a934-4e1e-a559-bb9b40b9e1d6', 'Hoodies & Jumpers', 'women-clothing-hoodies-and-jumpers', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['8eb33b3a-35ab-4785-bfbe-6b15df65eb1a', 'Jackets & Coats', 'women-clothing-jackets-and-coats', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['b513cec7-683c-47a0-add0-58480361324f', 'Jackets & Coats', 'men-clothing-jackets-and-coats', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['415392db-7d17-4cb1-8daf-7470b1e927a8', 'Jeans & Trousers', 'men-clothing-jeans-and-trousers', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['c5411a24-a26b-407b-a443-60ecf8e361c6', 'Jeans & Trousers', 'women-clothing-jeans-and-trousers', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['b96a71b5-ec44-4765-a29b-e11963713b31', 'Jewellery', 'women-accessories-jewellery', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['3328bc1a-859e-4ad0-bff0-18661e33aec0', 'Jewellery', 'men-accessories-jewellery', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['f1d24c72-bd3f-4350-84d9-1540ca45db04', 'Knitwear', 'women-clothing-knitwear', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['d014412c-bced-4f3e-8194-2cc2bb8ac9fa', 'Knitwear', 'men-clothing-knitwear', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['1668e33c-7bfc-465e-950e-40dcc1f45eeb', 'Loafers', 'women-shoes-loafers', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['6ae9928f-ea68-4256-bc2c-b815bd38601c', 'Loafers', 'men-shoes-loafers', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['e32f0f79-47b0-4d94-a8fa-d532f3ac7190', 'Men', 'men', null],
    ['97c28f9b-96c5-4ab2-b162-8fcc975db59f', 'Other', 'men-clothing-other', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['05068fbc-ee61-4c95-9ed7-731318bf79ca', 'Other', 'men-accessories-other', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['7c3aae42-a8a3-48dc-ae01-6508f66a43f5', 'Other', 'men-bags-other', 'a537d48b-7e1a-421b-8023-2c8f09903193'],
    ['9e5c75fc-4264-495a-aa74-100b1925cd0b', 'Other', 'women-shoes-other', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['520a416a-15f2-4c3b-9415-a58336811789', 'Other', 'women-accessories-other', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['19b7609e-32ea-43de-a7ae-e8b12635ade3', 'Other', 'men-shoes-other', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['f251b69f-0719-4359-9cf8-f22628d62330', 'Other', 'women-clothing-other', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['ff927f6a-a315-484b-9a06-3c6437a55456', 'Other', 'women-bags-other', 'a94ece36-dddf-4fc6-87ae-1fb6095cbb6e'],
    ['7b703c7b-ae98-476f-a9c7-1cc4b92c39c7', 'Sandals & Slippers', 'men-shoes-sandals-and-slippers', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['ea18aeeb-4b1e-457c-bd24-9f1f05c07855', 'Sandals & Slippers', 'women-shoes-sandals-and-slippers', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['45c7f5d5-cb45-4909-892b-559524fb1542', 'Shirts & T-Shirts', 'men-clothing-shirts-and-t-shirts', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['2f64eb08-bd68-4b7f-9a80-5789ef00422a', 'Shirts & T-Shirts', 'women-clothing-shirts-and-t-shirts', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['92ef3f52-fa83-479f-9ebc-fe2357cc9fe8', 'Shoes', 'women-shoes', '860eb4d2-a873-4ec4-8c40-a05705170e2d'],
    ['3849f53d-8a21-4646-8099-de48bb6d9540', 'Shoes', 'men-shoes', 'e32f0f79-47b0-4d94-a8fa-d532f3ac7190'],
    ['070de3f2-53fc-4fc2-a7e5-a1539a7c2ae6', 'Shoulder Bags', 'women-bags-shoulder-bags', 'a94ece36-dddf-4fc6-87ae-1fb6095cbb6e'],
    ['33c0d41e-13ea-42f7-9662-f1fbe546497e', 'Shoulder Bags', 'men-bags-shoulder-bags', 'a537d48b-7e1a-421b-8023-2c8f09903193'],
    ['b33c19c4-409f-43a0-9ed5-8c104b2ce744', 'Skirts', 'women-clothing-skirts', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['dd0b5c9b-d16f-4ecb-b8c5-9522c7245979', 'Sneakers', 'men-shoes-sneakers', '3849f53d-8a21-4646-8099-de48bb6d9540'],
    ['ec8f1122-d546-480c-85b9-abb12d84b854', 'Sneakers', 'women-shoes-sneakers', '92ef3f52-fa83-479f-9ebc-fe2357cc9fe8'],
    ['68096f0b-17c9-4350-8ccd-aefe14702632', 'Sportswear', 'women-clothing-sportswear', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['266d587a-382e-4cfa-9f21-b20ba5c815e7', 'Sportswear', 'men-clothing-sportswear', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['607ff86e-8e7f-4fc4-9448-bc725889aeea', 'Sunglasses', 'women-accessories-sunglasses', '2afba1fe-9efd-4834-b8df-e24052b761d3'],
    ['9eeb7ed6-b6f2-48a6-96d7-b6ffc85feb59', 'Sunglasses', 'men-accessories-sunglasses', 'f07d7da3-5113-40dc-a418-73bc0ff11e10'],
    ['c9df2996-228c-4eba-9419-5d32f2cddea8', 'Tote Bags', 'women-bags-tote-bags', 'a94ece36-dddf-4fc6-87ae-1fb6095cbb6e'],
    ['9d271de9-28e7-49f1-8387-b3cb25d33be0', 'Tote Bags', 'men-bags-tote-bags', 'a537d48b-7e1a-421b-8023-2c8f09903193'],
    ['0ced71d6-03ba-4c0c-9857-efb5a35ed98a', 'Underwear', 'men-clothing-underwear', '9cd6e77e-5a48-47ea-b1c0-02d969ed8ef4'],
    ['57a56c02-2e7b-428f-969b-5fcf0d0b985b', 'Underwear', 'women-clothing-underwear', '3b8b2ff8-3659-49fd-84b8-ea6875af7830'],
    ['860eb4d2-a873-4ec4-8c40-a05705170e2d', 'Women', 'women', null],
  ].map(([id, name, slug, parent_id]) => ({ id, name, slug, parent_id }));

  async function loadCategories() {
    let tree;
    try {
      tree = await fetchCategoryTree();
    } catch (err) {
      console.warn('masthead: failed to load categories; using fallback list.', err);
      // Other scripts still see the failure rather than a partial tree.
      settleCategories.reject(err);
      const fallback = buildCategoryTree(FALLBACK_CATEGORIES);
      buildNav(fallback);
      buildMobileNav(fallback);
      fillSearchCategories(fallback);
      return;
    }
    settleCategories.resolve(tree);
    buildNav(tree);
    buildMobileNav(tree);
    fillSearchCategories(tree);
  }

  function init() {
    wireTheme();
    syncAccountLink();
    refreshCartCount();
    syncSellNow();
    wireMenu();
    if (floatingSearch) wireFloatingSearch();
    loadCategories();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
