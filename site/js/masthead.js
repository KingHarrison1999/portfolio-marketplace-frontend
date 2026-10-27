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

  script.insertAdjacentHTML('beforebegin', markup);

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

  // GET /api/categories as a tree: top-level categories in API order, and
  // each category's children in display order. Rejects if the request fails
  // or is empty.
  async function fetchCategoryTree() {
    if (!window.MarketplaceAuth) throw new Error('js/auth.js not loaded');
    const res = await window.MarketplaceAuth.fetchWithAuth('/api/categories');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const categories = (await res.json()).categories || [];
    if (categories.length === 0) throw new Error('no categories');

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
      dropdown.hidden = true;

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
      items.forEach((other) => other !== li && close(other));
      li.classList.add('open');
      dropdownOf(li).hidden = false;
      topLinkOf(li).setAttribute('aria-expanded', 'true');
    }

    function close(li) {
      if (!isOpen(li)) return;
      li.classList.remove('open');
      dropdownOf(li).hidden = true;
      topLinkOf(li).setAttribute('aria-expanded', 'false');
    }

    const closeAll = () => items.forEach(close);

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
    // button: the footer's "READY TO START?" heading and newsletter form on
    // every page, listing.html's Buy / Add to Cart buttons on phones, and the
    // homepage's Buy Now / Sell Now buttons, Popular This Week arrows and
    // photo card labels ("New Arrivals", "Winter"...).
    const obstacles = Array.from(
      document.querySelectorAll(
        '.footer-cta-band .cta-text, .newsletter, .purchase-panel-actions, .home-split .split-btn, .popular-week .carousel-btn, .photo-card-label',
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
  // origin the production CORS allow-list rejects), so the nav never
  // collapses to just "Browse All". Ids are the live top-level rows.
  // shortcut: top level only, no dropdowns; update if top-level categories change.
  const FALLBACK_TREE = {
    topLevel: [
      { id: 'e32f0f79-47b0-4d94-a8fa-d532f3ac7190', name: 'Men', slug: 'men', parent_id: null },
      { id: '860eb4d2-a873-4ec4-8c40-a05705170e2d', name: 'Women', slug: 'women', parent_id: null },
    ],
    children: () => [],
    subtreeIds: (cat) => [cat.id],
  };

  async function loadCategories() {
    let tree;
    try {
      tree = await fetchCategoryTree();
    } catch (err) {
      console.warn('masthead: failed to load categories; using fallback list.', err);
      // Other scripts still see the failure rather than a partial tree.
      settleCategories.reject(err);
      buildNav(FALLBACK_TREE);
      buildMobileNav(FALLBACK_TREE);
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
