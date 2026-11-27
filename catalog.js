'use strict';
/* Shared catalogue + admin auth (used by the store AND the admin dashboard).
   PROTOTYPE ONLY: data lives in localStorage and the login is checked in the browser. */
const Catalog = (() => {
  const KEY = 'tcs_products', AUTH = 'tcs_admin';
  const ADMIN = { user: 'admin', pass: 'TCS@2026' };
  const U = id => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=600&q=70`;

  const SEED = [
    { id: 1, name: 'Classic White T-Shirt', cat: 'men', price: 2490, old: 2990, rating: 4.5, img: U('1521572163474-6864f9cf17ab'), isNew: false, desc: '100% cotton crew-neck tee with a relaxed everyday fit.' },
    { id: 2, name: 'Slim Fit Blue Jeans', cat: 'men', price: 6990, old: 8490, rating: 4, img: U('1542272604-787c3835535d'), isNew: false, desc: 'Stretch denim jeans with a modern slim cut.' },
    { id: 3, name: 'Casual Linen Shirt', cat: 'men', price: 4590, old: null, rating: 4.5, img: U('1596755094514-f87e34085b2c'), isNew: true, desc: 'Breathable linen shirt, perfect for warm days.' },
    { id: 4, name: 'Black Pullover Hoodie', cat: 'men', price: 5990, old: 7490, rating: 5, img: U('1556821840-3a63f95609a7'), isNew: true, desc: 'Soft fleece-lined hoodie with kangaroo pocket.' },
    { id: 5, name: 'Floral Summer Dress', cat: 'women', price: 7490, old: 8990, rating: 4.5, img: U('1572804013309-59a88b7e92f1'), isNew: false, desc: 'Lightweight floral midi dress with a flattering waist.' },
    { id: 6, name: 'Elegant Blazer', cat: 'women', price: 9990, old: null, rating: 4, img: U('1594938298603-c8148c4dae35'), isNew: true, desc: 'Tailored blazer for office and evening wear.' },
    { id: 7, name: 'Women’s Casual Top', cat: 'women', price: 2990, old: 3490, rating: 4, img: U('1485968579580-b6d095142e6e'), isNew: true, desc: 'Comfortable everyday top in soft jersey fabric.' },
    { id: 8, name: 'High-Waist Denim Skirt', cat: 'women', price: 4990, old: 5990, rating: 4.5, img: U('1582142306909-195724d33ffc'), isNew: false, desc: 'Classic denim skirt with a high-waist fit.' },
    { id: 9, name: 'Kids Graphic T-Shirt', cat: 'kids', price: 1790, old: 2190, rating: 4.5, img: U('1519238263530-99bdd11df2ea'), isNew: false, desc: 'Fun printed tee made from soft, skin-friendly cotton.' },
    { id: 10, name: 'Kids Denim Dungarees', cat: 'kids', price: 3990, old: null, rating: 4, img: U('1514090458221-65bb69cf63e6'), isNew: true, desc: 'Durable denim dungarees built for playtime.' },
    { id: 11, name: 'Leather Belt', cat: 'accessories', price: 1990, old: 2490, rating: 4, img: U('1553062407-98eeb64c6a62'), isNew: false, desc: 'Genuine leather belt with a brushed metal buckle.' },
    { id: 12, name: 'Canvas Tote Bag', cat: 'accessories', price: 1490, old: null, rating: 4.5, img: U('1544816155-12df9643f363'), isNew: true, desc: 'Roomy canvas tote for shopping and daily use.' }
  ];

  const seed = () => SEED.map(p => ({
    id: p.id, name: p.name, desc: p.desc, cat: p.cat,
    price: p.old || p.price, discount: p.old ? p.price : 0,
    sizes: p.cat === 'accessories' ? [] : p.cat === 'kids' ? ['S', 'M', 'L'] : ['S', 'M', 'L', 'XL'],
    colors: ['Black', 'White'], qty: 25, images: [p.img], main: 0,
    rating: p.rating, isNew: p.isNew, created: Date.now() - (13 - p.id) * 864e5
  }));

  function save(list) {
    try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch { return false; }
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY));
      if (Array.isArray(raw)) return raw;
    } catch { /* fall through to seed data */ }
    const list = seed();
    save(list);
    return list;
  }
  // Convert an admin product into the shape the storefront renders
  const toShop = p => ({
    id: p.id, name: p.name, cat: p.cat, desc: p.desc || '', rating: p.rating || 4, isNew: !!p.isNew,
    price: p.discount > 0 ? p.discount : p.price, old: p.discount > 0 ? p.price : null,
    img: p.images[p.main] || p.images[0] || '', images: p.images, qty: p.qty, sizes: p.sizes, colors: p.colors
  });
  const nextId = list => list.reduce((m, p) => Math.max(m, p.id), 0) + 1;

  const isAdmin = () => sessionStorage.getItem(AUTH) === '1';
  function login(u, p) {
    if (u === ADMIN.user && p === ADMIN.pass) { sessionStorage.setItem(AUTH, '1'); return true; }
    return false;
  }
  const logout = () => sessionStorage.removeItem(AUTH);

  return { KEY, load, save, toShop, nextId, isAdmin, login, logout };
})();
