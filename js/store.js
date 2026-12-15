/* ============================================================
   Tecno Oriental Autos · almacenamiento de datos
   - Sitio público: lee SOLO data/*.json (lo que está publicado).
   - Admin: trabaja sobre una copia local (localStorage + IndexedDB)
     y luego exporta un ZIP para subir al repositorio.
   Estructura:
     brands.json      -> { id, name }
     categories.json  -> { id, name, brand_id, image }   (cada "modelo")
     products.json    -> { id, name, category_id, images: [2-3 rutas] }
   ============================================================ */
const G9Store = (() => {
  let base = '';
  let adminMode = false;
  const state = { brands: [], categories: [], products: [] };
  const blobUrls = {};
  const KEYS = {
    brands: 'tecnoauto_brands',
    categories: 'tecnoauto_categories',
    products: 'tecnoauto_products'
  };

  /* ---------- IndexedDB para fotos pendientes ---------- */
  function openDB() {
    return new Promise((resolve, reject) => {
      const r = indexedDB.open('tecnoauto_imgs', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('imgs', { keyPath: 'name' });
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
  }
  async function tx(mode, fn) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const t = db.transaction('imgs', mode);
      const rq = fn(t.objectStore('imgs'));
      t.oncomplete = () => resolve(rq ? rq.result : undefined);
      t.onerror = () => reject(t.error);
    });
  }
  const images = {
    async put(name, blob) {
      await tx('readwrite', s => s.put({ name, blob }));
      blobUrls[name] = URL.createObjectURL(blob);
    },
    all: () => tx('readonly', s => s.getAll()),
    count: () => tx('readonly', s => s.count()),
    async clear() {
      await tx('readwrite', s => s.clear());
      Object.keys(blobUrls).forEach(k => { URL.revokeObjectURL(blobUrls[k]); delete blobUrls[k]; });
    }
  };

  /* ---------- Carga ---------- */
  async function fetchJSON(file) {
    try {
      const res = await fetch(`${base}data/${file}.json?v=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(res.status);
      return await res.json();
    } catch (e) {
      console.warn(`No se pudo cargar data/${file}.json`, e);
      return [];
    }
  }

  async function init(opts = {}) {
    base = opts.base || '';
    adminMode = !!opts.admin;
    for (const name of ['brands', 'categories', 'products']) {
      let data = null;
      if (adminMode) {
        try { data = JSON.parse(localStorage.getItem(KEYS[name])); } catch (e) { data = null; }
      }
      state[name] = Array.isArray(data) ? data : await fetchJSON(name);
    }
    if (adminMode) {
      try {
        const pending = await images.all();
        pending.forEach(({ name, blob }) => { blobUrls[name] = URL.createObjectURL(blob); });
      } catch (e) { console.warn('IndexedDB no disponible', e); }
    }
  }

  function persist() {
    if (!adminMode) return;
    Object.keys(KEYS).forEach(k => localStorage.setItem(KEYS[k], JSON.stringify(state[k])));
  }
  const nextId = arr => arr.reduce((m, x) => Math.max(m, x.id || 0), 0) + 1;

  /* ---------- Marcas ---------- */
  const getBrands = () => [...state.brands].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const getBrand = id => state.brands.find(b => b.id === id);
  function saveBrand(b) {
    if (b.id) Object.assign(state.brands.find(x => x.id === b.id), b);
    else { b.id = nextId(state.brands); state.brands.push(b); }
    persist(); return b;
  }
  function deleteBrand(id) { state.brands = state.brands.filter(b => b.id !== id); persist(); }

  /* ---------- Categorías (modelos) ---------- */
  function getCategories(filter = {}) {
    let list = [...state.categories];
    if (filter.brand_id != null) list = list.filter(c => c.brand_id === filter.brand_id);
    return list.sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }
  const getCategory = id => state.categories.find(c => c.id === id);
  function saveCategory(c) {
    if (c.id) Object.assign(state.categories.find(x => x.id === c.id), c);
    else { c.id = nextId(state.categories); state.categories.push(c); }
    persist(); return c;
  }
  function deleteCategory(id) { state.categories = state.categories.filter(c => c.id !== id); persist(); }

  /* ---------- Productos ---------- */
  function getProducts(filter = {}) {
    let list = [...state.products];
    if (filter.category_id != null) list = list.filter(p => p.category_id === filter.category_id);
    if (filter.brand_id != null) {
      const ids = state.categories.filter(c => c.brand_id === filter.brand_id).map(c => c.id);
      list = list.filter(p => ids.includes(p.category_id));
    }
    return list;
  }
  const getProduct = id => state.products.find(p => p.id === id);
  function saveProduct(p) {
    if (p.id) Object.assign(state.products.find(x => x.id === p.id), p);
    else { p.id = nextId(state.products); state.products.push(p); }
    persist(); return p;
  }
  function deleteProduct(id) { state.products = state.products.filter(p => p.id !== id); persist(); }

  /* ---------- Importar / descartar ---------- */
  function replaceAll(products, categories, brands) {
    state.products = products || [];
    if (categories) state.categories = categories;
    if (brands) state.brands = brands;
    persist();
  }
  async function resetLocal() {
    Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    await images.clear();
  }

  /* ---------- Ruta de imagen ---------- */
  const PLACEHOLDER = 'data:image/svg+xml;utf8,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="#0d0d0f"/>' +
    '<text x="200" y="158" fill="#2c2c33" font-family="Arial" font-size="20" text-anchor="middle">Sin imagen</text></svg>');
  function imgSrc(path) {
    if (!path) return PLACEHOLDER;
    if (/^(https?:|data:|blob:)/.test(path)) return path;
    if (blobUrls[path]) return blobUrls[path];          // vista previa de carpeta conectada
    const file = path.split('/').pop();
    if (path.startsWith('img/productos/') && blobUrls[file]) return blobUrls[file];   // foto subida desde el admin
    // codifica espacios, tildes y símbolos del nombre para que nunca fallen
    return base + path.split('/').map(encodeURIComponent).join('/');
  }
  // Vista previa local (foto leída de la carpeta del proyecto aunque aún no esté publicada)
  function setPreview(path, url) { blobUrls[path] = url; }

  return {
    init, images, imgSrc, setPreview, replaceAll, resetLocal,
    getBrands, getBrand, saveBrand, deleteBrand,
    getCategories, getCategory, saveCategory, deleteCategory,
    getProducts, getProduct, saveProduct, deleteProduct
  };
})();
