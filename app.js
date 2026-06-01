/* ──────────────────────────────────────
   DATA  (cargada desde data.json vía fetch o inline)
────────────────────────────────────── */
// DATA se inyecta desde index.html con:
//   <script>const DATA = /* JSON inline */;</script>
// o bien usando fetch('data.json') antes de initApp().

const MESES       = ['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MESES_CORTO = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

/* ──────────────────────────────────────
   AUTH
────────────────────────────────────── */
const AUTH_KEY = 'ce_user';

function ls(k, def) {
  try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? def; }
  catch { return def; }
}
function lsSet(k, v) { localStorage.setItem(k, JSON.stringify(v)); }

function allUsers() {
  /* La API es la única fuente de usuarios.
     _sincUsuarios() (api-sync.js) vuelca el resultado
     de GET /usuarios en ce_registered al arrancar. */
  return ls('ce_registered', []);
}

function currentUser() { return ls(AUTH_KEY, null); }

/* Prefija claves personales con el ID del usuario para aislar datos entre sesiones */
function userKey(k) {
  const u = currentUser();
  return u ? `${k}_u_${u.id}` : k;
}

function switchTab(t) {
  document.querySelectorAll('.login-tab').forEach((b,i) => b.classList.toggle('active', (i===0&&t==='login')||(i===1&&t==='registro')));
  document.getElementById('tab-login').classList.toggle('active', t==='login');
  document.getElementById('tab-registro').classList.toggle('active', t==='registro');
}

function showAlert(id, msg, type) {
  const el = document.getElementById(id);
  el.textContent = msg;
  el.className = 'login-alert ' + type;
  el.style.display = 'block';
}

function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const pass  = document.getElementById('login-pass').value;
  if (!email || !pass) { showAlert('err-login','Completá todos los campos','err'); return; }
  const u = allUsers().find(u => u.email===email && u.password===pass && u.activo);
  if (u) {
    const { password:_, ...safe } = u;
    lsSet(AUTH_KEY, safe);
    initApp();
  } else {
    showAlert('err-login','Email o contraseña incorrectos','err');
  }
}

function handleRegistro() {
  const nombre  = document.getElementById('reg-nombre').value.trim();
  const dni     = document.getElementById('reg-dni').value.trim();
  const email   = document.getElementById('reg-email').value.trim();
  const pass    = document.getElementById('reg-pass').value;
  const pass2   = document.getElementById('reg-pass2').value;
  /* Leer perfil: si el select está oculto (display:none) algunos navegadores
     no conservan el value; usar _rolSeleccionado como fuente de verdad. */
  const selPerfil = document.getElementById('reg-perfil');
  const perfilSel = selPerfil && selPerfil.offsetParent !== null
    ? selPerfil.value   // visible → leer del DOM
    : (typeof _rolSeleccionado !== 'undefined' ? _rolSeleccionado : 'alumno');
  const perfil = perfilSel || 'alumno';
  document.getElementById('err-reg').style.display = 'none';
  document.getElementById('ok-reg').style.display  = 'none';
  if (!nombre||!dni||!email||!pass||!pass2) { showAlert('err-reg','Completá todos los campos','err'); return; }
  if (pass !== pass2) { showAlert('err-reg','Las contraseñas no coinciden','err'); return; }
  if (pass.length < 6) { showAlert('err-reg','Mínimo 6 caracteres','err'); return; }
  if (allUsers().find(u => u.email===email||u.dni===dni)) { showAlert('err-reg','Ya existe una cuenta con ese email o DNI','err'); return; }
  const reg = ls('ce_registered', []);
  reg.push({ id: Date.now(), nombre, dni, email, password: pass, perfil: perfil||'alumno', activo:true });
  lsSet('ce_registered', reg);
  showAlert('ok-reg','Cuenta creada. ¡Ya podés iniciar sesión!','ok');
  setTimeout(() => switchTab('login'), 2000);
}

function handleAccesoRapido() { accesoRapidoRol('alumno'); }

function accesoRapidoRol(rol) {
  /* DATA.usuarios_base puede estar vacío (usuarios vienen de la API).
     Buscar en allUsers() que incluye ce_registered (donde están los demos). */
  const demoUser = allUsers().find(u => u.perfil === rol && u.activo);
  if (!demoUser) { alert('No hay usuario demo para este perfil.'); return; }
  const { password: _, ...safe } = demoUser;
  lsSet(AUTH_KEY, safe);
  initApp();
}

/* ── Helpers de rol ── */
function esAlumno()  { const u = currentUser(); return !u || u.perfil === 'alumno'; }
function esDocente() { const u = currentUser(); return u && u.perfil === 'docente'; }
function esAdmin()   { const u = currentUser(); return u && u.perfil === 'admin'; }
function rolActual() { const u = currentUser(); return u ? (u.perfil || 'alumno') : 'alumno'; }

function logout() {
  localStorage.removeItem(AUTH_KEY);
  document.getElementById('app').classList.remove('active');
  document.getElementById('page-login').classList.add('active');
}

/* ──────────────────────────────────────
   NAVIGATION
────────────────────────────────────── */
function goTo(sec) {
  // Protección de acceso por rol
  const rol = rolActual();
  if (sec === 'docente' && rol !== 'docente' && rol !== 'admin') { alert('Acceso restringido.'); return; }
  if (sec === 'admin'   && rol !== 'admin') { alert('Acceso restringido.'); return; }

  document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
  const secEl = document.getElementById('sec-' + sec);
  if (!secEl) return;
  secEl.classList.add('active');
  document.querySelectorAll('.nav-links button').forEach(b => b.classList.remove('active'));
  const nb = document.getElementById('nb-' + sec);
  if (nb) nb.classList.add('active');
  document.querySelectorAll('.mob-btn').forEach(b => b.classList.remove('active'));
  const mb = document.getElementById('mb-' + sec);
  if (mb) mb.classList.add('active');
  if (sec === 'novedades')  renderNovedades(DATA.novedades.items);
  if (sec === 'calendario') { initCal(); renderSeccionNovedades(); }
  if (sec === 'carreras')   renderCarreras();
  if (sec === 'perfil')     renderPerfil();
  if (sec === 'docente')    renderPanelDocente();
  if (sec === 'admin')      renderPanelAdmin();
  window.scrollTo(0,0);
}

/* ──────────────────────────────────────
   INIT APP
────────────────────────────────────── */
function initApp() {
  document.getElementById('page-login').classList.remove('active');
  document.getElementById('app').classList.add('active');
  lsSet(userKey('ce_nov_hidden'), novHidden().map(Number));
  lsSet(userKey('ce_nov_cal'),    novCalPinned().map(Number));
  lsSet(userKey('ce_nov_custom'), novCustom().map(n => ({ ...n, id: Number(n.id) })));
  _novAll = allNovedades();
  // Aplicar eventos base ocultos persistidos
  const _hiddenBase = calBaseHidden();
  if (_hiddenBase.length) {
    DATA.calendario_base = DATA.calendario_base.filter(e => !_hiddenBase.includes(String(e.id)) && !_hiddenBase.includes(e.id));
  }
  const u = currentUser();
  if (u) {
    document.getElementById('hero-saludo').textContent = `\u00a1Bienvenido, ${u.nombre.split(' ')[0]}! \uD83D\uDC4B`;
  }
  setupNavPorRol();
  goTo('inicio');
}

function setupNavPorRol() {
  const rol = rolActual();
  const nbDocente = document.getElementById('nb-docente');
  const mbDocente = document.getElementById('mb-docente');
  const nbAdmin   = document.getElementById('nb-admin');
  const mbAdmin   = document.getElementById('mb-admin');
  if (nbDocente) nbDocente.style.display = (rol === 'docente' || rol === 'admin') ? '' : 'none';
  if (mbDocente) mbDocente.style.display = (rol === 'docente' || rol === 'admin') ? '' : 'none';
  if (nbAdmin)   nbAdmin.style.display   = (rol === 'admin') ? '' : 'none';
  if (mbAdmin)   mbAdmin.style.display   = (rol === 'admin') ? '' : 'none';
  const badge = document.getElementById('nav-rol-badge');
  if (badge) {
    const labels = { alumno:'🎓 Estudiante', docente:'📖 Docente', admin:'⚙️ Admin' };
    badge.textContent = labels[rol] || '🎓 Estudiante';
    badge.className = 'nav-rol-badge rol-' + rol;
  }
}

/* ── Helpers de rol ── */
function esAlumno()  { const u = currentUser(); return !u || u.perfil === 'alumno'; }
function esDocente() { const u = currentUser(); return u && u.perfil === 'docente'; }
function esAdmin()   { const u = currentUser(); return u && u.perfil === 'admin'; }
function rolActual() { const u = currentUser(); return u ? (u.perfil || 'alumno') : 'alumno'; }

/* ──────────────────────────────────────
   UTIL
────────────────────────────────────── */
function cerrarModal(id) { document.getElementById(id).classList.remove('on'); }

function fechaTexto(f) {
  const [y,m,d] = f.split('-');
  return `${parseInt(d)} de ${MESES[parseInt(m)-1]} de ${y}`;
}

/* ──────────────────────────────────────
   NOVEDADES
────────────────────────────────────── */
let _novAll = [];
let _novDisplay = [];

function filtrarNov(catId, btn) {
  document.querySelectorAll('#sec-novedades .filtro-btn').forEach(b => b.classList.remove('activo'));
  btn.classList.add('activo');
  renderNovedades(catId === 0 ? _novAll : _novAll.filter(n => n.categoria_id === catId));
}
function filtrarNovDest(btn) {
  document.querySelectorAll('#sec-novedades .filtro-btn').forEach(b => b.classList.remove('activo'));
  btn.classList.add('activo');
  renderNovedades(_novAll.filter(n => n.destacada));
}

function renderNovedades(lista) {
  _novDisplay = lista;
  const cats   = DATA.novedades.categorias;
  const pinned = novCalPinned().map(Number);
  const el = document.getElementById('lista-novedades');
  if (!lista.length) { el.innerHTML = '<p style="color:var(--text-muted);font-weight:500">No hay novedades para mostrar.</p>'; return; }
  const ord = [...lista].sort((a,b) => new Date(b.fecha) - new Date(a.fecha));
  el.innerHTML = ord.map(n => {
    const cat     = cats.find(c => c.id === n.categoria_id);
    const fecha   = new Date(n.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'});
    const isPinned = pinned.includes(Number(n.id));
    return `<div class="novedad-card${n.destacada?' destacada':''}">
      ${n.destacada ? '<span class="estrella">⭐</span>' : ''}
      <button class="btn-borrar-novedad" onclick="borrarNovedad(${n.id})" title="Borrar novedad">🗑️</button>
      <div class="novedad-meta">
        <span class="cat-badge" style="background:${cat?.color||'#666'}">${cat?.icono||''} ${cat?.nombre||'General'}</span>
        <span class="novedad-fecha">📅 ${fecha}</span>
      </div>
      <div class="novedad-titulo">${n.titulo}</div>
      <div class="novedad-contenido">${n.contenido}</div>
      <button class="btn-cal-pin${isPinned?' pinned':''}" onclick="toggleNovCal(${n.id})">
        ${isPinned ? '📌 Quitar del calendario' : '📅 Agregar al calendario'}
      </button>
    </div>`;
  }).join('');
}

/* ──────────────────────────────────────
   CALENDARIO
────────────────────────────────────── */
const hoy = new Date();
let calMes  = hoy.getMonth();
let calAnio = hoy.getFullYear();
let calFechaSel = '';
let calTipoSel = { tipo:'parcial', color:'#C00000' };
let calInited = false;

function calExtra()     { return ls(userKey('ce_cal'), []); }
function calBaseHidden() { return ls('ce_cal_base_hidden', []); }
function novCalPinned() { return ls(userKey('ce_nov_cal'), []); }
function novCustom()    { return ls(userKey('ce_nov_custom'), []); }
function novHidden()    { return ls(userKey('ce_nov_hidden'), []); }
function allNovedades() {
  const hidden = novHidden().map(Number);
  return [...DATA.novedades.items, ...novCustom()].filter(n => !hidden.includes(Number(n.id)));
}

function borrarNovedad(id) {
  id = Number(id); // asegurar tipo numérico siempre
  if (!confirm('¿Borrar esta novedad?')) return;
  if (novCustom().find(n => Number(n.id) === id)) {
    lsSet(userKey('ce_nov_custom'), novCustom().filter(n => Number(n.id) !== id));
  } else {
    lsSet(userKey('ce_nov_hidden'), [...novHidden().map(Number), id]);
  }
  // quitar del calendario si estaba fijada
  lsSet(userKey('ce_nov_cal'), novCalPinned().map(Number).filter(x => x !== id));
  _novAll = allNovedades();
  // re-render panel si está abierto
  if (document.getElementById('panel-nov-cal').classList.contains('open')) {
    const btnActivo = document.querySelector('.panel-nov-filtros .filtro-btn.activo');
    filtrarPanelNov(_panelNovCatFiltro, btnActivo || document.querySelector('.panel-nov-filtros .filtro-btn'));
  }
  // re-render calendario si está activo
  if (document.getElementById('sec-calendario').classList.contains('active')) {
    dibujarCal(); dibujarProximas();
  }
  // siempre actualizar sección novedades
  renderSeccionNovedades();
}

function novToCalEntry(nov) {
  return { id: 'nov'+nov.id, titulo: nov.titulo, fecha: (nov.fecha||'').split('T')[0], color: '#4A9EFF', esNovedad: true, novId: nov.id };
}
function calInstitucional() { return ls('ce_cal_institucional', []); }

function calTodos() {
  const hidden = new Set(calBaseHidden().map(String));
  const novEntries = novCalPinned()
    .map(id => allNovedades().find(n => Number(n.id) === Number(id)))
    .filter(Boolean)
    .map(novToCalEntry);
  // calExtra() = eventos personales del usuario (ej: novedades fijadas por él)
  // calInstitucional() = eventos creados por docentes/admin, visibles para todos
  return [...DATA.calendario_base.filter(e => !hidden.has(String(e.id))), ...calExtra(), ...calInstitucional(), ...novEntries];
}

function toggleNovCal(id) {
  id = Number(id); // normalizar siempre a Number
  let pinned = novCalPinned().map(Number);
  if (pinned.includes(id)) {
    pinned = pinned.filter(x => x !== id);
  } else {
    pinned.push(id);
  }
  lsSet(userKey('ce_nov_cal'), pinned);
  renderNovedades(_novDisplay);
  if (document.getElementById('panel-nov-cal').classList.contains('open')) {
    renderPanelNov(_panelNovDisplay);
  }
  if (document.getElementById('sec-calendario').classList.contains('active')) {
    dibujarCal(); dibujarProximas();
  }
}

function initCal() {
  if (!calInited) {
    const sel = document.getElementById('sel-anio');
    for (let a = 2024; a <= 2028; a++) {
      const op = document.createElement('option');
      op.value = a; op.textContent = a;
      if (a === calAnio) op.selected = true;
      sel.appendChild(op);
    }
    calInited = true;
  }
  dibujarMeses(); dibujarCal(); dibujarProximas();
}

function dibujarMeses() {
  document.getElementById('fila-meses').innerHTML = MESES.map((m,i) =>
    `<button class="mes-btn${i===calMes?' activo':''}" onclick="irMes(${i})">${m}</button>`
  ).join('');
}

function irMes(m) { calMes=m; dibujarMeses(); dibujarCal(); }

function cambiarMes(d) {
  calMes += d;
  if (calMes > 11) { calMes=0; calAnio++; }
  if (calMes < 0)  { calMes=11; calAnio--; }
  document.getElementById('sel-anio').value = calAnio;
  dibujarMeses(); dibujarCal();
}

function cambiarAnio(v) { calAnio=parseInt(v); dibujarCal(); }

function dibujarCal() {
  document.getElementById('titulo-mes').textContent = `${MESES[calMes]} ${calAnio}`;
  const primerDia = new Date(calAnio, calMes, 1).getDay();
  const totalDias = new Date(calAnio, calMes+1, 0).getDate();
  let html = '<div class="dia vacio"></div>'.repeat(primerDia);
  for (let d=1; d<=totalDias; d++) {
    const mm = String(calMes+1).padStart(2,'0');
    const dd = String(d).padStart(2,'0');
    const fecha = `${calAnio}-${mm}-${dd}`;
    const esHoy = d===hoy.getDate() && calMes===hoy.getMonth() && calAnio===hoy.getFullYear();
    const dow = new Date(calAnio, calMes, d).getDay();
    const esFinde = dow===0||dow===6;
    let cls='dia'; if(esHoy) cls+=' hoy'; if(esFinde) cls+=' finde';
    const evs = calTodos().filter(e => e.fecha===fecha);
    const chips = evs.map(e => {
      if (e.esNovedad) return `<div class="novedad-dot" title="${e.titulo}"></div>`;
      return `<div class="evento-chip" style="background:${e.color}" title="${e.titulo}">${e.titulo}</div>`;
    }).join('');
    html += `<div class="${cls}" onclick="abrirCalModal('${fecha}',${d})"><div class="dia-num">${d}</div>${chips}</div>`;
  }
  document.getElementById('grilla').innerHTML = html;
}

function abrirCalModal(fecha, dia) {
  calFechaSel = fecha;
  const [y,m] = fecha.split('-');
  document.getElementById('cal-modal-sub').textContent = `${dia} de ${MESES[parseInt(m)-1]} de ${y}`;
  document.getElementById('cal-input').value = '';
  document.querySelectorAll('.tipo-btn').forEach(b => { b.classList.remove('on'); b.style.background='white'; b.style.color='#333'; });
  document.getElementById('modal-cal').classList.add('on');
}

function selTipo(tipo, color, id) {
  calTipoSel = { tipo, color };
  document.querySelectorAll('.tipo-btn').forEach(b => { b.classList.remove('on'); b.style.background='white'; b.style.color='#333'; });
  const b = document.getElementById(id);
  b.classList.add('on'); b.style.background=color; b.style.color='white';
}

function guardarFecha() {
  const titulo = document.getElementById('cal-input').value.trim();
  if (!titulo) { alert('Escribí un título para la fecha'); return; }
  const lista = calExtra();
  lista.push({ id:'u'+Date.now(), titulo, fecha:calFechaSel, color:calTipoSel.color });
  lsSet(userKey('ce_cal'), lista);
  cerrarModal('modal-cal');
  dibujarCal(); dibujarProximas();
}

function eliminarFecha(id) {
  lsSet(userKey('ce_cal'), calExtra().filter(e => e.id!==id));
  dibujarCal(); dibujarProximas();
}

function dibujarProximas() {
  const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth()+1).padStart(2,'0')}-${String(hoy.getDate()).padStart(2,'0')}`;
  const prox = calTodos().filter(f => f.fecha>=hoyStr).sort((a,b) => a.fecha>b.fecha?1:-1).slice(0,8);
  const el = document.getElementById('lista-proximas');
  if (!prox.length) { el.innerHTML='<p style="color:var(--text-muted);font-weight:500">No hay próximas fechas.</p>'; return; }
  el.innerHTML = prox.map(f => {
    const esUser    = f.id && f.id.toString().startsWith('u');
    const esNovedad = f.esNovedad;
    let extra = '';
    if (esUser)    extra = `<button class="prox-del" onclick="eliminarFecha('${f.id}')">🗑️</button>`;
    else if (esNovedad) extra = `<button class="prox-del" onclick="toggleNovCal(${f.novId})" title="Quitar del calendario">📌</button>`;
    const tag = esNovedad ? '<span class="prox-tag-nov">📰 Novedad</span>' : '';
    return `<div class="prox-card">
      <div class="prox-dot" style="background:${f.color}"></div>
      <div style="flex:1"><div class="prox-titulo">${f.titulo}${tag}</div><div class="prox-fecha">${fechaTexto(f.fecha)}</div></div>
      ${extra}
    </div>`;
  }).join('');
}

/* ──────────────────────────────────────
   CARRERAS
────────────────────────────────────── */
let carSelId = null;

function carInscriptos() { return ls(userKey('ce_car_insc'), []); }
function carInscripto(id) { return carInscriptos().includes(id); }

function renderCarreras() {
  document.getElementById('lista-carreras').innerHTML = DATA.carreras.map(c => {
    const inscripto = carInscripto(c.id);
    return `<div class="carrera-card">
      <div class="carrera-banner" style="background:${c.color}"></div>
      <div class="carrera-body">
        <div class="carrera-card-top">
          <div class="carrera-tipo" style="color:${c.color}">${c.icono} ${c.tipo}</div>
          <button class="btn-mesas" onclick="abrirMesas(${c.id})" title="Ver mesas de examen">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
            Mesas de examen
          </button>
        </div>
        <div class="carrera-titulo">${c.titulo}</div>
        <div class="carrera-duracion">🕐 Duración: ${c.duracion}</div>
        <div class="carrera-desc">${c.desc}</div>
        ${inscripto ? '<span class="badge-inscripto-car">✓ Inscripto</span>' : ''}
        ${c.plan_estudios ? `<button class="btn-plan" onclick="abrirPlan(${c.id})">📋 Ver plan de estudios y correlativas</button>` : ''}
        ${inscripto
          ? `<button class="btn-inscribir-car btn-car-ya">Ya estás inscripto</button>`
          : `<button class="btn-inscribir-car btn-car-disponible" onclick="abrirCarModal(${c.id})">Inscribirme a esta carrera</button>`}
      </div>
    </div>`;
  }).join('');
}

/* ──────────────────────────────────────
   MESAS DE EXAMEN
────────────────────────────────────── */
// Datos de mesas generados por carrera (simulados, guardados en localStorage)
function mesasDeCarrera(carId) { return ls('ce_mesas_' + carId, generarMesas(carId)); }

function generarMesas(carId) {
  const c = DATA.carreras.find(x => x.id === carId);
  if (!c || !c.plan_estudios) return [];
  const todas = c.plan_estudios.flatMap(a => a.materias);
  const turnos = [
    { label: 'Turno Febrero/Marzo 2025', fechaBase: '2025-02-10' },
    { label: 'Turno Julio 2025',         fechaBase: '2025-07-07' },
    { label: 'Turno Diciembre 2025',     fechaBase: '2025-12-08' },
  ];
  const aulas = ['Aula 1', 'Aula 2', 'Aula 3', 'Aula Magna', 'Laboratorio'];
  const horas = ['08:00', '09:00', '10:00', '11:00', '14:00', '15:00', '16:00'];

  return turnos.map((turno, ti) => {
    const materias = todas.map((m, mi) => {
      const base = new Date(turno.fechaBase);
      base.setDate(base.getDate() + (mi % 12));
      const fecha = base.toISOString().split('T')[0];
      return {
        matId:  m.id,
        nombre: m.nombre,
        fecha,
        hora:   horas[(mi + ti) % horas.length],
        aula:   aulas[(mi + ti) % aulas.length],
        anio:   c.plan_estudios.find(a => a.materias.some(x => x.id === m.id))?.label || '—'
      };
    });
    return { label: turno.label, materias };
  });
}

let _mesasTurnoActivo = 0;
let _mesasCarId = null;

/* Inscripciones a mesas: { 'carId_turnoIdx_matId': true } */
function mesasInsc()            { return ls(userKey('ce_mesas_insc'), {}); }
function mesaKey(cId,ti,mId)    { return `${cId}_${ti}_${mId}`; }
function mesaEstaInscripta(cId,ti,mId) { return !!mesasInsc()[mesaKey(cId,ti,mId)]; }

function toggleMesaInscripcion(carId, turnoIdx, matId) {
  const insc = mesasInsc();
  const key  = mesaKey(carId, turnoIdx, matId);
  if (insc[key]) {
    delete insc[key];
  } else {
    insc[key] = true;
  }
  lsSet(userKey('ce_mesas_insc'), insc);
  renderMesas();
}

function abrirMesas(carId) {
  _mesasCarId = carId;
  _mesasTurnoActivo = 0;
  const c = DATA.carreras.find(x => x.id === carId);
  document.getElementById('mesas-modal-titulo').textContent = `${c.icono} ${c.titulo}`;
  document.getElementById('mesas-modal-subtitulo').textContent = 'Mesas de examen · Llamados';
  renderMesas();
  document.getElementById('modal-mesas').classList.add('on');
}

function renderMesas() {
  const mesas = mesasDeCarrera(_mesasCarId);

  // Contar inscriptas en este turno para el badge del tab
  const tabsEl = document.getElementById('mesas-tabs');
  tabsEl.innerHTML = mesas.map((t, i) => {
    const cant = t.materias.filter(m => mesaEstaInscripta(_mesasCarId, i, m.matId)).length;
    return `<button class="mesas-tab${i === _mesasTurnoActivo ? ' activo' : ''}" onclick="cambiarMesasTurno(${i})">
      ${t.label}${cant > 0 ? ` <span class="mesas-tab-badge">${cant}</span>` : ''}
    </button>`;
  }).join('');

  // Tabla
  const turno = mesas[_mesasTurnoActivo];
  if (!turno) { document.getElementById('mesas-body').innerHTML = '<p class="mesas-empty">Sin datos</p>'; return; }

  // Contador de inscriptas en este turno
  const inscTurno = turno.materias.filter(m => mesaEstaInscripta(_mesasCarId, _mesasTurnoActivo, m.matId)).length;
  let html = '';
  if (inscTurno > 0) {
    html += `<div class="mesas-resumen">✅ Inscripto en <strong>${inscTurno}</strong> mesa${inscTurno > 1 ? 's' : ''} de este turno</div>`;
  }

  // Agrupar por año
  const porAnio = {};
  turno.materias.forEach(m => {
    if (!porAnio[m.anio]) porAnio[m.anio] = [];
    porAnio[m.anio].push(m);
  });

  Object.entries(porAnio).forEach(([anio, mats]) => {
    html += `<div class="mesas-anio-header">${anio}</div>`;
    html += `<div class="mesas-tabla-header">
      <span>Materia</span><span>Fecha</span><span>Hora</span><span>Aula</span><span></span>
    </div>`;
    mats.forEach(m => {
      const [y, mo, d] = m.fecha.split('-');
      const fechaFmt   = `${parseInt(d)}/${parseInt(mo)}/${y}`;
      const inscMat    = matEstaInscripta(_mesasCarId, m.matId);   // inscripto en la materia (plan)
      const inscMesa   = mesaEstaInscripta(_mesasCarId, _mesasTurnoActivo, m.matId); // inscripto en mesa
      const btnCls     = inscMesa ? 'btn-mesa-insc inscripto' : 'btn-mesa-insc';
      const btnTxt     = inscMesa ? '✓ Inscripto' : '+ Inscribirme';
      html += `<div class="mesas-fila${inscMesa ? ' mesa-inscripta' : ''}${inscMat ? ' mat-aprobada' : ''}">
        <span class="mesas-nombre">
          ${inscMesa ? '<span class="mesas-insc-dot"></span>' : ''}
          ${m.nombre}
          ${inscMat ? '<span class="mesas-badge-mat">En curso</span>' : ''}
        </span>
        <span class="mesas-fecha">📅 ${fechaFmt}</span>
        <span class="mesas-hora">⏰ ${m.hora}</span>
        <span class="mesas-aula">🚪 ${m.aula}</span>
        <span class="mesas-accion">
          <button class="${btnCls}" onclick="toggleMesaInscripcion(${_mesasCarId},${_mesasTurnoActivo},${m.matId})">${btnTxt}</button>
        </span>
      </div>`;
    });
  });

  document.getElementById('mesas-body').innerHTML = html;
}

function cambiarMesasTurno(i) {
  _mesasTurnoActivo = i;
  renderMesas();
}

/* ── Plan de estudios: carrera actualmente abierta ── */
let _planCarreraId = null;

function matInscriptas() { return ls(userKey('ce_mat_insc'), {}); }

function matEstaInscripta(carId, matId) {
  const insc = matInscriptas();
  return !!(insc[carId] && insc[carId].includes(matId));
}

function todasLasMateriasDeCarrera(c) {
  if (!c.plan_estudios) return [];
  return c.plan_estudios.flatMap(a => a.materias);
}

function puedeInscribirse(c, materia) {
  if (!materia.correlativas || materia.correlativas.length === 0) return true;
  const todasMats = todasLasMateriasDeCarrera(c);
  return materia.correlativas.every(corrNombre => {
    const corrMat = todasMats.find(m => m.nombre === corrNombre);
    if (!corrMat) return false;
    return matEstaInscripta(c.id, corrMat.id);
  });
}

function toggleMatInscripcion(carId, matId) {
  const insc = matInscriptas();
  if (!insc[carId]) insc[carId] = [];
  const idx = insc[carId].indexOf(matId);
  if (idx >= 0) {
    // Desinscribir: verificar que ninguna materia dependiente esté inscripta
    const c = DATA.carreras.find(x => x.id === carId);
    const todasMats = todasLasMateriasDeCarrera(c);
    const matActual = todasMats.find(m => m.id === matId);
    const dependientes = todasMats.filter(m =>
      m.correlativas && m.correlativas.includes(matActual.nombre) && matEstaInscripta(carId, m.id)
    );
    if (dependientes.length > 0) {
      const nombres = dependientes.map(m => m.nombre).join(', ');
      alert(`No podés desinscribirte porque las siguientes materias dependen de esta:\n${nombres}`);
      return;
    }
    insc[carId].splice(idx, 1);
  } else {
    insc[carId].push(matId);
  }
  lsSet(userKey('ce_mat_insc'), insc);
  abrirPlan(carId, true); // re-render sin animación
}

function abrirPlan(id, sinAnimacion) {
  const c = DATA.carreras.find(x => x.id === id);
  if (!c || !c.plan_estudios) return;
  _planCarreraId = id;

  // Título
  document.getElementById('plan-modal-titulo').textContent = `${c.icono} ${c.titulo}`;
  document.getElementById('plan-modal-subtitulo').textContent = `${c.tipo} · ${c.duracion}`;

  // Contadores globales
  const todasMats = todasLasMateriasDeCarrera(c);
  const totalMats = todasMats.length;
  const inscMats  = todasMats.filter(m => matEstaInscripta(id, m.id)).length;
  const pct = totalMats ? Math.round(inscMats / totalMats * 100) : 0;

  document.getElementById('plan-stat-total').textContent = totalMats;
  document.getElementById('plan-stat-insc').textContent  = inscMats;
  document.getElementById('plan-progress-bar').style.width = pct + '%';
  document.getElementById('plan-progress-pct').textContent = pct + '%';

  // Tabs de año
  const tabsEl = document.getElementById('plan-tabs');
  const panelsEl = document.getElementById('plan-panels');
  tabsEl.innerHTML  = '';
  panelsEl.innerHTML = '';

  c.plan_estudios.forEach((anio, idx) => {
    const tabId   = `plan-tab-${anio.anio}`;
    const panelId = `plan-panel-${anio.anio}`;

    // Contar inscriptas en este año
    const inscAnio = anio.materias.filter(m => matEstaInscripta(id, m.id)).length;

    const tab = document.createElement('button');
    tab.className = `plan-tab${idx === 0 ? ' activo' : ''}`;
    tab.id = tabId;
    tab.innerHTML = `${anio.label} <span class="plan-tab-badge">${inscAnio}/${anio.materias.length}</span>`;
    tab.onclick = () => activarPlanTab(anio.anio, c.plan_estudios.length);
    tabsEl.appendChild(tab);

    // Panel
    const q1 = anio.materias.filter(m => m.cuatrimestre === 1);
    const q2 = anio.materias.filter(m => m.cuatrimestre === 2);

    const renderMaterias = (lista) => lista.map(m => {
      const inscripta  = matEstaInscripta(id, m.id);
      const puede      = puedeInscribirse(c, m);
      const libre      = !m.correlativas || m.correlativas.length === 0;

      let estadoCls = '';
      if (inscripta) estadoCls = 'pm-inscripto';
      else if (!puede) estadoCls = 'pm-bloqueado';
      else if (libre) estadoCls = 'pm-libre-card';

      const corrHtml = libre
        ? `<div class="pm-libre">✅ Sin correlativas — disponible</div>`
        : (() => {
            const items = m.correlativas.map(cn => {
              const mat = todasMats.find(x => x.nombre === cn);
              const ok  = mat && matEstaInscripta(id, mat.id);
              return `<span class="pm-corr-tag ${ok ? 'ok' : 'falta'}">${ok ? '✓' : '✗'} ${cn}</span>`;
            }).join('');
            return `<div class="pm-corr-bloque">
              <div class="pm-corr-titulo">🔗 Correlativas requeridas:</div>
              <div class="pm-corr-tags">${items}</div>
            </div>`;
          })();

      let btnHtml = '';
      if (inscripta) {
        btnHtml = `<button class="pm-btn-insc inscripto" onclick="toggleMatInscripcion(${id},${m.id})">✓ Inscripto · Desinscribirse</button>`;
      } else if (puede) {
        btnHtml = `<button class="pm-btn-insc" onclick="toggleMatInscripcion(${id},${m.id})">+ Inscribirse</button>`;
      } else {
        btnHtml = `<button class="pm-btn-insc bloqueado" disabled>🔒 Completá correlativas</button>`;
      }

      return `<div class="pm-card ${estadoCls}">
        <div class="pm-top">
          <div class="pm-nombre">${m.nombre}</div>
          <div class="pm-hs">${m.horas_semana}h/sem</div>
        </div>
        ${corrHtml}
        ${btnHtml}
      </div>`;
    }).join('');

    const panel = document.createElement('div');
    panel.className = `plan-panel${idx === 0 ? ' activo' : ''}`;
    panel.id = panelId;
    panel.innerHTML = `
      <div class="pm-grid">
        <div>
          <div class="pm-cuatri-label">1° Cuatrimestre</div>
          <div class="pm-lista">${q1.length ? renderMaterias(q1) : '<p class="pm-empty">Sin materias</p>'}</div>
        </div>
        <div>
          <div class="pm-cuatri-label">2° Cuatrimestre</div>
          <div class="pm-lista">${q2.length ? renderMaterias(q2) : '<p class="pm-empty">Sin materias</p>'}</div>
        </div>
      </div>`;
    panelsEl.appendChild(panel);
  });

  if (!sinAnimacion) {
    document.getElementById('modal-plan').classList.add('on');
  }
}

function activarPlanTab(anioNum, totalAnios) {
  for (let i = 1; i <= totalAnios + 1; i++) {
    const tab   = document.getElementById(`plan-tab-${i}`);
    const panel = document.getElementById(`plan-panel-${i}`);
    if (tab)   tab.classList.toggle('activo', i === anioNum);
    if (panel) panel.classList.toggle('activo', i === anioNum);
  }
  // También intentar con anios literales del plan
  document.querySelectorAll('.plan-tab').forEach(t => t.classList.remove('activo'));
  document.querySelectorAll('.plan-panel').forEach(p => p.classList.remove('activo'));
  const tabEl   = document.getElementById(`plan-tab-${anioNum}`);
  const panelEl = document.getElementById(`plan-panel-${anioNum}`);
  if (tabEl)   tabEl.classList.add('activo');
  if (panelEl) panelEl.classList.add('activo');
}

function abrirCarModal(id) {
  carSelId = id;
  const c = DATA.carreras.find(x => x.id===id);
  document.getElementById('car-modal-nombre').textContent = `${c.icono} ${c.titulo} · ${c.duracion}`;
  const u = currentUser();
  if (u) {
    document.getElementById('car-nombre').value = u.nombre || '';
    document.getElementById('car-email').value  = u.email  || '';
    document.getElementById('car-dni').value    = u.dni    || '';
  }
  document.getElementById('modal-car').classList.add('on');
}

function confirmarCarrera() {
  const nombre = document.getElementById('car-nombre').value.trim();
  const dni    = document.getElementById('car-dni').value.trim();
  const email  = document.getElementById('car-email').value.trim();
  if (!nombre||!dni||!email) { alert('Completá nombre, DNI y email'); return; }
  const lista = carInscriptos(); lista.push(carSelId); lsSet(userKey('ce_car_insc'), lista);
  const c = DATA.carreras.find(x => x.id===carSelId);
  cerrarModal('modal-car');
  document.getElementById('car-ok-texto').textContent = `Tu solicitud para "${c.titulo}" fue registrada. El instituto se comunicará con vos a la brevedad.`;
  document.getElementById('modal-car-ok').classList.add('on');
  renderCarreras();
}

/* ──────────────────────────────────────
   PERFIL
────────────────────────────────────── */
function renderPerfil() {
  const u = currentUser(); if (!u) return;
  const extras = ls(userKey('ce_perfil_extra'), {});
  const nombre = extras.nombre || u.nombre;
  const dni    = extras.dni    || u.dni || '';
  document.getElementById('p-avatar').textContent = nombre.charAt(0).toUpperCase();
  document.getElementById('p-nombre').textContent = nombre;
  document.getElementById('p-rol').textContent    = u.perfil || 'alumno';
  document.getElementById('p-datos').innerHTML    = `
    <div class="perfil-dato">✉️ &nbsp;${u.email}</div>
    <div class="perfil-dato">🪪 &nbsp;DNI: ${dni||'No cargado'}</div>
    <div class="perfil-dato">🎓 &nbsp;Perfil: ${u.perfil||'alumno'}</div>`;
  document.getElementById('p-edit-nombre').value = nombre;
  document.getElementById('p-edit-email').value  = u.email;
  document.getElementById('p-edit-dni').value    = dni;
  // stats
  document.getElementById('stat-cal').textContent = calExtra().length;
  document.getElementById('stat-car').textContent = carInscriptos().length;
}

function guardarPerfil() {
  const nombre = document.getElementById('p-edit-nombre').value.trim();
  const dni    = document.getElementById('p-edit-dni').value.trim();
  const ok = document.getElementById('p-ok');
  const err = document.getElementById('p-err');
  ok.style.display='none'; err.style.display='none';
  if (!nombre) { err.textContent='El nombre no puede estar vacío'; err.style.display='block'; return; }
  lsSet(userKey('ce_perfil_extra'), { nombre, dni });
  const u = currentUser(); u.nombre=nombre; u.dni=dni; lsSet(AUTH_KEY, u);
  document.getElementById('hero-saludo').textContent = `¡Bienvenido, ${nombre.split(' ')[0]}! 👋`;
  renderPerfil();
  ok.style.display='block';
  setTimeout(() => ok.style.display='none', 3000);
}

function cambiarPass() {
  const act  = document.getElementById('p-pass-act').value;
  const nw   = document.getElementById('p-pass-new').value;
  const nw2  = document.getElementById('p-pass-new2').value;
  const ok  = document.getElementById('p-pass-ok');
  const err = document.getElementById('p-pass-err');
  ok.style.display='none'; err.style.display='none';
  if (!act||!nw||!nw2) { err.textContent='Completá todos los campos'; err.style.display='block'; return; }
  if (nw!==nw2) { err.textContent='Las contraseñas no coinciden'; err.style.display='block'; return; }
  if (nw.length<6) { err.textContent='Mínimo 6 caracteres'; err.style.display='block'; return; }
  ok.style.display='block';
  document.getElementById('p-pass-act').value='';
  document.getElementById('p-pass-new').value='';
  document.getElementById('p-pass-new2').value='';
  setTimeout(() => ok.style.display='none', 3000);
}

/* ──────────────────────────────────────
   INICIO
────────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (e.key==='Enter') {
    if (document.getElementById('tab-login').classList.contains('active')) handleLogin();
    else handleRegistro();
  }
});

// Cerrar modales al hacer click fuera
document.querySelectorAll('.modal-bg').forEach(m => {
  m.addEventListener('click', e => { if(e.target===m) m.classList.remove('on'); });
});

// Inicializar _novAll desde DATA
_novAll = allNovedades();

// Siempre arrancar en el login
localStorage.removeItem(AUTH_KEY);

/* ── PANEL NOVEDADES EN CALENDARIO ── */
let _panelNovDisplay = [];
let _panelNovCatFiltro = 0;

function abrirPanelNov() {
  _panelNovCatFiltro = 0;
  _panelNovDisplay = allNovedades();
  renderPanelNov(_panelNovDisplay);
  document.getElementById('panel-nov-cal').classList.add('open');
  document.getElementById('panel-nov-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
}

function cerrarPanelNov() {
  document.getElementById('panel-nov-cal').classList.remove('open');
  document.getElementById('panel-nov-overlay').classList.remove('open');
  cerrarFormNov();
  document.body.style.overflow = '';
}

function filtrarPanelNov(catId, btn) {
  document.querySelectorAll('.panel-nov-filtros .filtro-btn').forEach(b => b.classList.remove('activo'));
  btn.classList.add('activo');
  _panelNovCatFiltro = catId;
  _panelNovDisplay = catId === 0 ? allNovedades() : allNovedades().filter(n => n.categoria_id === catId);
  renderPanelNov(_panelNovDisplay);
}

/* ── Formulario nueva novedad ── */
function toggleFormNov() {
  const form = document.getElementById('form-nov-panel');
  const isOpen = form.classList.contains('open');
  isOpen ? cerrarFormNov() : abrirFormNov();
}

function abrirFormNov() {
  const form = document.getElementById('form-nov-panel');
  form.classList.add('open');
  document.getElementById('btn-add-nov').classList.add('active');
  document.getElementById('fn-titulo').value = '';
  document.getElementById('fn-contenido').value = '';
  document.getElementById('fn-fecha').value = '';
  document.getElementById('fn-cat').value = '1';
  document.getElementById('fn-dest').checked = false;
}

function cerrarFormNov() {
  document.getElementById('form-nov-panel').classList.remove('open');
  const btn = document.getElementById('btn-add-nov');
  if (btn) btn.classList.remove('active');
}

function guardarNovCustom() {
  // Leer TODOS los valores del form PRIMERO, antes de cualquier otra acción
  const tituloEl   = document.getElementById('fn-titulo');
  const contenidoEl= document.getElementById('fn-contenido');
  const fechaEl    = document.getElementById('fn-fecha');
  const catEl      = document.getElementById('fn-cat');
  const destEl     = document.getElementById('fn-dest');
  const errEl      = document.getElementById('fn-err');

  const titulo    = tituloEl.value.trim();
  const contenido = contenidoEl.value.trim();
  const fecha     = fechaEl.value;
  const catId     = parseInt(catEl.value, 10);   // leer antes de cerrar/resetear
  const dest      = destEl.checked;

  errEl.style.display = 'none';
  if (!titulo || !fecha) {
    errEl.textContent = 'El título y la fecha son obligatorios.';
    errEl.style.display = 'block';
    return;
  }
  if (isNaN(catId) || catId < 1 || catId > 4) {
    errEl.textContent = 'Seleccioná una categoría válida.';
    errEl.style.display = 'block';
    return;
  }

  // Guardar con los valores leídos (no modificados aún)
  const lista = novCustom();
  const nueva = {
    id: Date.now(),
    titulo,
    contenido: contenido || '—',
    categoria_id: catId,
    fecha: fecha + 'T08:00:00',
    destacada: dest,
    custom: true
  };
  lista.push(nueva);
  lsSet(userKey('ce_nov_custom'), lista);
  _novAll = allNovedades();

  // Cerrar form DESPUÉS de haber guardado
  cerrarFormNov();

  // Re-render panel con filtro actual
  const btnActivo = document.querySelector('.panel-nov-filtros .filtro-btn.activo');
  const primerBtn = document.querySelector('.panel-nov-filtros .filtro-btn');
  filtrarPanelNov(_panelNovCatFiltro, btnActivo || primerBtn);

  // Actualizar sección novedades abajo del calendario
  renderSeccionNovedades();
}

function borrarNovCustom(id) { borrarNovedad(id); }

function renderPanelNov(lista) {
  _panelNovDisplay = lista;
  const cats   = DATA.novedades.categorias;
  const pinned = novCalPinned().map(Number);
  const el     = document.getElementById('panel-nov-lista');
  if (!el) return;
  if (!lista.length) { el.innerHTML = '<p class="panel-nov-empty">No hay novedades para mostrar.</p>'; return; }
  const ord = [...lista].sort((a,b) => new Date(b.fecha) - new Date(a.fecha));
  el.innerHTML = ord.map(n => {
    const cat      = cats.find(c => c.id === n.categoria_id);
    const fecha    = new Date(n.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'long',year:'numeric'});
    const isPinned = pinned.includes(Number(n.id));
    const isCustom = n.custom === true;
    return `<div class="panel-nov-item${isPinned?' pinned':''}${isCustom?' custom':''}">
      <div class="panel-nov-item-meta">
        <span class="cat-badge" style="background:${cat?.color||'#666'};font-size:11px">${cat?.icono||''} ${cat?.nombre||'General'}</span>
        <span style="font-size:11px;color:var(--text-muted)">${fecha}</span>
        <button class="btn-del-nov" onclick="borrarNovedad(${n.id})" title="Borrar novedad">🗑️</button>
      </div>
      <div class="panel-nov-item-titulo">${n.destacada?'⭐ ':''}${n.titulo}</div>
      <button class="btn-cal-pin${isPinned?' pinned':''}" onclick="toggleNovCal(${n.id})">
        ${isPinned ? '📌 Quitar del calendario' : '📅 Agregar al calendario'}
      </button>
    </div>`;
  }).join('');
}

/* ── Sección Novedades grande en Calendario (por categoría) ── */
function renderSeccionNovedades() {
  const el = document.getElementById('lista-novedades-cal');
  if (!el) return;
  const cats  = DATA.novedades.categorias;
  const lista = allNovedades();
  if (!lista.length) {
    el.innerHTML = '<p class="nov-cal-empty">No hay novedades para mostrar.</p>';
    return;
  }

  // Categorías fijas en orden
  const catIds = [1, 2, 3, 4]; // Académico, Social, Institucional, Urgente

  let html = '<div class="nov-cats-grid">';
  catIds.forEach(catId => {
    const cat   = cats.find(c => c.id === catId);
    if (!cat) return;
    const items = lista.filter(n => n.categoria_id === catId)
                       .sort((a,b) => new Date(b.fecha) - new Date(a.fecha));
    html += `<div class="nov-cat-col" style="--cat-color:${cat.color}">
      <div class="nov-cat-header">
        <span class="nov-cat-icono">${cat.icono}</span>
        <span class="nov-cat-nombre">${cat.nombre}</span>
        <span class="nov-cat-count">${items.length}</span>
      </div>
      <div class="nov-cat-items">`;
    if (!items.length) {
      html += `<p class="nov-cat-empty">Sin novedades</p>`;
    } else {
      items.forEach(n => {
        const fecha = new Date(n.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short'});
        html += `<div class="nov-cat-item${n.destacada?' destacada':''}">
          <div class="nov-cat-item-top">
            ${n.destacada ? '<span class="nov-estrella">⭐</span>' : ''}
            <span class="nov-cat-item-fecha">📅 ${fecha}</span>
            <button class="nov-btn-del" onclick="borrarNovedad(${n.id})" title="Borrar">🗑️</button>
          </div>
          <div class="nov-cat-item-titulo">${n.titulo}</div>
          <div class="nov-cat-item-contenido">${n.contenido||''}</div>
        </div>`;
      });
    }
    html += `</div></div>`;
  });
  html += '</div>';
  el.innerHTML = html;
}

/* ══════════════════════════════════════════
   PANEL DOCENTE
══════════════════════════════════════════ */
function allInscripcionesCarreras() {
  const users = allUsers().filter(u => u.perfil === 'alumno' || !u.perfil);
  const result = [];
  users.forEach(u => {
    ls('ce_car_insc_u_' + u.id, []).forEach(carId => {
      const c = DATA.carreras.find(x => x.id === carId);
      if (c) result.push({ userId: u.id, userName: u.nombre, userEmail: u.email, carreraId: carId, carreraNombre: c.titulo, tipo:'carrera' });
    });
  });
  return result;
}

function allInscripcionesMesas() {
  const users = allUsers().filter(u => u.perfil === 'alumno' || !u.perfil);
  const result = [];
  users.forEach(u => {
    const insc = ls('ce_mesas_insc_u_' + u.id, {});
    Object.keys(insc).forEach(k => {
      const [cId, ti, mId] = k.split('_');
      const c = DATA.carreras.find(x=>x.id===parseInt(cId));
      if (!c) return;
      const mesas = mesasDeCarrera(parseInt(cId));
      const turno = mesas[parseInt(ti)];
      if (!turno) return;
      const mat = turno.materias.find(m=>m.matId===parseInt(mId));
      if (!mat) return;
      result.push({ userId:u.id, userName:u.nombre, carreraNombre:c.titulo, turno:turno.label, materia:mat.nombre, fecha:mat.fecha, hora:mat.hora, aula:mat.aula, key:k, tipo:'mesa' });
    });
  });
  return result;
}

function allInscripcionesMaterias() {
  const users = allUsers().filter(u => u.perfil === 'alumno' || !u.perfil);
  const result = [];
  users.forEach(u => {
    const insc = ls('ce_mat_insc_u_' + u.id, {});
    Object.keys(insc).forEach(carId => {
      const c = DATA.carreras.find(x=>x.id===parseInt(carId));
      if (!c || !c.plan_estudios) return;
      const todasMats = c.plan_estudios.flatMap(a=>a.materias);
      (insc[carId]||[]).forEach(matId => {
        const mat = todasMats.find(m=>m.id===matId);
        if (mat) result.push({ userId:u.id, userName:u.nombre, carreraNombre:c.titulo, materia:mat.nombre, tipo:'materia' });
      });
    });
  });
  return result;
}

function confirmsKey() { return ls('ce_confirmaciones', {}); }

function confirmarInscripcion(tipo, key) {
  const c = confirmsKey();
  c[tipo+'_'+key] = true;
  lsSet('ce_confirmaciones', c);
  renderPanelDocente();
}

function desconfirmarInscripcion(tipo, key) {
  const c = confirmsKey();
  delete c[tipo+'_'+key];
  lsSet('ce_confirmaciones', c);
  renderPanelDocente();
}

function estaConfirmado(tipo, key) {
  return !!confirmsKey()[tipo+'_'+key];
}

let _docTab = 'carreras';

function renderPanelDocente() {
  const el = document.getElementById('docente-content');
  if (!el) return;

  const tabs = [
    { id:'carreras', label:'🎓 Carreras', fn: renderDocenteCarreras },
    { id:'mesas',    label:'📋 Mesas de Examen', fn: renderDocenteMesas },
    { id:'materias', label:'📚 Materias', fn: renderDocenteMaterias },
    { id:'calendario-doc', label:'📅 Agregar al Calendario', fn: renderDocenteCalendario },
    { id:'archivos-doc', label:'📁 Archivos', fn: () => renderArchivos('doc') },
  ];

  let html = `<div class="doc-tabs">`;
  tabs.forEach(t => {
    html += `<button class="doc-tab${_docTab===t.id?' activo':''}" onclick="setDocTab('${t.id}')">${t.label}</button>`;
  });
  html += `</div><div id="doc-panel-content"></div>`;
  el.innerHTML = html;

  const tab = tabs.find(t=>t.id===_docTab);
  if (tab) tab.fn();
}

function setDocTab(id) { _docTab = id; renderPanelDocente(); }

function renderDocenteCarreras() {
  const insc = allInscripcionesCarreras();
  const el = document.getElementById('doc-panel-content');
  if (!insc.length) { el.innerHTML = '<p class="doc-empty">No hay inscripciones a carreras registradas.</p>'; return; }
  let html = `<div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Alumno</th><th>Email</th><th>Carrera</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
  insc.forEach((i, idx) => {
    const key = i.userId+'_'+i.carreraId;
    const conf = estaConfirmado('carrera', key);
    html += `<tr class="${conf?'doc-row-ok':''}">
      <td>${i.userName}</td>
      <td class="doc-email">${i.userEmail}</td>
      <td>${i.carreraNombre}</td>
      <td><span class="doc-estado ${conf?'confirmado':'pendiente'}">${conf?'✅ Confirmado':'⏳ Pendiente'}</span></td>
      <td>${conf
        ? `<button class="btn-doc-desconf" onclick="desconfirmarInscripcion('carrera','${key}')">Desconfirmar</button>`
        : `<button class="btn-doc-conf" onclick="confirmarInscripcion('carrera','${key}')">Confirmar</button>`
      }</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function renderDocenteMesas() {
  const insc = allInscripcionesMesas();
  const el = document.getElementById('doc-panel-content');
  if (!insc.length) { el.innerHTML = '<p class="doc-empty">No hay inscripciones a mesas de examen registradas.</p>'; return; }
  let html = `<div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Alumno</th><th>Carrera</th><th>Turno</th><th>Materia</th><th>Fecha</th><th>Aula</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
  insc.forEach(i => {
    const key = i.userId+'_'+i.key;
    const conf = estaConfirmado('mesa', key);
    const [y,m,d] = i.fecha.split('-');
    html += `<tr class="${conf?'doc-row-ok':''}">
      <td>${i.userName}</td><td>${i.carreraNombre}</td><td>${i.turno}</td>
      <td>${i.materia}</td>
      <td>${parseInt(d)}/${parseInt(m)}/${y}</td>
      <td>${i.aula}</td>
      <td><span class="doc-estado ${conf?'confirmado':'pendiente'}">${conf?'✅ Confirmado':'⏳ Pendiente'}</span></td>
      <td>${conf
        ? `<button class="btn-doc-desconf" onclick="desconfirmarInscripcion('mesa','${key}')">Desconfirmar</button>`
        : `<button class="btn-doc-conf" onclick="confirmarInscripcion('mesa','${key}')">Confirmar</button>`
      }</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function renderDocenteMaterias() {
  const insc = allInscripcionesMaterias();
  const el = document.getElementById('doc-panel-content');
  if (!insc.length) { el.innerHTML = '<p class="doc-empty">No hay inscripciones a materias registradas.</p>'; return; }
  let html = `<div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Alumno</th><th>Carrera</th><th>Materia</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
  insc.forEach(i => {
    const key = i.userId+'_'+i.carreraNombre+'_'+i.materia;
    const conf = estaConfirmado('materia', key);
    html += `<tr class="${conf?'doc-row-ok':''}">
      <td>${i.userName}</td><td>${i.carreraNombre}</td><td>${i.materia}</td>
      <td><span class="doc-estado ${conf?'confirmado':'pendiente'}">${conf?'✅ Confirmado':'⏳ Pendiente'}</span></td>
      <td>${conf
        ? `<button class="btn-doc-desconf" onclick="desconfirmarInscripcion('materia',\`${key}\`)">Desconfirmar</button>`
        : `<button class="btn-doc-conf" onclick="confirmarInscripcion('materia',\`${key}\`)">Confirmar</button>`
      }</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function renderDocenteCalendario() {
  const el = document.getElementById('doc-panel-content');
  const eventos = ls('ce_cal_docente', []);
  let html = `<div class="doc-cal-form">
    <h3 style="margin-bottom:14px;color:var(--primary)">➕ Agregar evento al calendario institucional</h3>
    <div id="doc-cal-err" class="fn-err" style="display:none"></div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Tipo</label>
        <select id="doc-ev-tipo">
          <option value="parcial">🔴 Parcial / Final</option>
          <option value="tp">📘 Trabajo Práctico</option>
          <option value="otro">🟢 Otro</option>
        </select>
      </div>
      <div class="mfg"><label>Fecha</label><input type="date" id="doc-ev-fecha"></div>
    </div>
    <div class="mfg"><label>Título del evento</label><input type="text" id="doc-ev-titulo" placeholder="Ej: Parcial Técnicas de Programación"></div>
    <div class="mfg"><label>Descripción (opcional)</label><textarea id="doc-ev-desc" rows="2" placeholder="Detalle, aula, etc."></textarea></div>
    <div class="mfg"><label>Carrera (opcional)</label>
      <select id="doc-ev-carrera">
        <option value="">— Todas las carreras —</option>
        ${DATA.carreras.map(c=>`<option value="${c.id}">${c.icono} ${c.titulo}</option>`).join('')}
      </select>
    </div>
    <button class="btn btn-primary" onclick="guardarEvDocente()" style="margin-top:4px">Guardar en calendario</button>
  </div>`;

  if (eventos.length) {
    html += `<div class="doc-ev-lista"><h3 style="margin-bottom:12px;color:var(--primary)">📋 Eventos agregados</h3>`;
    eventos.forEach((ev, i) => {
      const [y,m,d] = ev.fecha.split('-');
      const colores = { parcial:'#C00000', tp:'#1F4E79', otro:'#70AD47' };
      html += `<div class="doc-ev-item" style="border-left:4px solid ${colores[ev.tipo]||'#70AD47'}">
        <div class="doc-ev-titulo">${ev.titulo}</div>
        <div class="doc-ev-meta">📅 ${parseInt(d)}/${parseInt(m)}/${y} ${ev.carrera?'· '+ev.carrera:''}</div>
        ${ev.desc?`<div class="doc-ev-desc">${ev.desc}</div>`:''}
        <button class="btn-doc-desconf" style="margin-top:6px" onclick="eliminarEvDocente(${i})">🗑️ Eliminar</button>
      </div>`;
    });
    html += '</div>';
  }
  el.innerHTML = html;
}

function guardarEvDocente() {
  const tipo    = document.getElementById('doc-ev-tipo').value;
  const fecha   = document.getElementById('doc-ev-fecha').value;
  const titulo  = document.getElementById('doc-ev-titulo').value.trim();
  const desc    = document.getElementById('doc-ev-desc').value.trim();
  const carSel  = document.getElementById('doc-ev-carrera').value;
  const errEl   = document.getElementById('doc-cal-err');
  errEl.style.display='none';
  if (!titulo||!fecha) { errEl.textContent='El título y la fecha son obligatorios.'; errEl.style.display='block'; return; }
  const carrera = carSel ? (DATA.carreras.find(c=>c.id==carSel)||{}).titulo : '';
  const colores = { parcial:'#C00000', tp:'#1F4E79', otro:'#70AD47' };
  const lista = ls('ce_cal_docente', []);
  const nuevo = { id:'doc'+Date.now(), tipo, fecha, titulo, desc, carrera, color: colores[tipo]||'#70AD47' };
  lista.push(nuevo);
  lsSet('ce_cal_docente', lista);
  // Guardar en clave GLOBAL (institucional) para que todos los usuarios lo vean en su calendario
  const calInst_doc = ls('ce_cal_institucional', []);
  calInst_doc.push({ id: nuevo.id, titulo: nuevo.titulo, fecha: nuevo.fecha, color: nuevo.color });
  lsSet('ce_cal_institucional', calInst_doc);
  // Crear notificación global para que aparezca a todos los usuarios
  if (typeof agregarNotificacion === 'function') {
    agregarNotificacion('📅 Nuevo evento en el calendario', titulo + (fecha ? ' · ' + fecha : ''), 'info');
  }
  setDocTab('calendario-doc');
}

function eliminarEvDocente(idx) {
  if (!confirm('¿Eliminar este evento?')) return;
  const lista = ls('ce_cal_docente', []);
  const ev = lista[idx];
  lista.splice(idx, 1);
  lsSet('ce_cal_docente', lista);
  // Quitar también del calendario institucional (global)
  lsSet('ce_cal_institucional', ls('ce_cal_institucional', []).filter(e => e.id !== ev.id));
  setDocTab('calendario-doc');
}

/* ══════════════════════════════════════════
   PANEL ADMINISTRADOR
══════════════════════════════════════════ */
let _adminTab = 'usuarios';

function renderPanelAdmin() {
  const el = document.getElementById('admin-content');
  if (!el) return;
  const tabs = [
    { id:'usuarios',   label:'👥 Gestión de Usuarios' },
    { id:'inscr',      label:'📝 Todas las Inscripciones' },
    { id:'carreras-a', label:'🎓 Gestión de Carreras' },
    { id:'calendario-a', label:'📅 Calendario' },
    { id:'novedades-a',  label:'📰 Novedades' },
    { id:'archivos-a',   label:'📁 Archivos' },
  ];
  let html = `<div class="doc-tabs">`;
  tabs.forEach(t => {
    html += `<button class="doc-tab${_adminTab===t.id?' activo':''}" onclick="setAdminTab('${t.id}')">${t.label}</button>`;
  });
  html += `</div><div id="admin-panel-content"></div>`;
  el.innerHTML = html;
  renderAdminTab();
}

function setAdminTab(id) { _adminTab = id; renderPanelAdmin(); }

function renderAdminTab() {
  const fns = {
    'usuarios':     renderAdminUsuarios,
    'inscr':        renderAdminInscripciones,
    'carreras-a':   renderAdminCarreras,
    'calendario-a': renderAdminCalendario,
    'novedades-a':  renderAdminNovedades,
    'archivos-a':   () => renderArchivos('adm'),
  };
  if (fns[_adminTab]) fns[_adminTab]();
}

function renderAdminUsuarios() {
  const el = document.getElementById('admin-panel-content');
  /* La API es la única fuente: ce_registered fue llenado por _sincUsuarios() */
  const todos = ls('ce_registered', []);
  const rolColors = { alumno:'#00F5FF', docente:'#C77DFF', admin:'#AAFF00' };

  let html = `<div class="admin-section-title">👥 Usuarios del sistema (${todos.length})</div>
  <div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Nombre</th><th>Email</th><th>DNI</th><th>Perfil</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;

  todos.forEach(u => {
    const rolColor = rolColors[u.perfil]||'#7A9CC0';
    html += `<tr>
      <td>${u.nombre}</td>
      <td class="doc-email">${u.email}</td>
      <td>${u.dni||'—'}</td>
      <td><span class="doc-estado confirmado" style="background:${rolColor}22;color:${rolColor};border-color:${rolColor}33">${u.perfil||'alumno'}</span></td>
      <td><span class="doc-estado ${u.activo?'confirmado':'pendiente'}">${u.activo?'✅ Activo':'❌ Inactivo'}</span></td>
      <td><div style="display:flex;gap:6px;flex-wrap:wrap">
            <select class="admin-sel-rol" onchange="cambiarRolUsuario(${u.id},this.value)">
              <option value="alumno" ${u.perfil==='alumno'?'selected':''}>🎓 Estudiante</option>
              <option value="docente" ${u.perfil==='docente'?'selected':''}>📖 Docente</option>
              <option value="admin" ${u.perfil==='admin'?'selected':''}>⚙️ Admin</option>
            </select>
            <button class="btn-doc-desconf" onclick="toggleActivarUsuario(${u.id})">${u.activo?'Desactivar':'Activar'}</button>
            <button class="btn-doc-desconf" style="background:#C00000;border-color:#C00000" onclick="eliminarUsuario(${u.id})">Eliminar</button>
          </div></td>
    </tr>`;
  });

  html += `</tbody></table></div>
  <div class="admin-crear-form">
    <h3 style="margin-bottom:12px;color:var(--primary)">➕ Crear nuevo usuario</h3>
    <div id="admin-user-err" class="fn-err" style="display:none"></div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Nombre completo</label><input type="text" id="adm-u-nombre" placeholder="Nombre Apellido"></div>
      <div class="mfg"><label>DNI</label><input type="text" id="adm-u-dni" placeholder="Sin puntos"></div>
    </div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Email</label><input type="email" id="adm-u-email" placeholder="usuario@instituto.edu"></div>
      <div class="mfg"><label>Contraseña</label><input type="password" id="adm-u-pass" placeholder="Mínimo 6 caracteres"></div>
    </div>
    <div class="mfg"><label>Perfil</label>
      <select id="adm-u-perfil">
        <option value="alumno">🎓 Estudiante</option>
        <option value="docente">📖 Docente</option>
        <option value="admin">⚙️ Admin</option>
      </select>
    </div>
    <button class="btn btn-primary" onclick="crearUsuarioAdmin()">Crear usuario</button>
  </div>`;
  el.innerHTML = html;
}

function cambiarRolUsuario(id, nuevoRol) {
  const reg = ls('ce_registered', []);
  const idx = reg.findIndex(u=>u.id===id);
  if (idx<0) return;
  reg[idx].perfil = nuevoRol;
  lsSet('ce_registered', reg);
}

function toggleActivarUsuario(id) {
  const reg = ls('ce_registered', []);
  const idx = reg.findIndex(u=>u.id===id);
  if (idx<0) return;
  reg[idx].activo = !reg[idx].activo;
  lsSet('ce_registered', reg);
  renderAdminUsuarios();
}

function eliminarUsuario(id) {
  if (!confirm('¿Eliminar este usuario permanentemente?')) return;
  lsSet('ce_registered', ls('ce_registered',[]).filter(u=>u.id!==id));
  renderAdminUsuarios();
}

function crearUsuarioAdmin() {
  const nombre = document.getElementById('adm-u-nombre').value.trim();
  const dni    = document.getElementById('adm-u-dni').value.trim();
  const email  = document.getElementById('adm-u-email').value.trim();
  const pass   = document.getElementById('adm-u-pass').value;
  const perfil = document.getElementById('adm-u-perfil').value;
  const errEl  = document.getElementById('admin-user-err');
  errEl.style.display='none';
  if (!nombre||!dni||!email||!pass) { errEl.textContent='Completá todos los campos.'; errEl.style.display='block'; return; }
  if (pass.length<6) { errEl.textContent='Contraseña mínimo 6 caracteres.'; errEl.style.display='block'; return; }
  if (allUsers().find(u=>u.email===email||u.dni===dni)) { errEl.textContent='Ya existe un usuario con ese email o DNI.'; errEl.style.display='block'; return; }
  const reg = ls('ce_registered', []);
  reg.push({ id:Date.now(), nombre, dni, email, password:pass, perfil, activo:true });
  lsSet('ce_registered', reg);
  renderAdminUsuarios();
}

function renderAdminInscripciones() {
  const el = document.getElementById('admin-panel-content');
  const carr = allInscripcionesCarreras();
  const mesa = allInscripcionesMesas();
  const mat  = allInscripcionesMaterias();
  const confs = confirmsKey();

  let html = `<div class="admin-section-title">📊 Resumen de inscripciones</div>
  <div class="admin-stats-row">
    <div class="admin-stat-box"><div class="admin-stat-num">${carr.length}</div><div class="admin-stat-label">Inscr. a carreras</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num">${mesa.length}</div><div class="admin-stat-label">Inscr. a mesas</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num">${mat.length}</div><div class="admin-stat-label">Inscr. a materias</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num">${Object.keys(confs).length}</div><div class="admin-stat-label">Confirmadas</div></div>
  </div>`;

  // Tabla fusionada
  const todas = [
    ...carr.map(i=>({...i, tipo_label:'🎓 Carrera', item:i.carreraNombre, key:i.userId+'_'+i.carreraId, tipo:'carrera'})),
    ...mesa.map(i=>({...i, tipo_label:'📋 Mesa', item:i.materia+' · '+i.turno, key:i.userId+'_'+i.key, tipo:'mesa'})),
    ...mat.map(i=>({...i, tipo_label:'📚 Materia', item:i.materia+' ('+i.carreraNombre+')', key:i.userId+'_'+i.carreraNombre+'_'+i.materia, tipo:'materia'})),
  ];

  if (!todas.length) { el.innerHTML = html + '<p class="doc-empty">No hay inscripciones.</p>'; return; }

  html += `<div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Alumno</th><th>Tipo</th><th>Inscripción</th><th>Estado</th><th>Acción</th></tr></thead><tbody>`;
  todas.forEach(i => {
    const conf = estaConfirmado(i.tipo, i.key);
    html += `<tr class="${conf?'doc-row-ok':''}">
      <td>${i.userName}</td>
      <td>${i.tipo_label}</td>
      <td>${i.item}</td>
      <td><span class="doc-estado ${conf?'confirmado':'pendiente'}">${conf?'✅ Confirmado':'⏳ Pendiente'}</span></td>
      <td>${conf
        ? `<button class="btn-doc-desconf" onclick="desconfirmarAdm('${i.tipo}','${i.key}')">Desconfirmar</button>`
        : `<button class="btn-doc-conf" onclick="confirmarAdm('${i.tipo}','${i.key}')">Confirmar</button>`
      }</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function confirmarAdm(tipo, key) { confirmarInscripcion(tipo, key); renderAdminInscripciones(); }
function desconfirmarAdm(tipo, key) { desconfirmarInscripcion(tipo, key); renderAdminInscripciones(); }

function renderAdminCarreras() {
  const el = document.getElementById('admin-panel-content');
  let html = `<div class="admin-section-title">🎓 Gestión de Carreras</div>`;
  html += `<div class="admin-carrera-form">
    <h3 style="margin-bottom:12px;color:var(--primary)">✏️ Editar descripción de carrera</h3>
    <div class="mfg"><label>Seleccionar carrera</label>
      <select id="adm-car-sel" onchange="cargarDescCarrera()">
        ${DATA.carreras.map(c=>`<option value="${c.id}">${c.icono} ${c.titulo}</option>`).join('')}
      </select>
    </div>
    <div class="mfg"><label>Descripción</label><textarea id="adm-car-desc" rows="3"></textarea></div>
    <div class="mfg"><label>Duración</label><input type="text" id="adm-car-dur" placeholder="Ej: 3 años"></div>
    <button class="btn btn-primary" onclick="guardarDescCarrera()">Guardar cambios</button>
    <span id="adm-car-ok" style="display:none;margin-left:10px;color:var(--accent);font-weight:700">✅ Guardado</span>
  </div>`;

  html += `<div class="admin-section-title" style="margin-top:24px">📋 Listado de carreras</div>
  <div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Carrera</th><th>Tipo</th><th>Duración</th><th>Plan de estudios</th></tr></thead><tbody>`;
  DATA.carreras.forEach(c => {
    html += `<tr>
      <td>${c.icono} ${c.titulo}</td>
      <td>${c.tipo}</td>
      <td>${c.duracion}</td>
      <td>${c.plan_estudios ? '✅ Disponible' : '—'}</td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
  cargarDescCarrera();
}

function cargarDescCarrera() {
  const id = parseInt(document.getElementById('adm-car-sel').value);
  const c  = DATA.carreras.find(x=>x.id===id);
  if (!c) return;
  const overrides = ls('ce_car_overrides', {});
  document.getElementById('adm-car-desc').value = overrides[id]?.desc || c.desc;
  document.getElementById('adm-car-dur').value  = overrides[id]?.duracion || c.duracion;
}

function guardarDescCarrera() {
  const id  = parseInt(document.getElementById('adm-car-sel').value);
  const desc = document.getElementById('adm-car-desc').value.trim();
  const dur  = document.getElementById('adm-car-dur').value.trim();
  const overrides = ls('ce_car_overrides', {});
  overrides[id] = { desc, duracion: dur };
  lsSet('ce_car_overrides', overrides);
  // Aplicar al DATA en memoria
  const c = DATA.carreras.find(x=>x.id===id);
  if (c) { if (desc) c.desc=desc; if (dur) c.duracion=dur; }
  const ok = document.getElementById('adm-car-ok');
  ok.style.display='inline';
  setTimeout(()=>ok.style.display='none',2000);
}

function renderAdminCalendario() {
  // Admin usa el mismo panel del docente + puede eliminar eventos base
  const el = document.getElementById('admin-panel-content');
  const docEvs  = ls('ce_cal_docente', []);
  const userEvs = calExtra().filter(e=>e.id.toString().startsWith('u'));

  let html = `<div class="admin-section-title">📅 Gestión del Calendario</div>
  <div class="doc-cal-form">
    <h3 style="margin-bottom:14px;color:var(--primary)">➕ Agregar evento institucional</h3>
    <div id="adm-cal-err" class="fn-err" style="display:none"></div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Tipo</label>
        <select id="adm-ev-tipo">
          <option value="parcial">🔴 Parcial / Final</option>
          <option value="tp">📘 Trabajo Práctico</option>
          <option value="feriado">🟡 Feriado</option>
          <option value="otro">🟢 Otro</option>
        </select>
      </div>
      <div class="mfg"><label>Fecha</label><input type="date" id="adm-ev-fecha"></div>
    </div>
    <div class="mfg"><label>Título</label><input type="text" id="adm-ev-titulo" placeholder="Ej: Feriado Nacional"></div>
    <button class="btn btn-primary" onclick="guardarEvAdmin()">Guardar en calendario</button>
  </div>`;

  const colores = { parcial:'#C00000', tp:'#1F4E79', feriado:'#FFC000', otro:'#70AD47' };

  html += `<div class="admin-section-title" style="margin-top:20px">📌 Eventos del calendario</div>
  <div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Título</th><th>Fecha</th><th>Tipo</th><th>Origen</th><th>Acción</th></tr></thead><tbody>`;

  // Eventos base visibles
  DATA.calendario_base.forEach(e => {
    html += `<tr>
      <td>${e.titulo}</td><td>${e.fecha}</td>
      <td><span style="width:12px;height:12px;border-radius:50%;background:${e.color};display:inline-block;margin-right:6px"></span></td>
      <td><span class="doc-estado confirmado">Base</span></td>
      <td><button class="btn-doc-desconf" onclick="eliminarEvBase('${e.id}')">🗑️ Eliminar</button></td>
    </tr>`;
  });
  // Eventos docente
  docEvs.forEach((e,i) => {
    html += `<tr>
      <td>${e.titulo}</td><td>${e.fecha}</td>
      <td><span style="width:12px;height:12px;border-radius:50%;background:${colores[e.tipo]||'#70AD47'};display:inline-block;margin-right:6px"></span>${e.tipo}</td>
      <td><span class="doc-estado pendiente">Docente</span></td>
      <td><button class="btn-doc-desconf" onclick="eliminarEvDocAdm(${i})">🗑️ Eliminar</button></td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function guardarEvAdmin() {
  const tipo   = document.getElementById('adm-ev-tipo').value;
  const fecha  = document.getElementById('adm-ev-fecha').value;
  const titulo = document.getElementById('adm-ev-titulo').value.trim();
  const errEl  = document.getElementById('adm-cal-err');
  errEl.style.display='none';
  if (!titulo||!fecha) { errEl.textContent='Título y fecha son obligatorios.'; errEl.style.display='block'; return; }
  const colores = { parcial:'#C00000', tp:'#1F4E79', feriado:'#FFC000', otro:'#70AD47' };
  const nuevo = { id:'adm'+Date.now(), titulo, fecha, color:colores[tipo]||'#70AD47', tipo };
  const lista = ls('ce_cal_docente', []);
  lista.push(nuevo);
  lsSet('ce_cal_docente', lista);
  // Guardar en clave GLOBAL (institucional) para que todos los usuarios lo vean en su calendario
  const calInst_adm = ls('ce_cal_institucional', []);
  calInst_adm.push({ id: nuevo.id, titulo, fecha, color: nuevo.color });
  lsSet('ce_cal_institucional', calInst_adm);
  // Crear notificación global para todos los usuarios
  if (typeof agregarNotificacion === 'function') {
    agregarNotificacion('📅 Nuevo evento institucional', titulo + (fecha ? ' · ' + fecha : ''), 'info');
  }
  setAdminTab('calendario-a');
}

function eliminarEvBase(id) {
  if (!confirm('¿Eliminar este evento base? Esta acción afecta a todos los usuarios.')) return;
  // Persistir el ID oculto para que sobreviva recargas
  const hidden = calBaseHidden();
  if (!hidden.includes(id)) { hidden.push(id); lsSet('ce_cal_base_hidden', hidden); }
  // También remover en memoria para el renderizado inmediato
  const idx = DATA.calendario_base.findIndex(e => String(e.id) === String(id));
  if (idx >= 0) DATA.calendario_base.splice(idx, 1);
  renderAdminCalendario();
  if (document.getElementById('sec-calendario')?.classList.contains('active')) {
    dibujarCal(); dibujarProximas();
  }
}

function eliminarEvDocAdm(i) {
  if (!confirm('¿Eliminar este evento?')) return;
  const lista = ls('ce_cal_docente',[]);
  const ev = lista[i];
  lista.splice(i,1);
  lsSet('ce_cal_docente',lista);
  // Quitar también del calendario institucional (global)
  lsSet('ce_cal_institucional', ls('ce_cal_institucional', []).filter(e=>e.id!==ev.id));
  setAdminTab('calendario-a');
}

function renderAdminNovedades() {
  const el = document.getElementById('admin-panel-content');
  const todas = allNovedades();
  const cats  = DATA.novedades.categorias;
  let html = `<div class="admin-section-title">📰 Gestión de Novedades</div>
  <div class="doc-cal-form">
    <h3 style="margin-bottom:14px;color:var(--primary)">➕ Nueva novedad institucional</h3>
    <div id="adm-nov-err" class="fn-err" style="display:none"></div>
    <div class="mfg"><label>Título *</label><input type="text" id="adm-nov-titulo" placeholder="Ej: Cambio de horario"></div>
    <div class="mfg"><label>Contenido</label><textarea id="adm-nov-contenido" rows="3" placeholder="Descripción detallada..."></textarea></div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Fecha *</label><input type="date" id="adm-nov-fecha"></div>
      <div class="mfg"><label>Categoría</label>
        <select id="adm-nov-cat">
          <option value="1">📚 Académico</option>
          <option value="2">🎉 Social</option>
          <option value="3">🏛️ Institucional</option>
          <option value="4">⚠️ Urgente</option>
        </select>
      </div>
    </div>
    <label style="display:flex;align-items:center;gap:8px;margin-bottom:12px;cursor:pointer">
      <input type="checkbox" id="adm-nov-dest"> ⭐ Marcar como destacada
    </label>
    <button class="btn btn-primary" onclick="guardarNovAdmin()">Publicar novedad</button>
  </div>
  <div class="admin-section-title" style="margin-top:20px">📋 Novedades publicadas (${todas.length})</div>
  <div class="doc-table-wrap"><table class="doc-table">
    <thead><tr><th>Título</th><th>Categoría</th><th>Fecha</th><th>Destacada</th><th>Acción</th></tr></thead><tbody>`;

  [...todas].sort((a,b)=>new Date(b.fecha)-new Date(a.fecha)).forEach(n => {
    const cat = cats.find(c=>c.id===n.categoria_id);
    const fecha = new Date(n.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
    html += `<tr>
      <td>${n.titulo}</td>
      <td><span class="cat-badge" style="background:${cat?.color||'#666'};font-size:11px">${cat?.icono||''} ${cat?.nombre||'—'}</span></td>
      <td>${fecha}</td>
      <td>${n.destacada?'⭐':'—'}</td>
      <td><button class="btn-doc-desconf" onclick="borrarNovAdmin(${n.id})">🗑️ Eliminar</button></td>
    </tr>`;
  });
  html += '</tbody></table></div>';
  el.innerHTML = html;
}

function guardarNovAdmin() {
  const titulo    = document.getElementById('adm-nov-titulo').value.trim();
  const contenido = document.getElementById('adm-nov-contenido').value.trim();
  const fecha     = document.getElementById('adm-nov-fecha').value;
  const catId     = parseInt(document.getElementById('adm-nov-cat').value);
  const dest      = document.getElementById('adm-nov-dest').checked;
  const errEl     = document.getElementById('adm-nov-err');
  errEl.style.display='none';
  if (!titulo||!fecha) { errEl.textContent='Título y fecha son obligatorios.'; errEl.style.display='block'; return; }
  const lista = novCustom();
  lista.push({ id:Date.now(), titulo, contenido:contenido||'—', categoria_id:catId, fecha:fecha+'T08:00:00', destacada:dest, custom:true });
  lsSet(userKey('ce_nov_custom'), lista);
  _novAll = allNovedades();
  setAdminTab('novedades-a');
}

function borrarNovAdmin(id) {
  borrarNovedad(id);
  setAdminTab('novedades-a');
}

/* ══════════════════════════════════════════
   GESTIÓN DE ARCHIVOS (Docente & Admin)
══════════════════════════════════════════ */

/* Los archivos se guardan en localStorage como base64.
   Cada entrada: { id, nombre, tipo, size, fecha, subidoPor, perfil, categoria, descripcion, data } */

const ARCHIVOS_KEY = 'ce_archivos';
const MAX_FILE_MB  = 5; // límite por archivo (5 MB)

function todosLosArchivos() { return ls(ARCHIVOS_KEY, []); }

function iconoArchivo(nombre) {
  const ext = (nombre.split('.').pop() || '').toLowerCase();
  const map = {
    pdf: '📄', doc: '📝', docx: '📝',
    xls: '📊', xlsx: '📊', csv: '📊',
    ppt: '📑', pptx: '📑',
    jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', webp: '🖼️',
    zip: '📦', rar: '📦', '7z': '📦',
    txt: '🗒️', md: '🗒️',
    mp4: '🎬', mp3: '🎵',
  };
  return map[ext] || '📎';
}

function colorArchivo(nombre) {
  const ext = (nombre.split('.').pop() || '').toLowerCase();
  if (['pdf'].includes(ext))                  return '#E74C3C';
  if (['doc','docx'].includes(ext))           return '#2980B9';
  if (['xls','xlsx','csv'].includes(ext))     return '#27AE60';
  if (['ppt','pptx'].includes(ext))           return '#E67E22';
  if (['jpg','jpeg','png','gif','webp'].includes(ext)) return '#8E44AD';
  if (['zip','rar','7z'].includes(ext))       return '#7F8C8D';
  return '#00F5FF';
}

function formatBytes(bytes) {
  if (bytes < 1024)        return bytes + ' B';
  if (bytes < 1024*1024)   return (bytes/1024).toFixed(1) + ' KB';
  return (bytes/(1024*1024)).toFixed(2) + ' MB';
}

/* ── Render principal ── */
function renderArchivos(panel) {
  const contenedor = panel === 'doc'
    ? document.getElementById('doc-panel-content')
    : document.getElementById('admin-panel-content');
  if (!contenedor) return;

  const u        = currentUser();
  const archivos = todosLosArchivos();
  const cats     = ['General','Exámenes','Trabajos Prácticos','Apuntes','Reglamentos','Planillas','Otros'];

  contenedor.innerHTML = `
    <div class="arch-layout">

      <!-- ── Columna izquierda: subir ── -->
      <div class="arch-upload-col">
        <div class="arch-upload-box" id="arch-drop-zone"
             ondragover="archDragOver(event)" ondragleave="archDragLeave(event)" ondrop="archDrop(event)">
          <div class="arch-upload-icon">📂</div>
          <div class="arch-upload-title">Subir archivos</div>
          <div class="arch-upload-sub">Arrastrá acá o hacé clic para seleccionar</div>
          <div class="arch-upload-sub" style="font-size:11px;margin-top:4px;color:#7A9CC0">
            PDF, Word, Excel, PowerPoint, imágenes, ZIP… (máx. ${MAX_FILE_MB} MB c/u)
          </div>
          <input type="file" id="arch-input" multiple
                 accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.txt,.md,.jpg,.jpeg,.png,.gif,.webp,.zip,.rar,.7z,.mp4,.mp3"
                 style="display:none" onchange="archSeleccionarArchivos(this.files)">
          <button class="btn btn-primary arch-btn-sel" onclick="document.getElementById('arch-input').click()">
            Seleccionar archivos
          </button>
        </div>

        <!-- Metadatos del upload -->
        <div class="arch-meta-form" id="arch-meta-form" style="display:none">
          <div class="arch-meta-title">📋 Detalles del archivo</div>
          <div id="arch-preview-list"></div>
          <div class="mfg" style="margin-top:12px">
            <label>Categoría</label>
            <select id="arch-cat">
              ${cats.map(c=>`<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
          <div class="mfg">
            <label>Descripción (opcional)</label>
            <textarea id="arch-desc" rows="2" placeholder="Ej: Apunte del 1er cuatrimestre 2025…"></textarea>
          </div>
          <div class="mfg">
            <label>Carrera relacionada (opcional)</label>
            <select id="arch-carrera">
              <option value="">— Todas las carreras —</option>
              ${DATA.carreras.map(c=>`<option value="${c.titulo}">${c.icono} ${c.titulo}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;gap:8px;margin-top:4px">
            <button class="btn btn-ghost" onclick="cancelarUpload()">Cancelar</button>
            <button class="btn btn-primary" onclick="confirmarUpload()">⬆️ Subir</button>
          </div>
          <div id="arch-upload-err" class="fn-err" style="display:none;margin-top:10px"></div>
          <div id="arch-upload-ok"  style="display:none;margin-top:10px;color:var(--accent);font-weight:700;font-size:13px"></div>
        </div>
      </div>

      <!-- ── Columna derecha: listado ── -->
      <div class="arch-list-col">
        <div class="arch-list-header">
          <div class="arch-list-title">📁 Archivos subidos <span class="arch-count">${archivos.length}</span></div>
          <div class="arch-filtros">
            <input type="text" id="arch-buscar" placeholder="🔍 Buscar…" oninput="archFiltrar()" class="arch-search">
            <select id="arch-filtro-cat" onchange="archFiltrar()" class="arch-search">
              <option value="">Todas las categorías</option>
              ${cats.map(c=>`<option value="${c}">${c}</option>`).join('')}
            </select>
          </div>
        </div>
        <div id="arch-lista"></div>
      </div>

    </div>`;

  archFiltrar();
}

/* ── Archivos pendientes de subir ── */
let _archPendientes = [];

function archSeleccionarArchivos(files) {
  _archPendientes = Array.from(files);
  mostrarPreviewPendientes();
}

function mostrarPreviewPendientes() {
  if (!_archPendientes.length) return;
  document.getElementById('arch-meta-form').style.display = 'block';
  const el = document.getElementById('arch-preview-list');
  el.innerHTML = _archPendientes.map((f,i) => `
    <div class="arch-preview-item">
      <span style="font-size:20px">${iconoArchivo(f.name)}</span>
      <div style="flex:1;min-width:0">
        <div class="arch-preview-nombre">${f.name}</div>
        <div class="arch-preview-size">${formatBytes(f.size)}</div>
      </div>
      <button class="arch-btn-remove" onclick="archRemovePendiente(${i})" title="Quitar">✕</button>
    </div>`).join('');
}

function archRemovePendiente(i) {
  _archPendientes.splice(i,1);
  if (!_archPendientes.length) { cancelarUpload(); return; }
  mostrarPreviewPendientes();
}

function cancelarUpload() {
  _archPendientes = [];
  document.getElementById('arch-meta-form').style.display = 'none';
  document.getElementById('arch-input').value = '';
}

function confirmarUpload() {
  const errEl = document.getElementById('arch-upload-err');
  const okEl  = document.getElementById('arch-upload-ok');
  errEl.style.display = 'none';
  okEl.style.display  = 'none';

  if (!_archPendientes.length) { errEl.textContent='No hay archivos seleccionados.'; errEl.style.display='block'; return; }

  const cat      = document.getElementById('arch-cat').value;
  const desc     = document.getElementById('arch-desc').value.trim();
  const carrera  = document.getElementById('arch-carrera').value;
  const u        = currentUser();

  // Chequear tamaño
  const grandes = _archPendientes.filter(f => f.size > MAX_FILE_MB * 1024 * 1024);
  if (grandes.length) {
    errEl.textContent = `Archivo(s) muy grande(s): ${grandes.map(f=>f.name).join(', ')} (máx. ${MAX_FILE_MB} MB)`;
    errEl.style.display = 'block';
    return;
  }

  let pendientes = _archPendientes.length;
  let errores    = [];

  _archPendientes.forEach(file => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const lista = todosLosArchivos();
        lista.push({
          id:          Date.now() + Math.random(),
          nombre:      file.name,
          tipo:        file.type || 'application/octet-stream',
          size:        file.size,
          fecha:       new Date().toISOString(),
          subidoPor:   u ? u.nombre : 'Desconocido',
          perfil:      u ? u.perfil : '—',
          categoria:   cat,
          descripcion: desc,
          carrera:     carrera,
          data:        e.target.result,   // base64 data URL
        });
        lsSet(ARCHIVOS_KEY, lista);
      } catch(err) {
        errores.push(file.name + ' (error al guardar)');
      }
      pendientes--;
      if (pendientes === 0) finalizarUpload(errores);
    };
    reader.onerror = () => {
      errores.push(file.name + ' (error de lectura)');
      pendientes--;
      if (pendientes === 0) finalizarUpload(errores);
    };
    reader.readAsDataURL(file);
  });
}

function finalizarUpload(errores) {
  const errEl = document.getElementById('arch-upload-err');
  const okEl  = document.getElementById('arch-upload-ok');
  _archPendientes = [];
  document.getElementById('arch-input').value = '';
  if (errores.length) {
    errEl.textContent = 'Algunos archivos no se pudieron guardar: ' + errores.join(', ');
    errEl.style.display = 'block';
  } else {
    okEl.textContent = '✅ Archivos subidos correctamente';
    okEl.style.display = 'block';
    setTimeout(() => {
      document.getElementById('arch-meta-form').style.display = 'none';
      okEl.style.display = 'none';
    }, 2000);
  }
  archFiltrar(); // refrescar lista
}

/* ── Drag & drop ── */
function archDragOver(e) {
  e.preventDefault();
  document.getElementById('arch-drop-zone').classList.add('drag-over');
}
function archDragLeave(e) {
  document.getElementById('arch-drop-zone').classList.remove('drag-over');
}
function archDrop(e) {
  e.preventDefault();
  document.getElementById('arch-drop-zone').classList.remove('drag-over');
  const files = e.dataTransfer.files;
  if (files.length) { _archPendientes = Array.from(files); mostrarPreviewPendientes(); }
}

/* ── Filtrar / listar ── */
function archFiltrar() {
  const buscar = (document.getElementById('arch-buscar')?.value || '').toLowerCase();
  const cat    = document.getElementById('arch-filtro-cat')?.value || '';
  let lista = todosLosArchivos();
  if (buscar) lista = lista.filter(a => a.nombre.toLowerCase().includes(buscar) || (a.descripcion||'').toLowerCase().includes(buscar) || (a.carrera||'').toLowerCase().includes(buscar));
  if (cat)    lista = lista.filter(a => a.categoria === cat);
  renderArchivoLista(lista);
}

function renderArchivoLista(lista) {
  const el = document.getElementById('arch-lista');
  if (!el) return;
  if (!lista.length) {
    el.innerHTML = '<p class="doc-empty">No hay archivos subidos todavía.</p>';
    return;
  }
  // Ordenar: más reciente primero
  const ord = [...lista].sort((a,b) => new Date(b.fecha)-new Date(a.fecha));
  el.innerHTML = ord.map(a => {
    const fecha = new Date(a.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    const color = colorArchivo(a.nombre);
    const icono = iconoArchivo(a.nombre);
    const isImg = a.tipo.startsWith('image/');
    return `<div class="arch-item">
      <div class="arch-item-icon" style="background:${color}22;color:${color};border:1px solid ${color}33">
        ${isImg
          ? `<img src="${a.data}" alt="${a.nombre}" style="width:36px;height:36px;object-fit:cover;border-radius:6px">`
          : `<span style="font-size:22px">${icono}</span>`}
      </div>
      <div class="arch-item-info">
        <div class="arch-item-nombre" title="${a.nombre}">${a.nombre}</div>
        <div class="arch-item-meta">
          <span class="arch-tag" style="background:${color}22;color:${color}">${a.categoria}</span>
          ${a.carrera ? `<span class="arch-tag">${a.carrera}</span>` : ''}
          <span>${formatBytes(a.size)}</span>
          <span>📅 ${fecha}</span>
          <span>👤 ${a.subidoPor}</span>
        </div>
        ${a.descripcion ? `<div class="arch-item-desc">${a.descripcion}</div>` : ''}
      </div>
      <div class="arch-item-actions">
        <button class="btn-doc-conf arch-btn-dl" onclick="descargarArchivo('${a.id}')" title="Descargar">⬇️ Descargar</button>
        <button class="btn-doc-desconf" onclick="eliminarArchivo('${a.id}')" title="Eliminar">🗑️</button>
      </div>
    </div>`;
  }).join('');
}

function descargarArchivo(id) {
  const a = todosLosArchivos().find(x => String(x.id) === String(id));
  if (!a) { alert('Archivo no encontrado.'); return; }
  const link = document.createElement('a');
  link.href     = a.data;
  link.download = a.nombre;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

function eliminarArchivo(id) {
  if (!confirm('¿Eliminar este archivo permanentemente?')) return;
  lsSet(ARCHIVOS_KEY, todosLosArchivos().filter(a => String(a.id) !== String(id)));
  archFiltrar();
  // Actualizar el contador en el header si existe
  const countEl = document.querySelector('.arch-count');
  if (countEl) countEl.textContent = todosLosArchivos().length;
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 1: TOAST SYSTEM (reemplaza alert/confirm nativos)
══════════════════════════════════════════ */
let _toastQueue = [];
let _toastActive = false;

function toast(msg, type = 'info', duration = 3500) {
  _toastQueue.push({ msg, type, duration });
  if (!_toastActive) _nextToast();
}

function _nextToast() {
  if (!_toastQueue.length) { _toastActive = false; return; }
  _toastActive = true;
  const { msg, type, duration } = _toastQueue.shift();
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = 'position:fixed;bottom:84px;left:50%;transform:translateX(-50%);z-index:9999;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none;';
    document.body.appendChild(container);
  }
  const icons = { success:'✅', error:'❌', warning:'⚠️', info:'ℹ️', urgent:'🚨' };
  const colors = { success:'#39FFDD', error:'#FF3B6B', warning:'#FFE600', info:'#00F5FF', urgent:'#FF3B6B' };
  const t = document.createElement('div');
  t.style.cssText = `background:#141C2E;border:1.5px solid ${colors[type]||colors.info};border-radius:10px;padding:10px 20px;color:${colors[type]||colors.info};font-size:13px;font-weight:700;box-shadow:0 4px 20px rgba(0,0,0,0.5);pointer-events:auto;max-width:340px;text-align:center;opacity:0;transition:opacity 0.25s;`;
  t.textContent = (icons[type]||'ℹ️') + ' ' + msg;
  container.appendChild(t);
  requestAnimationFrame(() => { t.style.opacity = '1'; });
  setTimeout(() => {
    t.style.opacity = '0';
    setTimeout(() => { t.remove(); _nextToast(); }, 300);
  }, duration);
}

/* confirmación con callback (reemplaza confirm()) */
function confirmar(msg, onYes, onNo) {
  let overlay = document.getElementById('confirm-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'confirm-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.65);z-index:10000;display:flex;align-items:center;justify-content:center;';
    document.body.appendChild(overlay);
  }
  overlay.innerHTML = `<div style="background:#141C2E;border:1.5px solid #00F5FF44;border-radius:14px;padding:28px 32px;max-width:380px;width:90%;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,0.7)">
    <div style="font-size:22px;margin-bottom:12px">⚠️</div>
    <div style="font-size:15px;font-weight:600;color:#E8F4FF;margin-bottom:20px;line-height:1.5">${msg}</div>
    <div style="display:flex;gap:10px;justify-content:center">
      <button id="conf-no" style="padding:10px 24px;background:transparent;border:1.5px solid #1F3050;border-radius:8px;color:#7A9CC0;font-size:13px;font-weight:700;cursor:pointer;">Cancelar</button>
      <button id="conf-yes" style="padding:10px 24px;background:#C00000;border:none;border-radius:8px;color:white;font-size:13px;font-weight:700;cursor:pointer;">Eliminar</button>
    </div>
  </div>`;
  overlay.style.display = 'flex';
  document.getElementById('conf-yes').onclick = () => { overlay.style.display = 'none'; if (onYes) onYes(); };
  document.getElementById('conf-no').onclick  = () => { overlay.style.display = 'none'; if (onNo) onNo(); };
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 2: SISTEMA DE NOTIFICACIONES (badge + centro)
══════════════════════════════════════════ */
const NOTIF_KEY = 'ce_notificaciones';
const NOTIF_READ_KEY = 'ce_notif_read';

function todasLasNotificaciones() { return ls(NOTIF_KEY, []); }
function notifLeidas() { return ls(NOTIF_READ_KEY, []); }

function agregarNotificacion(titulo, mensaje, tipo = 'info') {
  const lista = todasLasNotificaciones();
  lista.unshift({ id: Date.now(), titulo, mensaje, tipo, fecha: new Date().toISOString(), leida: false });
  // máximo 50 notificaciones
  lsSet(NOTIF_KEY, lista.slice(0, 50));
  actualizarBadgeNotif();
}

function marcarTodasLeidas() {
  const lista = todasLasNotificaciones().map(n => ({ ...n, leida: true }));
  lsSet(NOTIF_KEY, lista);
  actualizarBadgeNotif();
  renderCentroNotif();
}

function actualizarBadgeNotif() {
  const noLeidas = todasLasNotificaciones().filter(n => !n.leida).length;
  let badge = document.getElementById('notif-badge');
  if (!badge) return;
  badge.textContent = noLeidas;
  badge.style.display = noLeidas > 0 ? 'flex' : 'none';
}

function toggleCentroNotif() {
  const panel = document.getElementById('notif-panel');
  if (!panel) return;
  const isOpen = panel.classList.contains('open');
  if (isOpen) { panel.classList.remove('open'); return; }
  panel.classList.add('open');
  renderCentroNotif();
  // marcar visibles como leídas tras 1s
  setTimeout(() => {
    const lista = todasLasNotificaciones().map(n => ({ ...n, leida: true }));
    lsSet(NOTIF_KEY, lista);
    actualizarBadgeNotif();
  }, 1000);
}

function renderCentroNotif() {
  const el = document.getElementById('notif-lista');
  if (!el) return;
  const lista = todasLasNotificaciones();
  if (!lista.length) { el.innerHTML = '<p style="color:var(--text-muted);font-size:13px;text-align:center;padding:20px">Sin notificaciones</p>'; return; }
  const iconos = { info:'ℹ️', success:'✅', warning:'⚠️', urgent:'🚨', error:'❌' };
  const colors = { info:'#00F5FF', success:'#39FFDD', warning:'#FFE600', urgent:'#FF3B6B', error:'#FF3B6B' };
  el.innerHTML = lista.map(n => {
    const fecha = new Date(n.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
    return `<div style="padding:12px 14px;border-bottom:1px solid var(--border);${!n.leida?'background:rgba(0,245,255,0.04);':''}">
      <div style="display:flex;gap:8px;align-items:flex-start">
        <span style="font-size:16px">${iconos[n.tipo]||'ℹ️'}</span>
        <div style="flex:1;min-width:0">
          <div style="font-size:13px;font-weight:700;color:${colors[n.tipo]||'#00F5FF'};margin-bottom:2px">${n.titulo}</div>
          <div style="font-size:12px;color:var(--text);line-height:1.4">${n.mensaje}</div>
          <div style="font-size:11px;color:var(--text-muted);margin-top:4px">📅 ${fecha}</div>
        </div>
      </div>
    </div>`;
  }).join('');
}

/* Detectar novedades urgentes al iniciar */
function _checkNovUrgentes() {
  const urgentes = allNovedades().filter(n => n.categoria_id === 4);
  urgentes.slice(0, 2).forEach(n => {
    agregarNotificacion('⚠️ Novedad urgente', n.titulo, 'urgent');
  });
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 3: PERFIL MEJORADO con resumen académico
══════════════════════════════════════════ */
function renderPerfilMejorado() {
  // Estadísticas adicionales
  const u = currentUser(); if (!u) return;
  const matInsc = matInscriptas();
  let totalMats = 0;
  Object.keys(matInsc).forEach(carId => { totalMats += (matInsc[carId]||[]).length; });

  const statMatEl = document.getElementById('stat-mat');
  if (statMatEl) statMatEl.textContent = totalMats;

  // Resumen por carrera
  const resumenEl = document.getElementById('perfil-resumen-carreras');
  if (!resumenEl) return;
  const inscCarreras = carInscriptos();
  if (!inscCarreras.length) {
    resumenEl.innerHTML = '<p style="color:var(--text-muted);font-size:13px">No estás inscripto en ninguna carrera aún.</p>';
    return;
  }
  resumenEl.innerHTML = inscCarreras.map(carId => {
    const c = DATA.carreras.find(x => x.id === carId);
    if (!c || !c.plan_estudios) return '';
    const todasMats = c.plan_estudios.flatMap(a => a.materias);
    const inscMats = (matInsc[carId]||[]).length;
    const pct = todasMats.length ? Math.round(inscMats / todasMats.length * 100) : 0;
    return `<div style="background:var(--surface2);border-radius:10px;padding:12px 16px;margin-bottom:10px;border:1px solid var(--border)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <span style="font-size:13px;font-weight:700;color:${c.color}">${c.icono} ${c.titulo}</span>
        <span style="font-size:12px;color:var(--text-muted)">${inscMats}/${todasMats.length} materias</span>
      </div>
      <div style="background:var(--bg);border-radius:6px;height:6px;overflow:hidden">
        <div style="background:${c.color};height:100%;width:${pct}%;transition:width 0.5s;border-radius:6px"></div>
      </div>
      <div style="font-size:11px;color:var(--text-muted);margin-top:4px">${pct}% completado</div>
    </div>`;
  }).join('');
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 4: EXPORTAR CALENDARIO A .ICS
══════════════════════════════════════════ */
function exportarICS() {
  const eventos = calTodos();
  if (!eventos.length) { toast('No hay eventos para exportar', 'warning'); return; }
  let ics = 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Instituto N57//Centro de Estudiantes//ES\r\nCALSCALE:GREGORIAN\r\nX-WR-CALNAME:Centro de Estudiantes N57\r\n';
  eventos.forEach(ev => {
    const [y,m,d] = ev.fecha.split('-');
    const dtstart = `${y}${m}${d}`;
    const uid = ev.id + '@instituto57.edu';
    ics += `BEGIN:VEVENT\r\nUID:${uid}\r\nDTSTAMP:${new Date().toISOString().replace(/[-:.]/g,'').slice(0,15)}Z\r\nDTSTART;VALUE=DATE:${dtstart}\r\nSUMMARY:${ev.titulo}\r\nEND:VEVENT\r\n`;
  });
  ics += 'END:VCALENDAR';
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'calendario-instituto57.ics';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('Calendario exportado como .ics', 'success');
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 5: ADMIN — estadísticas y log de actividad
══════════════════════════════════════════ */
const AUDIT_KEY = 'ce_audit_log';

function auditLog(accion, detalle) {
  const u = currentUser();
  const lista = ls(AUDIT_KEY, []);
  lista.unshift({ fecha: new Date().toISOString(), usuario: u ? u.nombre : 'Sistema', rol: u ? u.perfil : '—', accion, detalle });
  lsSet(AUDIT_LOG_KEY, lista.slice(0, 200));
}

const AUDIT_LOG_KEY = 'ce_audit_log';
function registrarAudit(accion, detalle) {
  const u = currentUser();
  const lista = ls(AUDIT_LOG_KEY, []);
  lista.unshift({ fecha: new Date().toISOString(), usuario: u ? u.nombre : 'Sistema', rol: u ? u.perfil : '—', accion, detalle });
  lsSet(AUDIT_LOG_KEY, lista.slice(0, 200));
}

function renderAdminEstadisticas() {
  const el = document.getElementById('admin-panel-content');
  const todos = ls('ce_registered', []);
  const alumnos = todos.filter(u => u.perfil === 'alumno').length;
  const docentes = todos.filter(u => u.perfil === 'docente').length;
  const admins = todos.filter(u => u.perfil === 'admin').length;
  const archivos = todosLosArchivos().length;
  const novedades = allNovedades().length;
  const eventos = DATA.eventos.length;
  const carrInsc = allInscripcionesCarreras().length;

  const audit = ls(AUDIT_LOG_KEY, []);

  let html = `
  <div class="admin-section-title">📊 Estadísticas del sistema</div>
  <div class="admin-stats-row" style="grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;display:grid;margin-bottom:20px">
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#00F5FF">${todos.length}</div><div class="admin-stat-label">Total usuarios</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#39FFDD">${alumnos}</div><div class="admin-stat-label">Alumnos</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#C77DFF">${docentes}</div><div class="admin-stat-label">Docentes</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#AAFF00">${admins}</div><div class="admin-stat-label">Admins</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#FFE600">${carrInsc}</div><div class="admin-stat-label">Inscr. carreras</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#E74C3C">${archivos}</div><div class="admin-stat-label">Archivos subidos</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#27AE60">${novedades}</div><div class="admin-stat-label">Novedades</div></div>
    <div class="admin-stat-box"><div class="admin-stat-num" style="color:#9B59B6">${eventos}</div><div class="admin-stat-label">Eventos</div></div>
  </div>

  <div style="display:flex;gap:10px;margin-bottom:16px;flex-wrap:wrap">
    <button class="btn btn-primary" onclick="exportarUsuariosCSV()">⬇️ Exportar usuarios CSV</button>
  </div>

  <div class="admin-section-title">📋 Log de actividad reciente</div>`;

  if (!audit.length) {
    html += '<p class="doc-empty">Sin actividad registrada aún.</p>';
  } else {
    html += `<div class="doc-table-wrap"><table class="doc-table">
      <thead><tr><th>Fecha</th><th>Usuario</th><th>Rol</th><th>Acción</th><th>Detalle</th></tr></thead><tbody>`;
    audit.slice(0, 50).forEach(a => {
      const fecha = new Date(a.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
      html += `<tr><td>${fecha}</td><td>${a.usuario}</td><td>${a.rol}</td><td>${a.accion}</td><td style="color:var(--text-muted);font-size:12px">${a.detalle}</td></tr>`;
    });
    html += '</tbody></table></div>';
  }
  el.innerHTML = html;
}

function exportarUsuariosCSV() {
  const todos = ls('ce_registered', []);
  const header = 'Nombre,Email,DNI,Perfil,Activo\n';
  const rows = todos.map(u => `"${u.nombre}","${u.email}","${u.dni||''}","${u.perfil}","${u.activo?'Sí':'No'}"`).join('\n');
  const blob = new Blob(['\uFEFF' + header + rows], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'usuarios-instituto57.csv';
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
  URL.revokeObjectURL(url);
  toast('Usuarios exportados como CSV', 'success');
  registrarAudit('Exportación', 'Listado de usuarios exportado a CSV');
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 6: PANEL DOCENTE — Anuncios dirigidos por carrera
══════════════════════════════════════════ */
function renderDocenteAnuncios() {
  const el = document.getElementById('doc-panel-content');
  const anuncios = ls('ce_anuncios_doc', []);
  const u = currentUser();

  let html = `<div style="background:var(--surface2);border-radius:12px;padding:20px;margin-bottom:20px;border:1px solid var(--border)">
    <h3 style="margin-bottom:14px;color:var(--primary)">📢 Nuevo anuncio para carrera</h3>
    <div id="anuncio-err" class="fn-err" style="display:none"></div>
    <div class="mfg"><label>Título del anuncio</label><input type="text" id="anuncio-titulo" placeholder="Ej: Cambio de horario del martes"></div>
    <div class="mfg"><label>Mensaje</label><textarea id="anuncio-msg" rows="3" placeholder="Detalle del anuncio..."></textarea></div>
    <div class="doc-cal-grid">
      <div class="mfg"><label>Carrera destinataria</label>
        <select id="anuncio-carrera">
          <option value="">— Todas las carreras —</option>
          ${DATA.carreras.map(c=>`<option value="${c.id}">${c.icono} ${c.titulo}</option>`).join('')}
        </select>
      </div>
      <div class="mfg"><label>Prioridad</label>
        <select id="anuncio-prior">
          <option value="normal">🔵 Normal</option>
          <option value="urgente">🔴 Urgente</option>
        </select>
      </div>
    </div>
    <button class="btn btn-primary" onclick="publicarAnuncio()">📢 Publicar anuncio</button>
  </div>`;

  if (!anuncios.length) {
    html += '<p class="doc-empty">No hay anuncios publicados aún.</p>';
  } else {
    html += '<h3 style="margin-bottom:12px;color:var(--primary)">📋 Anuncios publicados</h3>';
    anuncios.slice().reverse().forEach((a, ri) => {
      const i = anuncios.length - 1 - ri;
      const fecha = new Date(a.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric'});
      const urgColor = a.prior === 'urgente' ? '#FF3B6B' : '#00F5FF';
      html += `<div style="background:var(--surface2);border-left:4px solid ${urgColor};border-radius:10px;padding:14px 16px;margin-bottom:10px">
        <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
          <div>
            <div style="font-size:14px;font-weight:700;color:${urgColor};margin-bottom:4px">${a.titulo}</div>
            <div style="font-size:13px;color:var(--text);line-height:1.5">${a.mensaje}</div>
            <div style="font-size:11px;color:var(--text-muted);margin-top:6px">📅 ${fecha} · ${a.carreraNombre||'Todas las carreras'} · Por: ${a.autor}</div>
          </div>
          <button class="btn-doc-desconf" onclick="eliminarAnuncio(${i})" title="Eliminar">🗑️</button>
        </div>
      </div>`;
    });
  }
  el.innerHTML = html;
}

function publicarAnuncio() {
  const titulo = document.getElementById('anuncio-titulo').value.trim();
  const mensaje = document.getElementById('anuncio-msg').value.trim();
  const carId = document.getElementById('anuncio-carrera').value;
  const prior = document.getElementById('anuncio-prior').value;
  const errEl = document.getElementById('anuncio-err');
  errEl.style.display = 'none';
  if (!titulo || !mensaje) { errEl.textContent = 'El título y el mensaje son obligatorios.'; errEl.style.display = 'block'; return; }
  const u = currentUser();
  const carrera = DATA.carreras.find(c => c.id == carId);
  const anuncios = ls('ce_anuncios_doc', []);
  anuncios.push({ id: Date.now(), titulo, mensaje, carreraId: carId||null, carreraNombre: carrera?.titulo||null, prior, autor: u?.nombre||'Docente', fecha: new Date().toISOString() });
  lsSet('ce_anuncios_doc', anuncios);
  // también crear notificación
  agregarNotificacion('📢 Anuncio de docente', titulo, prior === 'urgente' ? 'urgent' : 'info');
  registrarAudit('Anuncio publicado', `"${titulo}" · ${carrera?.titulo||'Todas las carreras'}`);
  toast('Anuncio publicado', 'success');
  setDocTab('anuncios-doc');
}

function eliminarAnuncio(i) {
  confirmar('¿Eliminar este anuncio?', () => {
    const lista = ls('ce_anuncios_doc', []);
    lista.splice(i, 1);
    lsSet('ce_anuncios_doc', lista);
    toast('Anuncio eliminado', 'info');
    setDocTab('anuncios-doc');
  });
}

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 7: OVERRIDE de funciones críticas con mejoras
══════════════════════════════════════════ */

/* Reemplazar confirm() nativos en funciones existentes con versión mejorada */
const _origBorrarNovedad = borrarNovedad;
borrarNovedad = function(id) {
  id = Number(id);
  confirmar('¿Borrar esta novedad permanentemente?', () => {
    if (novCustom().find(n => Number(n.id) === id)) {
      lsSet(userKey('ce_nov_custom'), novCustom().filter(n => Number(n.id) !== id));
    } else {
      lsSet(userKey('ce_nov_hidden'), [...novHidden().map(Number), id]);
    }
    lsSet(userKey('ce_nov_cal'), novCalPinned().map(Number).filter(x => x !== id));
    _novAll = allNovedades();
    if (document.getElementById('panel-nov-cal').classList.contains('open')) {
      const btnActivo = document.querySelector('.panel-nov-filtros .filtro-btn.activo');
      filtrarPanelNov(_panelNovCatFiltro, btnActivo || document.querySelector('.panel-nov-filtros .filtro-btn'));
    }
    if (document.getElementById('sec-calendario').classList.contains('active')) {
      dibujarCal(); dibujarProximas();
    }
    renderSeccionNovedades();
    toast('Novedad eliminada', 'info');
    registrarAudit('Novedad eliminada', `ID ${id}`);
  });
};

const _origEliminarArchivo = eliminarArchivo;
eliminarArchivo = function(id) {
  confirmar('¿Eliminar este archivo permanentemente?', () => {
    lsSet(ARCHIVOS_KEY, todosLosArchivos().filter(a => String(a.id) !== String(id)));
    archFiltrar();
    const countEl = document.querySelector('.arch-count');
    if (countEl) countEl.textContent = todosLosArchivos().length;
    toast('Archivo eliminado', 'info');
    registrarAudit('Archivo eliminado', `ID ${id}`);
  });
};

const _origEliminarUsuario = eliminarUsuario;
eliminarUsuario = function(id) {
  confirmar('¿Eliminar este usuario permanentemente? Esta acción no se puede deshacer.', () => {
    lsSet('ce_registered', ls('ce_registered',[]).filter(u=>u.id!==id));
    registrarAudit('Usuario eliminado', `ID ${id}`);
    toast('Usuario eliminado', 'warning');
    renderAdminUsuarios();
  });
};

/* Registrar auditoría en confirmarInscripcion y crearUsuarioAdmin */
const _origConfirmarInscripcion = confirmarInscripcion;
confirmarInscripcion = function(tipo, key) {
  _origConfirmarInscripcion(tipo, key);
  registrarAudit('Inscripción confirmada', `${tipo} · ${key}`);
  toast('Inscripción confirmada', 'success');
};

const _origCrearUsuarioAdmin = crearUsuarioAdmin;
crearUsuarioAdmin = function() {
  const nombre = document.getElementById('adm-u-nombre')?.value?.trim() || '';
  _origCrearUsuarioAdmin();
  // Si no hubo error (el campo queda vacío sólo si fue exitoso)
  const errEl = document.getElementById('admin-user-err');
  if (errEl && errEl.style.display === 'none' && nombre) {
    toast('Usuario creado exitosamente', 'success');
    registrarAudit('Usuario creado', nombre);
  }
};

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 8: ATAJOS DE TECLADO
══════════════════════════════════════════ */
document.addEventListener('keydown', e => {
  if (!document.getElementById('app').classList.contains('active')) return;
  if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  if (e.altKey) {
    const map = { 'i':'inicio', 'c':'calendario', 'r':'carreras', 'p':'perfil' };
    if (map[e.key]) { e.preventDefault(); goTo(map[e.key]); toast('Sección: ' + map[e.key], 'info', 1200); }
  }
  if (e.key === 'Escape') {
    document.querySelectorAll('.modal-bg.on').forEach(m => m.classList.remove('on'));
    const panelNotif = document.getElementById('notif-panel');
    if (panelNotif) panelNotif.classList.remove('open');
  }
});

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 9: INYECTAR UI EN EL DOM
══════════════════════════════════════════ */
function _inyectarMejoras() {
  /* 1. Botón de notificaciones en navbar */
  const navLinks = document.querySelector('.nav-links');
  if (navLinks && !document.getElementById('notif-btn')) {
    const btn = document.createElement('button');
    btn.id = 'notif-btn';
    btn.title = 'Notificaciones';
    btn.style.cssText = 'position:relative;background:transparent;border:none;font-size:20px;cursor:pointer;padding:4px 8px;';
    btn.innerHTML = '🔔<span id="notif-badge" style="display:none;position:absolute;top:-2px;right:-2px;background:#FF3B6B;color:white;font-size:10px;font-weight:800;border-radius:50%;min-width:16px;height:16px;align-items:center;justify-content:center;padding:0 3px;">0</span>';
    btn.onclick = toggleCentroNotif;
    navLinks.appendChild(btn);
  }

  /* 2. Panel de notificaciones */
  if (!document.getElementById('notif-panel')) {
    const panel = document.createElement('div');
    panel.id = 'notif-panel';
    panel.style.cssText = 'position:fixed;top:64px;right:16px;width:320px;max-height:460px;background:#141C2E;border:1.5px solid #00F5FF33;border-radius:14px;z-index:5000;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,0.7);opacity:0;pointer-events:none;transform:translateY(-8px);transition:opacity 0.2s,transform 0.2s;';
    panel.innerHTML = `<div style="padding:12px 16px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:14px;font-weight:700;color:var(--primary)">🔔 Notificaciones</span>
      <button onclick="marcarTodasLeidas()" style="font-size:11px;color:var(--text-muted);background:transparent;border:none;cursor:pointer;">Marcar todas leídas</button>
    </div>
    <div id="notif-lista" style="overflow-y:auto;flex:1;"></div>`;
    document.body.appendChild(panel);
    // Toggle con clase open
    const style = document.createElement('style');
    style.textContent = '#notif-panel.open { opacity:1; pointer-events:auto; transform:translateY(0); }';
    document.head.appendChild(style);
    // Cerrar al click fuera
    document.addEventListener('click', e => {
      const panel = document.getElementById('notif-panel');
      const btn = document.getElementById('notif-btn');
      if (panel && panel.classList.contains('open') && !panel.contains(e.target) && e.target !== btn && !btn?.contains(e.target)) {
        panel.classList.remove('open');
      }
    });
  }

  /* 3. Botón exportar .ics en calendario */
  const calTopbar = document.querySelector('.cal-topbar');
  if (calTopbar && !document.getElementById('btn-export-ics')) {
    const btn = document.createElement('button');
    btn.id = 'btn-export-ics';
    btn.className = 'btn-abrir-nov-cal';
    btn.style.marginLeft = '8px';
    btn.textContent = '📥 Exportar .ics';
    btn.onclick = exportarICS;
    calTopbar.appendChild(btn);
  }

  /* 4. Hint de atajos de teclado en inicio */
  const heroEl = document.querySelector('#sec-inicio .hero');
  if (heroEl && !document.getElementById('hint-atajos')) {
    const hint = document.createElement('p');
    hint.id = 'hint-atajos';
    hint.style.cssText = 'font-size:11px;color:var(--text-muted);margin-top:8px;opacity:0.7';
    hint.textContent = '💡 Tip: usá Alt+I (Inicio), Alt+C (Calendario), Alt+R (Carreras), Alt+P (Perfil) para navegar rápido';
    heroEl.appendChild(hint);
  }

  /* 5. Stat adicional en perfil */
  const statRow = document.querySelector('#sec-perfil .stat-row');
  if (statRow && !document.getElementById('stat-mat')) {
    const box = document.createElement('div');
    box.className = 'stat-box';
    box.innerHTML = '<div class="stat-num" id="stat-mat">0</div><div class="stat-label">Materias inscriptas</div>';
    statRow.appendChild(box);
  }

  /* 6. Sección resumen carreras en perfil */
  const perfilGrid = document.querySelector('#sec-perfil .perfil-grid > div:last-child');
  if (perfilGrid && !document.getElementById('perfil-resumen-carreras-wrap')) {
    const sec = document.createElement('div');
    sec.className = 'seccion';
    sec.id = 'perfil-resumen-carreras-wrap';
    sec.innerHTML = '<h3>🎓 Progreso académico por carrera</h3><div id="perfil-resumen-carreras" style="margin-top:12px"></div>';
    perfilGrid.insertBefore(sec, perfilGrid.querySelector('.seccion'));
  }
}

/* Hookear initApp para inyectar mejoras */
const _origInitApp = initApp;
initApp = function() {
  _origInitApp();
  _inyectarMejoras();
  _checkNovUrgentes();
  actualizarBadgeNotif();
  registrarAudit('Inicio de sesión', currentUser()?.nombre || '—');
};

/* Hookear renderPerfil */
const _origRenderPerfil = renderPerfil;
renderPerfil = function() {
  _origRenderPerfil();
  renderPerfilMejorado();
};

/* Hookear renderPanelAdmin para agregar tab Estadísticas */
const _origRenderPanelAdmin = renderPanelAdmin;
renderPanelAdmin = function() {
  const el = document.getElementById('admin-content');
  if (!el) return;
  const tabs = [
    { id:'usuarios',     label:'👥 Usuarios' },
    { id:'inscr',        label:'📝 Inscripciones' },
    { id:'carreras-a',   label:'🎓 Carreras' },
    { id:'calendario-a', label:'📅 Calendario' },
    { id:'novedades-a',  label:'📰 Novedades' },
    { id:'archivos-a',   label:'📁 Archivos' },
    { id:'estadisticas', label:'📊 Estadísticas' },
  ];
  let html = `<div class="doc-tabs">`;
  tabs.forEach(t => {
    html += `<button class="doc-tab${_adminTab===t.id?' activo':''}" onclick="setAdminTab('${t.id}')">${t.label}</button>`;
  });
  html += `</div><div id="admin-panel-content"></div>`;
  el.innerHTML = html;
  _renderAdminTabMejorado();
};

function _renderAdminTabMejorado() {
  const fns = {
    'usuarios':     renderAdminUsuarios,
    'inscr':        renderAdminInscripciones,
    'carreras-a':   renderAdminCarreras,
    'calendario-a': renderAdminCalendario,
    'novedades-a':  renderAdminNovedades,
    'archivos-a':   () => renderArchivos('adm'),
    'estadisticas': renderAdminEstadisticas,
  };
  if (fns[_adminTab]) fns[_adminTab]();
}

const _origSetAdminTab = setAdminTab;
setAdminTab = function(id) { _adminTab = id; renderPanelAdmin(); };

/* Hookear renderPanelDocente para agregar tab Anuncios */
const _origRenderPanelDocente = renderPanelDocente;
renderPanelDocente = function() {
  const el = document.getElementById('docente-content');
  if (!el) return;
  const tabs = [
    { id:'carreras',        label:'🎓 Carreras', fn: renderDocenteCarreras },
    { id:'mesas',           label:'📋 Mesas', fn: renderDocenteMesas },
    { id:'materias',        label:'📚 Materias', fn: renderDocenteMaterias },
    { id:'anuncios-doc',    label:'📢 Anuncios', fn: renderDocenteAnuncios },
    { id:'calendario-doc',  label:'📅 Calendario', fn: renderDocenteCalendario },
    { id:'archivos-doc',    label:'📁 Archivos', fn: () => renderArchivos('doc') },
  ];
  let html = `<div class="doc-tabs">`;
  tabs.forEach(t => {
    html += `<button class="doc-tab${_docTab===t.id?' activo':''}" onclick="setDocTab('${t.id}')">${t.label}</button>`;
  });
  html += `</div><div id="doc-panel-content"></div>`;
  el.innerHTML = html;
  const tab = tabs.find(t => t.id === _docTab);
  if (tab) tab.fn();
};

const _origSetDocTab = setDocTab;
setDocTab = function(id) { _docTab = id; renderPanelDocente(); };

/* ══════════════════════════════════════════
   MEJORAS — MÓDULO 10: ARCHIVO MEJORADO con previsualización
══════════════════════════════════════════ */
function previsualizarArchivo(id) {
  const a = todosLosArchivos().find(x => String(x.id) === String(id));
  if (!a) return;
  let overlay = document.getElementById('prev-overlay');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'prev-overlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:10001;display:flex;align-items:center;justify-content:center;padding:20px;';
    overlay.onclick = e => { if (e.target === overlay) overlay.style.display = 'none'; };
    document.body.appendChild(overlay);
  }
  const isImg = a.tipo.startsWith('image/');
  const isPdf = a.tipo === 'application/pdf';
  overlay.style.display = 'flex';
  overlay.innerHTML = `<div style="background:#141C2E;border-radius:14px;max-width:700px;width:100%;max-height:80vh;overflow:hidden;display:flex;flex-direction:column;border:1.5px solid #00F5FF33">
    <div style="padding:14px 20px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;align-items:center">
      <span style="font-size:14px;font-weight:700;color:var(--primary);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:80%">${iconoArchivo(a.nombre)} ${a.nombre}</span>
      <button onclick="document.getElementById('prev-overlay').style.display='none'" style="background:transparent;border:none;color:var(--text-muted);font-size:20px;cursor:pointer;flex-shrink:0">✕</button>
    </div>
    <div style="flex:1;overflow:auto;display:flex;align-items:center;justify-content:center;padding:20px;min-height:200px">
      ${isImg ? `<img src="${a.data}" style="max-width:100%;max-height:55vh;border-radius:8px;object-fit:contain">` 
               : isPdf ? `<iframe src="${a.data}" style="width:100%;height:55vh;border:none;border-radius:8px"></iframe>`
               : `<div style="text-align:center;color:var(--text-muted)"><div style="font-size:48px;margin-bottom:12px">${iconoArchivo(a.nombre)}</div><p style="font-size:14px">Este tipo de archivo no tiene previsualización.<br>Descargalo para abrirlo.</p></div>`}
    </div>
    <div style="padding:12px 20px;border-top:1px solid var(--border);display:flex;gap:8px">
      <button class="btn btn-primary" onclick="descargarArchivo('${a.id}')">⬇️ Descargar</button>
      <button class="btn btn-ghost" onclick="document.getElementById('prev-overlay').style.display='none'">Cerrar</button>
    </div>
  </div>`;
}

/* Hookear renderArchivoLista para agregar botón de previsualización */
const _origRenderArchivoLista = renderArchivoLista;
renderArchivoLista = function(lista) {
  const el = document.getElementById('arch-lista');
  if (!el) return;
  if (!lista.length) {
    el.innerHTML = '<p class="doc-empty">No hay archivos subidos todavía.</p>';
    return;
  }
  const ord = [...lista].sort((a,b) => new Date(b.fecha)-new Date(a.fecha));
  el.innerHTML = ord.map(a => {
    const fecha = new Date(a.fecha).toLocaleDateString('es-AR',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'});
    const color = colorArchivo(a.nombre);
    const icono = iconoArchivo(a.nombre);
    const isImg = a.tipo.startsWith('image/');
    const isPdf = a.tipo === 'application/pdf';
    const puedePreview = isImg || isPdf;
    return `<div class="arch-item">
      <div class="arch-item-icon" style="background:${color}22;color:${color};border:1px solid ${color}33;cursor:${puedePreview?'pointer':'default'}" onclick="${puedePreview?`previsualizarArchivo('${a.id}')`:''}" title="${puedePreview?'Previsualizar':''}">
        ${isImg ? `<img src="${a.data}" alt="${a.nombre}" style="width:36px;height:36px;object-fit:cover;border-radius:6px">` : `<span style="font-size:22px">${icono}</span>`}
      </div>
      <div class="arch-item-info">
        <div class="arch-item-nombre" title="${a.nombre}">${a.nombre}</div>
        <div class="arch-item-meta">
          <span class="arch-tag" style="background:${color}22;color:${color}">${a.categoria}</span>
          ${a.carrera ? `<span class="arch-tag">${a.carrera}</span>` : ''}
          <span>${formatBytes(a.size)}</span>
          <span>📅 ${fecha}</span>
          <span>👤 ${a.subidoPor}</span>
        </div>
        ${a.descripcion ? `<div class="arch-item-desc">${a.descripcion}</div>` : ''}
      </div>
      <div class="arch-item-actions">
        ${puedePreview ? `<button class="btn-doc-conf arch-btn-dl" onclick="previsualizarArchivo('${a.id}')" title="Previsualizar">👁️ Ver</button>` : ''}
        <button class="btn-doc-conf arch-btn-dl" onclick="descargarArchivo('${a.id}')" title="Descargar">⬇️ Descargar</button>
        <button class="btn-doc-desconf" onclick="eliminarArchivo('${a.id}')" title="Eliminar">🗑️</button>
      </div>
    </div>`;
  }).join('');
};

/* Registrar audit en uploads */
const _origFinalizarUpload = finalizarUpload;
finalizarUpload = function(errores) {
  _origFinalizarUpload(errores);
  if (!errores.length) {
    toast('Archivos subidos correctamente', 'success');
    registrarAudit('Archivos subidos', `${todosLosArchivos().length} archivos en total`);
  } else {
    toast('Algunos archivos no pudieron subirse', 'error');
  }
};
