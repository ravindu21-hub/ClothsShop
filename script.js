'use strict';

/* ---------- Data ---------- */
let PRODUCTS = [];
const loadCatalog = () => { PRODUCTS = Catalog.load().map(Catalog.toShop); };
loadCatalog();
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DELIVERY = 350;
const FALLBACK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="500"><rect width="100%" height="100%" fill="#eee"/><text x="50%" y="50%" fill="#999" font-family="sans-serif" font-size="22" text-anchor="middle">TCS Cloths</text></svg>');

/* ---------- Helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const money = n => 'Rs. ' + n.toLocaleString('en-LK');
const find = id => PRODUCTS.find(p => p.id === id);
const stars = r => '★'.repeat(Math.floor(r)) + (r % 1 ? '½' : '') + '☆'.repeat(5 - Math.ceil(r));
const discount = p => p.old ? Math.round((1 - p.price / p.old) * 100) : 0;

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage unavailable */ } }
};

let cart = store.get('tcs_cart');      // [{id, qty}]
let wishlist = store.get('tcs_wish');  // [id]
const state = { cat: 'all', sort: 'default', q: '' };

/* ---------- Rendering products ---------- */
function cardHTML(p, i) {
  const d = discount(p);
  const liked = wishlist.includes(p.id);
  return `<article class="card" style="animation-delay:${i * 50}ms">
    <div class="card-img">
      <img src="${p.img}" alt="${esc(p.name)}" loading="lazy">
      ${p.qty <= 0 ? '<span class="tag">Sold Out</span>' : d ? `<span class="tag">-${d}%</span>` : p.isNew ? '<span class="tag">New</span>' : ''}
      <button class="wish ${liked ? 'on' : ''}" data-wish="${p.id}" aria-label="Toggle wishlist">${liked ? '♥' : '♡'}</button>
      <button class="quick" data-quick="${p.id}">Quick View</button>
    </div>
    <div class="card-body">
      <h3>${esc(p.name)}</h3>
      <div class="stars" title="${p.rating} / 5">${stars(p.rating)}</div>
      <div class="price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s><em>${d}% off</em>` : ''}</div>
      ${p.qty > 0 ? `<button class="btn btn-dark" data-add="${p.id}">Add to Cart</button>` : '<button class="btn btn-dark" disabled>Out of Stock</button>'}
    </div>
  </article>`;
}

function renderProducts() {
  let list = PRODUCTS.filter(p => {
    const catOk = state.cat === 'all' || (state.cat === 'wishlist' ? wishlist.includes(p.id) : p.cat === state.cat);
    const q = state.q.trim().toLowerCase();
    return catOk && (!q || p.name.toLowerCase().includes(q) || p.cat.includes(q));
  });
  if (state.sort === 'low') list.sort((a, b) => a.price - b.price);
  if (state.sort === 'high') list.sort((a, b) => b.price - a.price);
  $('#productGrid').innerHTML = list.length ? list.map(cardHTML).join('') : '<p class="empty">No products found.</p>';
  $('#newGrid').innerHTML = PRODUCTS.filter(p => p.isNew).slice(0, 4).map(cardHTML).join('');
  $$('.chip').forEach(c => c.classList.toggle('active', c.dataset.cat === state.cat));
}

function setCategory(cat) {
  state.cat = cat;
  renderProducts();
}

/* ---------- Cart ---------- */
const cartCount = () => cart.reduce((s, i) => s + i.qty, 0);
const cartTotal = () => cart.reduce((s, i) => s + find(i.id).price * i.qty, 0);

function saveCart() { store.set('tcs_cart', cart); renderCart(); }

function addToCart(id) {
  const item = cart.find(i => i.id === id);
  if (item && item.qty >= find(id).qty) return toast(`Only ${find(id).qty} in stock`);
  item ? item.qty++ : cart.push({ id, qty: 1 });
  saveCart();
  toast(`${find(id).name} added to cart`);
}

function changeQty(id, delta) {
  const item = cart.find(i => i.id === id);
  if (!item) return;
  if (delta > 0 && item.qty >= find(id).qty) return toast(`Only ${find(id).qty} in stock`);
  item.qty += delta;
  if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
  saveCart();
}

function removeFromCart(id) {
  cart = cart.filter(i => i.id !== id);
  saveCart();
}

function renderCart() {
  $('#cartCount').textContent = cartCount();
  $('#cartTotal').textContent = money(cartTotal());
  $('#cartItems').innerHTML = cart.length ? cart.map(i => {
    const p = find(i.id);
    return `<div class="item">
      <img src="${p.img}" alt="${esc(p.name)}">
      <div>
        <h4>${esc(p.name)}</h4><small>${money(p.price)} each</small>
        <div class="qty"><button data-dec="${p.id}" aria-label="Decrease">−</button><span>${i.qty}</span><button data-inc="${p.id}" aria-label="Increase">+</button></div>
        <div><button class="remove" data-remove="${p.id}">Remove</button></div>
      </div>
      <strong>${money(p.price * i.qty)}</strong>
    </div>`;
  }).join('') : '<p class="empty">Your cart is empty.</p>';
  renderSummary();
}

function openCart(open) {
  $('#drawer').classList.toggle('open', open);
  $('#overlay').classList.toggle('show', open);
}

/* ---------- Wishlist ---------- */
function toggleWish(id) {
  const had = wishlist.includes(id);
  wishlist = had ? wishlist.filter(w => w !== id) : [...wishlist, id];
  store.set('tcs_wish', wishlist);
  $('#wishCount').textContent = wishlist.length;
  toast(had ? 'Removed from wishlist' : 'Added to wishlist');
  renderProducts();
}

/* ---------- Quick view ---------- */
function quickView(id) {
  const p = find(id);
  $('#modalBox').innerHTML = `
    <button class="modal-close" data-close aria-label="Close">✕</button>
    <div class="qv-media"><img id="qvMain" src="${p.img}" alt="${esc(p.name)}">
      ${p.images.length > 1 ? `<div class="thumbs">${p.images.map(src => `<img src="${src}" alt="" data-thumb>`).join('')}</div>` : ''}</div>
    <div class="modal-info">
      <h2>${esc(p.name)}</h2>
      <div class="stars">${stars(p.rating)}</div>
      <div class="price">${money(p.price)}${p.old ? `<s>${money(p.old)}</s>` : ''}</div>
      <p>${esc(p.desc)}</p>
      ${p.sizes.length ? `<p><strong>Sizes:</strong> ${p.sizes.map(esc).join(', ')}</p>` : ''}
      ${p.colors.length ? `<p><strong>Colours:</strong> ${p.colors.map(esc).join(', ')}</p>` : ''}
      <p><small>${p.qty > 0 ? p.qty + ' in stock' : 'Out of stock'}</small></p>
      ${p.qty > 0 ? `<button class="btn btn-dark" data-add="${p.id}" data-close>Add to Cart</button>` : ''}
    </div>`;
  $('#modal').hidden = false;
}
const closeModal = () => { $('#modal').hidden = true; };

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2000);
}

/* ---------- Routing (hash based, single page) ---------- */
function route() {
  const hash = location.hash.slice(1) || 'home';
  const pages = ['checkout', 'about', 'contact'];
  const view = pages.includes(hash) ? hash : 'home';
  $$('.view').forEach(v => { v.hidden = v.id !== 'view-' + view; });
  $('#navLinks').classList.remove('open');
  if (view === 'checkout') { $('#orderSuccess').hidden = true; $('#checkoutWrap').hidden = false; renderSummary(); }
  const target = view === 'home' && hash !== 'home' ? document.getElementById(hash) : null;
  target ? target.scrollIntoView() : window.scrollTo(0, 0);
}

/* ---------- Checkout ---------- */
function renderSummary() {
  $('#summaryItems').innerHTML = cart.length ? cart.map(i => {
    const p = find(i.id);
    return `<div class="row"><span>${esc(p.name)} × ${i.qty}</span><span>${money(p.price * i.qty)}</span></div>`;
  }).join('') : '<p>Your cart is empty.</p>';
  $('#summaryTotal').textContent = money(cart.length ? cartTotal() + DELIVERY : 0);
}

function placeOrder(e) {
  e.preventDefault();
  const f = e.target, err = $('#formError');
  if (!cart.length) { err.textContent = 'Your cart is empty.'; return; }
  if (!f.checkValidity()) { err.textContent = 'Please fill in all fields with valid details.'; return; }
  const orderNo = 'TCS' + Date.now().toString().slice(-6);
  const total = money(cartTotal() + DELIVERY);
  cart = [];
  saveCart();
  f.reset();
  err.textContent = '';
  $('#orderSuccess').innerHTML = `<h2>🎉 Thank you for your order!</h2>
    <p>Order <strong>${orderNo}</strong> has been placed. Total to pay on delivery: <strong>${total}</strong>.</p><br>
    <a href="#home" class="btn btn-dark">Continue Shopping</a>`;
  $('#orderSuccess').hidden = false;
  $('#checkoutWrap').hidden = true;
}

function sendMessage(e) {
  e.preventDefault();
  const f = e.target;
  if (!f.checkValidity()) { $('#contactError').textContent = 'Please complete all fields with a valid email.'; return; }
  f.reset();
  $('#contactError').textContent = '';
  toast('Message sent! We’ll reply soon.');
}

/* ---------- Event wiring ---------- */
document.addEventListener('click', e => {
  if (e.target.dataset && 'thumb' in e.target.dataset) { $('#qvMain').src = e.target.src; return; }
  const t = e.target.closest('button, a');
  if (!t) return;
  const d = t.dataset;
  if (d.add) addToCart(+d.add);
  if (d.wish) toggleWish(+d.wish);
  if (d.quick) quickView(+d.quick);
  if (d.inc) changeQty(+d.inc, 1);
  if (d.dec) changeQty(+d.dec, -1);
  if (d.remove) removeFromCart(+d.remove);
  if (d.cat && t.tagName === 'A') {
    setCategory(d.cat);
  }
  if (d.cat && t.classList.contains('chip')) setCategory(d.cat);
  if ('close' in d) closeModal();
});

$('#cartBtn').addEventListener('click', () => openCart(true));
$('#closeCart').addEventListener('click', () => openCart(false));
$('#overlay').addEventListener('click', () => openCart(false));
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); openCart(false); } });

$('#checkoutBtn').addEventListener('click', () => {
  if (!cart.length) return toast('Your cart is empty');
  openCart(false);
  location.hash = '#checkout';
});
$('#wishBtn').addEventListener('click', () => {
  location.hash = '#shop';
  setCategory('wishlist');
});
$('#menuToggle').addEventListener('click', () => $('#navLinks').classList.toggle('open'));
$('#searchBtn').addEventListener('click', () => {
  const bar = $('#searchbar');
  bar.classList.toggle('open');
  if (bar.classList.contains('open')) $('#searchInput').focus();
});
$('#searchInput').addEventListener('input', e => {
  state.q = e.target.value;
  state.cat = 'all';
  renderProducts();
  if (state.q) document.getElementById('shop').scrollIntoView();
  if (location.hash !== '#home' && location.hash !== '#shop') location.hash = '#shop';
});
$('#sortSelect').addEventListener('change', e => { state.sort = e.target.value; renderProducts(); });
$('#checkoutForm').addEventListener('submit', placeOrder);
$('#contactForm').addEventListener('submit', sendMessage);
$('#copyCode').addEventListener('click', () => {
  navigator.clipboard?.writeText('TCS20').catch(() => {});
  toast('Code TCS20 copied!');
});
window.addEventListener('hashchange', route);

// Replace broken images with a neutral placeholder
document.addEventListener('error', e => {
  if (e.target.tagName === 'IMG' && e.target.src !== FALLBACK) e.target.src = FALLBACK;
}, true);

/* ---------- Keep store in sync with the admin dashboard ---------- */
function reconcile() {
  cart = cart.filter(i => find(i.id)).map(i => ({ ...i, qty: Math.min(i.qty, find(i.id).qty) })).filter(i => i.qty > 0);
  wishlist = wishlist.filter(find);
  store.set('tcs_cart', cart);
  store.set('tcs_wish', wishlist);
  $('#wishCount').textContent = wishlist.length;
}
window.addEventListener('storage', e => {
  if (e.key !== Catalog.KEY) return;
  loadCatalog();
  reconcile();
  renderProducts();
  renderCart();
});

/* ---------- Init ---------- */
reconcile();
$('#year').textContent = new Date().getFullYear();
renderProducts();
renderCart();
route();
