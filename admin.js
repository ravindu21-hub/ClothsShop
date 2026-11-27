'use strict';

if (!Catalog.isAdmin()) location.replace('admin-login.html');

/* ---------- Helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => 'Rs. ' + Number(n).toLocaleString('en-LK');
const CATS = { men: 'Men', women: 'Women', kids: 'Kids', accessories: 'Accessories' };
const LOW_STOCK = 5;

let products = Catalog.load();
let editingId = null;   // null = adding a new product
let imgs = [];          // image data URLs / URLs in the form
let main = 0;           // index of the main image
let replaceIdx = -1;    // image being replaced

function status(p) {
  if (p.qty <= 0) return ['Out of Stock', 'out'];
  return p.qty <= LOW_STOCK ? ['Low Stock', 'low'] : ['In Stock', 'in'];
}
let toastTimer;
function toast(msg) {
  const t = $('#atoast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------- READ: dashboard + table ---------- */
function render() {
  $('#stProducts').textContent = products.length;
  $('#stCats').textContent = new Set(products.map(p => p.cat)).size;
  $('#stStock').textContent = products.reduce((s, p) => s + p.qty, 0);
  $('#stLow').textContent = products.filter(p => p.qty <= LOW_STOCK).length;

  const recent = [...products].sort((a, b) => b.created - a.created).slice(0, 6);
  $('#recent').innerHTML = recent.length ? recent.map(p =>
    `<div class="rcard"><img src="${p.images[p.main] || p.images[0] || ''}" alt=""><div>${esc(p.name)}</div></div>`).join('')
    : '<p class="hint">No products yet.</p>';

  const q = $('#q').value.trim().toLowerCase(), cat = $('#catFilter').value;
  const list = products.filter(p => (cat === 'all' || p.cat === cat) && (!q || p.name.toLowerCase().includes(q)));
  $('#rows').innerHTML = list.length ? list.map(p => {
    const [label, cls] = status(p);
    const price = p.discount > 0 ? `${money(p.discount)}<s>${money(p.price)}</s>` : money(p.price);
    return `<tr>
      <td><img src="${p.images[p.main] || p.images[0] || ''}" alt=""></td>
      <td><strong>${esc(p.name)}</strong></td>
      <td>${CATS[p.cat]}</td><td>${price}</td><td>${p.qty}</td>
      <td><span class="badge ${cls}">${label}</span></td>
      <td><div class="acts"><button class="btn-sm tiny" data-edit="${p.id}">Edit</button><button class="btn-sm tiny danger" data-del="${p.id}">Delete</button></div></td>
    </tr>`;
  }).join('') : '<tr><td colspan="7" class="empty">No products match your search.</td></tr>';
}

function persist() {
  if (Catalog.save(products)) return true;
  products = Catalog.load();   // roll back to what is actually stored
  return false;
}

/* ---------- Image handling ---------- */
// Reads a file with FileReader and shrinks it so it fits in localStorage.
function readImage(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) return reject(new Error(`"${file.name}" is not an image file.`));
    const fr = new FileReader();
    fr.onerror = () => reject(new Error(`Could not read "${file.name}".`));
    fr.onload = () => {
      const im = new Image();
      im.onerror = () => reject(new Error(`"${file.name}" is not a valid image.`));
      im.onload = () => {
        const s = Math.min(1, 800 / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = Math.round(im.width * s);
        c.height = Math.round(im.height * s);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(im, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}

function renderGallery() {
  $('#gallery').innerHTML = imgs.length ? imgs.map((src, i) => `
    <figure class="${i === main ? 'main' : ''}">
      <img src="${src}" alt="Product image ${i + 1}">
      ${i === main ? '<span class="mtag">★ Main</span>' : ''}
      <div>
        ${i === main ? '' : `<button type="button" data-act="main" data-i="${i}">Set Main</button>`}
        <button type="button" data-act="repl" data-i="${i}">Replace</button>
        <button type="button" data-act="del" data-i="${i}">Delete</button>
      </div>
    </figure>`).join('') : '<p class="hint">No images yet. Upload at least a main image.</p>';
}

const formErr = msg => { $('#formError').textContent = msg || ''; };

$('#mainBtn').addEventListener('click', () => $('#mainFile').click());
$('#moreBtn').addEventListener('click', () => $('#moreFile').click());

$('#mainFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f) return;
  try { imgs.push(await readImage(f)); main = imgs.length - 1; formErr(); renderGallery(); }
  catch (err) { formErr(err.message); }
});
$('#moreFile').addEventListener('change', async e => {
  const files = [...e.target.files];
  e.target.value = '';
  for (const f of files) {
    try { imgs.push(await readImage(f)); } catch (err) { formErr(err.message); }
  }
  renderGallery();
});
$('#replFile').addEventListener('change', async e => {
  const f = e.target.files[0];
  e.target.value = '';
  if (!f || replaceIdx < 0) return;
  try { imgs[replaceIdx] = await readImage(f); formErr(); renderGallery(); }
  catch (err) { formErr(err.message); }
});

$('#gallery').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  const i = +b.dataset.i;
  if (b.dataset.act === 'main') main = i;
  if (b.dataset.act === 'repl') { replaceIdx = i; $('#replFile').click(); return; }
  if (b.dataset.act === 'del') {
    imgs.splice(i, 1);
    if (i < main) main--; else if (i === main) main = 0;
  }
  renderGallery();
});

/* ---------- CREATE / UPDATE: form ---------- */
function openForm(id) {
  editingId = id;
  const p = id ? products.find(x => x.id === id) : null;
  $('#formTitle').textContent = p ? 'Edit Product' : 'Add New Product';
  $('#fName').value = p ? p.name : '';
  $('#fDesc').value = p ? p.desc : '';
  $('#fCat').value = p ? p.cat : 'men';
  $('#fPrice').value = p ? p.price : '';
  $('#fDisc').value = p && p.discount ? p.discount : '';
  $('#fQty').value = p ? p.qty : 0;
  $('#fColors').value = p ? p.colors.join(', ') : '';
  $('#fNew').checked = p ? !!p.isNew : true;
  $$('#fSizes input').forEach(c => { c.checked = !!p && p.sizes.includes(c.value); });
  imgs = p ? [...p.images] : [];
  main = p ? p.main : 0;
  formErr();
  renderGallery();
  $('#formModal').hidden = false;
}

function saveProduct(e) {
  e.preventDefault();
  const name = $('#fName').value.trim();
  const price = Number($('#fPrice').value);
  const discount = Number($('#fDisc').value) || 0;
  const qty = Number($('#fQty').value);
  if (!name) return formErr('Please enter a product name.');
  if (!(price > 0)) return formErr('Please enter a valid price.');
  if (discount && discount >= price) return formErr('Discount price must be lower than the normal price.');
  if (!Number.isInteger(qty) || qty < 0) return formErr('Quantity must be a whole number (0 or more).');
  if (!imgs.length) return formErr('Please upload at least one product image.');

  const data = {
    name, price, discount, qty,
    desc: $('#fDesc').value.trim(),
    cat: $('#fCat').value,
    sizes: $$('#fSizes input:checked').map(c => c.value),
    colors: [...new Set($('#fColors').value.split(',').map(s => s.trim()).filter(Boolean))],
    images: [...imgs], main, isNew: $('#fNew').checked
  };

  if (editingId) {
    products = products.map(p => p.id === editingId ? { ...p, ...data } : p);
  } else {
    products.unshift({ id: Catalog.nextId(products), rating: 4, created: Date.now(), ...data });
  }
  if (!persist()) return formErr('Browser storage is full. Use fewer or smaller images, or delete unused photos.');
  $('#formModal').hidden = true;
  render();
  toast(editingId ? 'Product updated' : 'Product added');
}

/* ---------- DELETE ---------- */
let deleteId = null;
function askDelete(id) {
  deleteId = id;
  $('#confirmMsg').textContent = `“${products.find(p => p.id === id).name}” will be permanently removed from the shop. This cannot be undone.`;
  $('#confirmModal').hidden = false;
}
$('#confirmDel').addEventListener('click', () => {
  products = products.filter(p => p.id !== deleteId);
  persist();
  $('#confirmModal').hidden = true;
  render();
  toast('Product deleted');
});

/* ---------- Wiring ---------- */
$('#addBtn').addEventListener('click', () => openForm(null));
$('#productForm').addEventListener('submit', saveProduct);
$('#q').addEventListener('input', render);
$('#catFilter').addEventListener('change', render);
$('#logout').addEventListener('click', () => { Catalog.logout(); location.href = 'admin-login.html'; });
$('#rows').addEventListener('click', e => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.edit) openForm(+b.dataset.edit);
  if (b.dataset.del) askDelete(+b.dataset.del);
});
document.addEventListener('click', e => {
  if (e.target.closest('[data-close]')) $$('.amodal').forEach(m => { m.hidden = true; });
  if (e.target.classList.contains('amodal')) e.target.hidden = true;
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') $$('.amodal').forEach(m => { m.hidden = true; }); });

render();
