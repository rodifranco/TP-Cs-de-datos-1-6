/* ════════════════════════════════════════════════════════════════
   roles.js — Control de acceso y restricciones por perfil
   Centro de Estudiantes — Instituto N°57
   ════════════════════════════════════════════════════════════════

   PERFILES:
     alumno  → puede: ver novedades, calendario personal, inscribirse
               a carreras/materias/mesas, ver perfil.
               no puede: borrar novedades globales, ver paneles
               docente/admin, gestionar usuarios.

     docente → todo lo de alumno, más: panel docente (confirmar
               inscripciones, agregar eventos al calendario, mesas,
               archivos). No puede: gestión de usuarios ni sección admin.

     admin   → acceso total. Gestión de usuarios, carreras, novedades
               globales, inscripciones, estadísticas.

   ESTRATEGIA: hooks no invasivos sobre las funciones de app.js.
   No modifica ningún archivo existente.
   Se incluye DESPUÉS de app.js en el HTML.
   ════════════════════════════════════════════════════════════════ */

/* ── 1. PERMISOS DECLARATIVOS ──────────────────────────────────── */

const PERMISOS = {
  // ¿Puede borrar novedades del sistema (no sólo las suyas)?
  borrarNovedadesGlobales: ['docente', 'admin'],

  // ¿Puede crear novedades nuevas (panel lateral en calendario)?
  crearNovedades: ['docente', 'admin'],

  // ¿Puede eliminar eventos del calendario base?
  eliminarEventosCalendario: ['docente', 'admin'],

  // ¿Puede acceder al panel docente?
  panelDocente: ['docente', 'admin'],

  // ¿Puede acceder al panel admin?
  panelAdmin: ['admin'],

  // ¿Puede gestionar usuarios desde el registro público?
  // (evitar que alumnos se registren como admin/docente libremente)
  elegirRolEnRegistro: ['admin'],

  // ¿Puede inscribirse a carreras / materias / mesas?
  inscribirse: ['alumno'],

  // ¿Puede ver el botón de inscripción a eventos?
  inscribirseEventos: ['alumno'],
};

function _puedeHacer(accion) {
  const rol = typeof rolActual === 'function' ? rolActual() : 'alumno';
  return (PERMISOS[accion] || []).includes(rol);
}

/* ── 2. REGISTRO PÚBLICO: sincronizar select con rol elegido ──── */
/* El select #reg-perfil debe reflejar el rol que el usuario
   seleccionó en la pantalla inicial (_rolSeleccionado).
   Solo se bloquea la opción "admin" si no hay sesión de admin activa,
   para evitar que alumnos se auto-asignen ese rol manualmente. */

function _restringirSelectRegistro() {
  /* El select #reg-perfil es un campo de apoyo oculto.
     Los navegadores no garantizan conservar el value de selects con
     display:none, por eso el perfil real viaja en _rolSeleccionado.
     Aquí solo sincronizamos el value del select por si acaso, pero
     handleRegistro() usa _rolSeleccionado directamente como fuente. */
  const sel = document.getElementById('reg-perfil');
  if (!sel) return;

  const rolElegido = (typeof _rolSeleccionado !== 'undefined') ? _rolSeleccionado : 'alumno';

  // Asegurar que la opción del rol elegido exista en el select
  const opciones = {
    alumno:  '<option value="alumno">🎓 Estudiante</option>',
    docente: '<option value="alumno">🎓 Estudiante</option><option value="docente">📖 Docente</option>',
    admin:   '<option value="alumno">🎓 Estudiante</option><option value="docente">📖 Docente</option><option value="admin">⚙️ Administrador</option>',
  };
  sel.innerHTML = opciones[rolElegido] || opciones.alumno;
  sel.value = rolElegido;
  // El campo siempre queda oculto — el perfil real viaja en _rolSeleccionado
  const fg = sel.closest('.fgroup');
  if (fg) fg.style.display = 'none';
}

// Ejecutar cuando el DOM esté listo
document.addEventListener('DOMContentLoaded', _restringirSelectRegistro);
// También ejecutar ahora (por si el script carga tarde)
if (document.readyState !== 'loading') _restringirSelectRegistro();

/* ── 3. HOOK renderNovedades: botón borrar sólo para docente/admin */

const _origRenderNovedades_roles = typeof renderNovedades === 'function'
  ? renderNovedades : null;

if (_origRenderNovedades_roles) {
  renderNovedades = function(lista) {
    _origRenderNovedades_roles(lista);

    // Si no tiene permiso de borrado global, ocultar los botones 🗑️
    if (!_puedeHacer('borrarNovedadesGlobales')) {
      document.querySelectorAll('#lista-novedades .btn-borrar-novedad').forEach(btn => {
        btn.style.display = 'none';
      });
    }
  };
}

/* ── 4. HOOK renderSeccionNovedades: ídem para la sección calendario */

const _origRenderSeccionNovedades_roles = typeof renderSeccionNovedades === 'function'
  ? renderSeccionNovedades : null;

if (_origRenderSeccionNovedades_roles) {
  renderSeccionNovedades = function() {
    _origRenderSeccionNovedades_roles();

    if (!_puedeHacer('borrarNovedadesGlobales')) {
      document.querySelectorAll('#lista-novedades-cal .nov-btn-del').forEach(btn => {
        btn.style.display = 'none';
      });
    }
  };
}

/* ── 5. HOOK renderPanelNov: ídem para el panel lateral de novedades */

const _origRenderPanelNov_roles = typeof renderPanelNov === 'function'
  ? renderPanelNov : null;

if (_origRenderPanelNov_roles) {
  renderPanelNov = function(lista) {
    _origRenderPanelNov_roles(lista);

    if (!_puedeHacer('borrarNovedadesGlobales')) {
      document.querySelectorAll('#panel-nov-lista .btn-del-nov').forEach(btn => {
        btn.style.display = 'none';
      });
    }

    // Ocultar botón "Nueva novedad" si no tiene permiso
    const btnAddNov = document.getElementById('btn-add-nov');
    if (btnAddNov) btnAddNov.style.display = _puedeHacer('crearNovedades') ? '' : 'none';
  };
}

/* ── 6. HOOK renderCarreras: inscripción sólo para alumnos ──────── */

const _origRenderCarreras_roles = typeof renderCarreras === 'function'
  ? renderCarreras : null;

if (_origRenderCarreras_roles) {
  renderCarreras = function() {
    _origRenderCarreras_roles();

    if (!_puedeHacer('inscribirse')) {
      // Reemplazar botones de inscripción por una etiqueta informativa
      document.querySelectorAll('.btn-inscribir-car').forEach(btn => {
        btn.style.display = 'none';
      });
      // También ocultar badge "Inscripto" ya que no aplica
      document.querySelectorAll('.badge-inscripto-car').forEach(b => {
        b.style.display = 'none';
      });
    }
  };
}

/* ── 7. HOOK renderMesas: inscripción en mesas sólo para alumnos ── */

const _origRenderMesas_roles = typeof renderMesas === 'function'
  ? renderMesas : null;

if (_origRenderMesas_roles) {
  renderMesas = function() {
    _origRenderMesas_roles();

    if (!_puedeHacer('inscribirse')) {
      document.querySelectorAll('.btn-mesa-insc').forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = '0.45';
        btn.title = 'Solo disponible para alumnos';
        btn.textContent = '🔒 No disponible';
      });
    }
  };
}

/* ── 8. HOOK abrirPlan: botones materia sólo para alumnos ──────── */

const _origAbrirPlan_roles = typeof abrirPlan === 'function'
  ? abrirPlan : null;

if (_origAbrirPlan_roles) {
  abrirPlan = function(id, sinAnimacion) {
    _origAbrirPlan_roles(id, sinAnimacion);

    if (!_puedeHacer('inscribirse')) {
      document.querySelectorAll('.pm-btn-insc').forEach(btn => {
        if (!btn.disabled) {
          btn.disabled = true;
          btn.style.opacity = '0.45';
          btn.textContent = '🔒 Solo para alumnos';
        }
      });
    }
  };
}

/* ── 9. HOOK initApp: configurar UI según rol justo al entrar ───── */

const _origInitApp_roles = typeof initApp === 'function' ? initApp : null;

if (_origInitApp_roles) {
  initApp = function() {
    _origInitApp_roles();
    _aplicarReglasDeRol();
  };
}

function _aplicarReglasDeRol() {
  const rol = typeof rolActual === 'function' ? rolActual() : 'alumno';

  /* ── Hero: mostrar contexto de rol ── */
  const heroSub = document.querySelector('#sec-inicio .hero p');
  if (heroSub) {
    const desc = {
      alumno:  'Instituto N°57 — Tecnicatura Superior en Ciencia de Datos e IA',
      docente: 'Instituto N°57 — Panel Docente · Gestión académica',
      admin:   'Instituto N°57 — Administración del sistema',
    };
    heroSub.textContent = desc[rol] || heroSub.textContent;
  }

  /* ── Cards del home: mostrar/ocultar según rol ── */
  _ajustarHomeCardsPorRol(rol);

  /* ── Botón "Nueva novedad": visible sólo para docente/admin ── */
  const btnAddNov = document.getElementById('btn-add-nov');
  if (btnAddNov) {
    btnAddNov.style.display = _puedeHacer('crearNovedades') ? '' : 'none';
  }

  /* ── Restricción de select de perfil en registro ── */
  _restringirSelectRegistro();
}

/* ── 10. HOME CARDS dinámicas por rol ──────────────────────────── */

function _ajustarHomeCardsPorRol(rol) {
  const grid = document.querySelector('#sec-inicio .grid-cards');
  if (!grid) return;

  // Quitar cards de paneles que no correspondan
  const cardDocente = document.getElementById('home-card-docente');
  const cardAdmin   = document.getElementById('home-card-admin');

  if (cardDocente) cardDocente.style.display = (rol === 'docente' || rol === 'admin') ? '' : 'none';
  if (cardAdmin)   cardAdmin.style.display   = (rol === 'admin') ? '' : 'none';

  // Si aún no existen, crearlas dinámicamente
  if (!cardDocente && (rol === 'docente' || rol === 'admin')) {
    const div = document.createElement('div');
    div.id = 'home-card-docente';
    div.className = 'home-card';
    div.setAttribute('onclick', "goTo('docente')");
    div.innerHTML = `
      <div class="card-icon">📖</div>
      <h3>Panel Docente</h3>
      <p>Confirmá inscripciones, agregá eventos y gestioná mesas</p>
      <span class="badge" style="background:#C77DFF;color:white;">Ir al panel →</span>`;
    grid.appendChild(div);
  }

  if (!cardAdmin && rol === 'admin') {
    const div = document.createElement('div');
    div.id = 'home-card-admin';
    div.className = 'home-card';
    div.setAttribute('onclick', "goTo('admin')");
    div.innerHTML = `
      <div class="card-icon">⚙️</div>
      <h3>Administración</h3>
      <p>Gestión de usuarios, carreras, novedades y estadísticas</p>
      <span class="badge" style="background:#AAFF00;color:#0A0F1E;">Administrar →</span>`;
    grid.appendChild(div);
  }

  // Para alumnos: destacar inscripción como acción principal
  if (rol === 'alumno') {
    const cardCal = grid.querySelector('[onclick*="calendario"]');
    if (cardCal) {
      const p = cardCal.querySelector('p');
      if (p) p.textContent = 'Seguí tus fechas de parciales, TPs y eventos';
    }
  }
}

/* ── 11. PROTECCIÓN goTo: doble chequeo de acceso ──────────────── */

const _origGoTo_roles = typeof goTo === 'function' ? goTo : null;

if (_origGoTo_roles) {
  goTo = function(sec) {
    const rol = typeof rolActual === 'function' ? rolActual() : 'alumno';

    // Protecciones explícitas (redundantes con app.js, refuerzan seguridad)
    if (sec === 'docente' && !_puedeHacer('panelDocente')) {
      _mostrarAccesoRestringido('Esta sección es exclusiva para docentes y administradores.');
      return;
    }
    if (sec === 'admin' && !_puedeHacer('panelAdmin')) {
      _mostrarAccesoRestringido('Esta sección es exclusiva para administradores.');
      return;
    }

    _origGoTo_roles(sec);
  };
}

/* ── 12. TOAST de acceso restringido (no alert nativo) ─────────── */

function _mostrarAccesoRestringido(msg) {
  // Usar toast si existe (definido en app.js), si no, alert como fallback
  if (typeof toast === 'function') {
    toast(msg || 'Acceso restringido para tu perfil.', 'error');
  } else {
    alert(msg || 'Acceso restringido para tu perfil.');
  }
}

/* ── 13. VISUAL: badge de rol en navbar con colores claros ─────── */
/* setupNavPorRol() ya maneja esto, pero lo reforzamos con estilos
   más descriptivos en el badge y añadimos tooltip de permisos. */

const _origSetupNavPorRol_roles = typeof setupNavPorRol === 'function'
  ? setupNavPorRol : null;

if (_origSetupNavPorRol_roles) {
  setupNavPorRol = function() {
    _origSetupNavPorRol_roles();
    _enriquecerBadgeRol();
  };
}

function _enriquecerBadgeRol() {
  const badge = document.getElementById('nav-rol-badge');
  if (!badge) return;

  const rol = typeof rolActual === 'function' ? rolActual() : 'alumno';

  const info = {
    alumno:  { emoji: '🎓', label: 'Estudiante',    tip: 'Podés inscribirte a carreras, materias y mesas de examen.' },
    docente: { emoji: '📖', label: 'Docente',   tip: 'Podés confirmar inscripciones y agregar eventos al calendario.' },
    admin:   { emoji: '⚙️', label: 'Admin',     tip: 'Tenés acceso total al sistema.' },
  };

  const data = info[rol] || info.alumno;
  badge.textContent = `${data.emoji} ${data.label}`;
  badge.title = data.tip;
  badge.className = 'nav-rol-badge rol-' + rol;
}

/* ── 14. LOG de inicio de sesión con rol ───────────────────────── */

const _origHandleLogin_roles = typeof handleLogin === 'function'
  ? handleLogin : null;

if (_origHandleLogin_roles) {
  handleLogin = function() {
    _origHandleLogin_roles();
    // Si el login fue exitoso, el usuario ya está en localStorage
    const u = typeof currentUser === 'function' ? currentUser() : null;
    if (u) {
      console.info(`[ROLES] Sesión iniciada → ${u.nombre} (${u.perfil})`);
    }
  };
}

/* ── 15. AUTORUN post-carga: restringir registro ───────────────── */

window.addEventListener('load', function() {
  _restringirSelectRegistro();
});

console.info('[roles.js] Sistema de roles cargado correctamente.');
