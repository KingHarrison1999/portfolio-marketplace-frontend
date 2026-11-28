// The one product card used by the homepage (Recently Added, Popular This
// Week), browse.html and listing.html's Similar Items. Styles:
// Styles/shop.css (.shop-grid), home.css for the homepage carousels, and
// sass/Components/_product-card.scss.
//
// Whole-card link: the title is the card's one real <a>, and CSS stretches
// its ::after over the entire card (photo, title, price, button), so
// middle-click, keyboard focus and screen readers all see a single link.
// "Shop Now" is a styled <span> inside that clickable area, not a second link.
//
// Quick add: a round "Add to cart" button on the photo's top-right corner
// (buy-now listings -- every listing today; there are no auction listings).
// It sits above the stretched link (z-index 2), so clicking it adds one to
// the cart (POST /api/cart/items, same as listing.html's Add to Cart),
// updates the header's cart count and shows a toast, without opening the
// product page. Signed out, the toast points at log in instead.
(function () {
  // Labels for listings.condition. The browse filters list these same labels.
  const CONDITION_LABELS = { new: 'New', like_new: 'Like New', used: 'Used', for_parts: 'For Parts' };

  const conditionLabel = (condition) => CONDITION_LABELS[condition] || condition;

  // Listing photos the site hosts ("/Images/<name>.jpg") have a small WebP
  // copy for cards in Images/thumbs/ (up to 480px wide -- the card's photo
  // at 2x). Anything else (a seller's upload) is used as is.
  function thumbnailUrl(url) {
    const m = /^(.*\/Images\/)([^/]+)\.(?:jpe?g|png|webp)$/i.exec(url || '');
    return m ? `${m[1]}thumbs/${m[2]}.webp` : url;
  }

  // Blur-up (.img-blur / .img-sharpen, Styles/design.css): blurred until the
  // photo loads, then it sharpens. Already-cached photos (complete) just
  // appear; a failed one loses the blur and keeps its box and alt text.
  function fadeIn(img) {
    if (img.complete && img.naturalWidth) return img;
    img.classList.add('img-blur');
    img.addEventListener('load', () => img.classList.replace('img-blur', 'img-sharpen'), { once: true });
    img.addEventListener('error', () => img.classList.remove('img-blur'), { once: true });
    return img;
  }

  function build({ href, title, metaText, imageUrl, listingId, eager }) {
    const article = document.createElement('article');
    article.className = 'product';

    // The photo and the quick-add button share a box, so the button sits on
    // the photo's corner whatever the card's padding.
    const media = document.createElement('div');
    media.className = 'product-media';
    article.appendChild(media);

    if (imageUrl) {
      const img = document.createElement('img');
      const thumb = thumbnailUrl(imageUrl);
      // No thumbnail after all (e.g. a newly added photo): the original.
      if (thumb !== imageUrl) img.addEventListener('error', () => (img.src = imageUrl), { once: true });
      img.src = thumb;
      img.alt = title;
      // The card's 4:3 photo box, so the browser reserves the space.
      img.width = 480;
      img.height = 360;
      // Cards sit in carousels and long grids, mostly off-screen; the first
      // few (render's eager option) are in view and load straight away.
      img.loading = eager ? 'eager' : 'lazy';
      img.decoding = 'async';
      // eager: 'high' marks the likely LCP photos: top priority, and no blur-up so they paint at once.
      if (eager === 'high') img.fetchPriority = 'high';
      else fadeIn(img);
      media.appendChild(img);
    } else {
      const imagePlaceholder = document.createElement('div');
      imagePlaceholder.className = 'product-image-placeholder';
      imagePlaceholder.innerHTML = '<i class="fa-solid fa-image"></i>';
      media.appendChild(imagePlaceholder);
    }

    if (listingId) media.appendChild(quickAddButton(listingId, title));

    const h3 = document.createElement('h3');
    const link = document.createElement('a');
    link.href = href;
    link.className = 'card-link';
    link.textContent = title;
    h3.appendChild(link);
    article.appendChild(h3);

    const meta = document.createElement('p');
    meta.className = 'meta';
    meta.textContent = metaText;
    article.appendChild(meta);

    const shopNow = document.createElement('span');
    shopNow.className = 'btn';
    shopNow.setAttribute('aria-hidden', 'true');
    shopNow.textContent = 'Shop Now';
    article.appendChild(shopNow);

    return article;
  }

  function quickAddButton(listingId, title) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quick-add';
    button.setAttribute('aria-label', 'Add to cart');
    button.title = 'Add to cart';
    button.innerHTML = '<i class="fa-solid fa-bag-shopping" aria-hidden="true"></i>';
    button.addEventListener('click', (event) => {
      // Never the product page: the button isn't inside the link, but stop
      // anything else on the card reacting too.
      event.preventDefault();
      event.stopPropagation();
      addToCart(listingId, title, button);
    });
    return button;
  }

  async function addToCart(listingId, title, button) {
    if (button.disabled) return;
    const toast = (message, options) => window.MarketplaceToast && window.MarketplaceToast.show(message, options);
    const root = (window.MarketplaceCart && window.MarketplaceCart.root) || '';

    button.disabled = true;
    button.classList.add('is-busy');
    try {
      const session = window.MarketplaceAuth && (await window.MarketplaceAuth.getSession());
      if (!session) {
        toast('Log in to add items to your cart.', { type: 'error', link: { text: 'Log in', href: `${root}login.html` } });
        return;
      }

      const res = await window.MarketplaceAuth.fetchWithAuth('/api/cart/items', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listing_id: listingId, quantity: 1 }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast(body.error || "Couldn't add that to your cart.", { type: 'error' });
        return;
      }

      toast(`Added ${title} to your cart.`, { link: { text: 'View cart', href: `${root}cart.html` } });
      if (window.MarketplaceCart) window.MarketplaceCart.refreshCount();
      button.classList.add('is-added');
      button.innerHTML = '<i class="fa-solid fa-check" aria-hidden="true"></i>';
      setTimeout(() => {
        button.classList.remove('is-added');
        button.innerHTML = '<i class="fa-solid fa-bag-shopping" aria-hidden="true"></i>';
      }, 1500);
    } catch (err) {
      console.warn('shop-card: add to cart failed.', err);
      toast("Couldn't add that to your cart.", { type: 'error' });
    } finally {
      button.disabled = false;
      button.classList.remove('is-busy');
    }
  }

  const price = (value) => `£${Number(value).toFixed(2)}`;

  // A card for one GET /api/listings row. showCondition: false leaves the
  // condition out of the price line (Recently Added).
  function render(listing, { root = '', showCondition = true, eager = false } = {}) {
    const conditionPart = showCondition && listing.condition ? `${conditionLabel(listing.condition)} • ` : '';
    return build({
      href: `${root}listing.html?id=${encodeURIComponent(listing.id)}`,
      title: listing.title,
      metaText: `${conditionPart}${price(listing.price)}`,
      imageUrl: listing.primary_image_url,
      eager,
      // Buy-now listings only, and only while in stock. There's no auction
      // listing type yet; if one arrives as listing_type 'auction', those
      // cards get no quick-add button.
      listingId: listing.listing_type === 'auction' || listing.stock === 0 ? null : listing.id,
    });
  }

  // Placeholder cards while a grid loads: grey blocks for the photo, title,
  // price and button, plus a "Loading..." label for screen readers. Styled
  // by .product-skeleton (Styles/shop.css; home.css for the homepage).
  function skeletons(count = 8) {
    const fragment = document.createDocumentFragment();
    const label = document.createElement('p');
    label.className = 'skeleton-label';
    label.textContent = 'Loading listings…';
    fragment.appendChild(label);
    for (let i = 0; i < count; i++) {
      const article = document.createElement('div');
      article.className = 'product product-skeleton';
      article.setAttribute('aria-hidden', 'true');
      article.innerHTML = '<span class="sk sk-img"></span><span class="sk sk-line"></span><span class="sk sk-line sk-short"></span><span class="sk sk-btn"></span>';
      fragment.appendChild(article);
    }
    return fragment;
  }

  window.ShopCard = { fadeIn, render, skeletons, conditionLabel, thumbnailUrl, CONDITION_LABELS };
})();
