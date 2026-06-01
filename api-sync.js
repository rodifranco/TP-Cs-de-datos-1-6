/* ════════════════════════════════════════════════════════
   api-sync.js — API como ÚNICA fuente de verdad
   Centro de Estudiantes — Instituto N°57
   ════════════════════════════════════════════════════════

   ARQUITECTURA:
   ─────────────
   • TODOS los datos (novedades, calendario, carreras, usuarios,
     inscripciones, eventos, novedades custom, etc.) se leen y
     escriben directamente desde / hacia la API REST.
   • localStorage se usa SOLO para ce_user (sesión activa del
     usuario logueado) y para nada más. Cualquier otra clave
     que el código legado haya escrito allí es ignorada.
   • Los datos viven en memoria (DATA, _memStore) durante la
     sesión y se refrescan desde la API en cada operación.
   • Si la API no está disponible, las funciones muestran un
     error al usuario y NO escriben en localStorage.

   COMPATIBILIDAD:
   ───────────────
   • No modifica app.js ni roles.js.
   • Redefine ls() y lsSet() para que operen sobre un store
     en memoria en lugar de localStorage, neutralizando todo
     el código de app.js que aún llama a esas funciones.
   • Sobreescribe las funciones de escritura de app.js con
     versiones que llaman a la API en lugar de a localStorage.
   ════════════════════════════════════════════════════════ */

/* ══════════════════════════════════════════════════════
   1. STORE EN MEMORIA — reemplaza localStorage para datos
      (ce_user sigue yendo a localStorage real)
══════════════════════════════════════════════════════ */

var _memStore = {};

/* Reemplazar ls() y lsSet() globales para que usen _memStore
   en lugar de localStorage. La única excepción es ce_user,
   que debe persistir entre recargas para mantener la sesión. */
(function _patchLocalStorage() {
  /* Esperar a que app.js haya definido ls/lsSet */
  function _instalar() {
    if (typeof ls !== 'function' || typeof lsSet !== 'function') {
      setTimeout(_instalar, 20);
      return;
    }

    /* ls(): si es ce_user → real localStorage; si no → _memStore */
    window.ls = function(k, def) {
      if (k === 'ce_user') {
        try { return JSON.parse(localStorage.getItem(k) ?? 'null') ?? def; }
        catch { return def; }
      }
      return (_memStore[k] !== undefined) ? _memStore[k] : (def !== undefined ? def : null);
    };

    /* lsSet(): si es ce_user → real localStorage; si no → _memStore */
    window.lsSet = function(k, v) {
      if (k === 'ce_user') {
        try { localStorage.setItem(k, JSON.stringify(v)); } catch(e) {}
        return;
      }
      _memStore[k] = v;
    };

    /* userKey() retorna claves basadas en el id del usuario; igual que antes,
       pero ahora esas claves van a _memStore en lugar de localStorage. */
    console.info('[API-SYNC] ls/lsSet redirigidos a memoria (solo ce_user usa localStorage).');
  }
  _instalar();
})();

/* ══════════════════════════════════════════════════════
   2. INDICADOR DE SINCRONIZACIÓN (igual que antes)
══════════════════════════════════════════════════════ */

function _mostrarSyncIndicator(msg) {
  var el = document.getElementById('api-sync-indicator');
  if (!el) {
    el = document.createElement('div');
    el.id = 'api-sync-indicator';
    el.style.cssText = [
      'position:fixed','bottom:80px','right:20px',
      'background:#0F1525','border:1px solid #00F5FF44',
      'border-radius:10px','padding:10px 16px','font-size:12px',
      'color:#7A9CC0','font-family:var(--font,sans-serif)',
      'display:flex','align-items:center','gap:8px','z-index:9999',
      'box-shadow:0 4px 20px rgba(0,0,0,0.5)',
      'transition:opacity 0.4s','opacity:1',
    ].join(';');
    el.innerHTML =
      '<span id="api-sync-dot" style="width:8px;height:8px;border-radius:50%;background:#00F5FF;display:inline-block;animation:api-sync-pulse 1s ease-in-out infinite"></span>' +
      '<span id="api-sync-msg">' + (msg || 'Sincronizando…') + '</span>';
    var style = document.createElement('style');
    style.textContent = '@keyframes api-sync-pulse{0%,100%{opacity:1}50%{opacity:0.3}}';
    document.head.appendChild(style);
    document.body.appendChild(el);
  }
  document.getElementById('api-sync-msg').textContent = msg || 'Sincronizando…';
  el.style.opacity = '1';
  el.style.display = 'flex';
}

function _ocultarSyncIndicator(exito, msgFinal) {
  var el  = document.getElementById('api-sync-indicator');
  if (!el) return;
  var dot = document.getElementById('api-sync-dot');
  var msg = document.getElementById('api-sync-msg');
  if (dot) { dot.style.animation = 'none'; dot.style.background = exito ? '#AAFF00' : '#FF3B6B'; }
  if (msg) msg.textContent = msgFinal || (exito ? 'Sincronizado ✓' : 'Error al sincronizar');
  setTimeout(function() {
    el.style.opacity = '0';
    setTimeout(function() { el.style.display = 'none'; }, 400);
  }, 1800);
}

function _apiError(accion, err) {
  var detalle = err && err.message ? err.message : String(err);
  console.error('[API-SYNC] Error en ' + accion + ':', detalle);
  if (typeof toast === 'function') {
    toast('⚠️ Error al conectar con la API (' + accion + '). Intentá de nuevo.', 'error');
  }
}

/* ══════════════════════════════════════════════════════
   3. NORMALIZACIÓN (igual que antes)
══════════════════════════════════════════════════════ */

function _normNovedad(n) {
  return {
    id:           n.id           ?? n._id,
    titulo:       n.titulo       ?? n.title      ?? 'Sin título',
    contenido:    n.contenido    ?? n.content    ?? n.descripcion ?? '',
    fecha:        n.fecha        ?? n.date       ?? new Date().toISOString(),
    categoria_id: n.categoria_id ?? n.categoriaId ?? n.categoria ?? 1,
    destacada:    n.destacada    ?? n.featured   ?? false,
  };
}

function _normEvCalendario(e) {
  return {
    id:     e.id    ?? e._id ?? ('api-' + Math.random()),
    titulo: e.titulo ?? e.title ?? e.nombre ?? 'Evento',
    fecha:  (e.fecha ?? e.date ?? '').split('T')[0],
    color:  e.color ?? '#4A9EFF',
  };
}

function _normCarrera(c) {
  return {
    id:            c.id       ?? c._id,
    titulo:        c.titulo   ?? c.title  ?? c.nombre ?? 'Carrera',
    tipo:          c.tipo     ?? 'Tecnicatura',
    duracion:      c.duracion ?? c.duration ?? '3 años',
    color:         c.color    ?? '#4A9EFF',
    icono:         c.icono    ?? c.icon   ?? '🎓',
    desc:          c.desc     ?? c.descripcion ?? c.description ?? '',
    plan_estudios: c.plan_estudios ?? c.planEstudios ?? undefined,
  };
}

function _normEvento(e) {
  return {
    id:          e.id          ?? e._id,
    titulo:      e.titulo      ?? e.title ?? e.nombre ?? 'Evento',
    descripcion: e.descripcion ?? e.description ?? e.desc ?? '',
    fecha:       (e.fecha ?? e.date ?? '').split('T')[0],
    hora:        e.hora        ?? e.time ?? '',
    lugar:       e.lugar       ?? e.location ?? '',
    cupo_total:  e.cupo_total  ?? e.cupoTotal ?? e.capacity ?? 0,
    inscriptos:  e.inscriptos  ?? e.enrolled ?? 0,
    estado:      e.estado      ?? e.status ?? 'abierto',
    categoria:   e.categoria   ?? e.category ?? 'General',
    color:       e.color       ?? '#4A9EFF',
  };
}

function _normUsuario(u) {
  return {
    id:       u.id       ?? u._id,
    nombre:   u.nombre   ?? u.name ?? '',
    email:    u.email    ?? '',
    password: u.password ?? u.pass ?? '',
    perfil:   u.perfil   ?? u.role ?? 'alumno',
    activo:   u.activo   ?? u.active ?? true,
    dni:      u.dni      ?? u.document ?? '',
  };
}

/* ══════════════════════════════════════════════════════
   4. HELPERS
══════════════════════════════════════════════════════ */

function _seccionActiva(id) {
  return document.getElementById('sec-' + id)?.classList.contains('active') ?? false;
}

/* ══════════════════════════════════════════════════════
   5. SINCRONIZACIÓN INICIAL (GET al entrar al app)
══════════════════════════════════════════════════════ */

async function _sincNovedades() {
  const raw = await API.obtenerNovedades();
  if (!Array.isArray(raw) || !raw.length) return;

  /* Reemplazar completamente DATA.novedades.items desde la API.
     No hay custom en localStorage — todo viene de la API. */
  DATA.novedades.items = raw.map(_normNovedad);

  /* Limpiar cualquier resabio en _memStore */
  if (typeof userKey === 'function') {
    _memStore[userKey('ce_nov_custom')] = [];
    _memStore[userKey('ce_nov_hidden')] = [];
  }

  if (typeof allNovedades === 'function') _novAll = allNovedades();
  if (_seccionActiva('novedades') && typeof renderNovedades === 'function')
    renderNovedades(_novAll || DATA.novedades.items);
  if (_seccionActiva('calendario') && typeof renderSeccionNovedades === 'function')
    renderSeccionNovedades();

  console.info('[API] Novedades cargadas: ' + raw.length);
}

async function _sincCalendario() {
  const raw = await API.obtenerCalendario();
  if (!Array.isArray(raw) || !raw.length) return;

  var eventsFromApi = raw.map(_normEvCalendario).filter(function(e) { return e.fecha; });
  DATA.calendario_base = eventsFromApi;

  /* Guardar en _memStore como fuente in-memory (calInstitucional usa este key) */
  _memStore['ce_cal_institucional'] = eventsFromApi;

  if (_seccionActiva('calendario') && typeof dibujarCal === 'function') {
    dibujarCal(); dibujarProximas();
  }
  console.info('[API] Calendario cargado: ' + raw.length + ' eventos.');
}

async function _sincCarreras() {
  var raw;
  try { raw = await API.obtenerCarreras(); } catch(e) {
    console.warn('[API] Carreras: no se pudo sincronizar.', e.message);
    return;
  }
  if (!Array.isArray(raw) || !raw.length) return;

  /* Preservar plan_estudios del DATA local (la API no los almacena) */
  function _normTitulo(t) { return (t || '').toLowerCase().replace(/\s+/g, ' ').trim(); }
  var _planesById    = {};
  var _planesByTitulo = {};
  DATA.carreras.forEach(function(c) {
    if (c.plan_estudios) {
      _planesById[String(c.id)]           = c.plan_estudios;
      _planesByTitulo[_normTitulo(c.titulo)] = c.plan_estudios;
    }
  });

  raw.map(_normCarrera).forEach(function(apiCarrera) {
    var planLocal = _planesById[String(apiCarrera.id)]
                 || _planesByTitulo[_normTitulo(apiCarrera.titulo)]
                 || apiCarrera.plan_estudios
                 || undefined;

    var idx = DATA.carreras.findIndex(function(c) {
      return String(c.id) === String(apiCarrera.id);
    });
    if (idx !== -1) {
      DATA.carreras[idx] = Object.assign({}, DATA.carreras[idx], apiCarrera);
      DATA.carreras[idx].plan_estudios = planLocal;
    } else {
      apiCarrera.plan_estudios = planLocal;
      DATA.carreras.push(apiCarrera);
    }
  });

  if (_seccionActiva('carreras') && typeof renderCarreras === 'function') renderCarreras();
  console.info('[API] Carreras sincronizadas: ' + raw.length);
}

async function _sincEventos() {
  const raw = await API.obtenerEventos();
  if (!Array.isArray(raw) || !raw.length) return;

  var existentes = new Set(DATA.eventos.map(function(e) { return String(e.id); }));
  raw.map(_normEvento).forEach(function(e) {
    var idx = DATA.eventos.findIndex(function(x) { return String(x.id) === String(e.id); });
    if (idx !== -1) DATA.eventos[idx] = Object.assign({}, DATA.eventos[idx], e);
    else if (!existentes.has(String(e.id))) DATA.eventos.push(e);
  });

  console.info('[API] Eventos sincronizados: ' + raw.length);
}

async function _sincUsuarios() {
  var raw;
  try { raw = await API.obtenerUsuarios(); } catch(e) {
    console.warn('[API] Usuarios: no se pudo sincronizar.', e.message); return;
  }
  if (!Array.isArray(raw) || !raw.length) return;

  /* Cargar la lista de usuarios directo en _memStore['ce_registered'].
     El id local se preserva cuando ya existe; api_id se guarda separado
     para que las operaciones PUT/DELETE usen el id correcto de la API. */
  var existing = _memStore['ce_registered'] || [];
  var sesionActiva = null;
  try { sesionActiva = JSON.parse(localStorage.getItem('ce_user')); } catch(e) {}

  raw.map(_normUsuario).forEach(function(apiUser) {
    var idx = existing.findIndex(function(u) {
      return u.email && apiUser.email &&
             u.email.toLowerCase() === apiUser.email.toLowerCase();
    });

    if (idx !== -1) {
      var localId = existing[idx].id;
      existing[idx] = Object.assign({}, existing[idx], apiUser, { id: localId, api_id: apiUser.id });

      if (sesionActiva && sesionActiva.email &&
          sesionActiva.email.toLowerCase() === apiUser.email.toLowerCase()) {
        var updated = Object.assign({}, sesionActiva, apiUser, { id: localId, api_id: apiUser.id });
        delete updated.password;
        localStorage.setItem('ce_user', JSON.stringify(updated));
      }
    } else {
      existing.push(Object.assign({}, apiUser, { api_id: apiUser.id }));
    }
  });

  _memStore['ce_registered'] = existing;
  console.info('[API] Usuarios sincronizados: ' + raw.length);
}

/* ══════════════════════════════════════════════════════
   6. PUNTO DE ENTRADA — SINCRONIZACIÓN INICIAL
══════════════════════════════════════════════════════ */

function sincronizarConAPI() {
  _mostrarSyncIndicator('Cargando datos…');
  var errores = [];

  Promise.allSettled([
    _sincNovedades().catch(function(e)  { errores.push('Novedades');  console.warn('[API] Novedades:',  e.message); }),
    _sincCalendario().catch(function(e) { errores.push('Calendario'); console.warn('[API] Calendario:', e.message); }),
    _sincCarreras().catch(function(e)   { errores.push('Carreras');   console.warn('[API] Carreras:',   e.message); }),
    _sincEventos().catch(function(e)    { errores.push('Eventos');    console.warn('[API] Eventos:',    e.message); }),
    _sincUsuarios().catch(function(e)   { errores.push('Usuarios');   console.warn('[API] Usuarios:',   e.message); }),
  ]).then(function() {
    _ocultarSyncIndicator(
      errores.length === 0,
      errores.length > 0 ? 'Error en: ' + errores.join(', ') : 'Datos cargados ✓'
    );
    window._apiSyncDone = true;
    _activarHooksEscritura();
  }).catch(function(e) {
    window._apiSyncDone = true;
    console.error('[API-SYNC] Error inesperado en sincronización:', e);
    _ocultarSyncIndicator(false, 'Error al cargar datos');
    _activarHooksEscritura();
  });
}

/* ══════════════════════════════════════════════════════
   7. HOOKS DE ESCRITURA — API como destino, _memStore como
      estado local temporal (solo para render inmediato)
══════════════════════════════════════════════════════ */

function _activarHooksEscritura() {

  /* ── BORRAR NOVEDAD ──────────────────────────────── */
  if (typeof borrarNovedad === 'function') {
    var _origBorrar = borrarNovedad;
    borrarNovedad = function(id) {
      id = Number(id);
      var esDeAPI = DATA.novedades.items.some(function(n) { return Number(n.id) === id; });

      if (esDeAPI) {
        /* Eliminar en memoria inmediatamente para render rápido */
        DATA.novedades.items = DATA.novedades.items.filter(function(n) { return Number(n.id) !== id; });
        if (typeof allNovedades === 'function') _novAll = allNovedades();
        /* Quitar del calendario en memoria */
        if (typeof userKey === 'function') {
          var pinned = (_memStore[userKey('ce_nov_cal')] || []).map(Number).filter(function(x){ return x !== id; });
          _memStore[userKey('ce_nov_cal')] = pinned;
        }
        /* Re-render */
        if (typeof renderSeccionNovedades === 'function') renderSeccionNovedades();
        if (document.getElementById('sec-calendario')?.classList.contains('active')) {
          if (typeof dibujarCal       === 'function') dibujarCal();
          if (typeof dibujarProximas  === 'function') dibujarProximas();
        }
        if (typeof toast === 'function') toast('Novedad eliminada', 'info');

        /* Sincronizar con API */
        _mostrarSyncIndicator('Eliminando novedad…');
        API.borrarNovedad(id)
          .then(function() {
            _ocultarSyncIndicator(true, 'Novedad eliminada ✓');
          })
          .catch(function(e) {
            _apiError('borrar novedad', e);
            /* Rollback: recargar desde la API */
            _sincNovedades();
          });
      } else {
        /* Novedad solo en memoria (recién creada localmente antes de sync) */
        if (typeof userKey === 'function') {
          var customs = (_memStore[userKey('ce_nov_custom')] || []).filter(function(n){ return Number(n.id) !== id; });
          _memStore[userKey('ce_nov_custom')] = customs;
        }
        if (typeof allNovedades === 'function') _novAll = allNovedades();
        if (typeof renderSeccionNovedades === 'function') renderSeccionNovedades();
        if (typeof toast === 'function') toast('Novedad eliminada', 'info');
      }
    };
  }

  /* ── CREAR NOVEDAD (panel lateral y admin) ────────── */
  function _hookCrearNovedad(fnName) {
    if (typeof window[fnName] !== 'function') return;
    var _orig = window[fnName];
    window[fnName] = function() {
      var tituloEl    = document.getElementById('fn-titulo')      || document.getElementById('adm-nov-titulo');
      var contenidoEl = document.getElementById('fn-contenido')   || document.getElementById('adm-nov-contenido');
      var fechaEl     = document.getElementById('fn-fecha')       || document.getElementById('adm-nov-fecha');
      var catEl       = document.getElementById('fn-cat')         || document.getElementById('adm-nov-cat');
      var destEl      = document.getElementById('fn-dest')        || document.getElementById('adm-nov-dest');

      var titulo    = tituloEl?.value?.trim()    || '';
      var contenido = contenidoEl?.value?.trim() || '';
      var fecha     = fechaEl?.value             || new Date().toISOString().split('T')[0];
      var catId     = catEl ? parseInt(catEl.value) : 1;
      var destacada = destEl ? destEl.checked : false;

      /* Si faltan campos obligatorios, dejar que _orig muestre el error */
      if (!titulo || !fecha) { _orig(); return; }

      /* Ejecutar flujo local (UI, _memStore) */
      _orig();

      /* Publicar en la API */
      var payload = {
        titulo:       titulo,
        contenido:    contenido || '—',
        fecha:        fecha + 'T08:00:00',
        categoria_id: catId,
        destacada:    destacada,
      };
      _mostrarSyncIndicator('Publicando novedad…');
      API.crearNovedad(payload)
        .then(function(resp) {
          _ocultarSyncIndicator(true, 'Novedad publicada ✓');
          if (resp && (resp.id || resp._id)) {
            var newId = resp.id ?? resp._id;
            /* Actualizar el id temporal con el id real de la API */
            if (typeof userKey === 'function') {
              var custom = _memStore[userKey('ce_nov_custom')] || [];
              var last = custom[custom.length - 1];
              if (last) last.id = newId;
              _memStore[userKey('ce_nov_custom')] = custom;
            }
            /* Agregar también a DATA.novedades.items para que quede como "de API" */
            DATA.novedades.items.push(_normNovedad(Object.assign({}, payload, { id: newId })));
            if (typeof allNovedades === 'function') _novAll = allNovedades();
          }
          console.info('[API] Novedad creada:', resp);
        })
        .catch(function(e) {
          _apiError('crear novedad', e);
          /* La novedad quedó en _memStore pero no en la API.
             Volver a cargar desde la API para consistencia. */
          _sincNovedades();
        });
    };
  }

  _hookCrearNovedad('guardarNovCustom');
  _hookCrearNovedad('guardarNovAdmin');

  /* ── ELIMINAR USUARIO ────────────────────────────── */
  /*
     PROBLEMA ORIGINAL: app.js redefine eliminarUsuario usando confirmar()
     (overlay asíncrono). El hook anterior medía la longitud del array
     antes y después de llamar a _origElimUser(), pero como confirmar()
     es asíncrono, "después" se leía ANTES de que el usuario confirmara,
     dando siempre longitudes iguales y nunca llamando a la API.

     SOLUCIÓN: reemplazar eliminarUsuario completamente con una versión
     propia que muestra el diálogo de confirmación y, cuando el usuario
     acepta, primero elimina del _memStore y luego llama a la API.
     Si la API falla, hace rollback en _memStore y re-renderiza.
  */
  eliminarUsuario = function(id) {
    /* Buscar el usuario en _memStore usando comparación de string para
       evitar fallos de tipo (string vs number) */
    var reg = _memStore['ce_registered'] || [];
    var usuarioAEliminar = reg.find(function(u) { return String(u.id) === String(id); });
    if (!usuarioAEliminar) {
      console.warn('[API-SYNC] eliminarUsuario: usuario no encontrado en _memStore, id:', id);
      return;
    }
    /* El id que la API conoce puede estar en api_id o directamente en id */
    var apiId = usuarioAEliminar.api_id ? usuarioAEliminar.api_id : usuarioAEliminar.id;

    /* Usar confirmar() si existe (versión mejorada de app.js), si no confirm nativo */
    var _confirmar = typeof confirmar === 'function' ? confirmar : function(msg, onYes) {
      if (window.confirm(msg)) onYes();
    };

    _confirmar('¿Eliminar este usuario permanentemente? Esta acción no se puede deshacer.', function() {
      /* 1. Eliminar de _memStore inmediatamente */
      var snapshot = (_memStore['ce_registered'] || []).slice(); /* para rollback */
      _memStore['ce_registered'] = snapshot.filter(function(u) {
        return String(u.id) !== String(id);
      });

      /* 2. Registrar auditoría y mostrar toast */
      if (typeof registrarAudit === 'function') registrarAudit('Usuario eliminado', 'ID ' + id);
      if (typeof toast === 'function') toast('Usuario eliminado', 'warning');

      /* 3. Re-renderizar */
      if (typeof renderAdminUsuarios === 'function') renderAdminUsuarios();

      /* 4. Llamar a la API */
      _mostrarSyncIndicator('Eliminando usuario…');
      API.borrarUsuario(apiId)
        .then(function() {
          _ocultarSyncIndicator(true, 'Usuario eliminado ✓');
          console.info('[API] Usuario borrado — local id:', id, '| api id:', apiId);
        })
        .catch(function(e) {
          _apiError('eliminar usuario', e);
          /* Rollback: restaurar el usuario en _memStore */
          _memStore['ce_registered'] = snapshot;
          if (typeof renderAdminUsuarios === 'function') renderAdminUsuarios();
        });
    });
  };

  /* ── CREAR USUARIO (panel admin) ─────────────────── */
  if (typeof crearUsuarioAdmin === 'function') {
    var _origCrearUser = crearUsuarioAdmin;
    crearUsuarioAdmin = function() {
      var nombre = document.getElementById('adm-u-nombre')?.value?.trim() || '';
      var dni    = document.getElementById('adm-u-dni')?.value?.trim()    || '';
      var email  = document.getElementById('adm-u-email')?.value?.trim()  || '';
      var pass   = document.getElementById('adm-u-pass')?.value           || '';
      var perfil = document.getElementById('adm-u-perfil')?.value         || 'alumno';

      if (!nombre || !dni || !email || !pass) { _origCrearUser(); return; }

      _origCrearUser();

      var payload = { nombre: nombre, dni: dni, email: email, password: pass, perfil: perfil, activo: true };
      _mostrarSyncIndicator('Creando usuario…');
      API.crearUsuario(payload)
        .then(function(resp) {
          _ocultarSyncIndicator(true, 'Usuario creado ✓');
          if (resp && (resp.id || resp._id)) {
            var newId = resp.id ?? resp._id;
            var reg = _memStore['ce_registered'] || [];
            var idx = reg.findIndex(function(u) {
              return u.email && u.email.toLowerCase() === email.toLowerCase();
            });
            if (idx !== -1) { reg[idx].id = newId; reg[idx].api_id = newId; }
            _memStore['ce_registered'] = reg;
          }
          console.info('[API] Usuario creado:', resp);
        })
        .catch(function(e) {
          _apiError('crear usuario', e);
          /* Rollback: quitar el usuario recién agregado a _memStore */
          _memStore['ce_registered'] = (_memStore['ce_registered'] || [])
            .filter(function(u) { return u.email.toLowerCase() !== email.toLowerCase(); });
          if (typeof renderAdminUsuarios === 'function') renderAdminUsuarios();
        });
    };
  }

  /* ── CAMBIAR ROL USUARIO ──────────────────────────── */
  if (typeof cambiarRolUsuario === 'function') {
    var _origRol = cambiarRolUsuario;
    cambiarRolUsuario = function(id, nuevoRol) {
      _origRol(id, nuevoRol);
      var reg   = _memStore['ce_registered'] || [];
      var uRol  = reg.find(function(x){ return String(x.id) === String(id); });
      var apiId = (uRol && uRol.api_id) ? uRol.api_id : id;
      _mostrarSyncIndicator('Actualizando rol…');
      API.editarUsuario(apiId, { perfil: nuevoRol })
        .then(function() { _ocultarSyncIndicator(true, 'Rol actualizado ✓'); })
        .catch(function(e) {
          _apiError('cambiar rol', e);
          _sincUsuarios();
        });
    };
  }

  /* ── ACTIVAR / DESACTIVAR USUARIO ─────────────────── */
  if (typeof toggleActivarUsuario === 'function') {
    var _origToggle = toggleActivarUsuario;
    toggleActivarUsuario = function(id) {
      _origToggle(id);
      var reg = _memStore['ce_registered'] || [];
      var u   = reg.find(function(x){ return String(x.id) === String(id); });
      if (u) {
        var apiIdToggle = u.api_id ? u.api_id : id;
        _mostrarSyncIndicator('Actualizando usuario…');
        API.editarUsuario(apiIdToggle, { activo: u.activo })
          .then(function() { _ocultarSyncIndicator(true, 'Usuario actualizado ✓'); })
          .catch(function(e) {
            _apiError('activar/desactivar usuario', e);
            _sincUsuarios();
          });
      }
    };
  }

  /* ── ELIMINAR EVENTO CALENDARIO BASE (admin) ─────── */
  if (typeof eliminarEvBase === 'function') {
    var _origEvBase = eliminarEvBase;
    eliminarEvBase = function(id) {
      _origEvBase(id);
      _mostrarSyncIndicator('Eliminando evento…');
      API.borrarEvCalendario(id)
        .then(function() { _ocultarSyncIndicator(true, 'Evento eliminado ✓'); })
        .catch(function(e) {
          _apiError('eliminar evento calendario', e);
          _sincCalendario();
        });
    };
  }

  /* ── ELIMINAR EVENTO DOCENTE/ADMIN ───────────────── */
  function _hookEliminarEvDoc(fnName) {
    if (typeof window[fnName] !== 'function') return;
    var _orig = window[fnName];
    window[fnName] = function(idx) {
      /* Recuperar el evento ANTES de que _orig lo elimine de _memStore */
      var lista = _memStore['ce_cal_docente'] || [];
      var ev    = lista[idx];
      _orig(idx);
      if (ev && ev.api_id) {
        _mostrarSyncIndicator('Eliminando evento…');
        API.borrarEvCalendario(ev.api_id)
          .then(function() { _ocultarSyncIndicator(true, 'Evento eliminado ✓'); })
          .catch(function(e) { _apiError('eliminar evento docente', e); });
      } else if (ev) {
        console.info('[API-SYNC] Evento local eliminado (sin api_id):', ev.id);
      }
    };
  }

  _hookEliminarEvDoc('eliminarEvDocente');
  _hookEliminarEvDoc('eliminarEvDocAdm');

  /* ── AGREGAR EVENTO (docente y admin) ─────────────── */
  function _hookAgregarEvDoc(fnName) {
    if (typeof window[fnName] !== 'function') return;
    var _orig = window[fnName];
    window[fnName] = function() {
      var tituloEl = document.getElementById('doc-ev-titulo') || document.getElementById('adm-ev-titulo');
      var fechaEl  = document.getElementById('doc-ev-fecha')  || document.getElementById('adm-ev-fecha');
      var titulo = tituloEl?.value?.trim() || '';
      var fecha  = fechaEl?.value          || '';
      _orig();
      if (!titulo || !fecha) return;
      var payload = { titulo: titulo, fecha: fecha };
      _mostrarSyncIndicator('Publicando evento…');
      API.crearEvCalendario(payload)
        .then(function(resp) {
          _ocultarSyncIndicator(true, 'Evento publicado ✓');
          if (resp && (resp.id || resp._id)) {
            var apiId = resp.id ?? resp._id;
            /* Guardar api_id en el evento dentro de _memStore */
            var docLista = _memStore['ce_cal_docente'] || [];
            var ultimo   = docLista[docLista.length - 1];
            if (ultimo && ultimo.titulo === titulo && ultimo.fecha === fecha) {
              ultimo.api_id = apiId;
            }
            _memStore['ce_cal_docente'] = docLista;
            var instLista = _memStore['ce_cal_institucional'] || [];
            var instEv    = instLista.find(function(e){ return e.titulo === titulo && e.fecha === fecha; });
            if (instEv) instEv.api_id = apiId;
            _memStore['ce_cal_institucional'] = instLista;
          }
          if (_seccionActiva('calendario') && typeof dibujarCal === 'function') {
            dibujarCal(); dibujarProximas();
          }
          console.info('[API] Evento creado, api_id:', resp && (resp.id ?? resp._id));
        })
        .catch(function(e) {
          _apiError('crear evento', e);
          /* El evento quedó en _memStore; volver a sync para consistencia */
          _sincCalendario();
        });
    };
  }

  _hookAgregarEvDoc('guardarEvDocente');
  _hookAgregarEvDoc('guardarEvAdmin');

  /* ── REGISTRO PÚBLICO (handleRegistro) ───────────── */
  if (typeof handleRegistro === 'function') {
    var _origRegistro = handleRegistro;
    handleRegistro = function() {
      var nombre  = document.getElementById('reg-nombre')?.value?.trim()  || '';
      var dni     = document.getElementById('reg-dni')?.value?.trim()     || '';
      var email   = document.getElementById('reg-email')?.value?.trim()   || '';
      var pass    = document.getElementById('reg-pass')?.value            || '';
      var selPerfil = document.getElementById('reg-perfil');
      var perfil  = (selPerfil && selPerfil.offsetParent !== null)
        ? selPerfil.value
        : (typeof _rolSeleccionado !== 'undefined' ? _rolSeleccionado : 'alumno');

      _origRegistro();

      var okEl = document.getElementById('ok-reg');
      if (!okEl || okEl.style.display === 'none') return; /* validación falló */

      var payload = { nombre: nombre, dni: dni, email: email, password: pass, perfil: perfil || 'alumno', activo: true };
      API.crearUsuario(payload)
        .then(function(resp) {
          if (resp && (resp.id || resp._id)) {
            var newId = resp.id ?? resp._id;
            var reg = _memStore['ce_registered'] || [];
            var idx = reg.findIndex(function(u) {
              return u.email && u.email.toLowerCase() === email.toLowerCase();
            });
            if (idx !== -1) { reg[idx].id = newId; reg[idx].api_id = newId; }
            _memStore['ce_registered'] = reg;
          }
          console.info('[API] Usuario registrado:', resp);
        })
        .catch(function(e) { _apiError('registro de usuario', e); });
    };
  }

  /* ── GUARDAR PERFIL (perfil propio del usuario) ───── */
  if (typeof guardarPerfil === 'function') {
    var _origGuardarPerfil = guardarPerfil;
    guardarPerfil = function() {
      var nombre = document.getElementById('p-edit-nombre')?.value?.trim() || '';
      var dni    = document.getElementById('p-edit-dni')?.value?.trim()    || '';

      _origGuardarPerfil(); /* actualiza ce_user en localStorage */

      var u = typeof currentUser === 'function' ? currentUser() : null;
      if (!u) return;
      var apiId = u.api_id ? u.api_id : u.id;
      if (!apiId) return;

      _mostrarSyncIndicator('Guardando perfil…');
      API.editarUsuario(apiId, { nombre: nombre, dni: dni })
        .then(function() { _ocultarSyncIndicator(true, 'Perfil guardado ✓'); })
        .catch(function(e) { _apiError('guardar perfil', e); });
    };
  }

  console.info('[API-SYNC] Hooks de escritura activados (modo API-first).');
}

/* ══════════════════════════════════════════════════════
   8. HOOK DE LOGIN — validar perfil vs rol elegido
      (idéntico al anterior, opera sobre _memStore)
══════════════════════════════════════════════════════ */
(function() {
  function _instalarHookLogin() {
    if (typeof handleLogin !== 'function') {
      setTimeout(_instalarHookLogin, 50);
      return;
    }

    var _origHandleLogin = handleLogin;

    handleLogin = function() {
      var email = document.getElementById('login-email')?.value?.trim() || '';
      var pass  = document.getElementById('login-pass')?.value          || '';
      if (!email || !pass) { _origHandleLogin(); return; }

      /* Buscar en _memStore['ce_registered'] (ya sincronizado con la API) */
      var todos = [];
      try {
        var base = (typeof DATA !== 'undefined' && Array.isArray(DATA.usuarios_base))
          ? DATA.usuarios_base : [];
        var reg  = _memStore['ce_registered'] || [];
        todos = base.concat(reg);
      } catch(e) {}

      var usuario = todos.find(function(u) {
        return u.email === email && u.password === pass && u.activo;
      });

      if (!usuario) { _origHandleLogin(); return; }

      /* Verificar rol elegido en la pantalla inicial */
      var rolElegido = (typeof _rolSeleccionado !== 'undefined') ? _rolSeleccionado : null;

      if (rolElegido && usuario.perfil !== rolElegido) {
        var labels = { alumno: 'Estudiante', docente: 'Docente', admin: 'Administrador' };
        if (typeof showAlert === 'function') {
          showAlert(
            'err-login',
            'Tu cuenta es de ' + (labels[usuario.perfil] || usuario.perfil) +
            '. Volvé al inicio y elegí el acceso correcto.',
            'err'
          );
        }
        return;
      }

      _origHandleLogin();
    };

    console.info('[API-SYNC] Hook de login instalado.');
  }

  _instalarHookLogin();
})();

/* ══════════════════════════════════════════════════════
   9. DISPARO — observa cuando #app se hace visible
══════════════════════════════════════════════════════ */
(function() {
  var appEl = document.getElementById('app');
  if (!appEl) return;

  /* Si hay una sesión activa en localStorage, el flujo de auto-restauración
     de index.html espera window._apiSyncDone antes de llamar initApp().
     Pero sincronizarConAPI() sólo se disparaba cuando #app recibía 'active',
     lo que ocurre dentro de initApp() — dependencia circular que causaba
     un timeout de 6 segundos antes de entrar a la app.
     Solución: si hay sesión guardada, disparar la sincronización de inmediato. */
  var _tieneSesion = false;
  try { _tieneSesion = !!JSON.parse(localStorage.getItem('ce_user')); } catch(e) {}

  if (_tieneSesion) {
    /* Disparar sin esperar visibilidad de #app */
    sincronizarConAPI();
  } else {
    /* Flujo normal: esperar que el usuario haga login y #app se active */
    var observer = new MutationObserver(function(mutations) {
      for (var i = 0; i < mutations.length; i++) {
        if (mutations[i].attributeName === 'class' && appEl.classList.contains('active')) {
          observer.disconnect();
          sincronizarConAPI();
          break;
        }
      }
    });
    observer.observe(appEl, { attributes: true });
  }
})();

console.info('[API-SYNC] Cargado — modo API-first (sin localStorage para datos de la app).');
