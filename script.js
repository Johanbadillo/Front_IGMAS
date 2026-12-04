const state = {
  selectedQuoteId: null,
  selectedObraId: null,
  controlQuoteId: null,
  data: { obras: [], cotizaciones: [], detalles: [], gastos: [], ejecuciones: [], parametros: [], rubros: [], tiposProyecto: [], combustibles: [], catalogo: [] },
  summaries: {},
};

let confirmResolver = null;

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
function catalogRecord(id) { return getById('catalogo', id); }
function catalogName(id) {
  const item = catalogRecord(id);
  if (!item) return `Detalle #${id || '—'}`;
  const name = item.nombre || item.descripcion || item.codigo || `Detalle #${id}`;
  const measure = item.pulgadas || item.diametro || item.medida || item.tamano || item.tamaño;
  return measure && !String(name).toLowerCase().includes(String(measure).toLowerCase()) ? `${name} · ${measure}` : name;
}
function detailSearchText(item) { return `${catalogName(item.idCatalogo)} ${item.tipoCalculo || ''} ${item.rubro || ''} ${item.categoria || ''} ${item.unidad || ''}`.toLowerCase(); }
function catalogMode(item) {
  const rubro = getById('rubros', item.idRubro)?.nombre || '';
  const raw = `${item.tipoCalculo || ''} ${item.tipo || ''} ${item.categoria || ''} ${item.rubro || ''} ${rubro} ${item.nombre || ''} ${item.descripcion || ''}`.toLowerCase();
  if (/combustible|gasolina|diesel|diésel/.test(raw)) return 'COMBUSTIBLE';
  if (Number(item.vidaUtilMetros ?? item.vida_util_metros ?? 0) > 0) return 'DESGASTE';
  if (/desgaste|broca|disco|herramienta|cortador/.test(raw)) return 'DESGASTE';
  return 'NORMAL';
}
function detailGroup(item) {
  const raw = String(item.tipoCalculo || item.rubro || item.categoria || catalogRecord(item.idCatalogo)?.categoria || 'DETALLE').toUpperCase();
  if (raw.includes('DESGASTE')) return 'Desgaste y herramientas';
  if (raw.includes('COMBUST')) return 'Combustible';
  return raw === 'NORMAL' || raw === 'DETALLE' ? 'Detalles del pedido' : raw.replaceAll('_', ' ');
}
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

async function loadSummaries() {
  const next = {};
  await Promise.all(state.data.cotizaciones.map(async quote => {
    try { next[quote.id] = await api('GET', `${endpoints.cotizaciones}/${quote.id}/resumen`); }
    catch (error) { console.error('[IGMAS] No se pudo cargar el resumen oficial', quote.codigo, error); }
  }));
  state.summaries = next;
}

function officialSummary(id) { return state.summaries[String(id)] || state.summaries[id] || null; }
function financialForQuote(id) {
  const summary = officialSummary(id);
  if (!summary) return quoteCalculation(id);
  return {
    ...quoteCalculation(id),
    cd: Number(summary.costosDirectos || 0),
    administrationRate: Number(summary.administracionPorcentaje || 0) / 100,
    contingencyRate: Number(summary.imprevistosPorcentaje || 0) / 100,
    utilityRate: Number(summary.utilidadPorcentaje || 0) / 100,
    ivaRate: Number(summary.ivaPorcentaje || 0) / 100,
    administration: Number(summary.administracion || 0),
    contingencies: Number(summary.imprevistos || 0),
    utility: Number(summary.utilidad || 0),
    iva: Number(summary.iva || 0),
    total: Number(summary.totalCotizacion || 0),
    gastoReal: Number(summary.gastoReal || 0),
    overcost: Number(summary.sobrecosto || 0),
    realUtility: Number(summary.utilidadReal || 0),
    plannedMeters: Number(summary.metrosPlaneados || 0),
    plannedDays: Number(summary.diasPlaneados || 0),
    plannedPerformance: Number(summary.rendimientoPlaneado || 0),
    realMeters: summary.metrosReales == null ? null : Number(summary.metrosReales),
    realDays: summary.diasReales == null ? null : Number(summary.diasReales),
    realPerformance: summary.rendimientoReal == null ? null : Number(summary.rendimientoReal),
    performanceDeviation: summary.desviacionRendimientoPorcentaje == null ? null : Number(summary.desviacionRendimientoPorcentaje),
    officialRubrics: Array.isArray(summary.rubros) ? summary.rubros : [],
  };
}

async function loadData() {
  const requests = Object.entries(endpoints).map(async ([key, path]) => {
    try { state.data[key] = (await api('GET', path)) || []; return { key, ok: true }; }
    catch (error) { state.data[key] = []; return { key, ok: false, error }; }
  });
  const results = await Promise.all(requests);
  const failures = results.filter(result => !result.ok);
  const allFailed = failures.length === results.length;
  failures.forEach(result => console.error('[IGMAS] No se pudo cargar', result.key, result.error));
  if (allFailed) window.setTimeout(() => { if ($('#availability-backdrop')) $('#availability-backdrop').hidden = false; }, 4500);
  else if (failures.length) console.warn(`[IGMAS] ${failures.length} recursos no respondieron; se muestran los datos disponibles.`);
  await loadSummaries();
  renderAll();
}

function setApiStatus(status, label) {
  console.info('[IGMAS] Estado de conexión:', status, label || '');
}

function fuelRateForQuote(id) { const quote = getById('cotizaciones', id); const obra = getById('obras', quote?.idObra); return Number(getById('combustibles', obra?.idConsumoCombustible)?.galonesPorMetro || 0); }
function detailSubtotal(item) { const quantity = Number(item.cantidad || 0); const price = Number(item.precioUnitario || catalogUnitPrice(item.idCatalogo) || 0); const mode = String(item.tipoCalculo || 'NORMAL').toUpperCase(); if (mode === 'DESGASTE') { const life = Number(item.vidaUtilMetros ?? item.vida_util_metros ?? catalogRecord(item.idCatalogo)?.vidaUtilMetros ?? 0); return life > 0 ? (quantity / life) * price : 0; } if (mode === 'COMBUSTIBLE') return quantity * fuelRateForQuote(item.idCotizacion) * price; return quantity * price; }
function normalizeRate(value) { const rate = Number(value || 0); return rate > 1 ? rate / 100 : rate; }
function parameterRate(...codes) { for (const code of codes) { const value = state.data.parametros.find(item => String(item.codigo || '').toUpperCase() === code); if (value) return normalizeRate(value.valor); } return 0; }
function projectTypeForQuote(id) { const quote = getById('cotizaciones', id); const obra = getById('obras', quote?.idObra); return getById('tiposProyecto', obra?.idTipoProyecto); }
function utilityRateForQuote(id) { const project = projectTypeForQuote(id); const projectRate = project?.porcentajeUtilidad ?? project?.utilidad ?? project?.utilidadPorcentaje; if (projectRate !== undefined && projectRate !== null) return normalizeRate(projectRate); const raw = `${project?.codigo || ''} ${project?.nombre || ''}`.toLowerCase(); if (/solo.*mano|mano.*obra/.test(raw)) return parameterRate('UTILIDAD_MANO_OBRA', 'UTILIDAD_CONSTRUCCION_SOLO_MANO_OBRA', 'UTILIDAD_MO'); if (/consult/.test(raw)) return parameterRate('UTILIDAD_CONSULTORIA', 'UTILIDAD_CONSULT'); if (/material/.test(raw)) return parameterRate('UTILIDAD_CON_MATERIALES', 'UTILIDAD_CONSTRUCCION_MATERIALES', 'UTILIDAD_CONSTRUCCION'); return parameterRate('UTILIDAD'); }
function detailRubric(item) { const catalog = catalogRecord(item.idCatalogo); const rubricId = item.idRubro || item.rubroId || catalog?.idRubro || catalog?.rubroId; const rubric = getById('rubros', rubricId); return rubric?.nombre || catalog?.rubro || catalog?.categoria || item.rubro || detailGroup(item); }
function quoteCalculation(id) {
  const details = state.data.detalles.filter(item => String(item.idCotizacion) === String(id));
  const subtotals = details.reduce((groups, item) => { const rubric = detailRubric(item); groups[rubric] = (groups[rubric] || 0) + detailSubtotal(item); return groups; }, {});
  const cd = Object.values(subtotals).reduce((sum, value) => sum + value, 0);
  const administrationRate = parameterRate('ADMINISTRACION', 'ADMIN');
  const contingencyRate = parameterRate('IMPREVISTOS', 'CONTINGENCIA');
  const utilityRate = utilityRateForQuote(id);
  const ivaRate = parameterRate('IVA', 'IVA_UTILIDAD');
  const administration = cd * administrationRate;
  const contingencies = cd * contingencyRate;
  const utility = cd * utilityRate;
  const iva = utility * ivaRate;
  return { details, subtotals, cd, administrationRate, contingencyRate, utilityRate, ivaRate, administration, contingencies, utility, iva, total: cd + administration + contingencies + utility + iva };
}
function quoteDirectTotal(id) { return quoteCalculation(id).cd; }
function quoteTotal(id) { return financialForQuote(id).total; }
function executionForQuote(id) { return state.data.ejecuciones.find(item => String(item.idCotizacion) === String(id)); }
function parameterValue(code) { return Number(state.data.parametros.find(item => String(item.codigo).toUpperCase() === code)?.valor || 0); }
function quotePlannedMeters(id) { const quote = getById('cotizaciones', id); return Number(getById('obras', quote?.idObra)?.metrosPlaneados || 0); }
function catalogUnitPrice(id) { const item = catalogRecord(id); return Number(item?.precioUnitario ?? item?.precio ?? item?.valor ?? item?.precioVenta ?? 0); }

function showRoute(route) {
<<<<<<< HEAD
=======
  state.route = route;
  closeMobileNav();
>>>>>>> ed064b66cc5b071a26dcb80754891eb50d12a292
  $$('.page').forEach(page => page.classList.toggle('is-visible', page.dataset.page === route));
  $$('.nav-btn').forEach(button => button.classList.toggle('is-active', button.dataset.route === route));
  history.replaceState(null, '', route === 'dashboard' ? '/' : `/${route === 'gastos' ? 'gastos-reales' : route}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  renderAll();
}
<<<<<<< HEAD
function bindNavigation() { $$('[data-route]').forEach(button => button.addEventListener('click', event => { event.preventDefault(); showRoute(button.dataset.route); })); }
function routeFromLocation() { const path = window.location.pathname.replace(/^\/+|\/+$/g, ''); return path === 'gastos-reales' ? 'gastos' : ['obras', 'cotizaciones', 'gastos', 'ejecucion', 'parametros'].includes(path) ? path : 'dashboard'; }
=======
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
>>>>>>> ed064b66cc5b071a26dcb80754891eb50d12a292

function renderAll() { renderDashboard(); renderObras(); renderQuotes(); renderExpenses(); renderControl(); renderExecutions(); renderParameters(); }
function obraRow(obra) { const related = state.data.cotizaciones.filter(item => String(item.idObra) === String(obra.id)); const execution = related.map(item => executionForQuote(item.id)).find(Boolean); const progress = execution && Number(obra.metrosPlaneados) ? Math.min(100, Math.round(Number(execution.metrosReales || 0) / Number(obra.metrosPlaneados) * 100)) : 0; return `<tr><td><strong>${escapeHtml(obra.nombre)}</strong></td><td>${badge(obra.estado)}</td><td>${formatNumber(obra.metrosPlaneados)} m · ${formatNumber(obra.diasPlaneados)} d</td><td>${related.length}</td><td><div class="mini-progress"><span style="width:${progress}%"></span></div><small class="progress-label">${progress}%</small></td><td><button class="table-action" data-obra-detail="${obra.id}">Entrar a la obra</button></td></tr>`; }
function renderObras() { const search = ($('#obra-search')?.value || '').trim().toLowerCase(); const items = state.data.obras.filter(item => !search || String(item.nombre || '').toLowerCase().includes(search)); $('#obra-count').textContent = `${items.length} obra${items.length === 1 ? '' : 's'}`; $('#obras-table').innerHTML = items.length ? items.map(obraRow).join('') : `<tr><td colspan="6">${emptyTable('No hay obras registradas', 'Crea una obra para comenzar.')}</td></tr>`; }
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
  const projects = state.data.obras.slice(0, 6);
  $('#dashboard-projects').innerHTML = projects.length ? projects.map(obraRow).join('') : `<tr><td colspan="6">${emptyTable('No hay obras registradas', 'Crea una obra para comenzar.')}</td></tr>`;
}
function renderQuotes() {
  const search = ($('#quote-search')?.value || '').toLowerCase(); const filter = $('#quote-filter')?.value || 'TODAS';
  const items = state.data.cotizaciones.filter(item => (filter === 'TODAS' || item.estado === filter) && `${item.codigo} ${obraName(item.idObra)}`.toLowerCase().includes(search));
  $('#quote-count').textContent = `${items.length} registro${items.length === 1 ? '' : 's'}`;
  $('#quotes-table').innerHTML = items.length ? items.map(item => `<tr><td><strong>${escapeHtml(item.codigo)}</strong></td><td>${escapeHtml(obraName(item.idObra))}</td><td>${formatDate(item.fecha)}</td><td>${badge(item.estado)}</td><td class="money-cell">${formatMoney(quoteTotal(item.id))}</td><td><div class="table-actions"><button class="table-action" data-detail-quote="${item.id}">Ver detalle</button><button class="table-action" data-edit="quote" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="quote" data-id="${item.id}">Borrar</button></div></td></tr>`).join('') : `<tr><td colspan="6">${emptyTable('No hay cotizaciones para mostrar', search || filter !== 'TODAS' ? 'Prueba con otro filtro.' : 'Crea la primera cotización.')}</td></tr>`;
}
function openObra(id) { state.selectedObraId = id; const obra = getById('obras', id); $('#obra-detail-title').textContent = obra?.nombre || 'Obra'; $('#obra-detail-subtitle').textContent = `${formatNumber(obra?.metrosPlaneados)} m planeados · ${formatNumber(obra?.diasPlaneados)} días · ${obra?.estado || ''}`; $('#obra-detail-backdrop').hidden = false; document.body.style.overflow = 'hidden'; renderObraDetail(); }
function renderObraDetail() { const obra = getById('obras', state.selectedObraId); const quotes = state.data.cotizaciones.filter(item => String(item.idObra) === String(state.selectedObraId)); const total = quotes.reduce((sum, item) => sum + quoteTotal(item.id), 0); const execution = quotes.map(item => executionForQuote(item.id)).find(Boolean); $('#obra-summary').innerHTML = `<div class="summary-chip"><span>Presupuesto</span><strong>${formatMoney(total)}</strong></div><div class="summary-chip"><span>Cotizaciones</span><strong>${quotes.length}</strong></div><div class="summary-chip"><span>Avance</span><strong>${execution && obra?.metrosPlaneados ? formatNumber(Number(execution.metrosReales || 0) / Number(obra.metrosPlaneados) * 100, 0) : 0}%</strong></div>`; $('#obra-quote-count').textContent = `${quotes.length} cotización${quotes.length === 1 ? '' : 'es'}`; $('#obra-quote-list').innerHTML = quotes.length ? quotes.map(quote => { const details = state.data.detalles.filter(item => String(item.idCotizacion) === String(quote.id)); return `<article class="obra-quote-card"><div><span class="code-chip">${escapeHtml(quote.codigo)}</span><h3>${escapeHtml(quote.observacion || 'Cotización de la obra')}</h3><small>${formatDate(quote.fecha)} · ${details.length} detalle${details.length === 1 ? '' : 's'}</small></div><div class="obra-quote-actions"><strong>${formatMoney(quoteTotal(quote.id))}</strong><button class="table-action" data-detail-quote="${quote.id}">Ver detalles</button></div></article>`; }).join('') : emptyRow('Esta obra aún no tiene cotizaciones', 'Crea la primera cotización desde este panel.'); }
function closeObraDetail() { $('#obra-detail-backdrop').hidden = true; document.body.style.overflow = ''; }
function renderExpenses() {
  const search = ($('#expense-search')?.value || '').toLowerCase(); const items = state.data.gastos.filter(item => `${quoteLabel(item.idCotizacion)} ${rubricName(item.idRubro)} ${item.observacion || ''}`.toLowerCase().includes(search));
  $('#expense-count').textContent = `${items.length} registro${items.length === 1 ? '' : 's'}`;
  $('#expenses-table').innerHTML = items.length ? items.map(item => `<tr><td><strong>${escapeHtml(quoteLabel(item.idCotizacion))}</strong><small class="cell-sub">${escapeHtml(obraName(getById('cotizaciones', item.idCotizacion)?.idObra))}</small></td><td>${escapeHtml(rubricName(item.idRubro))}</td><td class="money-cell">${formatMoney(item.valorReal)}</td><td>${escapeHtml(item.observacion || '—')}</td><td><div class="table-actions"><button class="table-action" data-edit="expense" data-id="${item.id}">Editar</button><button class="table-action danger" data-delete="expense" data-id="${item.id}">Borrar</button></div></td></tr>`).join('') : `<tr><td colspan="5">${emptyTable('Aún no hay gastos reales', 'Registra el primer valor ejecutado por rubro.')}</td></tr>`;
}
function actualRubricsForQuote(id) { return state.data.gastos.filter(item => String(item.idCotizacion) === String(id)).reduce((groups, item) => { const name = rubricName(item.idRubro); groups[name] = (groups[name] || 0) + Number(item.valorReal || 0); return groups; }, {}); }
function controlBadge(deviation, official = '') { const normalized = String(official || '').toUpperCase(); const level = normalized === 'ROJO' ? 'bad' : normalized === 'AMARILLO' ? 'warning' : normalized === 'VERDE' ? 'good' : deviation <= 0 ? 'good' : deviation <= 10 ? 'warning' : 'bad'; const label = level === 'good' ? 'Verde' : level === 'warning' ? 'Amarillo' : 'Rojo'; return `<span class="control-badge ${level}"><i></i>${label}</span>`; }
function renderControl() {
  const selector = $('#control-quote'); const kpis = $('#control-kpis'); const table = $('#control-table');
  if (!selector || !kpis || !table) return;
  const quotes = state.data.cotizaciones;
  if (!quotes.length) { selector.innerHTML = '<option value="">No hay cotizaciones</option>'; selector.disabled = true; kpis.innerHTML = ''; table.innerHTML = `<tr><td colspan="6">${emptyTable('Sin cotizaciones para controlar', 'Crea una cotización y registra sus gastos reales.')}</td></tr>`; return; }
  selector.disabled = false;
  if (!quotes.some(item => String(item.id) === String(state.controlQuoteId))) state.controlQuoteId = quotes[0].id;
  selector.innerHTML = quotes.map(item => `<option value="${item.id}" ${String(item.id) === String(state.controlQuoteId) ? 'selected' : ''}>${escapeHtml(item.codigo)} · ${escapeHtml(obraName(item.idObra))}</option>`).join('');
  const id = state.controlQuoteId;
  const calculation = financialForQuote(id); const actual = actualRubricsForQuote(id);
  const rows = calculation.officialRubrics?.length ? calculation.officialRubrics.map(item => ({ name: item.rubro, budget: Number(item.valorPresupuestado || 0), real: Number(item.valorReal || 0), difference: Number(item.diferencia || 0), deviation: Number(item.porcentajeDiferencia || 0), semaforo: item.semaforo || '' })) : [...new Set([...state.data.rubros.map(item => item.nombre), ...Object.keys(calculation.subtotals), ...Object.keys(actual)])].filter(Boolean).map(name => { const budget = Number(calculation.subtotals[name] || 0); const real = Number(actual[name] || 0); const difference = real - budget; const deviation = budget > 0 ? difference / budget * 100 : real > 0 ? 100 : 0; return { name, budget, real, difference, deviation, semaforo: '' }; });
  table.innerHTML = rows.length ? rows.map(row => `<tr><td><strong>${escapeHtml(row.name)}</strong></td><td class="money-cell">${formatMoney(row.budget)}</td><td class="money-cell">${formatMoney(row.real)}</td><td class="money-cell ${row.difference > 0 ? 'variance-up' : row.difference < 0 ? 'variance-down' : ''}">${row.difference > 0 ? '+' : ''}${formatMoney(row.difference)}</td><td class="${row.deviation > 0 ? 'variance-up' : row.deviation < 0 ? 'variance-down' : ''}">${row.deviation > 0 ? '+' : ''}${formatNumber(row.deviation, 2)}%</td><td>${controlBadge(row.deviation, row.semaforo)}</td></tr>`).join('') : `<tr><td colspan="6">${emptyTable('Sin rubros para comparar', 'Añade detalles y gastos reales a esta cotización.')}</td></tr>`;
  const realDirect = calculation.gastoReal ?? rows.reduce((sum, row) => sum + row.real, 0); const overcost = calculation.overcost ?? (realDirect - calculation.cd); const utilityReal = calculation.realUtility ?? (calculation.utility - Math.max(0, overcost - calculation.contingencies)); const quote = getById('cotizaciones', id); const obra = getById('obras', quote?.idObra); const execution = executionForQuote(id); const plannedPerformance = calculation.plannedPerformance || (obra?.diasPlaneados > 0 ? Number(obra.metrosPlaneados || 0) / Number(obra.diasPlaneados) : 0); const realPerformance = calculation.realPerformance ?? (execution?.diasReales > 0 ? Number(execution.metrosReales || 0) / Number(execution.diasReales) : 0); const performanceDeviation = calculation.performanceDeviation ?? (plannedPerformance > 0 && execution ? (realPerformance / plannedPerformance - 1) * 100 : null);
  kpis.innerHTML = `<article class="control-kpi"><span>CD presupuestado</span><strong>${formatMoney(calculation.cd)}</strong><small>Costos directos</small></article><article class="control-kpi"><span>Gasto real</span><strong>${formatMoney(realDirect)}</strong><small>${overcost > 0 ? 'Sobrecosto' : 'Ahorro'}: ${overcost > 0 ? '+' : ''}${formatMoney(overcost)}</small></article><article class="control-kpi"><span>Utilidad real</span><strong>${formatMoney(utilityReal)}</strong><small>Imprevistos absorbidos primero</small></article><article class="control-kpi"><span>Rendimiento</span><strong>${realPerformance ? `${formatNumber(realPerformance)} m/día` : 'Pendiente'}</strong><small>${performanceDeviation === null ? 'Registra la ejecución real' : `${performanceDeviation > 0 ? '+' : ''}${formatNumber(performanceDeviation)}% vs plan (${formatNumber(plannedPerformance)} m/día)`}</small></article>`;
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
function nextQuoteCode() {
  const year = new Date().getFullYear();
  const used = state.data.cotizaciones.map(item => String(item.codigo || '').match(/(\d+)$/)?.[1]).filter(Boolean).map(Number);
  return `COT-${year}-${String(Math.max(0, ...used, 0) + 1).padStart(3, '0')}`;
}
function openModal(type, id = null, extra = {}) {
  const collection = type === 'obra' ? 'obras' : type === 'quote' ? 'cotizaciones' : type === 'expense' ? 'gastos' : type === 'execution' ? 'ejecuciones' : 'parametros';
  const item = id ? getById(collection, id) : null;
  const form = $('#modal-form'); const modal = $('#modal-backdrop'); const title = $('#modal-title'); const eyebrow = $('#modal-eyebrow');
  form.dataset.type = type; form.dataset.id = id || ''; form.dataset.extra = JSON.stringify(extra); eyebrow.textContent = `${type === 'obra' ? 'módulo 01' : type === 'quote' ? 'módulo 02' : type === 'expense' ? 'módulo 03' : type === 'execution' ? 'módulo 04' : 'módulo 05'} / formulario`; title.textContent = `${id ? 'Editar' : 'Nueva'} ${type === 'obra' ? 'obra' : type === 'quote' ? 'cotización' : type === 'expense' ? 'gasto real' : type === 'execution' ? 'registro de ejecución' : 'parámetro'}`;
  if (type === 'obra') form.innerHTML = field('nombre', 'Nombre de la obra', `<input id="form-nombre" required maxlength="150" value="${escapeHtml(item?.nombre || '')}" placeholder="Ej. Perforación para anclajes">`) + field('tipo-proyecto', 'Tipo de proyecto', `<select id="form-tipo-proyecto" required><option value="">Selecciona un tipo…</option>${selectOptions(state.data.tiposProyecto, 'nombre', item?.idTipoProyecto)}</select>`) + field('consumo-combustible', 'Consumo de combustible', `<select id="form-consumo-combustible" required><option value="">Selecciona diámetro…</option>${state.data.combustibles.map(option => `<option value="${option.id}" ${String(option.id) === String(item?.idConsumoCombustible) ? 'selected' : ''}>${formatNumber(option.diametroPulgadas, 2)} pulgadas · ${formatNumber(option.galonesPorMetro, 4)} gal/m</option>`).join('')}</select>`) + field('metros-planeados', 'Metros planeados', `<input id="form-metros-planeados" type="number" min="0.01" step="0.01" required value="${item?.metrosPlaneados ?? ''}" placeholder="Ej. 120">`) + field('dias-planeados', 'Días planeados', `<input id="form-dias-planeados" type="number" min="0.01" step="0.01" required value="${item?.diasPlaneados ?? ''}" placeholder="Ej. 6">`) + `<div class="form-field full auto-state-note"><span class="form-hint">El estado se actualiza según las cotizaciones activas y su ejecución.</span></div>`;
  if (type === 'quote') form.innerHTML = field('obra', 'Obra relacionada', `<select id="form-obra" required><option value="">Selecciona una obra…</option>${selectOptions(state.data.obras, 'nombre', extra.obraId || item?.idObra)}</select>`) + field('codigo', 'Código de cotización', `<input id="form-codigo" required maxlength="50" readonly value="${escapeHtml(item?.codigo || nextQuoteCode())}">`, false, id ? 'El código identifica la cotización y no se puede cambiar.' : 'Se asigna para evitar duplicados.') + field('fecha', 'Fecha', `<input id="form-fecha" type="date" required value="${item?.fecha || todayISO()}">`) + field('estado', 'Estado', `<select id="form-estado" required><option ${item?.estado === 'BORRADOR' || !item ? 'selected' : ''}>BORRADOR</option><option ${item?.estado === 'APROBADA' ? 'selected' : ''}>APROBADA</option><option ${item?.estado === 'CANCELADA' ? 'selected' : ''}>CANCELADA</option></select>`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="Notas de la cotización…">${escapeHtml(item?.observacion || '')}</textarea>`, true);
  if (type === 'expense') form.innerHTML = field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona una cotización…</option>${selectOptions(state.data.cotizaciones, 'codigo', item?.idCotizacion)}</select>`) + field('rubro', 'Rubro', `<select id="form-rubro" required><option value="">Selecciona un rubro…</option>${selectOptions(state.data.rubros, 'nombre', item?.idRubro)}</select>`) + field('valor', 'Valor real', `<input id="form-valor" type="number" min="0" step="0.01" required value="${item?.valorReal ?? ''}">`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="¿Qué ocurrió en este rubro?">${escapeHtml(item?.observacion || '')}</textarea>`, true);
  if (type === 'execution') { const selectedQuote = item?.idCotizacion || extra.quoteId; form.innerHTML = field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona una cotización…</option>${selectOptions(state.data.cotizaciones, 'codigo', selectedQuote)}</select>`) + field('dias', 'Días reales', `<input id="form-dias" type="number" min="0.01" step="0.01" required value="${item?.diasReales ?? ''}">`) + field('metros', 'Metros reales', `<input id="form-metros" type="number" min="0" step="0.01" required value="${item?.metrosReales ?? ''}">`) + field('fecha', 'Fecha de ejecución', `<input id="form-fecha" type="date" value="${item?.fechaEjecucion || todayISO()}">`) + field('observacion', 'Observación', `<textarea id="form-observacion" maxlength="250" placeholder="Notas del avance…">${escapeHtml(item?.observacion || '')}</textarea>`, true); }
  if (type === 'parameter') form.innerHTML = field('codigo', 'Código', `<input id="form-codigo" required maxlength="50" value="${escapeHtml(item?.codigo || '')}" placeholder="ADMINISTRACION">`) + field('nombre', 'Nombre', `<input id="form-nombre" required maxlength="80" value="${escapeHtml(item?.nombre || '')}" placeholder="Administración">`) + field('valor', 'Valor decimal', `<input id="form-valor" type="number" min="0" step="0.000001" required value="${item?.valor ?? ''}">`, false, 'Ejemplo: 0.10 representa 10%.') + field('descripcion', 'Descripción', `<textarea id="form-descripcion" maxlength="200" placeholder="Cómo se usa este valor…">${escapeHtml(item?.descripcion || '')}</textarea>`, true);
  const submitLabel = id ? 'Guardar cambios' : type === 'quote' ? 'Crear y añadir detalles' : type === 'obra' ? 'Crear obra' : 'Crear registro';
  form.insertAdjacentHTML('beforeend', `<div class="form-submit"><button type="button" class="ghost-btn" id="cancel-form">Cancelar</button><button type="submit" class="primary-btn">${submitLabel}</button></div>`);
  modal.hidden = false; document.body.style.overflow = 'hidden'; $('#form-' + (type === 'obra' ? 'nombre' : type === 'quote' ? 'obra' : type === 'expense' || type === 'execution' ? 'cotizacion' : 'codigo'))?.focus();
}
function closeModal() { $('#modal-backdrop').hidden = true; document.body.style.overflow = ''; }

async function submitModal(event) {
  event.preventDefault(); const form = event.currentTarget; const type = form.dataset.type; const id = form.dataset.id; const method = id ? 'PUT' : 'POST'; const pathBase = type === 'obra' ? endpoints.obras : type === 'quote' ? endpoints.cotizaciones : type === 'expense' ? endpoints.gastos : type === 'execution' ? endpoints.ejecuciones : endpoints.parametros;
  if (type === 'detail') return;
  let body;
  if (type === 'obra') body = { nombre: $('#form-nombre').value.trim(), idTipoProyecto: Number($('#form-tipo-proyecto').value), idConsumoCombustible: Number($('#form-consumo-combustible').value), metrosPlaneados: Number($('#form-metros-planeados').value), diasPlaneados: Number($('#form-dias-planeados').value), estado: 'BORRADOR' };
  if (type === 'quote') body = { idObra: Number($('#form-obra').value), codigo: $('#form-codigo').value.trim(), fecha: $('#form-fecha').value, estado: $('#form-estado').value, observacion: $('#form-observacion').value.trim() || null };
  if (type === 'expense') body = { idCotizacion: Number($('#form-cotizacion').value), idRubro: Number($('#form-rubro').value), valorReal: Number($('#form-valor').value), observacion: $('#form-observacion').value.trim() || null };
  if (type === 'execution') body = { idCotizacion: Number($('#form-cotizacion').value), diasReales: Number($('#form-dias').value), metrosReales: Number($('#form-metros').value), fechaEjecucion: $('#form-fecha').value || null, observacion: $('#form-observacion').value.trim() || null };
  if (type === 'parameter') body = { codigo: $('#form-codigo').value.trim(), nombre: $('#form-nombre').value.trim(), valor: Number($('#form-valor').value), descripcion: $('#form-descripcion').value.trim() || null };
  try {
    const saved = await api(method, `${pathBase}${id ? `/${id}` : ''}`, body);
    closeModal();
    toast(`${typeLabel(type)} ${id ? 'actualizado' : 'creado'} correctamente.`, 'success');
    await loadData();
    if (type === 'obra') showRoute('obras');
    if (type === 'execution') showRoute('ejecucion');
    if (type === 'quote' && !id) {
      const createdId = saved?.id || state.data.cotizaciones.find(item => item.codigo === body.codigo)?.id;
      showRoute('cotizaciones');
      if (createdId) openDetail(createdId);
      else toast('Cotización creada. Selecciónala en la tabla para añadir sus detalles.', 'info');
    }
  } catch (error) { console.error('[IGMAS] No se pudo guardar el registro', error); toast('No se pudo completar la operación. Inténtalo de nuevo.', 'error'); }
}
function typeLabel(type) { return type === 'obra' ? 'Obra' : type === 'quote' ? 'Cotización' : type === 'expense' ? 'Gasto real' : type === 'execution' ? 'Ejecución' : 'Parámetro'; }

function requestConfirm(message) { return new Promise(resolve => { confirmResolver = resolve; $('#confirm-message').textContent = message; $('#confirm-backdrop').hidden = false; document.body.style.overflow = 'hidden'; $('#confirm-action').focus(); }); }
function closeConfirm(answer = false) { $('#confirm-backdrop').hidden = true; document.body.style.overflow = ''; if (confirmResolver) { const resolve = confirmResolver; confirmResolver = null; resolve(answer); } }
async function deleteItem(type, id) { const collection = type === 'quote' ? 'cotizaciones' : type === 'expense' ? 'gastos' : type === 'execution' ? 'ejecuciones' : 'parametros'; const path = type === 'quote' ? endpoints.cotizaciones : type === 'expense' ? endpoints.gastos : type === 'execution' ? endpoints.ejecuciones : endpoints.parametros; const item = getById(collection, id); if (!item || !(await requestConfirm(`¿Eliminar ${typeLabel(type).toLowerCase()}? Esta acción no se puede deshacer.`))) return; try { await api('DELETE', `${path}/${id}`); toast(`${typeLabel(type)} eliminado correctamente.`, 'success'); await loadData(); } catch (error) { console.error('[IGMAS] No se pudo eliminar el registro', error); toast('No se pudo completar la eliminación. Inténtalo de nuevo.', 'error'); } }

function openDetail(id) { closeObraDetail(); state.selectedQuoteId = id; const quote = getById('cotizaciones', id); $('#detail-title').textContent = quote?.codigo || 'Cotización'; $('#detail-subtitle').textContent = `${obraName(quote?.idObra)} · ${formatDate(quote?.fecha)} · ${quote?.estado || ''}`; $('#detail-backdrop').hidden = false; document.body.style.overflow = 'hidden'; renderDetail(); }
function renderDetail() {
  const id = state.selectedQuoteId;
  const details = state.data.detalles.filter(item => String(item.idCotizacion) === String(id));
  const search = ($('#detail-search')?.value || '').trim().toLowerCase();
  const filtered = details.filter(item => !search || detailSearchText(item).includes(search));
  const calculation = financialForQuote(id);
  const total = calculation.total;
  $('#detail-total-value').textContent = formatMoney(total);
  $('#detail-count').textContent = `${filtered.length} detalle${filtered.length === 1 ? '' : 's'}${search ? ` de ${details.length}` : ''}`;
  const rubricRows = Object.entries(calculation.subtotals).map(([rubric, value]) => `<div><span>${escapeHtml(rubric)}</span><strong>${formatMoney(value)}</strong></div>`).join('');
  $('#detail-breakdown').innerHTML = `${rubricRows}<div class="breakdown-total"><span>Costos directos (CD)</span><strong>${formatMoney(calculation.cd)}</strong></div><div><span>Administración (${formatNumber(calculation.administrationRate * 100, 2)}%)</span><strong>${formatMoney(calculation.administration)}</strong></div><div><span>Imprevistos (${formatNumber(calculation.contingencyRate * 100, 2)}%)</span><strong>${formatMoney(calculation.contingencies)}</strong></div><div><span>Utilidad (${formatNumber(calculation.utilityRate * 100, 2)}%)</span><strong>${formatMoney(calculation.utility)}</strong></div><div><span>IVA sobre utilidad (${formatNumber(calculation.ivaRate * 100, 2)}%)</span><strong>${formatMoney(calculation.iva)}</strong></div><div class="breakdown-grand"><span>Total cotización</span><strong>${formatMoney(calculation.total)}</strong></div>`;
  if (!filtered.length) {
    $('#detail-lines-list').innerHTML = emptyRow(search ? 'No hay detalles con esa búsqueda' : 'Esta cotización aún no tiene detalles', search ? 'Prueba con el nombre, diámetro o rubro.' : 'Añade el primer detalle del pedido.');
    return;
  }
  const groups = filtered.reduce((acc, item) => { const key = detailGroup(item); (acc[key] ||= []).push(item); return acc; }, {});
  $('#detail-lines-list').innerHTML = Object.entries(groups).map(([group, items]) => `<section class="detail-group"><div class="detail-group-head"><strong>${escapeHtml(group)}</strong><span>${items.length} detalle${items.length === 1 ? '' : 's'}</span></div>${items.map(item => { const label = catalogName(item.idCatalogo); const record = catalogRecord(item.idCatalogo); const unit = record?.unidad || item.unidad || 'u'; const mode = String(item.tipoCalculo || '').toUpperCase(); const isWear = mode === 'DESGASTE'; const life = item.vidaUtilMetros ?? item.vida_util_metros ?? record?.vidaUtilMetros; const quantity = isWear ? `${formatNumber(item.cantidad, 2)} m / ${formatNumber(life, 2)} m vida` : mode === 'COMBUSTIBLE' ? `${formatNumber(item.cantidad, 2)} m de obra` : `${formatNumber(item.cantidad, 4)} ${escapeHtml(unit)}`; return `<div class="detail-row"><strong title="${escapeHtml(label)}">${escapeHtml(label)}</strong><span>${quantity}</span><span>${formatMoney(item.precioUnitario || catalogUnitPrice(item.idCatalogo))}</span><span class="line-total">${formatMoney(detailSubtotal(item))}</span><button class="table-action danger" data-delete-detail="${item.id}" aria-label="Eliminar detalle">×</button></div>`; }).join('')}</section>`).join('');
}
function closeDetail() { $('#detail-backdrop').hidden = true; document.body.style.overflow = ''; }
function reportMoney(value) { return formatMoney(value); }
function reportRowsForQuote(id) {
  const calculation = financialForQuote(id);
  if (calculation.officialRubrics?.length) return calculation.officialRubrics.map(row => ({ name: row.rubro, budget: Number(row.valorPresupuestado || 0), real: Number(row.valorReal || 0), difference: Number(row.diferencia || 0), deviation: Number(row.porcentajeDiferencia || 0), semaforo: row.semaforo || '' }));
  const actual = actualRubricsForQuote(id);
  return Object.entries(calculation.subtotals).map(([name, budget]) => ({ name, budget, real: Number(actual[name] || 0), difference: Number(actual[name] || 0) - budget, deviation: budget ? (Number(actual[name] || 0) - budget) / budget * 100 : 0, semaforo: '' }));
}
async function pdfLogoDataUrl() {
  const svgUrl = new URL('assets/logo-horizontal.svg', document.baseURI).href;
  const rasterize = (source, revoke = false) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      const ratio = image.naturalWidth && image.naturalHeight ? image.naturalWidth / image.naturalHeight : 5.22;
      canvas.width = 1200;
      canvas.height = Math.round(canvas.width / ratio);
      const context = canvas.getContext('2d');
      // Aplanar sobre blanco evita que ciertos visores PDF oculten el logo por su máscara alfa.
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (revoke) URL.revokeObjectURL(source);
      resolve(canvas.toDataURL('image/jpeg', 0.96));
    };
    image.onerror = () => {
      if (revoke) URL.revokeObjectURL(source);
      reject(new Error(`No se pudo renderizar el logo: ${source}`));
    };
    image.src = source;
  });
  try {
    const response = await fetch(svgUrl, { cache: 'no-store' });
    if (!response.ok) throw new Error(`Respuesta ${response.status} al cargar ${svgUrl}`);
    const blob = await response.blob();
    return await rasterize(URL.createObjectURL(blob), true);
  } catch (error) {
    console.warn('[IGMAS] Conversión del SVG por blob falló; se intenta cargar el logo directamente.', error);
    try { return await rasterize(svgUrl); }
    catch (fallbackError) { console.error('[IGMAS] No se pudo preparar el logo para el PDF', fallbackError); return null; }
  }
}
function pdfHeader(doc, logo, title, subtitle) {
  if (logo) doc.addImage(logo, 'JPEG', 14, 10, 64, 13);
  doc.setDrawColor(174, 196, 0); doc.setLineWidth(1.2); doc.line(14, 27, 196, 27);
  doc.setTextColor(23, 52, 61); doc.setFont('helvetica', 'bold'); doc.setFontSize(17); doc.text(title, 14, 39);
  doc.setTextColor(104, 119, 123); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.text(subtitle, 14, 46); doc.text(`Generado: ${formatDate(todayISO())}`, 196, 46, { align: 'right' });
  return 54;
}
function pdfPageBrand(doc, logo, title) {
  if (logo) doc.addImage(logo, 'JPEG', 14, 7, 48, 10);
  doc.setTextColor(104, 119, 123); doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(title, 68, 13);
  doc.setDrawColor(174, 196, 0); doc.setLineWidth(.7); doc.line(14, 21, 196, 21);
}
function pdfSectionTitle(doc, text, y) { doc.setTextColor(21, 155, 208); doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text(text, 14, y); return y + 6; }
function pdfTable(doc, head, body, y, options = {}) {
  doc.autoTable({ startY: y, head: [head], body, margin: { top: 28, left: 14, right: 14 }, theme: 'grid', styles: { font: 'helvetica', fontSize: 8, cellPadding: 2.5, textColor: [32, 40, 43] }, headStyles: { fillColor: [21, 155, 208], textColor: [255, 255, 255], fontStyle: 'bold' }, alternateRowStyles: { fillColor: [245, 248, 248] }, columnStyles: options.columnStyles || {}, didDrawPage: () => { const page = doc.internal.getCurrentPageInfo?.().pageNumber || 1; if (page > 1) pdfPageBrand(doc, doc.__igmasLogo, doc.__igmasTitle); } });
  return (doc.lastAutoTable?.finalY || y) + 9;
}
async function createPdfDocument(title, subtitle, filename, builder) {
  const PDF = window.jspdf?.jsPDF;
  if (!PDF) { toast('No se cargó jsPDF. Revisa que jspdf.umd.min.js esté en la carpeta.', 'error'); return; }
  const doc = new PDF({ unit: 'mm', format: 'a4', compress: true });
  if (typeof doc.autoTable !== 'function') { toast('No se activó el complemento de tablas PDF. Revisa jspdf.plugin.autotable.min.js.', 'error'); console.error('[IGMAS] AutoTable no está registrado sobre jsPDF.'); return; }
  const logo = await pdfLogoDataUrl();
  doc.__igmasLogo = logo; doc.__igmasTitle = title;
  let y = pdfHeader(doc, logo, title, subtitle);
  await builder(doc, y);
  doc.save(filename);
  toast(`${title} descargado correctamente.`, 'success');
}
async function printQuoteReport(id) {
  const quote = getById('cotizaciones', id); const obra = getById('obras', quote?.idObra); if (!quote) return;
  const c = financialForQuote(id); const details = state.data.detalles.filter(item => String(item.idCotizacion) === String(id));
  await createPdfDocument(`Cotización ${quote.codigo}`, `Obra: ${obra?.nombre || '—'} · Estado: ${quote.estado || '—'}`, `IGMAS-cotizacion-${quote.codigo}.pdf`, async (doc, y) => {
    doc.setTextColor(32, 40, 43); doc.setFontSize(9); doc.text(`Fecha: ${formatDate(quote.fecha)}`, 14, y); y += 9;
    y = pdfTable(doc, ['Indicador', 'Valor'], [['Costos directos', reportMoney(c.cd)], ['Administración', reportMoney(c.administration)], ['Imprevistos', reportMoney(c.contingencies)], ['Utilidad', reportMoney(c.utility)], ['IVA', reportMoney(c.iva)], ['TOTAL COTIZACIÓN', reportMoney(c.total)]], y, { columnStyles: { 1: { halign: 'right' } } });
    y = pdfSectionTitle(doc, 'Detalles de la cotización', y);
    const detailRows = details.map(item => [catalogName(item.idCatalogo), item.tipoCalculo || 'NORMAL', formatNumber(item.cantidad, 4), reportMoney(item.precioUnitario || catalogUnitPrice(item.idCatalogo)), reportMoney(detailSubtotal(item))]);
    y = pdfTable(doc, ['Detalle', 'Tipo', 'Cantidad', 'Precio unitario', 'Subtotal'], detailRows.length ? detailRows : [['Sin detalles registrados', '', '', '', '']], y, { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } });
    y = pdfSectionTitle(doc, 'Subtotales por rubro', y);
    const rubricRows = Object.entries(c.subtotals).map(([name, value]) => [name, reportMoney(value)]);
    pdfTable(doc, ['Rubro', 'Presupuesto'], rubricRows.length ? rubricRows : [['Sin rubros', '—']], y, { columnStyles: { 1: { halign: 'right' } } });
  });
}
async function printObraReport(id, closure = false) {
  const obra = getById('obras', id); if (!obra) return;
  const quotes = state.data.cotizaciones.filter(item => String(item.idObra) === String(id));
  const title = closure ? 'Informe de cierre de obra' : 'Informe completo de obra';
  await createPdfDocument(title, `${obra.nombre} · Estado: ${obra.estado || '—'}`, `IGMAS-${closure ? 'cierre' : 'obra'}-${String(obra.nombre).replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '')}.pdf`, async (doc, y) => {
    y = pdfTable(doc, ['Indicador', 'Valor'], [['Estado', obra.estado || '—'], ['Metros planeados', `${formatNumber(obra.metrosPlaneados)} m`], ['Días planeados', `${formatNumber(obra.diasPlaneados)} d`], ['Cotizaciones', String(quotes.length)], ['Cotizaciones activas', String(quotes.filter(q => q.estado !== 'CANCELADA').length)], ['Presupuesto consolidado', reportMoney(quotes.reduce((sum, q) => sum + financialForQuote(q.id).total, 0))]], y, { columnStyles: { 1: { halign: 'right' } } });
    y = pdfSectionTitle(doc, closure ? 'Comparación final por cotización' : 'Cotizaciones de la obra', y);
    const quoteRows = quotes.map(quote => { const c = financialForQuote(quote.id); const execution = executionForQuote(quote.id); return [quote.codigo, quote.estado || '—', reportMoney(c.total), execution ? `${formatNumber(execution.metrosReales)} m / ${formatNumber(execution.diasReales)} d` : 'Sin ejecución', reportMoney(c.gastoReal || 0), reportMoney(c.overcost || 0)]; });
    y = pdfTable(doc, ['Código', 'Estado', 'Presupuesto', 'Ejecución', 'Gasto real', 'Sobrecosto'], quoteRows.length ? quoteRows : [['Sin cotizaciones', '', '', '', '', '']], y, { columnStyles: { 2: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } } });
    if (closure) {
      if (y > 245) { doc.addPage(); y = 20; }
      y = pdfSectionTitle(doc, 'Control final por rubro', y);
      const rows = quotes.flatMap(quote => reportRowsForQuote(quote.id).map(row => [quote.codigo, row.name, reportMoney(row.budget), reportMoney(row.real), reportMoney(row.difference), row.semaforo || '—']));
      pdfTable(doc, ['Cotización', 'Rubro', 'Presupuesto', 'Real', 'Diferencia', 'Semáforo'], rows.length ? rows : [['Sin datos', '', '', '', '', '']], y, { columnStyles: { 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' } } });
    }
  });
}

function updateWearPreview() {
  const preview = $('#detail-wear-preview');
  if (!preview) return;
  const price = catalogUnitPrice($('#form-catalogo')?.value);
  const usefulLife = Number($('#form-vida-util')?.value || 0);
  const consumption = Number($('#form-consumo-desgaste')?.value || 0);
  if (!price || !usefulLife || !consumption) {
    preview.innerHTML = 'La vida útil viene del catálogo. Selecciona una herramienta con vida útil y confirma los metros de esta cotización.';
    return;
  }
  const proportion = consumption / usefulLife;
  const total = price * proportion;
  preview.innerHTML = `<strong>Desgaste aplicado: ${formatNumber(proportion * 100, 2)}%</strong><span>${formatNumber(consumption)} m ÷ ${formatNumber(usefulLife)} m × ${formatMoney(price)} = <b>${formatMoney(total)}</b></span>`;
}
async function submitDetail(event) {
  event.preventDefault();
  const mode = $('#form-tipo').value;
  let quantity;
  if (mode === 'DESGASTE') {
    const usefulLife = Number($('#form-vida-util').value);
    const consumption = Number($('#form-consumo-desgaste').value);
    if (!usefulLife || usefulLife <= 0 || !consumption || consumption <= 0) { toast('El catálogo debe tener vida útil y la cotización debe tener metros consumidos.', 'error'); return; }
    quantity = Number(consumption.toFixed(4));
  } else {
    quantity = Number($('#form-cantidad').value);
    if (!quantity || quantity <= 0) { toast('Indica una cantidad válida para este detalle.', 'error'); return; }
  }
  const body = { idCotizacion: Number($('#form-cotizacion').value), idCatalogo: Number($('#form-catalogo').value), cantidad: quantity, tipoCalculo: mode };
  try { await api('POST', endpoints.detalles, body); closeModal(); toast(mode === 'DESGASTE' ? 'Desgaste proporcional añadido correctamente.' : 'Detalle añadido correctamente.', 'success'); await loadData(); openDetail(state.selectedQuoteId); } catch (error) { console.error('[IGMAS] No se pudo guardar el detalle', error); toast('No se pudo guardar el detalle. Inténtalo de nuevo.', 'error'); }
}
function detailCatalogOptions(mode, selected = '') { const all = state.data.catalogo.filter(item => item.activo !== false && catalogMode(item) === mode); return selectOptions(all, 'nombre', selected); }
function syncWearFields() { const record = catalogRecord($('#form-catalogo')?.value); const life = Number(record?.vidaUtilMetros ?? record?.vida_util_metros ?? 0); const lifeInput = $('#form-vida-util'); const consumption = $('#form-consumo-desgaste'); if (lifeInput) { lifeInput.value = life || ''; lifeInput.readOnly = true; lifeInput.placeholder = life ? 'Vida útil definida en el catálogo' : 'Este artículo no tiene vida útil'; } const planned = quotePlannedMeters($('#form-cotizacion')?.value); if (consumption && planned > 0) { consumption.value = planned; consumption.readOnly = true; consumption.title = 'Se toma de los metros planeados de la obra'; } updateWearPreview(); }
function updateDetailMode() { const mode = $('#form-tipo')?.value; const quantityField = $('#detail-quantity-field'); const quantity = $('#form-cantidad'); const label = $('#detail-quantity-label'); const hint = $('#detail-quantity-hint'); const wearFields = $('#detail-wear-fields'); if (!mode || !quantityField || !quantity) return; const planned = quotePlannedMeters($('#form-cotizacion')?.value); const autoMode = mode === 'DESGASTE'; quantityField.hidden = autoMode; quantity.required = !autoMode; quantity.readOnly = mode === 'COMBUSTIBLE' && planned > 0; quantity.value = autoMode ? '' : ''; if (wearFields) wearFields.hidden = !autoMode; if (label) label.textContent = mode === 'COMBUSTIBLE' ? 'Metros de obra para combustible' : 'Cantidad del detalle'; hint.textContent = mode === 'COMBUSTIBLE' ? 'La base de datos usa metros; aplica galones por metro según la obra.' : 'Indica las unidades o cantidades del pedido.'; const catalog = $('#form-catalogo'); const current = catalog.value; catalog.innerHTML = `<option value="">Selecciona un detalle…</option>${detailCatalogOptions(mode, current)}`; if (current && [...catalog.options].some(option => option.value === current)) catalog.value = current; if (mode === 'COMBUSTIBLE' && planned > 0) quantity.value = planned; syncWearFields(); }
function syncDetailTypeFromCatalog() { const selected = $('#form-catalogo')?.selectedOptions?.[0]?.textContent?.toLowerCase() || ''; const record = catalogRecord($('#form-catalogo')?.value); if ((/broca|disco|herramienta|desgaste/.test(selected) || Number(record?.vidaUtilMetros ?? record?.vida_util_metros ?? 0) > 0) && $('#form-tipo').value !== 'DESGASTE') { $('#form-tipo').value = 'DESGASTE'; updateDetailMode(); toast('Este detalle tiene vida útil y se reconoce como desgaste.', 'info'); } }
function openDetailModal() { closeDetail(); const form = $('#modal-form'); form.dataset.type = 'detail'; form.dataset.id = ''; $('#modal-eyebrow').textContent = 'módulo 02 / detalle'; $('#modal-title').textContent = 'Añadir nuevo detalle'; form.innerHTML = field('tipo', '¿Qué vas a agregar?', `<select id="form-tipo" required><option value="">Selecciona una opción…</option><option value="NORMAL">Detalle del pedido</option><option value="DESGASTE">Desgaste / herramienta</option><option value="COMBUSTIBLE">Combustible</option></select>`) + field('cotizacion', 'Cotización', `<select id="form-cotizacion" required><option value="">Selecciona…</option>${selectOptions(state.data.cotizaciones, 'codigo', state.selectedQuoteId)}</select>`) + field('catalogo', 'Nombre del detalle o rubro', `<select id="form-catalogo" required><option value="">Primero selecciona qué vas a agregar…</option></select>`, true) + `<div class="form-field" id="detail-quantity-field" hidden><label id="detail-quantity-label" for="form-cantidad">Cantidad del detalle</label><input id="form-cantidad" type="number" min="0.0001" step="0.0001"><span class="form-hint" id="detail-quantity-hint">Primero selecciona una opción.</span></div>` + `<div class="wear-fields full" id="detail-wear-fields" hidden><div class="wear-fields-grid"><div class="form-field"><label for="form-vida-util">Vida útil del catálogo (m)</label><input id="form-vida-util" type="number" readonly></div><div class="form-field"><label for="form-consumo-desgaste">Metros de esta cotización</label><input id="form-consumo-desgaste" type="number" min="0.0001" step="0.01" placeholder="Se toma de los metros planeados"></div></div><div class="wear-preview" id="detail-wear-preview">La vida útil se toma del catálogo.</div></div>` + `<div class="form-submit"><button type="button" class="ghost-btn" id="cancel-form">Cancelar</button><button type="submit" class="primary-btn">Añadir nuevo detalle</button></div>`; form.onsubmit = submitDetail; $('#form-tipo').addEventListener('change', updateDetailMode); $('#form-cotizacion').addEventListener('change', updateDetailMode); $('#form-catalogo').addEventListener('change', () => { syncDetailTypeFromCatalog(); syncWearFields(); }); $('#form-consumo-desgaste').addEventListener('input', updateWearPreview); $('#modal-backdrop').hidden = false; document.body.style.overflow = 'hidden'; $('#form-tipo').focus(); }
async function deleteDetail(id) { if (!(await requestConfirm('¿Eliminar este detalle de la cotización? Esta acción no se puede deshacer.'))) return; try { await api('DELETE', `${endpoints.detalles}/${id}`); toast('Detalle eliminado correctamente.', 'success'); await loadData(); renderDetail(); } catch (error) { console.error('[IGMAS] No se pudo eliminar el detalle', error); toast('No se pudo eliminar el detalle. Inténtalo de nuevo.', 'error'); } }

function bindEvents() {
  bindNavigation();
  $('#refresh-btn').addEventListener('click', () => { loadData(); toast('Actualizando la información…', 'info'); });
  $('#obra-search').addEventListener('input', renderObras);
  $('#quote-search').addEventListener('input', renderQuotes);
  $('#quote-filter').addEventListener('change', renderQuotes);
  $('#expense-search').addEventListener('input', renderExpenses);
  $('#control-quote').addEventListener('change', event => { state.controlQuoteId = event.target.value; renderControl(); });
  $('#detail-search').addEventListener('input', renderDetail);
  $('#modal-form').addEventListener('submit', submitModal);
  $('#close-modal').addEventListener('click', closeModal);
  $('#close-detail').addEventListener('click', closeDetail);
  $('#close-obra-detail').addEventListener('click', closeObraDetail);
  $('#obra-add-quote').addEventListener('click', () => { const obraId = state.selectedObraId; closeObraDetail(); openModal('quote', null, { obraId }); });
  $('#close-availability').addEventListener('click', () => { $('#availability-backdrop').hidden = true; });
  $('#confirm-cancel').addEventListener('click', () => closeConfirm(false));
  $('#confirm-action').addEventListener('click', () => closeConfirm(true));
  $('#modal-backdrop').addEventListener('click', event => { if (event.target.id === 'modal-backdrop') closeModal(); });
  $('#detail-backdrop').addEventListener('click', event => { if (event.target.id === 'detail-backdrop') closeDetail(); });
  $('#obra-detail-backdrop').addEventListener('click', event => { if (event.target.id === 'obra-detail-backdrop') closeObraDetail(); });
  $('#confirm-backdrop').addEventListener('click', event => { if (event.target.id === 'confirm-backdrop') closeConfirm(false); });
  $('#add-detail-btn').addEventListener('click', openDetailModal);
  $('#print-quote-report').addEventListener('click', () => printQuoteReport(state.selectedQuoteId));
  $('#print-obra-report').addEventListener('click', () => printObraReport(state.selectedObraId, false));
  $('#print-closure-report').addEventListener('click', () => printObraReport(state.selectedObraId, true));
  document.addEventListener('click', event => {
    const routeButton = event.target.closest('[data-route]');
    if (routeButton && routeButton.dataset.route) showRoute(routeButton.dataset.route);
    const opener = event.target.closest('[data-open-modal]');
    if (opener) openModal(opener.dataset.openModal);
    const edit = event.target.closest('[data-edit]');
    if (edit) openModal(edit.dataset.edit, edit.dataset.id);
    const del = event.target.closest('[data-delete]');
    if (del) deleteItem(del.dataset.delete, del.dataset.id);
    const obra = event.target.closest('[data-obra-detail]');
    if (obra) openObra(obra.dataset.obraDetail);
    const detail = event.target.closest('[data-detail-quote]');
    if (detail) openDetail(detail.dataset.detailQuote);
    const detailDelete = event.target.closest('[data-delete-detail]');
    if (detailDelete) deleteDetail(detailDelete.dataset.deleteDetail);
    if (event.target.id === 'cancel-form') { closeModal(); $('#modal-form').onsubmit = null; }
  });
}

(function init() { bindEvents(); showRoute(routeFromLocation()); setApiStatus('loading'); loadData(); })();
