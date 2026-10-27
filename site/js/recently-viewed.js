// "Your Recently Viewed Items": the last 4 listings this browser opened,
// kept in localStorage, oldest first. js/listing.js adds one each time a
// listing page loads; js/index.js shows them. Storage can be blocked or full
// (private mode, cookies off), so every read and write is guarded: it then
// simply remembers nothing.

(function () {
  const KEY = 'recentlyViewed';
  const MAX = 4;

  function list() {
    try {
      const items = JSON.parse(localStorage.getItem(KEY));
      return Array.isArray(items) ? items.filter((item) => item && item.id) : [];
    } catch {
      return [];
    }
  }

  function save(items) {
    try {
      localStorage.setItem(KEY, JSON.stringify(items));
    } catch {
      // Storage blocked or full: nothing to do.
    }
  }

  // Viewing an item again moves it to the newest (last) position; the oldest
  // drops off past MAX.
  function add(listing) {
    const item = {
      id: listing.id,
      title: listing.title,
      image: (listing.images && listing.images[0] && listing.images[0].url) || listing.primary_image_url || null,
      price: listing.price,
      url: `listing.html?id=${encodeURIComponent(listing.id)}`,
    };
    save([...list().filter((old) => old.id !== item.id), item].slice(-MAX));
  }

  function remove(id) {
    save(list().filter((item) => item.id !== id));
  }

  window.RecentlyViewed = { list, add, remove };
})();
