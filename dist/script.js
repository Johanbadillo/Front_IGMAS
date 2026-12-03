const state = {
  route: 'dashboard',
  selectedQuoteId: null,
  data: { obras: [], cotizaciones: [], detalles: [], gastos: [], ejecuciones: [], parametros: [], rubros: [], tiposProyecto: [], combustibles: [], catalogo: [] },
  loading: false,
};

const API_STORAGE_KEY = 'igmas-api-base';
const API_DEFAULT = 'http://localhost:8080';
const endpoints = {
  obras: '/api/obra', cotizaciones: '/api/cotizacion', detalles: '/api/detalle-cotizacion',
  gastos: '/api/gasto-real', ejecuciones: '/api/ejecucion-obra', parametros: '/api/parametro',
  rubros: '/api/rubro', tiposProyecto: '/api/tipo-proyecto', combustibles: '/api/consumo-combustible', catalogo: '/api/catalogo-precio',
};
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function apiBase() { return (localStorage.getItem(API_STORAGE_KEY) || API_DEFAULT).replace(/\/$/, ''); }
function formatMoney(value) { const number = Number(value || 0); return number.toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }); }
function formatNumber(value, fraction = 2) { return Number(value || 0).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: fraction }); }
function formatDate(value) { if (!value) return '—'; const date = new Date(`${value}T00:00:00`); return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString('es-CO', { day: '2-digit', month: 'short', year: 'numeric' }).replace('.', ''); }
function todayISO() { return new Date().toISOString().slice(0, 10); }
function escapeHtml(value) { return String(value ?? '').replace(/[&<>'"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[char])); }
function slug(value) { return String(value || '').toLowerCase().replaceAll('_', '-'); }
function getById(collection, id) { return state.data[collection].find(item => String(item.id) === String(id)); }
function obraName(id) { return getById('obras', id)?.nombre || `Obra #${id || '—'}`; }
function quoteLabel(id) { const quote = getById('cotizaciones', id); return quote ? `${quote.codigo}` : `Cotización #${id || '—'}`; }
function rubricName(id) { return getById('rubros', id)?.nombre || `Rubro #${id || '—'}`; }
function catalogName(id) { return getById('catalogo', id)?.nombre || `Partida #${id || '—'}`; }
function badge(value) { return `<span class="status-badge ${slug(value)}">${escapeHtml(String(value || '—').replaceAll('_', ' '))}</span>`; }
function toast(message, type = 'info') { const region = $('#toast-region'); const item = document.createElement('div'); item.className = `toast ${type}`; item.textContent = message; region.appendChild(item); setTimeout(() => item.remove(), 4600); }

async function api(method, path, body) {
  const options = { method, headers: { Accept: 'application/json' } };
  if (body !== undefined) { options.headers['Content-Type'] = 'application/json'; options.body = JSON.stringify(body); }
  const response = await fetch(`${apiBase()}${path}`, options);
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!response.ok) {
    const detail = typeof data === 'object' && data ? (data.message || data.error || Object.values(data.errors || {}).join(', ')) : data;
    throw new Error(detail || `Error ${response.status} en ${path}`);
  }
  return data;
}

async function loadData() {
  state.loading = true;
  setApiStatus('loading');
  const requests = Object.entries(endpoints).map(async ([key, path]) => {
    try { state.data[key] = (await api('GET', path)) || []; return { key, ok: true }; }
    catch (error) { state.data[key] = []; return { key, ok: false, error }; }
  });
  const results = await Promise.all(requests);
  const failures = results.filter(result => !result.ok);
  state.loading = false;
  setApiStatus(failures.length === results.length ? 'error' : 'ok', failures.length ? `${failures.length} recurso${failures.length > 1 ? 's' : ''} sin respuesta` : 'API conectada');
  if (failures.length && failures.length < results.length) toast(`${failures.length} catálogos no respondieron. La vista sigue disponible.`, 'info');
  renderAll();
}

function setApiStatus(status, label) {
  const dot = $('#api-dot'); const text = $('#api-status');
  dot.className = `status-dot ${status === 'ok' ? 'ok' : status === 'error' ? 'error' : ''}`;
  text.textContent = label || (status === 'ok' ? 'API conectada' : status === 'error' ? 'API no disponible' : 'Comprobando API');
  $('#footer-api').textContent = apiBase();
  const input = $('#api-url'); if (input && document.activeElement !== input) input.value = apiBase();
}

function quoteTotal(id) { return state.data.detalles.filter(item => String(item.idCotizacion) === String(id)).reduce((total, item) => total + Number(item.cantidad || 0) * Number(item.precioUnitario || 0), 0); }
function expenseTotal(id) { return state.data.gastos.filter(item => String(item.idCotizacion) === String(id)).reduce((total, item) => total + Number(item.valorReal || 0), 0); }
function executionForQuote(id) { return state.data.ejecuciones.find(item => String(item.idCotizacion) === String(id)); }
function parameterValue(code) { return Number(state.data.parametros.find(item => String(item.codigo).toUpperCase() === code)?.valor || 0); }

function showRoute(route) {
  state.route = route;
  closeMobileNav();
  $$('.page').forEach(page => page.classList.toggle('is-visible', page.dataset.page === route));
  $$('.nav-btn').forEach(button => button.classList.toggle('is-active', button.dataset.route === route));
  history.replaceState(null, '', route === 'dashboard' ? '/' : `/${route === 'gastos' ? 'gastos-reales' : route}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderAll();
}
function closeMobileNav() {
  const topbar = $('.topbar'); const toggle = $('#menu-toggle');
  topbar?.classList.remove('menu-open');
  toggle?.setAttribute('aria-expanded', 'false');
  toggle?.setAttribute('aria-label', 'Abrir menú de navegación');
}
function bindNavigation() {
  $$('[data-route]').forEach(button => button.addEventListener('click', event => { event.preventDefault(); showRoute(button.dataset.route); }));
  const toggle = $('#menu-toggle');
  toggle.addEventListener('click', event => {
    event.stopPropagation();
    const open = $('.topbar').classList.toggle('menu-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'Cerrar menú de navegación' : 'Abrir menú de navegación');
  });
  document.addEventListener('click', event => { if (!event.target.closest('.topbar')) closeMobileNav(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMobileNav(); });
}

function renderAll() { renderDashboard(); renderQuotes(); renderExpenses(); renderExecutions(); renderParameters(); }
function renderDashboard() {
  $('#today-label').textContent = new Date().toLocaleDateString('es-CO', { day: '2-digit', month: 'long', year: 'numeric' });
  $('#metric-obras').textContent = formatNumber(state.data.obras.length, 0);
  $('#metric-cotizaciones').textContent = formatNumber(state.data.cotizaciones.length, 0);
  $('#metric-presupuesto').textContent = formatMoney(state.data.cotizaciones.reduce((sum, item) => sum + quoteTotal(item.id), 0));
  $('#metric-gasto').textContent = formatMoney(state.data.gastos.reduce((sum, item) => sum + Number(item.valorReal || 0), 0));
  const total = state.data.obras.length; const active = state.data.obras.filter(item => ['COTIZADA', 'EN_EJECUCION'].includes(item.estado)).length; const closed = state.data.obras.filter(item => item.estado === 'CERRADA').length; const draft = Math.max(total - active - closed, 0);
  const percent = (value) => total ? Math.round(value / total * 100) : 0;
  $('#workflow-list').innerHTML = [['En ejecución', active, percent(active)], ['Cotizadas', state.data.obras.filter(item => item.estado === 'COTIZADA').length, percent(state.data.obras.filter(item => item.estado === 'COTIZADA').length)], ['Borradores', draft, percent(draft)], ['Cerradas', closed, percent(closed)]].map(row => `<div class="workflow-row"><label>${row[0]}</label><div class="progress-track"><div class="progress-bar" style="width:${row[2]}%"></div></div><strong>${row[1]}</strong></div>`).join('');
  const quotes = [...state.data.cotizaciones].sort((a, b) => String(b.fecha).localeCompare(String(a.fecha))).slice(0, 4);
  $('#recent-quotes').innerHTML = quotes.length ? quotes.map(item => `<div class="activity-item"><div class="activity-main"><strong>${escapeHtml(item.codigo)}</strong><small>${escapeHtml(obraName(item.idObra))} · ${formatDate(item.fecha)}</small></div><span class="activity-amount">${formatMoney(quoteTotal(item.id))}</span></div>`).join('') : emptyRow('Todavía no hay cotizaciones', 'Crea la primera desde el módulo de cotizaciones.');
  const projects = state.data.obras.filter(item => item.estado !== 'CERRADA').slice(0, 6);
  $('#dashboard-projects').innerHTML = projects.length ? projects.map(obra => { const related = state.data.cotizaciones.filter(item => String(item.idObra) === String(obra.id)); const execution = related.map(item => executionForQuote(item.id)).find(Boolean); const progress = execution && Number(obra.metrosPlaneados) ? Math.min(100, Math.round(Number(execution.metrosReales || 0) / Number(obra.metrosPlaneados) * 100)) : 0; return `<tr><td><strong>${escapeHtml(obra.nombre)}</strong></td><td>${badge(obra.estado)}</td><td>${formatNumber(obra.metrosPlaneados)} m · ${formatNumber(obra.diasPlaneados)} d</td><td>${related.length}</td><td><div class="mini-progress"><span style="width:${progress}%"></span></div><small class="progress-label">${progress}%</small></td></tr>`; }).join('') : `<tr><td colspan="5">${emptyTable('No hay obras registradas', 'Cuando existan obras aparecerán aquí.')}</td></tr>`;
}
function renderQuotes() {
  const search = ($('#quote-search')?.value || '').toLowerCase(); const filter = $('#quote-filter')?.value || 'TODAS';
  const items = state.data.cotizaciones.filter(item => (filter === 'TODAS' || item.estado === filter) && `${item.codigo} ${obraName(item.idObra)}`.toLowerCase().includes(search));
  $('#quote-count').textContent = `${items.length} registro${items.length === 1 ? '' : 's'}`;
  $('#quotes-table').innerHTML = items.length ? items.map(item => `<tr><td><strong>${escapeHtml(item.codigo)}</strong></td><td>${escapeHtml(obraName(item.idObra))}</td><td>${formatDate(item.fecha)}</td><td>${badge(item.estado)}</td><td class="money-cell">${formatMoney(quoteTotal(item.id))}</td><td><div class="table-actions"><button class="table-action" data-detail-quote="${item.id}">Ver detalle</button><button class="table-action" data-edit="quote" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="quote" data-id="${item.id}">Borrar</button></div></td></tr>`).join('') : `<tr><td colspan="6">${emptyTable('No hay cotizaciones para mostrar', search || filter !== 'TODAS' ? 'Prueba con otro filtro.' : 'Conecta la API o crea la primera cotización.')}</td></tr>`;
}
function renderExpenses() {
  const search = ($('#expense-search')?.value || '').toLowerCase(); const items = state.data.gastos.filter(item => `${quoteLabel(item.idCotizacion)} ${rubricName(item.idRubro)} ${item.observacion || ''}`.toLowerCase().includes(search));
  $('#expense-count').textContent = `${items.length} registro${items.length === 1 ? '' : 's'}`;
  $('#expenses-table').innerHTML = items.length ? items.map(item => `<tr><td><strong>${escapeHtml(quoteLabel(item.idCotizacion))}</strong><small class="cell-sub">${escapeHtml(obraName(getById('cotizaciones', item.idCotizacion)?.idObra))}</small></td><td>${escapeHtml(rubricName(item.idRubro))}</td><td class="money-cell">${formatMoney(item.valorReal)}</td><td>${escapeHtml(item.observacion || '—')}</td><td><div class="table-actions"><button class="table-action" data-edit="expense" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="expense" data-id="${item.id}">Borrar</button></div></td></tr>`).join('') : `<tr><td colspan="5">${emptyTable('Aún no hay gastos reales', 'Registra el primer valor ejecutado por rubro.')}</td></tr>`;
}
function renderExecutions() {
  const withExecution = state.data.ejecuciones; const totalPlanMeters = state.data.obras.reduce((sum, item) => sum + Number(item.metrosPlaneados || 0), 0); const totalRealMeters = withExecution.reduce((sum, item) => sum + Number(item.metrosReales || 0), 0); const totalPlanDays = state.data.obras.reduce((sum, item) => sum + Number(item.diasPlaneados || 0), 0); const totalRealDays = withExecution.reduce((sum, item) => sum + Number(item.diasReales || 0), 0);
  $('#execution-summary').innerHTML = `<div class="execution-card"><span>Metros ejecutados</span><strong>${formatNumber(totalRealMeters)} <small>/ ${formatNumber(totalPlanMeters)} m</small></strong></div><div class="execution-card"><span>Días reales</span><strong>${formatNumber(totalRealDays)} <small>/ ${formatNumber(totalPlanDays)} d</small></strong></div><div class="execution-card"><span>Registros de avance</span><strong>${withExecution.length}</strong></div>`;
  $('#execution-table').innerHTML = withExecution.length ? withExecution.map(item => { const quote = getById('cotizaciones', item.idCotizacion); const obra = getById('obras', quote?.idObra); const dayDiff = Number(item.diasReales || 0) - Number(obra?.diasPlaneados || 0); return `<tr><td><strong>${escapeHtml(quote?.codigo || quoteLabel(item.idCotizacion))}</strong></td><td>${escapeHtml(obra?.nombre || '—')}</td><td>${formatNumber(obra?.metrosPlaneados)} m · ${formatNumber(obra?.diasPlaneados)} d</td><td>${formatNumber(item.metrosReales)} m · ${formatNumber(item.diasReales)} d</td><td><span class="deviation ${dayDiff <= 0 ? 'good' : 'bad'}">${dayDiff > 0 ? '+' : ''}${formatNumber(dayDiff)} d</span></td><td>${formatDate(item.fechaEjecucion)}</td><td><div class="table-actions"><button class="table-action" data-edit="execution" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="execution" data-id="${item.id}">Borrar</button></div></td></tr>`; }).join('') : `<tr><td colspan="7">${emptyTable('Aún no hay ejecuciones', 'Registra metros y días reales para ver el avance.')}</td></tr>`;
}
function renderParameters() {
  $('#parameters-table').innerHTML = state.data.parametros.length ? state.data.parametros.map(item => `<tr><td><span class="code-chip">${escapeHtml(item.codigo)}</span></td><td><strong>${escapeHtml(item.nombre)}</strong></td><td class="money-cell">${formatNumber(item.valor, 4)}</td><td>${escapeHtml(item.descripcion || '—')}</td><td><div class="table-actions"><button class="table-action" data-edit="parameter" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="parameter" data-id="${item.id}">Borrar</button></div></td></tr>`).join('') : `<tr><td colspan="5">${emptyTable('No hay parámetros configurados', 'Agrega los valores que alimentan tus cotizaciones.')}</td></tr>`;
}
function emptyRow(title, message) { return `<div class="empty-state compact"><strong>${title}</strong><span>${message}</span></div>`; }
function emptyTable(title, message) { return `<div class="empty-state"><strong>${title}</strong><span>${message}</span></div>`; }

function field(name, label, control, full = false, hint = '') { return `<div class="form-field ${full ? 'full' : ''}"><label for="form-${name}">${label}</label>${control}${hint ? `<span class="form-hint">${hint}</span>` : ''}</div>`; }
function selectOptions(items, labelKey = 'nombre', selected = '') { return items.map(item => `<option value="${item.id}" ${String(item.id) === String(selected) ? 'selected' : ''}>${escapeHtml(item[labelKey] || item.nombre || item.codigo || item.id)}</option>`).join(''); }
function openModal(type, id = null, extra = {}) {
  const item = id ? getById(type === 'quote' ? 'cotizaciones' : type === 'expense' ? 'gastos' : type === 'execution' ? 'ejecuciones' : 'parametros', id) : null;
  const form = $('#modal-form'); const modal = $('#modal-backdrop'); const title = $('#modal-title'); const eyebrow = $('#modal-eyebrow');
  form.dataset.type = type; form.dataset.id = id || ''; form.dataset.extra = JSON.stringify(extra); eyebrow.textContent = `${type === 'quote' ? 'módulo 02' : type === 'expense' ? 'módulo 03' : type === 'execution' ? 'módulo 04' : 'módulo 05'} / formulario`; title.textContent = `${id ? 'Editar' : 'Nuevo'} ${type === 'quote' ? 'cotización' : type === 'expense' ? 'gasto real' : type === 'execution' ? 'registro de ejecución' : 'parámetro'}`;
  if (type === 'quote') form.innerHTML = field('obra', 'Obra relacionada', `<select id="form-obra" required><option value="">Selecciona una obra…</option>${selectOptions(state.data.obras, 'nombre', item?.idObra)}</select>`) + field('codigo', 'Código', `<input id="form-codigo" required maxlength="50" value="${escapeHtml(item?.codigo || `COT-${new Date().getFullYear()}-${String(state.data.cotizaciones.length + 1).padStart(3, '0')}`)}">`) + field('fecha', 'Fecha', `<input id="form-fecha" type="date" required value="${item?.fecha || todayISO()}">`) + field('estado', 'Estado', `<select id="form-estado" required><option ${item?.estado === 'BORRADOR' || !item ? 'selected' : ''}>BORRADOR</option><option ${item?.estado === 'APROBADA' ? 'selected' : ''}>APROBADA</option><option ${item?.estado === 'CANCELADA' ? 'selected' : ''}>CANCELADA</option></select>`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="Notas de la cotización…">${escapeHtml(item?.observacion || '')}</textarea>`, true);
  if (type === 'expense') form.innerHTML = field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona una cotización…</option>${selectOptions(state.data.cotizaciones, 'codigo', item?.idCotizacion)}</select>`) + field('rubro', 'Rubro', `<select id="form-rubro" required><option value="">Selecciona un rubro…</option>${selectOptions(state.data.rubros, 'nombre', item?.idRubro)}</select>`) + field('valor', 'Valor real', `<input id="form-valor" type="number" min="0" step="0.01" required value="${item?.valorReal ?? ''}">`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="¿Qué ocurrió en este rubro?">${escapeHtml(item?.observacion || '')}</textarea>`, true);
  if (type === 'execution') { const selectedQuote = item?.idCotizacion || extra.quoteId; form.innerHTML = field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona una cotización…</option>${selectOptions(state.data.cotizaciones, 'codigo', selectedQuote)}</select>`) + field('dias', 'Días reales', `<input id="form-dias" type="number" min="0.01" step="0.01" required value="${item?.diasReales ?? ''}">`) + field('metros', 'Metros reales', `<input id="form-metros" type="number" min="0" step="0.01" required value="${item?.metrosReales ?? ''}">`) + field('fecha', 'Fecha de ejecución', `<input id="form-fecha" type="date" value="${item?.fechaEjecucion || todayISO()}">`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="Notas del avance…">${escapeHtml(item?.observacion || '')}</textarea>`, true); }
  if (type === 'parameter') form.innerHTML = field('codigo', 'Código', `<input id="form-codigo" required maxlength="50" value="${escapeHtml(item?.codigo || '')}" placeholder="ADMINISTRACION">`) + field('nombre', 'Nombre', `<input id="form-nombre" required maxlength="80" value="${escapeHtml(item?.nombre || '')}" placeholder="Administración">`) + field('valor', 'Valor decimal', `<input id="form-valor" type="number" min="0" step="0.000001" required value="${item?.valor ?? ''}">`, false, 'Ejemplo: 0.10 representa 10%.') + field('descripcion', 'Descripción', `<textarea id="form-descripcion" maxlength="200" placeholder="Cómo se usa este valor…">${escapeHtml(item?.descripcion || '')}</textarea>`, true);
  form.insertAdjacentHTML('beforeend', `<div class="form-submit"><button type="button" class="ghost-btn" id="cancel-form">Cancelar</button><button type="submit" class="primary-btn">${id ? 'Guardar cambios' : 'Crear registro'}</button></div>`);
  modal.hidden = false; document.body.style.overflow = 'hidden'; $('#form-' + (type === 'quote' ? 'obra' : type === 'expense' || type === 'execution' ? 'cotizacion' : 'codigo'))?.focus();
}
function closeModal() { $('#modal-backdrop').hidden = true; document.body.style.overflow = ''; }

async function submitModal(event) {
  event.preventDefault(); const form = event.currentTarget; const type = form.dataset.type; const id = form.dataset.id; const method = id ? 'PUT' : 'POST'; const pathBase = type === 'quote' ? endpoints.cotizaciones : type === 'expense' ? endpoints.gastos : type === 'execution' ? endpoints.ejecuciones : endpoints.parametros;
  if (type === 'detail') return;
  let body;
  if (type === 'quote') body = { idObra: Number($('#form-obra').value), codigo: $('#form-codigo').value.trim(), fecha: $('#form-fecha').value, estado: $('#form-estado').value, observacion: $('#form-observacion').value.trim() || null };
  if (type === 'expense') body = { idCotizacion: Number($('#form-cotizacion').value), idRubro: Number($('#form-rubro').value), valorReal: Number($('#form-valor').value), observacion: $('#form-observacion').value.trim() || null };
  if (type === 'execution') body = { idCotizacion: Number($('#form-cotizacion').value), diasReales: Number($('#form-dias').value), metrosReales: Number($('#form-metros').value), fechaEjecucion: $('#form-fecha').value || null, observacion: $('#form-observacion').value.trim() || null };
  if (type === 'parameter') body = { codigo: $('#form-codigo').value.trim(), nombre: $('#form-nombre').value.trim(), valor: Number($('#form-valor').value), descripcion: $('#form-descripcion').value.trim() || null };
  try { await api(method, `${pathBase}${id ? `/${id}` : ''}`, body); closeModal(); toast(`${typeLabel(type)} ${id ? 'actualizado' : 'creado'} correctamente.`, 'success'); await loadData(); if (type === 'execution') showRoute('ejecucion'); } catch (error) { toast(error.message, 'error'); }
}
function typeLabel(type) { return type === 'quote' ? 'Cotización' : type === 'expense' ? 'Gasto real' : type === 'execution' ? 'Ejecución' : 'Parámetro'; }

async function deleteItem(type, id) { const collection = type === 'quote' ? 'cotizaciones' : type === 'expense' ? 'gastos' : type === 'execution' ? 'ejecuciones' : 'parametros'; const path = type === 'quote' ? endpoints.cotizaciones : type === 'expense' ? endpoints.gastos : type === 'execution' ? endpoints.ejecuciones : endpoints.parametros; const item = getById(collection, id); if (!item || !window.confirm(`¿Eliminar ${typeLabel(type).toLowerCase()}? Esta acción no se puede deshacer.`)) return; try { await api('DELETE', `${path}/${id}`); toast(`${typeLabel(type)} eliminado.`, 'success'); await loadData(); } catch (error) { toast(error.message, 'error'); } }

function openDetail(id) { state.selectedQuoteId = id; const quote = getById('cotizaciones', id); $('#detail-title').textContent = quote?.codigo || 'Cotización'; $('#detail-subtitle').textContent = `${obraName(quote?.idObra)} · ${formatDate(quote?.fecha)} · ${quote?.estado || ''}`; $('#detail-backdrop').hidden = false; document.body.style.overflow = 'hidden'; renderDetail(); }
function renderDetail() { const id = state.selectedQuoteId; const details = state.data.detalles.filter(item => String(item.idCotizacion) === String(id)); const total = quoteTotal(id); $('#detail-total-value').textContent = formatMoney(total); $('#detail-breakdown').innerHTML = `<div><span>Partidas</span><strong>${details.length}</strong></div><div><span>Administración</span><strong>${formatNumber(parameterValue('ADMINISTRACION') * 100, 2)}%</strong></div><div><span>Utilidad configurada</span><strong>${formatNumber(parameterValue('UTILIDAD') * 100, 2)}%</strong></div>`; $('#detail-lines-list').innerHTML = details.length ? details.map(item => `<div class="detail-row"><strong title="${escapeHtml(catalogName(item.idCatalogo))}">${escapeHtml(catalogName(item.idCatalogo))}</strong><span>${formatNumber(item.cantidad, 4)} u</span><span>${formatMoney(item.precioUnitario)}</span><span class="line-total">${formatMoney(Number(item.cantidad || 0) * Number(item.precioUnitario || 0))}</span><button class="table-action danger" data-delete-detail="${item.id}" aria-label="Borrar partida">×</button></div>`).join('') : emptyRow('Esta cotización aún no tiene partidas', 'Añade elementos desde el catálogo de precios.'); }
function closeDetail() { $('#detail-backdrop').hidden = true; document.body.style.overflow = ''; }
function openDetailForm() { closeDetail(); openModal('detail', null, { quoteId: state.selectedQuoteId }); }

async function submitDetail(event) { event.preventDefault(); const body = { idCotizacion: Number($('#form-cotizacion').value), idCatalogo: Number($('#form-catalogo').value), cantidad: Number($('#form-cantidad').value), tipoCalculo: $('#form-tipo').value }; try { await api('POST', endpoints.detalles, body); closeModal(); toast('Partida añadida a la cotización.', 'success'); await loadData(); openDetail(state.selectedQuoteId); } catch (error) { toast(error.message, 'error'); } }
function openDetailModal() { const form = $('#modal-form'); form.dataset.type = 'detail'; form.dataset.id = ''; $('#modal-eyebrow').textContent = 'módulo 02 / partidas'; $('#modal-title').textContent = 'Añadir partida'; form.innerHTML = field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona…</option>${selectOptions(state.data.cotizaciones, 'codigo', state.selectedQuoteId)}</select>`) + field('catalogo', 'Elemento del catálogo', `<select id="form-catalogo" required><option value="">Selecciona un elemento…</option>${selectOptions(state.data.catalogo.filter(item => item.activo !== false), 'nombre')}</select>`, true) + field('cantidad', 'Cantidad', `<input id="form-cantidad" type="number" min="0.0001" step="0.0001" required>` ) + field('tipo', 'Tipo de cálculo', `<select id="form-tipo" required><option>NORMAL</option><option>DESGASTE</option><option>COMBUSTIBLE</option></select>`) + `<div class="form-submit"><button type="button" class="ghost-btn" id="cancel-form">Cancelar</button><button type="submit" class="primary-btn">Añadir partida</button></div>`; form.onsubmit = submitDetail; $('#modal-backdrop').hidden = false; document.body.style.overflow = 'hidden'; }
async function deleteDetail(id) { if (!window.confirm('¿Eliminar esta partida de la cotización?')) return; try { await api('DELETE', `${endpoints.detalles}/${id}`); toast('Partida eliminada.', 'success'); await loadData(); renderDetail(); } catch (error) { toast(error.message, 'error'); } }

function bindEvents() {
  bindNavigation(); $('#refresh-btn').addEventListener('click', () => loadData()); $('#quote-search').addEventListener('input', renderQuotes); $('#quote-filter').addEventListener('change', renderQuotes); $('#expense-search').addEventListener('input', renderExpenses); $('#modal-form').addEventListener('submit', submitModal); $('#close-modal').addEventListener('click', closeModal); $('#close-detail').addEventListener('click', closeDetail); $('#modal-backdrop').addEventListener('click', event => { if (event.target.id === 'modal-backdrop') closeModal(); }); $('#detail-backdrop').addEventListener('click', event => { if (event.target.id === 'detail-backdrop') closeDetail(); }); $('#add-detail-btn').addEventListener('click', openDetailModal); $('#save-api').addEventListener('click', () => { const value = $('#api-url').value.trim().replace(/\/$/, ''); if (!/^https?:\/\//.test(value)) return toast('La API debe comenzar por http:// o https://', 'error'); localStorage.setItem(API_STORAGE_KEY, value); setApiStatus('loading'); toast('URL de API guardada. Actualizando…', 'success'); loadData(); }); document.addEventListener('click', event => { const routeButton = event.target.closest('[data-route]'); if (routeButton && !routeButton.closest('.main-nav') && routeButton.dataset.route) showRoute(routeButton.dataset.route); const opener = event.target.closest('[data-open-modal]'); if (opener) openModal(opener.dataset.openModal); const edit = event.target.closest('[data-edit]'); if (edit) openModal(edit.dataset.edit, edit.dataset.id); const del = event.target.closest('[data-delete]'); if (del) deleteItem(del.dataset.delete, del.dataset.id); const detail = event.target.closest('[data-detail-quote]'); if (detail) openDetail(detail.dataset.detailQuote); const detailDelete = event.target.closest('[data-delete-detail]'); if (detailDelete) deleteDetail(detailDelete.dataset.deleteDetail); if (event.target.id === 'cancel-form') { closeModal(); $('#modal-form').onsubmit = null; } }); }

(function init() { bindEvents(); setApiStatus('loading'); loadData(); })();
