// Wires the homepage's "Top Sellers", "Recently Added" and "Popular This
// Week" to the real backend (GET /api/listings?sort=newest, GET
// /api/listings/popular-this-week), the "Shop by Category" cards to the
// category tree, plus the hero search box (real navigation to
// browse.html?q=..., not a data fetch of its own). The header and its menu
// are js/masthead.js. The Buy / Sell, Shop by Price and Shop by Season
// sections are plain links in index.html. "Your Recently Viewed Items" is
// this browser's own view history (js/recently-viewed.js).
//
// NOT wired, and flagged rather than faked: "Reputable Sellers" (the
// fabricated "1,500+ verified sales" / "4.9/5 average rating" stats have no
// real backing data -- no reviews or sales-ranking concept exists in the
// schema).
//
// "Top Sellers" below is DIFFERENT from "Reputable Sellers" -- it doesn't
// claim any rating or sales count, just a seller name, so it's wired to a
// real (if simple) signal: sellers with the most active listings right now.

// Cards come from js/shop-card.js (window.ShopCard), shared with browse.html.

// The newest active listings, fetched once and shared: Recently Added shows
// the first 8, Top Sellers counts sellers across all of them, and Recently
// Viewed looks its listings up in them. One request instead of six. Rejects
// on failure (each section handles that as before).
let newestListingsPromise = null;
function getNewestListings() {
  if (!newestListingsPromise) {
    newestListingsPromise = window.MarketplaceAuth.fetchWithAuth('/api/listings?sort=newest&limit=50').then(async (res) => {
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()).listings || [];
    });
  }
  return newestListingsPromise;
}

async function loadRecentlyAdded() {
  const track = document.getElementById('recently-added-track');
  if (!track) return;

  // A cold or unreachable backend makes fetch() reject outright rather than
  // return a non-2xx response. Hide the whole section in that case instead
  // of leaving it stuck on "Loading...".
  const recentSection = track.closest('.recently-added');
  let listings;
  try {
    listings = (await getNewestListings()).slice(0, 8);
  } catch (err) {
    console.warn('index: failed to load recently added listings.', err);
    if (recentSection) recentSection.hidden = true;
    return;
  }

  if (listings.length === 0) {
    track.innerHTML = '<p class="carousel-loading">No listings yet.</p>';
    return;
  }

  track.innerHTML = '';
  listings.forEach((listing, i) => {
    track.appendChild(window.ShopCard.render(listing, { showCondition: false, eager: i < 4 }));
  });
}

// "Popular This Week": 8 listings ranked by units sold in the last 7 days,
// topped up with a selection that changes weekly -- the ranking is done
// server-side (GET /api/listings/popular-this-week). Same failure handling
// as Recently Added: a cold or failing backend hides the section.
async function loadPopularThisWeek() {
  const section = document.getElementById('popular-week-section');
  const track = document.getElementById('popular-week-track');
  if (!section || !track) return;

  let listings;
  try {
    const res = await window.MarketplaceAuth.fetchWithAuth('/api/listings/popular-this-week');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    listings = (await res.json()).listings || [];
  } catch (err) {
    console.warn('index: failed to load popular listings.', err);
    section.hidden = true;
    return;
  }

  if (listings.length === 0) {
    track.innerHTML = '<p class="carousel-loading">No listings yet.</p>';
    return;
  }

  track.innerHTML = '';
  listings.forEach((listing, i) => {
    track.appendChild(window.ShopCard.render(listing, { showCondition: false, eager: i < 4 }));
  });
}

// Arrows for a product carousel: scroll by one card (card width + the
// track's gap). Same behaviour as Recently Added's arrows in index.html.
function wireCarouselArrows(section) {
  const track = section.querySelector('.carousel-track');
  const prev = section.querySelector('.carousel-prev');
  const next = section.querySelector('.carousel-next');
  if (!track || !prev || !next) return;
  const step = () => {
    const card = track.querySelector('.product');
    return card ? card.offsetWidth + parseFloat(getComputedStyle(track).columnGap || 0) : track.clientWidth;
  };
  prev.addEventListener('click', () => track.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => track.scrollBy({ left: step(), behavior: 'smooth' }));
}

// "Shop by Category": a card's data-category-slugs names one or more
// categories; the link gets every id in each one's subtree (listings sit in
// leaf categories and the API matches category_id exactly), the same shape
// as the masthead's category links. Until the tree loads, or if it fails,
// the cards keep their plain browse.html href.
async function wireCategoryCards() {
  const cards = document.querySelectorAll('.shop-by-category [data-category-slugs]');
  if (cards.length === 0 || !window.MarketplaceCategories) return;

  let tree;
  try {
    tree = await window.MarketplaceCategories;
  } catch (err) {
    console.warn('index: categories unavailable for Shop by Category.', err);
    return;
  }

  const bySlug = new Map([...tree.byId.values()].map((cat) => [cat.slug, cat]));
  for (const card of cards) {
    const params = new URLSearchParams();
    for (const slug of card.dataset.categorySlugs.split(' ')) {
      const cat = bySlug.get(slug);
      if (!cat) continue;
      for (const id of tree.subtreeIds(cat)) params.append('category_id', id);
    }
    if (params.toString()) card.href = `browse.html?${params.toString()}`;
  }
}

// "Top Sellers" pill row -- previously 8 hardcoded fake business names,
// separate from and stale relative to the real listings. Uses the public GET /api/listings
// (each listing row carries its own seller_id), tallies which sellers currently have
// the most active listings, then looks up just those sellers' real names
// via the public profiles_public view (id, display_name only -- the same
// view and pattern js/listing.js already uses for a listing's seller
// name). No city/location field exists on profiles, so unlike the old
// markup this doesn't show one rather than inventing it.
async function loadTopSellers() {
  const section = document.getElementById('top-sellers-section');
  const track = document.getElementById('top-sellers-track');
  if (!section || !track) return;

  // Same reasoning as loadRecentlyAdded(): any failure -- a rejected fetch,
  // a non-2xx response, or the profiles_public lookup below -- hides the
  // section rather than leaving "Loading..." on screen.
  try {
    await renderTopSellers(track);
  } catch (err) {
    console.warn('index: failed to load top sellers.', err);
    section.hidden = true;
    return;
  }
  wireTopSellersCarousel(section, track);
}

// Top Sellers moves by itself: a slow continuous scroll that loops with no
// visible jump (the sellers are cloned once, and the scroll wraps by exactly
// one set's width). It holds while a mouse is over it or focus is inside, and
// resumes when the mouse leaves; clicking a seller never stops it. The arrows
// nudge it by one seller, then it carries on. No auto-scroll at all with prefers-reduced-motion. It also pauses while
// the section is off-screen or the tab is hidden: a frame loop that never
// rests keeps the page from going idle and costs every scroll frame work.
const TOP_SELLERS_SPEED = 28; // px per second

function wireTopSellersCarousel(section, track) {
  const shell = section.querySelector('.carousel-shell');
  const buttons = section.querySelectorAll('[data-carousel-btn="top-sellers"]');
  const originals = Array.from(track.children);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let running = false;
  let held = false; // mouse over it, focus inside it, or just nudged by an arrow
  let holdTimer = 0;
  let onScreen = false;
  let frame = 0;
  let pos = 0;
  let lastTime = 0;
  let clones = [];
  let width = 0;

  // Width of one full set of sellers, gap included: where the clones start.
  // Measured once per start/resize rather than every frame (offsetLeft
  // forces layout).
  const loopWidth = () => (clones.length ? clones[0].offsetLeft - originals[0].offsetLeft : 0);

  function tick(time) {
    frame = 0;
    if (!running) return;
    const dt = lastTime ? Math.min(time - lastTime, 100) : 0;
    lastTime = time;
    // Someone scrolled it by other means (trackpad, wheel): carry on from there.
    if (Math.abs(track.scrollLeft - pos) > 2) pos = track.scrollLeft;
    pos += (TOP_SELLERS_SPEED * dt) / 1000;
    if (width > 0 && pos >= width) pos -= width;
    track.scrollLeft = pos;
    resume();
  }

  // Runs the frame loop only while it's started, on screen and visible.
  function resume() {
    if (frame || !running || held || !onScreen || document.hidden) return;
    frame = requestAnimationFrame(tick);
  }

  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  }

  function start() {
    // Nothing to scroll if every seller already fits.
    if (track.scrollWidth <= track.clientWidth + 1) return;
    clones = originals.map((slide) => {
      const clone = slide.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.classList.add('is-clone');
      return clone;
    });
    clones.forEach((clone) => track.appendChild(clone));
    track.classList.add('is-auto-scrolling');
    width = loopWidth();
    pos = track.scrollLeft;
    running = true;
    resume();
  }

  // Slide offsets within the track, for one-step arrow moves.
  const slideLefts = () => originals.map((slide) => slide.offsetLeft - originals[0].offsetLeft);

  function step(direction) {
    const max = track.scrollWidth - track.clientWidth;
    const current = track.scrollLeft;
    const lefts = slideLefts().map((left) => Math.min(left, max));
    let target;
    if (direction > 0) {
      target = current >= max - 1 ? 0 : lefts.find((left) => left > current + 1);
      if (target === undefined) target = max;
    } else {
      target = current <= 1 ? max : [...lefts].reverse().find((left) => left < current - 1);
      if (target === undefined) target = 0;
    }
    track.scrollTo({ left: target, behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  function hold(value) {
    held = value;
    if (held) pause();
    else resume();
  }

  // Touch has no mouse-leave, so only a real mouse holds it.
  shell.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && hold(true));
  shell.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && hold(false));
  shell.addEventListener('focusin', () => hold(true));
  shell.addEventListener('focusout', () => hold(false));

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.dir === 'next' ? 1 : -1;
      if (!running) return step(dir);
      // Auto-scrolling: nudge one seller, let the smooth scroll land, then carry on.
      const slideStep = originals[0].offsetWidth + (originals[1] ? originals[1].offsetLeft - originals[0].offsetLeft - originals[0].offsetWidth : 0);
      if (dir < 0 && track.scrollLeft < slideStep) track.scrollLeft += width; // wrap backwards
      track.scrollBy({ left: dir * slideStep, behavior: 'smooth' });
      clearTimeout(holdTimer);
      hold(true);
      holdTimer = setTimeout(() => hold(false), 700);
    });
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      if (onScreen) resume();
      else pause();
    }).observe(section);
  } else {
    onScreen = true;
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? pause() : resume()));
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      if (running) width = loopWidth();
    }).observe(track);
  }

  if (!reduceMotion) start();
}

async function renderTopSellers(track) {
  const listings = await getNewestListings();

  const countBySeller = new Map();
  for (const listing of listings) {
    countBySeller.set(listing.seller_id, (countBySeller.get(listing.seller_id) || 0) + 1);
  }

  // Up to 20, so every seller with an active listing shows (there are 10).
  const topSellerIds = [...countBySeller.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([sellerId]) => sellerId);

  if (topSellerIds.length === 0) throw new Error('no active listings');

  const { data: profiles, error } = await window.MarketplaceAuth.supabaseClient
    .from('profiles_public')
    .select('id, display_name')
    .in('id', topSellerIds);

  if (error) throw error;
  if (!profiles || profiles.length === 0) throw new Error('no seller profiles found');

  const nameById = new Map(profiles.map((p) => [p.id, p.display_name]));

  track.innerHTML = '';
  for (const sellerId of topSellerIds) {
    const name = nameById.get(sellerId);
    if (!name) continue; // profiles_public had no row for this id -- skip rather than show a blank pill
    const slide = document.createElement('div');
    slide.className = 'slide';
    slide.textContent = name;
    track.appendChild(slide);
  }
}

// The hero search box sends the visitor to the real browse page's search
// (browse.html?q=... -- see js/browse.js reading the same param).
function wireSearchForms() {
  const form = document.getElementById('hero-search-form');
  const input = document.getElementById('hero-search-input');
  if (!form || !input) return;

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const q = input.value.trim();
    window.location.href = q ? `browse.html?q=${encodeURIComponent(q)}` : 'browse.html';
  });
}

// "Your Recently Viewed Items": the listings this browser last opened
// (js/recently-viewed.js), oldest on the left. Cards are drawn at once from
// the saved snapshot, then refreshed with the current title, price and photo
// -- from the shared newest-listings feed, or the listing's own GET
// /api/listings/:id. A listing that's gone (404: sold, withdrawn) is dropped
// from the history; any other failure keeps the snapshot. No items, no
// section.
function renderRecentlyViewedCard(item) {
  const card = document.createElement('a');
  card.className = 'rv';
  card.href = item.url || `listing.html?id=${encodeURIComponent(item.id)}`;

  const img = document.createElement('img');
  img.className = 'rv-img';
  img.alt = '';
  img.loading = 'lazy';
  img.decoding = 'async';
  window.ShopCard.fadeIn(img);

  const overlay = document.createElement('span');
  overlay.className = 'ov';
  const title = document.createElement('span');
  const price = document.createElement('span');
  overlay.append(title, price);
  card.append(img, overlay);

  card.update = (data) => {
    title.textContent = data.title || '';
    price.textContent = data.price != null ? `£${Number(data.price).toFixed(2)}` : '';
    card.setAttribute('aria-label', [title.textContent, price.textContent].filter(Boolean).join(', '));
    const url = data.image || data.primary_image_url || (data.images && data.images[0] && data.images[0].url);
    if (!url) {
      img.removeAttribute('src');
      return;
    }
    const thumb = window.ShopCard.thumbnailUrl(url);
    if (img.src === new URL(thumb, document.baseURI).href) return; // unchanged
    if (thumb !== url) img.addEventListener('error', () => (img.src = url), { once: true });
    img.src = thumb;
  };
  card.update(item);
  return card;
}

async function loadRecentlyViewed() {
  const section = document.getElementById('recently-viewed-section');
  const grid = document.getElementById('recently-viewed-grid');
  if (!section || !grid || !window.RecentlyViewed) return;

  const items = window.RecentlyViewed.list();
  if (items.length === 0) return; // section stays hidden

  const cards = items.map((item) => {
    const card = renderRecentlyViewedCard(item);
    grid.appendChild(card);
    return card;
  });
  section.hidden = false;

  let newest = [];
  try {
    newest = await getNewestListings();
  } catch (err) {
    // Fall through to one request per item.
  }
  const byId = new Map(newest.map((listing) => [listing.id, listing]));

  await Promise.all(
    items.map(async (item, i) => {
      try {
        let listing = byId.get(item.id);
        if (!listing) {
          const res = await window.MarketplaceAuth.fetchWithAuth(`/api/listings/${encodeURIComponent(item.id)}`);
          if (res.status === 404) {
            window.RecentlyViewed.remove(item.id);
            cards[i].remove();
            return;
          }
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          listing = (await res.json()).listing;
        }
        cards[i].update(listing);
      } catch (err) {
        console.warn('index: failed to refresh a recently viewed item.', err);
      }
    })
  );
  if (!grid.children.length) section.hidden = true;
}

// One display ad: artwork, a "Sponsored" label, advertiser, headline, a
// one-line description and a call-to-action button -- the same markup as the
// house ad in index.html. ad_spaces rows only carry business_name, image_url
// and click_through_url today, so headline/description/cta_label are used
// when present and otherwise fall back to the business name, the
// destination's domain and "Learn more". With no image_url the ad keeps a
// plain patterned background (.display-ad without .display-ad-img).
// An ad's link only if it's an absolute http(s) URL -- never javascript: or
// data:, which would run in this page when clicked. Null otherwise.
function safeDisplayAdUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null;
  } catch {
    return null;
  }
}

function renderDisplayAd(adSpace) {
  const a = document.createElement('a');
  a.className = 'display-ad';
  const clickUrl = safeDisplayAdUrl(adSpace.click_through_url);
  a.href = clickUrl || '#';
  if (clickUrl) {
    a.target = '_blank';
    a.rel = 'noreferrer noopener sponsored';
  }

  if (adSpace.image_url) {
    const img = document.createElement('img');
    img.className = 'display-ad-img';
    img.src = adSpace.image_url;
    img.alt = '';
    img.loading = 'lazy';
    img.decoding = 'async';
    a.appendChild(img);
  }

  let domain = '';
  try {
    domain = clickUrl ? new URL(clickUrl).hostname.replace(/^www\./, '') : '';
  } catch {
    // Not a full URL -- no domain line.
  }

  const span = (className, text) => {
    const el = document.createElement('span');
    el.className = className;
    el.textContent = text;
    return el;
  };

  a.appendChild(span('display-ad-label', 'Sponsored'));
  const body = span('display-ad-body', '');
  const headline = adSpace.headline || adSpace.business_name || 'Featured partner';
  if (adSpace.business_name && headline !== adSpace.business_name) {
    body.appendChild(span('display-ad-brand', adSpace.business_name));
  }
  body.appendChild(span('display-ad-headline', headline));
  const description = adSpace.description || domain;
  if (description) body.appendChild(span('display-ad-desc', description));
  body.appendChild(span('display-ad-cta', adSpace.cta_label || 'Learn more'));
  a.appendChild(body);
  return a;
}

// Fills an ad slot from GET /api/ad-spaces?placement=X. keepOnEmpty: the
// slot already holds a house ad, which stays when there's nothing to show
// (otherwise the slot stays hidden).
async function loadAdSlot(containerId, placement, { max = Infinity, keepOnEmpty = false } = {}) {
  const container = document.getElementById(containerId);
  if (!container) return;

  // Same as above: any failure leaves the slot as it was.
  let body;
  try {
    const res = await window.MarketplaceAuth.fetchWithAuth(`/api/ad-spaces?placement=${encodeURIComponent(placement)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    body = await res.json();
  } catch (err) {
    console.warn(`index: failed to load ${placement} ads.`, err);
    if (!keepOnEmpty) container.hidden = true;
    return;
  }

  const adSpaces = (body.ad_spaces || []).slice(0, max);

  if (adSpaces.length === 0) {
    if (!keepOnEmpty) container.hidden = true;
    return;
  }

  container.replaceChildren(...adSpaces.map(renderDisplayAd));
  container.hidden = false;
}

document.addEventListener('DOMContentLoaded', () => {
  loadRecentlyViewed();
  loadTopSellers();
  loadRecentlyAdded();
  loadPopularThisWeek();
  const popular = document.getElementById('popular-week-section');
  if (popular) wireCarouselArrows(popular);
  wireCategoryCards();
  loadAdSlot('homepage-hero-ads', 'homepage-hero');
  loadAdSlot('homepage-features-ad', 'homepage-features', { max: 1, keepOnEmpty: true });
  wireSearchForms();
});
