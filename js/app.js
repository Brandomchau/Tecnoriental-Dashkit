/* Sitio público: inicio (marcas + búsqueda) · marca (todos sus productos) · modelo · detalle */
(async function () {
  const app = document.getElementById('app');
  await G9Store.init({ base: '', admin: false });

  let query = '';        // búsqueda en el inicio
  let brandQuery = '';   // búsqueda dentro de una marca
  let modelFilter = null;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // "CR-V", "cr v" y "crv" deben coincidir entre sí
  const compact = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '');
  const words = q => String(q).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
  const isYear = t => /^(19|20)\d{2}$/.test(t);

  const brandName = c => (G9Store.getBrand(c?.brand_id)?.name) || '';
  const fullModel = c => `${brandName(c)} ${c?.name || ''}`.trim();
  const catImage = c => c.image || G9Store.getProducts({ category_id: c.id })[0]?.images?.[0] || '';
  const yearLabel = p => !p?.year_from ? '' : (p.year_to && p.year_to !== p.year_from ? `${p.year_from}–${p.year_to}` : String(p.year_from));
  const inRange = (p, y) => !!p.year_from && y >= p.year_from && y <= (p.year_to || p.year_from);

  /* ---------- Búsqueda ----------
     "Honda Fit 2014" -> palabras (honda, fit) deben estar en marca+modelo+nombre,
     y el año (2014) debe caer dentro del rango del producto (ej. 2011–2017). */
  function parseQuery(q) {
    const t = words(q);
    return { text: t.filter(x => !isYear(x)), years: t.filter(isYear).map(Number) };
  }
  function productMatches(p, pq) {
    const c = G9Store.getCategory(p.category_id);
    const hay = compact(`${fullModel(c)} ${p.name}`);
    if (!pq.text.every(t => hay.includes(t))) return false;
    return pq.years.every(y => inRange(p, y) || hay.includes(String(y)));
  }
  function modelMatches(c, pq) {
    if (pq.years.length) {
      return G9Store.getProducts({ category_id: c.id }).some(p => productMatches(p, pq));
    }
    const hay = compact(fullModel(c));
    return pq.text.every(t => hay.includes(t));
  }

  /* ---------- Tarjetas ---------- */
  function brandCard(b) {
    const prods = G9Store.getProducts({ brand_id: b.id });
    const n = prods.length;
    const models = G9Store.getCategories({ brand_id: b.id });
    const img = prods[0]?.images?.[0] || models.map(catImage).find(Boolean) || '';
    return `<a class="card" href="#/marca/${b.id}">
      <div class="card-img">${img ? `<img src="${esc(G9Store.imgSrc(img))}" alt="${esc(b.name)}" loading="lazy">` : '<i class="fas fa-car-side noimg"></i>'}</div>
      <div class="card-body">
        <div class="card-title">${esc(b.name)}</div>
        <div class="card-meta"><span>${models.length} modelo${models.length !== 1 ? 's' : ''} · ${n} dashkit${n !== 1 ? 's' : ''}</span><i class="fas fa-arrow-right go"></i></div>
      </div></a>`;
  }
  function catCard(c) {
    const n = G9Store.getProducts({ category_id: c.id }).length;
    const img = catImage(c);
    return `<a class="card" href="#/modelo/${c.id}">
      <div class="card-img">${img ? `<img src="${esc(G9Store.imgSrc(img))}" alt="${esc(fullModel(c))}" loading="lazy">` : '<i class="fas fa-car-side noimg"></i>'}</div>
      <div class="card-body">
        <div class="card-tag">${esc(brandName(c))}</div>
        <div class="card-title">${esc(c.name)}</div>
        <div class="card-meta"><span>${n} dashkit${n !== 1 ? 's' : ''}</span><i class="fas fa-arrow-right go"></i></div>
      </div></a>`;
  }
  function productCard(p, pq) {
    const c = G9Store.getCategory(p.category_id);
    const yl = yearLabel(p);
    const hit = pq && pq.years.length && inRange(p, pq.years[0]);
    return `<a class="card" href="#/producto/${p.id}">
      <div class="card-img"><img src="${esc(G9Store.imgSrc(p.images?.[0]))}" alt="${esc(p.name)}" loading="lazy">${yl ? `<span class="year-badge ${hit ? 'hit' : ''}">${esc(yl)}</span>` : ''}</div>
      <div class="card-body">
        <div class="card-tag">${esc(fullModel(c))}</div>
        <div class="card-title">${esc(p.name)}</div>
        <div class="card-meta"><span>Ver fotos</span><i class="fas fa-arrow-right go"></i></div>
      </div></a>`;
  }
  const searchBox = (id, value, placeholder) => `
    <div class="search-box">
      <i class="fas fa-magnifying-glass"></i>
      <input type="search" id="${id}" placeholder="${esc(placeholder)}" autocomplete="off" value="${esc(value)}">
      <button class="search-clear ${value ? 'show' : ''}" id="${id}Clear" aria-label="Limpiar"><i class="fas fa-times"></i></button>
    </div>`;
  function bindSearch(id, get, set, render) {
    const input = document.getElementById(id), clear = document.getElementById(id + 'Clear');
    input.addEventListener('input', () => { set(input.value); clear.classList.toggle('show', !!input.value); render(); });
    clear.addEventListener('click', () => { set(''); input.value = ''; clear.classList.remove('show'); input.focus(); render(); });
  }

  /* ---------- Inicio ---------- */
  function renderHome() {
    app.innerHTML = `
      <section class="hero">
        <div class="hero-eyebrow"><i class="fas fa-bolt"></i> Tecnología oriental</div>
        <h1>Dashkits para <em>tu carro</em></h1>
        <p>Toca tu marca o busca tu modelo y año, y mira cómo queda el dashkit para tu vehículo.</p>
        ${searchBox('searchInput', query, 'Busca marca, modelo o año… (ej. Honda Fit 2014)')}
      </section>
      <div id="results"></div>`;
    bindSearch('searchInput', () => query, v => { query = v; }, renderResults);
    renderResults();
  }

  function renderResults() {
    const box = document.getElementById('results');
    if (!box) return;
    const brands = G9Store.getBrands().filter(b => G9Store.getProducts({ brand_id: b.id }).length || G9Store.getCategories({ brand_id: b.id }).length);

    if (!brands.length) {
      box.innerHTML = '<div class="empty"><i class="fas fa-car-side"></i>Pronto tendremos dashkits disponibles.</div>';
      return;
    }

    /* Con búsqueda: modelos y productos que coinciden */
    if (query.trim()) {
      const pq = parseQuery(query);
      const catRes = G9Store.getCategories().filter(c => modelMatches(c, pq));
      const prodRes = G9Store.getProducts().filter(p => productMatches(p, pq));
      if (!catRes.length && !prodRes.length) {
        box.innerHTML = `<div class="empty"><i class="fas fa-face-frown"></i>No encontramos resultados para “${esc(query)}”.<br>Prueba con otra marca, modelo o año.</div>`;
        return;
      }
      const plural = (n, s) => `${n} ${s}${n !== 1 ? 's' : ''}`;
      box.innerHTML =
        (prodRes.length ? `<h2 class="section-title">Dashkits <small>${plural(prodRes.length, 'resultado')}</small></h2><div class="grid">${prodRes.map(p => productCard(p, pq)).join('')}</div>` : '') +
        (catRes.length && !pq.years.length ? `<h2 class="section-title">Modelos <small>${plural(catRes.length, 'resultado')}</small></h2><div class="grid">${catRes.map(catCard).join('')}</div>` : '');
      return;
    }

    /* Sin búsqueda: una tarjeta por marca */
    box.innerHTML = `
      <h2 class="section-title">Elige tu marca <small>${brands.length} disponible${brands.length !== 1 ? 's' : ''}</small></h2>
      <div class="grid">${brands.map(brandCard).join('')}</div>`;
  }

  /* ---------- Marca: TODOS sus productos de una vez ---------- */
  function renderBrand(id) {
    const b = G9Store.getBrand(id);
    if (!b) return renderNotFound();
    document.title = `${b.name} · Tecno Oriental`;
    const models = G9Store.getCategories({ brand_id: id }).filter(c => G9Store.getProducts({ category_id: c.id }).length);
    if (modelFilter && !models.some(c => c.id === modelFilter)) modelFilter = null;
    app.innerHTML = `
      <div class="crumbs"><a href="#/">Inicio</a><i class="fas fa-chevron-right"></i><span>${esc(b.name)}</span></div>
      <h1 class="page-title">${esc(b.name)}</h1>
      <div id="brandSub" class="page-sub"></div>
      ${searchBox('brandSearch', brandQuery, `Busca en ${b.name}… (ej. Fit 2014)`)}
      <div class="chips" id="modelChips"></div>
      <div id="brandResults"></div>`;
    bindSearch('brandSearch', () => brandQuery, v => { brandQuery = v; }, () => renderBrandResults(id));
    renderBrandResults(id);
  }

  function renderBrandResults(id) {
    const b = G9Store.getBrand(id);
    const models = G9Store.getCategories({ brand_id: id }).filter(c => G9Store.getProducts({ category_id: c.id }).length);
    document.getElementById('modelChips').innerHTML = models.length > 1
      ? `<button class="chip ${!modelFilter ? 'active' : ''}" data-m="">Todos</button>` +
        models.map(c => `<button class="chip ${modelFilter === c.id ? 'active' : ''}" data-m="${c.id}">${esc(c.name)}</button>`).join('')
      : '';
    document.querySelectorAll('#modelChips .chip').forEach(ch => ch.addEventListener('click', () => {
      modelFilter = ch.dataset.m ? parseInt(ch.dataset.m, 10) : null;
      renderBrandResults(id);
    }));

    // el nombre de la marca ya está implícito: "Fit 2014" y "Honda Fit 2014" funcionan igual
    const pq = parseQuery(brandQuery);
    let prods = G9Store.getProducts({ brand_id: id });
    if (modelFilter) prods = prods.filter(p => p.category_id === modelFilter);
    if (brandQuery.trim()) prods = prods.filter(p => productMatches(p, pq));
    prods.sort((a, b2) => {
      const ca = G9Store.getCategory(a.category_id)?.name || '', cb = G9Store.getCategory(b2.category_id)?.name || '';
      return ca.localeCompare(cb, 'es', { numeric: true }) || (a.year_from || 0) - (b2.year_from || 0) || a.name.localeCompare(b2.name, 'es');
    });
    document.getElementById('brandSub').textContent = `${prods.length} dashkit${prods.length !== 1 ? 's' : ''}${brandQuery.trim() ? ' encontrados' : ` de ${b.name}`}. Toca uno para ver las fotos.`;
    document.getElementById('brandResults').innerHTML = prods.length
      ? `<div class="grid">${prods.map(p => productCard(p, pq)).join('')}</div>`
      : `<div class="empty"><i class="fas fa-face-frown"></i>No hay dashkits que coincidan.<br>Prueba con otro modelo o año.</div>`;
  }

  /* ---------- Modelo: lista de productos ---------- */
  function renderModel(id) {
    const c = G9Store.getCategory(id);
    if (!c) return renderNotFound();
    const prods = G9Store.getProducts({ category_id: id });
    document.title = `${fullModel(c)} · Tecno Oriental`;
    app.innerHTML = `
      <div class="crumbs"><a href="#/">Inicio</a><i class="fas fa-chevron-right"></i><a href="#/marca/${c.brand_id}">${esc(brandName(c))}</a><i class="fas fa-chevron-right"></i><span>${esc(c.name)}</span></div>
      <h1 class="page-title">${esc(fullModel(c))}</h1>
      <p class="page-sub">${prods.length} dashkit${prods.length !== 1 ? 's' : ''} para este modelo. Toca uno para ver las fotos.</p>
      ${prods.length ? `<div class="grid">${prods.map(p => productCard(p)).join('')}</div>` : '<div class="empty"><i class="fas fa-box-open"></i>Aún no hay dashkits para este modelo.</div>'}`;
  }

  /* ---------- Producto: fotos ---------- */
  function renderProduct(id) {
    const p = G9Store.getProduct(id);
    if (!p) return renderNotFound();
    const c = G9Store.getCategory(p.category_id);
    const imgs = (p.images || []).slice(0, 3);
    const yl = yearLabel(p);
    document.title = `${p.name} · ${fullModel(c)} · Tecno Oriental`;
    app.innerHTML = `
      <div class="crumbs"><a href="#/">Inicio</a><i class="fas fa-chevron-right"></i><a href="#/marca/${c?.brand_id}">${esc(brandName(c))}</a><i class="fas fa-chevron-right"></i><span>${esc(c?.name)}</span><i class="fas fa-chevron-right"></i><span>${esc(p.name)}</span></div>
      <div class="detail">
        <div class="gallery g-${Math.max(1, imgs.length)}">
          ${imgs.map((src, i) => `<div class="shot" data-src="${esc(G9Store.imgSrc(src))}"><img src="${esc(G9Store.imgSrc(src))}" alt="${esc(p.name)} foto ${i + 1}"><span>Foto ${i + 1}</span></div>`).join('')}
        </div>
        <aside class="info-panel">
          <h1>${esc(p.name)}</h1>
          <div class="info-row"><span class="k">Marca</span><span class="v"><a href="#/marca/${c?.brand_id}">${esc(brandName(c))}</a></span></div>
          <div class="info-row"><span class="k">Modelo</span><span class="v">${esc(c?.name)}</span></div>
          ${yl ? `<div class="info-row"><span class="k">Años</span><span class="v">${esc(yl)}</span></div>` : ''}
          <a href="#/marca/${c?.brand_id}" class="btn btn-ghost btn-block"><i class="fas fa-arrow-left"></i> Más de ${esc(brandName(c))}</a>
        </aside>
      </div>`;
    app.querySelectorAll('.shot').forEach(s => s.addEventListener('click', () => openLightbox(s.dataset.src)));
  }

  function renderNotFound() {
    app.innerHTML = '<div class="empty"><i class="fas fa-triangle-exclamation"></i>No encontramos esta página.<br><br><a class="btn btn-primary" href="#/">Volver al inicio</a></div>';
  }

  /* ---------- Lightbox ---------- */
  const lb = document.getElementById('lightbox');
  function openLightbox(src) { document.getElementById('lightboxImg').src = src; lb.classList.add('show'); }
  lb.addEventListener('click', () => lb.classList.remove('show'));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') lb.classList.remove('show'); });

  /* ---------- Rutas ---------- */
  let lastBrand = null;
  function route() {
    const [name, arg] = location.hash.replace(/^#\/?/, '').split('/');
    const id = parseInt(arg, 10);
    document.title = 'Tecno Oriental · Dashkits para carro';
    if (name === 'marca') {
      if (lastBrand !== id) { brandQuery = ''; modelFilter = null; lastBrand = id; }
      renderBrand(id);
    } else if (name === 'modelo') renderModel(id);
    else if (name === 'producto') renderProduct(id);
    else renderHome();
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();
})();
