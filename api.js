/* ════════════════════════════════════════════════
   api.js — Capa de acceso a la API REST
   Centro de Estudiantes — Instituto N°57
   ════════════════════════════════════════════════
   Solo hace fetch. No toca DATA ni el DOM.
*/
const API = (() => {

  const BASE    = 'https://centro-de-estudiantes-api.vercel.app';
  const HEADERS = {
    'Accept':        'application/json',
    'Content-Type':  'application/json',
    'Authorization': 'Basic ' + btoa('grupo6:PassGrupo6')
  };

  async function request(method, endpoint, body) {
    const opts = { method, headers: HEADERS };
    if (body !== undefined) opts.body = JSON.stringify(body);
    const res = await fetch(BASE + endpoint, opts);
    if (!res.ok) throw new Error('API ' + method + ' ' + endpoint + ' → ' + res.status);
    // Algunos endpoints devuelven 204 No Content al borrar
    if (res.status === 204) return null;
    return res.json();
  }

  return {
    /* ── GET ───────────────────────────────── */
    obtenerNovedades:  () => request('GET', '/novedades'),
    obtenerCalendario: () => request('GET', '/calendario'),
    obtenerCarreras:   () => request('GET', '/carreras'),
    obtenerEventos:    () => request('GET', '/eventos'),
    obtenerUsuarios:   () => request('GET', '/usuarios'),

    /* ── Novedades ─────────────────────────── */
    crearNovedad:    (data) => request('POST',   '/novedades',       data),
    editarNovedad:   (id, data) => request('PUT','/novedades/' + id, data),
    borrarNovedad:   (id) => request('DELETE', '/novedades/' + id),

    /* ── Calendario ────────────────────────── */
    crearEvCalendario:  (data) => request('POST',   '/calendario',       data),
    borrarEvCalendario: (id)   => request('DELETE', '/calendario/' + id),

    /* ── Eventos ───────────────────────────── */
    crearEvento:  (data)      => request('POST',   '/eventos',       data),
    editarEvento: (id, data)  => request('PUT',    '/eventos/' + id, data),
    borrarEvento: (id)        => request('DELETE', '/eventos/' + id),

    /* ── Carreras ──────────────────────────── */
    crearCarrera:  (data)     => request('POST',   '/carreras',       data),
    editarCarrera: (id, data) => request('PUT',    '/carreras/' + id, data),
    borrarCarrera: (id)       => request('DELETE', '/carreras/' + id),

    /* ── Usuarios ──────────────────────────── */
    crearUsuario:  (data)     => request('POST',   '/usuarios',       data),
    editarUsuario: (id, data) => request('PUT',    '/usuarios/' + id, data),
    borrarUsuario: (id)       => request('DELETE', '/usuarios/' + id),
  };

})();
