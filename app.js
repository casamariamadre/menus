/*
 * Casa María Madre – App de Menús · versión 0.5.0 (A3 · turnos de cocina)
 * Toda lectura y escritura de datos pasa exclusivamente por window.Datos (datos.js): aquí no hay localStorage ni fetch.
 */
(function () {
  'use strict';

  var HOJA = !!(window.CONFIG && window.CONFIG.API_URL);
  var PAPELES = [
    { id: 'administracion', nombre: 'Administración' },
    { id: 'supervisora', nombre: 'Supervisora' },
    { id: 'cocinera', nombre: 'Cocinera' },
    { id: 'pinche', nombre: 'Pinche' }
  ];
  function papelN(id) { var p = PAPELES.filter(function (x) { return x.id === id; })[0]; return p ? p.nombre : (id || ''); }
  /** En modo demostración se puede todo; en modo hoja, solo administración cambia los ajustes. */
  function esAdmin() { var p = Datos.persona(); return !HOJA || !!(p && p.papel === 'administracion'); }

  function clonar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function ahora() { return new Date().toISOString(); }

  // ---------- Dispositivo y marcas ----------
  function dispositivo() {
    var m = Datos.meta();
    if (!m.dispositivo) {
      var d = { id: Math.random().toString(36).slice(2, 7), nombre: '' };
      Datos.guardarMeta({ dispositivo: d });
      return d;
    }
    return m.dispositivo;
  }
  function nombreDisp(id) {
    if (!id) return '¿?';
    if (id === 'ejemplo') return 'datos de ejemplo';
    if (id === 'gestor') return 'app de gestión';
    if (id === 'migrado') return 'migración';
    var m = Datos.meta();
    var d = m.dispositivo || {};
    if (id === d.id || (d.nombre && id === d.nombre)) return (d.nombre || 'este dispositivo');
    var conocidos = m.dispositivosConocidos || {};
    return conocidos[id] || id;
  }
  function vivos(lista) { return (lista || []).filter(function (x) { return !x.borrado; }); }

  // ---------- Identificadores fijos ----------
  function idServicio(eid, fecha, turno) { return 's-' + eid + '-' + fecha + '-' + turno; }
  function idCompra(eid, iid) { return 'c-' + eid + '-' + iid; }
  function idComensal(eid, cod) { return 'k-' + eid + '-' + cod; }
  function idCartel(eid) { return 'cartel-' + eid; }

  // ---------- Constantes ----------
  var CURSOS = [
    { id: 'primero', nombre: 'Primero', corto: '1º' },
    { id: 'segundo', nombre: 'Segundo', corto: '2º' },
    { id: 'postre', nombre: 'Postre', corto: 'Postre' }
  ];
  var TIPOS = [
    { id: 'primero', nombre: 'Primero' },
    { id: 'segundo', nombre: 'Segundo' },
    { id: 'postre', nombre: 'Postre' },
    { id: 'otro', nombre: 'Otro' }
  ];
  var FAMILIAS = [
    { id: 'carne', nombre: 'Carne' },
    { id: 'pescado', nombre: 'Pescado' },
    { id: 'huevos', nombre: 'Huevos' },
    { id: 'legumbres', nombre: 'Legumbres' },
    { id: 'verduras', nombre: 'Verduras' },
    { id: 'pasta', nombre: 'Pasta' },
    { id: 'arroz', nombre: 'Arroz' },
    { id: 'sopas', nombre: 'Sopas y cremas' },
    { id: 'fritos', nombre: 'Fritos y rebozados' },
    { id: 'fruta', nombre: 'Fruta', postre: true },
    { id: 'lacteo', nombre: 'Lácteo', postre: true },
    { id: 'dulce', nombre: 'Dulce', postre: true }
  ];
  /** 0.8.6: familias de platos, editables por administración y la supervisora (ajuste común «meta.platos.familias»; sin tocar, la lista de arriba). */
  function familias() { var v = Datos.ajuste('meta.platos.familias'); return Array.isArray(v) && v.length ? v : FAMILIAS; }
  function opcionesFam(sel) { return familias().map(function (f) { return '<option value="' + esc(f.id) + '"' + (sel === f.id ? ' selected' : '') + '>' + esc(f.nombre) + '</option>'; }).join(''); }
  var FAM_PRINCIPALES = ['carne', 'pescado', 'huevos', 'legumbres', 'verduras'];
  var ESTADOS = {
    aprobado: { nombre: 'Aprobado', clase: '' },
    pendiente: { nombre: 'Pendiente de aprobar', clase: 'pendiente' },
    corregir: { nombre: 'Requiere corrección', clase: 'corregir' }
  };
  var UNIDADES = ['g', 'ml', 'ud.'];
  // 0.5.7: lista única de categorías, editable por administración (ajuste «ingredientes.categorias»)
  var CATEGORIAS_DEF = ['Carnes', 'Pescados', 'Charcutería', 'Huevos', 'Lácteos', 'Frutas y verduras', 'Panadería', 'Despensa', 'Aceites y condimentos', 'Bebidas', 'Droguería y limpieza', 'Lencería y habitaciones', 'Otros'];
  /** 0.5.19: «Huevos y lácteos» se separa en «Huevos» y «Lácteos». Huevos = huevo fresco y ovoproductos (no postres ni salsas con huevo). */
  function esHuevo(nombre) { var t = norm(nombre || ''); return /(^| )(huevos?|claras?|yemas?|ovoproductos?|huevina)( |$)/.test(t) && !/(flan|natillas?|mayonesa|alioli|tortilla|pasta|fideos?|galletas?)/.test(t); }
  function categoriaHL(nombre) { return esHuevo(nombre) ? 'Huevos' : 'Lácteos'; }
  function categorias() { var v = Datos.ajuste('ingredientes.categorias'); return Array.isArray(v) && v.length ? v.slice() : CATEGORIAS_DEF.slice(); }
  /** Categorías para agrupar: las de la lista y, al final, las que usen los ingredientes y no estén en ella. */
  function categoriasConUsadas(lista) {
    var c = categorias();
    (lista || []).forEach(function (i) { var k = i.categoria || 'Otros'; if (c.indexOf(k) < 0) c.push(k); });
    return c;
  }
  var MAPA_SECCION = { 'Carnicería': 'Carnes', 'Pescadería': 'Pescados', 'Charcutería': 'Charcutería', 'Frutería': 'Frutas y verduras', 'Lácteos': 'Lácteos', 'Huevos': 'Huevos',
    'Despensa': 'Despensa', 'Droguería': 'Droguería y limpieza', 'Panadería': 'Panadería', 'Bebidas': 'Bebidas' };
  var MAPA_CAT_ANTIGUA = { 'Verduras y frutas': 'Frutas y verduras' };
  /** Categoría propuesta al unificar categoría + sección. */
  function categoriaPropuesta(i) {
    var lista = categorias(), sec = (i.seccion || '').trim();
    var porSec = MAPA_SECCION[sec] || (lista.indexOf(sec) >= 0 ? sec : '');
    if (porSec && lista.indexOf(porSec) >= 0) return porSec;
    var c = MAPA_CAT_ANTIGUA[i.categoria] || i.categoria || 'Otros';
    return lista.indexOf(c) >= 0 ? c : 'Otros';
  }
  var SECCIONES = ['Congelados', 'Carnicería', 'Pescadería', 'Charcutería', 'Frutería', 'Lácteos', 'Despensa', 'Droguería', 'Otros'];

  // =====================================================================
  // UTILIDADES Y CONSULTAS A DATOS
  // =====================================================================
  function $(sel, raiz) { return (raiz || document).querySelector(sel); }
  function $$(sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function jsq(v) { return esc(String(v)).replace(/\\/g, '\\\\').replace(/&#39;/g, "\\'"); }
  /** 0.6.0: memoria de cálculos; se vacía sola cuando cambian los datos (Datos.version). Devuelve siempre copias. */
  var MEMO = {}, memoVer = -1;
  function memo(k, fn) { var v = Datos.version(); if (v !== memoVer) { MEMO = {}; memoVer = v; } if (!(k in MEMO)) MEMO[k] = fn(); return MEMO[k]; }
  function copiaJ(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function porId(lista, id) { for (var i = 0; i < lista.length; i++) if (lista[i].id === id) return lista[i]; return null; }
  function plato(id) { return Datos.unoTodo('platos', id); }
  function ingrediente(id) { return Datos.unoTodo('ingredientes', id); }
  function evento(id) { return Datos.uno('eventos', id) || copiaJ(eventosHist()[id]) || null; }
  // ----- 0.14.0 · Historial para siempre -----
  // El gestor solo manda las reservas de los últimos 60 días. Al cerrar un evento, la foto fija de cada comida guarda también los datos del evento (foto.ev) y de ahí sale después.
  function eventosHist() {
    return memo('eventosHist', function () {
      var m = {};
      Datos.lista('servicios').forEach(function (s) {
        var v = s.foto && s.foto.ev; if (!v || !v.e || Datos.uno('eventos', s.evento)) return;
        var e = m[s.evento] = m[s.evento] || { id: s.evento, gestorId: s.evento, grupo: v.g || '', tipo: v.t || 'Alojamiento', entrada: v.e, salida: v.s, personas: v.p || 0, estado: v.es || 'Confirmada', horaConfirmada: true, servicios: [], alergias: [], origen: 'gestor', historico: true };
        e.servicios.push({ fecha: s.fecha, servicio: s.turno, adultos: v.a || 0, ninos58: v.n5 || 0, ninos04: v.n0 || 0 });
      });
      return m;
    });
  }
  function eventosTodos() { var h = eventosHist(); return Datos.lista('eventos').concat(Object.keys(h).map(function (k) { return copiaJ(h[k]); })); }
  /** Datos del evento para la foto fija de una comida. */
  function evFoto(s) {
    var e = Datos.uno('eventos', s.evento); if (!e) return null;
    var g = (e.servicios || []).filter(function (x) { return x.fecha === s.fecha && x.servicio === s.turno; })[0] || { adultos: e.personas };
    return { g: e.grupo, t: e.tipo || '', e: e.entrada, s: e.salida, p: Number(e.personas) || 0, es: e.estado, a: Number(g.adultos) || 0, n5: Number(g.ninos58) || 0, n0: Number(g.ninos04) || 0 };
  }
  // ----- 0.14.0 · Cómo fue: lo apuntado en la hoja de cocina al servir -----
  // { n: cuántos comieron, p: { plato: 's' sobró | 'j' justo | 'f' faltó }, esp: igual para las raciones especiales, nota, por, en }. En «real» y, con el evento cerrado, dentro de la foto fija.
  var MARCAS = [['s', 'Sobró'], ['j', 'Justo'], ['f', 'Faltó']];
  function realDe(s) { var r = (s.foto && s.foto.real) || s.real; return r && typeof r === 'object' ? copiaJ(r) : null; }
  function hayReal(r) { return !!r && (r.n != null || r.esp || r.nota || Object.keys(r.p || {}).length > 0); }
  function ponerReal(sid, r) {
    var s = servicio(sid); if (!s) return;
    r.por = yoTurnos().nombre; r.en = ahora(); if (!hayReal(r)) r = null;
    if (s.foto || eventoBloqueado(evento(s.evento))) { s.foto = s.foto || fotoServicio(s); if (r) s.foto.real = r; else delete s.foto.real; } else s.real = r;
    Datos.poner('servicios', s);
  }
  /** Comidas de un evento que ya se han servido (para pasar la hoja de cocina). */
  function servidas(eid) { var h = hoyT(); return serviciosDe(eid).filter(function (s) { return esComida(s) && s.fecha <= h && !servicioVacio(s); }); }
  /** Cuántas veces sobró, salió justo o faltó cada plato: { plato: { s, j, f, n } }. */
  function comoSalen(desde, hasta) {
    var m = {};
    serviciosVivos().forEach(function (s) {
      if ((desde && s.fecha < desde) || (hasta && s.fecha > hasta)) return;
      var r = realDe(s); if (!r) return;
      Object.keys(r.p || {}).forEach(function (k) { var x = m[k] = m[k] || { s: 0, j: 0, f: 0, n: 0 }; if (x[r.p[k]] != null) { x[r.p[k]]++; x.n++; } });
    });
    return m;
  }
  function txtSale(x) { return plural(x.n, 'vez apuntado', 'veces apuntado') + ': ' + [x.s ? 'sobró ' + x.s : '', x.j ? 'justo ' + x.j : '', x.f ? 'faltó ' + x.f : ''].filter(Boolean).join(' · '); }
  /** Propuesta para la cantidad por persona (nunca se cambia sola): hacen falta 3 apuntes y que al menos 2 de cada 3 digan lo mismo. */
  function proponeSale(x) { return !x || x.n < 3 ? '' : x.s * 3 >= x.n * 2 ? 'Suele sobrar: prueba con un 10 % menos por persona.' : x.f * 3 >= x.n * 2 ? 'Suele faltar: prueba con un 10 % más por persona.' : ''; }
  // Nombre de los eventos (0.15.1): completo, como está en gestión. Solo se arreglan tildes y lo escrito todo en mayúsculas o minúsculas.
  // Administración puede ponerle otro en Menús (ajuste evento.alias.<id>).
  var EV_NEXOS = ['de', 'del', 'la', 'las', 'los', 'el', 'y', 'e', 'o', 'a', 'al', 'en', 'con', 'para', 'por'];
  var EV_TILDES = { emaus: 'Emaús', jose: 'José', maria: 'María', jesus: 'Jesús', oracion: 'Oración', confirmacion: 'Confirmación', comunion: 'Comunión', senora: 'Señora' };
  function nombreEvAuto(g) {
    g = String(g || '').replace(/\s+/g, ' ').trim(); if (!g) return '';
    var pals = g.split(' '), gritado = pals.length > 1 && (g === g.toUpperCase() || g === g.toLowerCase());   // una sola palabra en mayúsculas son siglas: MNA
    var r = pals.map(function (p, n) {
      var k = norm(p), t = EV_TILDES[k];
      if (!gritado) return t && ['emaus', 'jose', 'maria', 'jesus'].indexOf(k) >= 0 ? t : p;
      if (n && EV_NEXOS.indexOf(k) >= 0) return p.toLowerCase();
      return t || (/\./.test(p) ? p.toUpperCase() : cap(p.toLowerCase()));
    }).join(' ');
    return cap(r.replace(/[\s·,;:–-]+$/, ''));
  }
  // ===== 0.9.0 · «Comen juntos con…»: varias reservas del gestor con el mismo menú =====
  // Ajuste común «meta.union.<principal>» = { con: [otras reservas], por, fecha }. El menú común se guarda en la principal y se copia a las demás,
  // para que, si se separan o se cancela una, ninguna se quede sin menú. Compra, pedidos, plazos, cartel y hoja de cocina van con la principal.
  function uniones() {
    return memo('uniones', function () {
      var u = { con: {}, de: {} }, ok = function (id) { var e = evento(id); return !!e && eventoConMenu(e); };
      Datos.lista('ajustes').forEach(function (a) {
        if (String(a.id).indexOf('meta.union.') !== 0) return;
        var p = String(a.id).slice(11), l = ((a.valor || {}).con || []);
        if (!l.length || !ok(p) || u.de[p]) return;
        l.forEach(function (f, n) { if (f !== p && ok(f) && !u.de[f] && !u.con[f]) { (u.con[p] = u.con[p] || []).push({ id: f, n: n + 2 }); u.de[f] = { id: p, n: n + 2 }; } });
      });
      return u;
    });
  }
  function principalDe(eid) { var d = uniones().de[eid]; return d ? d.id : eid; }
  function esSeguidor(eid) { return !!uniones().de[eid]; }
  function unidosDe(eid) { var p = principalDe(eid); return [p].concat((uniones().con[p] || []).map(function (x) { return x.id; })); }
  function hayUnion(eid) { return unidosDe(eid).length > 1; }
  /** Los datos del conjunto (nombres, fechas y personas sumadas) para la reserva principal; las demás, tal cual. */
  function evU(e) {
    if (!e || esSeguidor(e.id) || !hayUnion(e.id)) return e;
    var l = unidosDe(e.id).map(evento), x = copiaJ(e);
    x.grupo = nombreEv(e); x.personas = l.reduce(function (t, y) { return t + (Number(y.personas) || 0); }, 0);
    l.forEach(function (y) { if (y.entrada < x.entrada) x.entrada = y.entrada; if (y.salida > x.salida) x.salida = y.salida; if (y.horaConfirmada === false) x.horaConfirmada = false; });
    return x;
  }
  function eventoU(id) { return evU(evento(id)); }
  function mismaFranja(a, b) { return a.fecha === b.fecha && a.turno === b.turno; }
  /** El servicio donde está el menú: el de la principal si las dos comen a esa hora; si no, el propio. */
  function servComun(s) {
    if (!s || !esSeguidor(s.evento)) return s;
    return serviciosDe(principalDe(s.evento)).filter(function (x) { return mismaFranja(x, s); })[0] || s;
  }
  /** Servicios sin repetir los que van con otra reserva. */
  function serviciosVivos() {
    var ids = memo('servVivos', function () { var m = {}; Datos.lista('servicios').forEach(function (s) { if (servComun(s).id === s.id) m[s.id] = 1; }); return m; });
    return Datos.lista('servicios').filter(function (s) { return ids[s.id]; });
  }
  /** Reservas unidas que comen en ese servicio. */
  function comenEn(s) {
    if (!hayUnion(s.evento)) return [s.evento];
    var l = unidosDe(s.evento).filter(function (id) { return serviciosPropios(id).some(function (x) { return mismaFranja(x, s); }); });
    return l.length ? l : [s.evento];
  }
  function nombreServ(s) { return comenEn(s).map(function (id) { return nombreSolo(evento(id)); }).join(' · '); }
  function personasServ(s) { return comenEn(s).reduce(function (t, id) { return t + (Number((evento(id) || {}).personas) || 0); }, 0); }
  /** 0.9.9: comensales de una comida o cena: adultos y niños que da gestión para ese servicio; si no los da, las personas del evento. */
  function paxServ(s) {
    var ad = 0, ni = 0;
    comenEn(s).forEach(function (id) {
      var e = evento(id) || {}, g = (e.servicios || []).filter(function (x) { return x.fecha === s.fecha && x.servicio === s.turno; })[0];
      if (g && (Number(g.adultos) || Number(g.ninos58) || Number(g.ninos04))) { ad += Number(g.adultos) || 0; ni += (Number(g.ninos58) || 0) + (Number(g.ninos04) || 0); } else ad += Number(e.personas) || 0;
    });
    return { n: ad + ni, ninos: ni };
  }
  function paxTxt(s) { var x = paxServ(s); return num(x.n) + ' pax' + (x.ninos ? ' (' + plural(x.ninos, 'niño', 'niños') + ')' : ''); }
  function paxHtml(s) { return ' <span class="pax">' + esc(paxTxt(s)) + '</span>'; }
  /** Si a esa comida no van todas las reservas unidas, cuál va. */
  function soloDe(s) { return hayUnion(s.evento) && comenEn(s).length < unidosDe(s.evento).length ? nombreServ(s) : ''; }
  function comensalesServ(s) { var l = comenEn(s); return comensalesDe(principalDe(s.evento)).filter(function (c) { return l.indexOf(c.evento) >= 0; }); }
  function sufijoU(eid) { var d = uniones().de[eid]; return d ? '·' + d.n : ''; }
  // Copia del menú común en las demás reservas
  var ponerBase = Datos.poner, copiandoU = false;
  Datos.poner = function (col, reg) {
    var x = ponerBase.apply(Datos, arguments);
    if (col === 'servicios' && x && !x.borrado && !copiandoU && uniones().con[x.evento]) copiarAUnidas(x);
    return x;
  };
  function copiarAUnidas(s) {
    copiandoU = true;
    try {
      (uniones().con[s.evento] || []).forEach(function (f) {
        if (eventoBloqueado(evento(f.id))) return;
        var o = serviciosPropios(f.id).filter(function (x) { return mismaFranja(x, s); })[0]; if (!o) return;
        var fin = new RegExp('·' + f.n + '$');
        var esp = (s.especiales || []).filter(function (x) { return fin.test(x.comensal); }).map(function (x) { return { comensal: x.comensal.replace(fin, ''), platos: (x.platos || []).slice() }; });
        if (JSON.stringify([o.platos, o.modalidad || '', o.especiales || []]) === JSON.stringify([s.platos, s.modalidad || '', esp])) return;
        o.platos = copiaJ(s.platos); o.modalidad = s.modalidad || ''; o.especiales = esp; o.revisarEsp = false;
        ponerBase.call(Datos, 'servicios', o);
      });
    } finally { copiandoU = false; }
  }
  /** Pone al día los menús comunes (después de sincronizar con el gestor): una comida nueva recibe el menú que ya tenga la otra reserva. */
  function alinearUniones() {
    var u = uniones();
    Object.keys(u.con).forEach(function (p) {
      if (eventoBloqueado(evento(p))) return;
      serviciosPropios(p).forEach(function (s) {
        if (servicioVacio(s)) u.con[p].some(function (f) {
          var o = serviciosPropios(f.id).filter(function (x) { return mismaFranja(x, s); })[0];
          if (!o || servicioVacio(o)) return false;
          s.platos = copiaJ(o.platos); s.modalidad = s.modalidad || o.modalidad || ''; Datos.poner('servicios', s); return true;
        });
        copiarAUnidas(s);
      });
    });
    // raciones especiales de una reserva que ya no come con esta
    Datos.lista('servicios').forEach(function (s) {
      if (s.foto || s.fecha < hoyT() || !(s.especiales || []).some(function (x) { return /·\d+$/.test(x.comensal); })) return;
      var suf = comenEn(s).map(sufijoU).filter(Boolean);
      var q = s.especiales.filter(function (x) { var m = /·\d+$/.exec(x.comensal); return !m || suf.indexOf(m[0]) >= 0; });
      if (q.length !== s.especiales.length) { s.especiales = q; Datos.poner('servicios', s); }
    });
  }
  function puedeUnirse(e) { return eventoConMenu(e) && !eventoBloqueado(e) && !eventoPasado(e); }
  /** Reservas con las que puede comer junta: coinciden en alguna comida o cena y no están ya unidas a otra. */
  function candidatasUnion(e) {
    if (!puedeUnirse(e) || esSeguidor(e.id)) return [];
    var mias = serviciosPropios(e.id);
    return Datos.lista('eventos').filter(function (o) {
      if (o.id === e.id || !puedeUnirse(o) || esSeguidor(o.id) || (hayUnion(o.id) && hayUnion(e.id))) return false;
      if (unidosDe(e.id).indexOf(o.id) >= 0) return false;
      return serviciosPropios(o.id).some(function (x) { return mias.some(function (y) { return mismaFranja(x, y); }); });
    }).map(function (o) { return { e: o, n: serviciosPropios(o.id).filter(function (x) { return mias.some(function (y) { return mismaFranja(x, y); }); }).length }; });
  }
  /** Quién lleva el menú: la que ya va con otras; si no, la que tiene más comidas con menú. */
  function ordenUnion(a, b) {
    if (hayUnion(a.id)) return [a, b]; if (hayUnion(b.id)) return [b, a];
    var m = function (e) { return serviciosPropios(e.id).filter(function (s) { return !servicioVacio(s); }).length; };
    return m(b) > m(a) ? [b, a] : [a, b];
  }
  function unirEventos(pid, fid) {
    var aj = Datos.ajuste('meta.union.' + pid) || {}, con = (aj.con || []).concat([fid]), suyos = serviciosPropios(fid);
    Datos.ponerAjuste('meta.union.' + pid, { con: con, por: yoTurnos().nombre, fecha: hoyT() });
    var suf = sufijoU(fid), mios = serviciosPropios(pid);
    suyos.forEach(function (o) {
      var s = mios.filter(function (x) { return mismaFranja(x, o); })[0];
      var esp = (o.especiales || []).map(function (x) { return { comensal: x.comensal + suf, platos: (x.platos || []).slice() }; });
      if (!s) { if (esp.length) { o.especiales = esp; Datos.poner('servicios', o); } return; }
      if (servicioVacio(s) && !servicioVacio(o)) { s.platos = copiaJ(o.platos); s.modalidad = s.modalidad || o.modalidad || ''; }
      s.especiales = (s.especiales || []).concat(esp); if (esp.length) s.revisarEsp = true;
      Datos.poner('servicios', s);
    });
    recomendarCopia();
  }
  function separarEvento(fid) {
    var d = uniones().de[fid]; if (!d) return;
    var fin = new RegExp('·' + d.n + '$'), aj = Datos.ajuste('meta.union.' + d.id) || {};
    var mios = serviciosPropios(d.id), suyos = serviciosPropios(fid);
    mios.forEach(function (s) { copiarAUnidas(s); });
    // el número de las demás no cambia: su sitio se queda vacío
    var con = (aj.con || []).map(function (x) { return x === fid ? '' : x; }); while (con.length && !con[con.length - 1]) con.pop();
    Datos.ponerAjuste('meta.union.' + d.id, { con: con, por: yoTurnos().nombre, fecha: hoyT() });
    mios.forEach(function (s) { var q = (s.especiales || []).filter(function (x) { return !fin.test(x.comensal); }); if (q.length !== (s.especiales || []).length) { s.especiales = q; Datos.poner('servicios', s); } });
    suyos.forEach(function (o) {
      if (mios.some(function (x) { return mismaFranja(x, o); })) return;
      var q = (o.especiales || []).map(function (x) { return { comensal: x.comensal.replace(fin, ''), platos: x.platos }; });
      if (JSON.stringify(q) !== JSON.stringify(o.especiales || [])) { o.especiales = q; Datos.poner('servicios', o); }
    });
    recomendarCopia();
  }
  function cajaUnion(e) {
    var puede = puedoProveedores() && !eventoBloqueado(e), h = '', b = function (id) { return puede ? ' <button class="btn mini borde" onclick="A.separarEv(\'' + jsq(id) + '\')">Separar</button>' : ''; };
    if (esSeguidor(e.id)) {
      var p = evento(principalDe(e.id));
      return '<div class="tarjeta fina caja-union"><b>Come junto con ' + esc(unidosDe(e.id).filter(function (x) { return x !== e.id; }).map(function (x) { return nombreSolo(evento(x)); }).join(' · ')) + '</b>' +
        '<p class="sub peq">El menú, la compra, el cartel y la hoja de cocina son comunes.</p><div class="fila-btns"><button class="btn mini" onclick="A.ir(\'/evento/' + jsq(p.id) + '\')">Ver el menú común</button>' + b(e.id) + '</div></div>';
    }
    if (hayUnion(e.id)) h += '<b>Comen juntos</b>' + unidosDe(e.id).map(function (id) {
      var x = evento(id); return '<div class="fila"><span class="izq">' + esc(nombreSolo(x)) + ' <span class="sub peq">' + rango(x) + ' · ' + x.personas + ' personas</span></span>' + (id === e.id ? '' : '<button class="btn mini borde" onclick="A.ir(\'/evento/' + jsq(id) + '\')">Ver reserva</button>' + b(id)) + '</div>';
    }).join('') + '<p class="sub peq">Un menú, una compra, un cartel y una hoja de cocina para todos. Las raciones salen del gestor, sumadas.</p>';
    var c = puede ? candidatasUnion(e) : [];
    if (c.length) h += '<button class="enlace" onclick="A.unirEv(\'' + jsq(e.id) + '\')">+ Comen juntos con…</button>';
    return h ? '<div class="tarjeta fina caja-union">' + h + '</div>' : '';
  }
  var accionesUnion = {
    unirEv: function (eid) {
      if (!puedoProveedores()) { toast('Lo deciden la supervisora o administración.'); return; }
      var e = evento(eid), c = candidatasUnion(e); if (!c.length) { toast('No hay otra reserva con comidas a la misma hora.'); return; }
      modal('Comen juntos con…', '<p class="sub">Reservas que coinciden en alguna comida o cena con <b>' + esc(nombreEv(e)) + '</b>. El gestor no cambia.</p><div class="lista-personas">' + c.map(function (x, n) {
        return '<label class="opcion"><input type="radio" name="unE" value="' + esc(x.e.id) + '"' + (c.length === 1 && !n ? ' checked' : '') + '> ' + esc(nombreEv(x.e)) + ' <span class="sub">· ' + rango(x.e) + ' · ' + x.e.personas + ' personas · ' + plural(x.n, 'comida o cena a la vez', 'comidas o cenas a la vez') + '</span></label>';
      }).join('') + '</div><div id="unInfo"></div><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="unOk">Comen juntos</button></div>');
      var sel = function () { var y = $('input[name=unE]:checked'); return y ? ordenUnion(e, evento(y.value)) : null; };
      var pinta = function () {
        var o = sel(); if (!o) return;
        var conM = serviciosPropios(o[1].id).filter(function (s) { return !servicioVacio(s) && serviciosPropios(o[0].id).some(function (y) { return mismaFranja(y, s) && !servicioVacio(y) && JSON.stringify(y.platos) !== JSON.stringify(s.platos); }); }).length;
        var comp = Datos.lista('compras').some(function (y) { return y.evento === o[1].id && y.despensa; }) || Datos.lista('pedidos').some(function (y) { return y.evento === o[1].id && y.estado; });
        $('#unInfo').innerHTML = '<p class="sub">Se queda el menú de <b>' + esc(nombreSolo(o[0])) + '</b>.</p>' +
          (conM ? '<div class="avisos">⚠︎ ' + esc(nombreSolo(o[1])) + ' tiene otro menú en ' + plural(conM, 'comida o cena', 'comidas o cenas') + ': se sustituye por el común.</div>' : '') +
          (comp ? '<div class="avisos">⚠︎ La compra o los pedidos ya hechos de ' + esc(nombreSolo(o[1])) + ' dejan de contar: revisa la compra común.</div>' : '');
      };
      $$('input[name=unE]').forEach(function (y) { y.onchange = pinta; }); pinta();
      $('#unOk').onclick = function () { var o = sel(); if (!o) { toast('Elige una reserva.'); return; } unirEventos(o[0].id, o[1].id); cerrar(); toast('Comen juntos'); ir('/evento/' + o[0].id); };
    },
    separarEv: function (fid) {
      if (!puedoProveedores()) { toast('Lo deciden la supervisora o administración.'); return; }
      var d = uniones().de[fid]; if (!d) return;
      confirmar('«' + nombreSolo(evento(fid)) + '» deja de comer con los demás. Cada reserva se queda con el menú que hay ahora; la compra se calcula por separado y hay que revisarla.', 'Separar', function () { separarEvento(fid); toast('Separadas'); render(); });
    }
  };
  function nombreEv(e) {
    if (!e) return '';
    if (e.id && !esSeguidor(e.id) && hayUnion(e.id)) return unidosDe(e.id).map(function (id) { return nombreSolo(evento(id)); }).join(' · ');
    return nombreSolo(e);
  }
  function nombreSolo(e) {
    if (!e) return '';
    var a = e.id ? Datos.ajuste('evento.alias.' + e.id) : '';
    return (typeof a === 'string' && a.trim()) ? a.trim() : (nombreEvAuto(e.grupo) || e.grupo || '');
  }
  function servicio(id) { return Datos.uno('servicios', id); }
  /** Comidas y cenas de un evento. 0.9.0: si comen juntos, las de todas las reservas, en la principal, sin repetir. */
  function serviciosDe(eid) {
    if (esSeguidor(eid)) return [];
    var l = serviciosPropios(eid); if (!hayUnion(eid)) return l;
    unidosDe(eid).slice(1).forEach(function (f) { serviciosPropios(f).forEach(function (s) { if (!l.some(function (x) { return mismaFranja(x, s); })) l.push(s); }); });
    return l.sort(ordenServ);
  }
  function serviciosPropios(eid) {
    var g = memo('servPorEv', function () {
      var m = {}; Datos.lista('servicios').forEach(function (s) { (m[s.evento] = m[s.evento] || []).push(s); });
      Object.keys(m).forEach(function (k) { m[k].sort(ordenServ); }); return m;
    });
    return copiaJ(g[eid] || []);
  }
  /** 0.9.0: si comen juntos, los de todas las reservas; los de las demás llevan su número (A·2) y el nombre del grupo. */
  function comensalesDe(eid) {
    if (esSeguidor(eid) || !hayUnion(eid)) return comensalesPropios(eid);
    return [].concat.apply([], unidosDe(eid).map(function (id) {
      return comensalesPropios(id).map(function (c) { c = copiaJ(c); c.cod += sufijoU(id); c.evN = nombreSolo(evento(id)); return c; });
    }));
  }
  function comensalesPropios(eid) {
    return Datos.lista('comensales').filter(function (c) { return c.evento === eid; }).sort(function (a, b) { return a.cod < b.cod ? -1 : 1; });
  }
  function ordenServ(a, b) { return a.fecha === b.fecha ? (a.turno === 'comida' ? -1 : 1) : (a.fecha < b.fecha ? -1 : 1); }
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }

  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var DIAS_C = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  var MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  function fechaD(t) { var p = t.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function fechaT(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function hoyT() { return fechaT(new Date()); }
  function sumaDias(t, n) { var d = fechaD(t); d.setDate(d.getDate() + n); return fechaT(d); }
  function difDias(a, b) { return Math.round((fechaD(b) - fechaD(a)) / 86400000); }
  function fechaLarga(t) { var d = fechaD(t); return DIAS[d.getDay()] + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()]; }
  function fechaCorta(t) { var d = fechaD(t); return DIAS_C[d.getDay()] + ' ' + d.getDate() + ' ' + MESES_C[d.getMonth()]; }
  function legible(t) { var p = String(t || '').split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : t; }
  function nombreMes(d) { return cap(MESES[d.getMonth()]) + ' ' + d.getFullYear(); }
  function momento(iso) {
    if (!iso) return '—';
    var d = new Date(iso);
    if (isNaN(d)) return iso;
    return d.getDate() + ' ' + MESES_C[d.getMonth()] + ' ' + d.getFullYear() + ', ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }
  function rango(e) {
    var a = fechaD(e.entrada), b = fechaD(e.salida);
    if (e.entrada === e.salida) return a.getDate() + ' ' + MESES_C[a.getMonth()];
    return a.getDate() + (a.getMonth() !== b.getMonth() ? ' ' + MESES_C[a.getMonth()] : '') + ' → ' + b.getDate() + ' ' + MESES_C[b.getMonth()];
  }
  function cap(t) { return t ? t.charAt(0).toUpperCase() + t.slice(1) : ''; }
  function turnoN(t) { return t === 'comida' ? 'Comida' : t === 'cena' ? 'Cena' : 'Desayuno'; }
  function num(n, dec) { return Number(n || 0).toLocaleString('es-ES', { maximumFractionDigits: dec == null ? 2 : dec }); }
  function plural(n, uno, varios) { return n + ' ' + (n === 1 ? uno : varios); }

  /** Cantidad legible: g → kg, ml → l, ud. → redondeo hacia arriba. */
  function cantidad(n, unidad) {
    if (unidad === 'g') return n >= 1000 ? num(n / 1000, 1) + ' kg' : num(Math.round(n), 0) + ' g';
    if (unidad === 'ml') return n >= 1000 ? num(n / 1000, 1) + ' l' : num(Math.round(n), 0) + ' ml';
    return num(Math.ceil(n - 1e-9), 0) + ' ud.';
  }
  function cantPorPersona(n, unidad) { return num(n, 2) + ' ' + unidad; }
  function euros(n) { return Number(n || 0).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'; }
  /** Coste estimado de una línea de compra (presentaciones × precio), o null si falta el precio. */
  function costeLinea(total, i) { return i && i.precio > 0 && i.cantPres > 0 ? i.precio * total / i.cantPres : null; }   // 0.6.2: según lo necesario, sin redondear a presentaciones
  /** 0.6.2: la compra no redondea a presentaciones; avisa cuando la necesidad encaja mal con la presentación.
   *  Falta: con una presentación menos faltaría poco (menos del 25 % de una). Exceso: se necesita menos de media presentación. */
  function ajustePres(total, i) {
    if (!i || !(i.cantPres > 0) || !i.presentacion || !(total > 0)) return null;
    var n = Math.ceil(total / i.cantPres - 1e-9), resto = total - (n - 1) * i.cantPres, sobra = n * i.cantPres - total;
    if (n >= 2 && resto / i.cantPres < 0.25) return { tipo: 'falta', n: n, falta: resto, sobra: sobra };
    if (n === 1 && total / i.cantPres < 0.5) return { tipo: 'exceso', n: 1, sobra: sobra };
    return null;
  }
  function avisoPocoHtml(total, i) {
    var p = ajustePres(total, i); if (!p) return '';
    var u = function (x) { return esc(cantidad(x, i.unidad)); }, pr = esc(i.presentacion);
    if (p.tipo === 'falta') return '<div class="por-poco no-imprimir">⚠︎ Falta por poco: con ' + (p.n - 1) + ' × ' + pr + ' faltan ' + u(p.falta) + '; con ' + p.n + ' sobran ' + u(p.sobra) + '</div>';
    return '<div class="por-poco no-imprimir">⚠︎ Exceso: la presentación es ' + pr + ' y se necesita mucho menos (sobrarían ' + u(p.sobra) + ')</div>';
  }
  // ---------- Proveedores (0.6.1) ----------
  var CANALES = ['WhatsApp', 'Correo', 'Teléfono', 'En tienda', 'Web'];
  var DIAS_PEDIDO = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo', 'Cualquier día'];
  function proveedoresLista() { return Datos.lista('proveedores').slice().sort(function (a, b) { return (a.nombre || '').localeCompare(b.nombre || '', 'es'); }); }
  function proveedorDe(i) { return i && i.proveedor ? Datos.uno('proveedores', i.proveedor) : null; }
  function provPorNombre(txt) {
    var t = norm(txt || ''); if (!t) return '';
    var l = proveedoresLista(), x = l.filter(function (p) { return norm(p.nombre) === t; })[0] ||
      l.filter(function (p) { var n = norm(p.nombre); return n.indexOf(t) >= 0 || t.indexOf(n) >= 0; })[0];
    return x ? x.id : '';
  }
  function puedoProveedores() { var p = Datos.persona(); return esAdmin() || !!(p && p.papel === 'supervisora'); }

  // ---------- Alérgenos ----------
  function ordenAl(lista) {
    var oficiales = window.ALERGENOS.map(function (a) { return a.id; });
    return (lista || []).slice().sort(function (a, b) {
      var ia = oficiales.indexOf(a), ib = oficiales.indexOf(b);
      if (ia < 0) ia = 100; if (ib < 0) ib = 100;
      return ia === ib ? (a < b ? -1 : 1) : ia - ib;
    });
  }
  function trazasPlato(p) {
    var set = {}, al = alergenosPlato(p);
    (p.ingredientes || []).forEach(function (x) { var i = ingrediente(x.ing); if (i) (i.trazas || []).forEach(function (a) { if (al.indexOf(a) < 0) set[a] = 1; }); });
    return ordenAl(Object.keys(set));
  }
  function alergenosPlato(p) {
    var set = {};
    (p.ingredientes || []).forEach(function (x) {
      var i = ingrediente(x.ing);
      if (i) (i.alergenos || []).forEach(function (a) { set[a] = 1; });
    });
    return ordenAl(Object.keys(set));
  }
  /** 0.9.2: ¿puede faltar algún alérgeno? Ingrediente por confirmar, o elaborado sin ningún alérgeno marcado y sin etiqueta mirada. */
  function ingSinConfirmar(i) { return !i || !noAlimento(i) && !!(i.revisar || !(i.alergenos || []).length && !i.revEtiqueta && alergenosTipicos(i.nombre).length); }
  function dudaAlPlato(p) { var l = p.ingredientes || []; return !l.length || l.some(function (x) { return ingSinConfirmar(ingrediente(x.ing)); }); }
  function iconosDe(lista, tam) {
    if (!lista || !lista.length) return '<span class="sin-al" title="Sin alérgenos">✓</span>';
    return '<span class="iconos">' + lista.map(function (a) { return AL.icono(a, tam); }).join('') + '</span>';
  }
  /** 0.9.3: sin alérgenos marcados pero con algo sin confirmar, «?» en lugar de «✓». */
  function iconosDuda(lista, duda, tam) { return duda && !(lista || []).length ? '<span class="al-q" title="Alérgenos sin confirmar">?</span>' : iconosDe(lista, tam); }
  function iconosPlato(p, tam) { var l = alergenosPlato(p); return iconosDuda(l, !l.length && dudaAlPlato(p), tam); }
  /** Nombres de los ingredientes de un plato que están sin confirmar. */
  function dudasDePlato(p) { return ((p || {}).ingredientes || []).map(function (x) { return ingrediente(x.ing); }).filter(function (i) { return i && ingSinConfirmar(i); }).map(function (i) { return i.nombre; }); }
  function nombresAl(lista) { return (lista || []).map(function (a) { return AL.info(a).nombre.toLowerCase(); }).join(', '); }
  function textoAlComensal(c) {
    var base = nombresAl(c.alergias || []);
    var otras = (c.otras || '').trim();
    if (base && otras) return base + ' (' + otras + ')';
    return base || otras || 'sin indicar';
  }
  function todosAlergenos() {
    var m = Datos.meta();
    return window.ALERGENOS.map(function (a) { return a.id; }).concat(m.propios || []);
  }

  // =====================================================================
  // EVENTOS (vienen de la app de gestión: solo lectura)
  // =====================================================================
  function margenBloqueoDias() {
    var v = Number(Datos.ajuste('eventos.margenBloqueo'));
    return isNaN(v) ? 2 : v;
  }
  function margenCompraGeneral() {
    var v = Number(Datos.ajuste('compra.margen'));
    return isNaN(v) ? 10 : v;
  }
  function eventoBloqueado(e) { return !!e && sumaDias(e.salida, margenBloqueoDias()) < hoyT(); }
  function eventoPasado(e) { return e.salida < hoyT(); }
  function eventoCancelado(e) { return e.estado === 'Cancelada'; }
  function eventoConMenu(e) { return e.tipo !== 'Bloqueo' && !eventoCancelado(e); }
  function tipoEv(e) { return (e && e.tipo) || 'Alojamiento'; }
  function hE(e) { return e.horaConfirmada === false ? 'hora por confirmar' : (e.horaEntrada || ''); }
  function hS(e) { return e.horaConfirmada === false ? 'hora por confirmar' : (e.horaSalida || ''); }
  function ordenarCal(a) {
    return a.slice().sort(function (x, y) {
      return (x.entrada + (x.horaEntrada || '')).localeCompare(y.entrada + (y.horaEntrada || ''));
    });
  }
  function clasesCal(e) {
    var c = [];
    if (e.estado === 'Cancelada') c = c.concat(['cancelada']);
    else if (tipoEv(e) === 'Bloqueo') c = c.concat(['bloqueo']);
    else if (e.estado === 'Provisional') c = c.concat(['provisional']);
    else if (tipoEv(e) === 'Día / sala') c = c.concat(['dia-sala']);
    else c = c.concat(['confirmada']);
    if (eventoPasado(e)) c = c.concat(['pasada']);
    return c.join(' ');
  }

  function resumenServiciosGestor(lista) {
    if (!Array.isArray(lista)) return '';
    return lista.map(function (s) {
      return s.fecha + ':' + s.servicio + ':' + (Number(s.adultos) || 0) + '/' + (Number(s.ninos58) || 0) + '/' + (Number(s.ninos04) || 0);
    }).join('|');
  }

  function cambiosEvento(e) {
    if (!e.visto) return [];
    var v = e.visto || {}, c = [];
    if (v.entrada !== e.entrada || v.salida !== e.salida) c = c.concat(['fechas ' + (v.entrada ? rango({ entrada: v.entrada, salida: v.salida }) : '¿?') + ' → ' + rango(e)]);
    var heV = v.horaEntrada || '', hsV = v.horaSalida || '';
    var heA = e.horaEntrada || '', hsA = e.horaSalida || '';
    if (heV !== heA || hsV !== hsA) {
      c = c.concat(['horario ' + (heV || '—') + '→' + (hsV || '—') + ' a ' + (heA || '—') + '→' + (hsA || '—')]);
    }
    if (v.personas !== e.personas) c = c.concat(['personas ' + v.personas + ' → ' + e.personas]);
    if (v.estado !== e.estado) c = c.concat(['estado ' + (v.estado || '¿?') + ' → ' + e.estado]);
    if (Array.isArray(e.servicios) && Array.isArray(v.servicios) && resumenServiciosGestor(v.servicios) !== resumenServiciosGestor(e.servicios)) {
      c = c.concat(['raciones por servicio']);
    }
    var hcActual = e.horaConfirmada !== false;
    var hcVisto = v.horaConfirmada !== false;
    if (hcVisto !== hcActual) {
      c = c.concat([hcActual ? 'hora confirmada' : 'hora por confirmar']);
    }
    return c;
  }

  /** Comensales A, B, C… creados desde e.alergias del gestor (origen: 'gestor'). Los de 'mano' se respetan. */
  function sincronizarComensales(e) {
    if (!Array.isArray(e.alergias)) return false;
    var todos = Datos.listaTodo('comensales').filter(function (c) { return c.evento === e.id; });
    var deseados = e.alergias.map(function (item, idx) {
      return {
        cod: String.fromCharCode(65 + idx),
        alergias: ordenAl((item && item.alergenos) || []),
        otras: String((item && item.otras) || '').trim()
      };
    });
    var cambia = false;
    deseados.forEach(function (d) {
      var id = idComensal(e.id, d.cod);
      var ex = porId(todos, id);
      if (ex && ex.origen === 'mano' && !ex.borrado) return;
      if (!ex || ex.borrado || ex.origen !== 'gestor' ||
          JSON.stringify(ex.alergias || []) !== JSON.stringify(d.alergias) ||
          (ex.otras || '') !== d.otras) {
        Datos.poner('comensales', {
          id: id, evento: e.id, cod: d.cod,
          alergias: d.alergias, otras: d.otras, origen: 'gestor'
        });
        cambia = true;
      }
    });
    todos.forEach(function (c) {
      if (c.origen === 'gestor' && !c.borrado && !deseados.some(function (d) { return idComensal(e.id, d.cod) === c.id; })) {
        Datos.borrar('comensales', c.id);
        cambia = true;
      }
    });
    return cambia;
  }

  /** Crea las comidas y cenas desde e.servicios si existen (ignorando desayunos en A1), o con la regla por fechas si no hay e.servicios. */
  // 0.5.12: EL GESTOR MANDA. Solo hay comida o cena si el gestor la tiene apuntada con alguna persona.
  // Lo que el gestor ya no pide se quita (borrado recuperable: si vuelve, reaparece con su menú).
  function personasGs(gs) { return (Number(gs.adultos) || 0) + (Number(gs.ninos58) || 0) + (Number(gs.ninos04) || 0); }
  function pideGestor(e) {
    if (!eventoConMenu(e)) return [];
    return (e.servicios || []).filter(function (gs) { return (gs.servicio === 'comida' || gs.servicio === 'cena') && personasGs(gs) > 0; });
  }
  /** 0.6.0: solo sincroniza con el gestor el aparato que tiene el turno (lo da el puente) y nunca una pinche. */
  function puedoSincronizar() { return !HOJA || (yoTurnos().papel !== 'pinche' && Datos.soySincro()); }
  // ----- 0.13.0 · Cambios del gestor sin perder nada -----
  // «meta.gestorFechas» guarda las fechas de cada evento según la última lectura buena: { id: { e: entrada, s: salida, g: grupo, w: desde cuándo no cuadra } }.
  var ESPERA_GESTOR = 10 * 60000;   // lo que falta o no cuadra se confirma en otra lectura, pasados 10 minutos
  function fechaOk(f) { return /^\d{4}-\d\d-\d\d$/.test(f || ''); }
  function esComida(s) { return s.turno === 'comida' || s.turno === 'cena'; }
  function fechasGestor() { var v = Datos.ajuste('meta.gestorFechas'); return v && typeof v === 'object' && !Array.isArray(v) ? copiaJ(v) : {}; }
  /** ¿La lectura del gestor es de fiar? null = sí. Si no, no se toca nada: { tipo: 'datos' (hay que arreglar el gestor) | 'masivo' (puede ser verdad: lo confirma administración), txt }. */
  function problemaGestor() {
    if (!HOJA) return null;
    return memo('problemaGestor', function () {
      var hoy = hoyT(), evs = Datos.lista('eventos'), por = {}, n = 0;
      Datos.lista('servicios').forEach(function (s) { if (esComida(s) && s.fecha >= hoy) { por[s.evento] = (por[s.evento] || 0) + 1; n++; } });
      if (!n) return null;
      var ids = Object.keys(por), faltan = ids.filter(function (id) { return !Datos.uno('eventos', id); });
      if (!evs.length) return { tipo: 'datos', txt: 'No llega ninguna reserva.' };
      var malas = evs.filter(function (e) { return !fechaOk(e.entrada) || !fechaOk(e.salida); }).length;
      if (malas >= 3 || malas * 2 > evs.length) return { tipo: 'datos', txt: 'No se leen las fechas de ' + plural(malas, 'reserva', 'reservas') + '.' };
      var filas = 0, sinFecha = 0, adultos = 0;
      evs.forEach(function (e) { (e.servicios || []).forEach(function (g) { filas++; adultos += Number(g.adultos) || 0; if (!fechaOk(g.fecha)) sinFecha++; }); });
      if (!filas) return { tipo: 'datos', txt: 'No llega ninguna comida ni cena.' };
      if (sinFecha * 2 > filas) return { tipo: 'datos', txt: 'No se leen las fechas de las comidas.' };
      if (!adultos) return { tipo: 'datos', txt: 'No llega el número de adultos de ninguna comida.' };
      if (faltan.length >= 3) return { tipo: 'masivo', txt: 'Han desaparecido ' + faltan.length + ' reservas que tenían comidas.' };
      var vacian = evs.filter(function (e) { return por[e.id] && eventoConMenu(e) && e.salida >= hoy && !pideGestor(e).length; });
      if (vacian.length >= 3) return { tipo: 'masivo', txt: vacian.length + ' eventos se quedan sin ninguna comida.' };
      return null;
    });
  }
  /** Las alergias del gestor desaparecen todas de golpe: no se quita a nadie hasta que se confirme. */
  function alergiasPerdidas() {
    if (!HOJA) return false;
    return memo('alergiasPerdidas', function () {
      var hoy = hoyT(), evs = Datos.lista('eventos'), n = 0;
      if (evs.some(function (e) { return (e.alergias || []).length; })) return false;
      Datos.lista('comensales').forEach(function (c) { var e = evento(c.evento); if (c.origen === 'gestor' && e && e.salida >= hoy) n++; });
      return n >= 2;
    });
  }
  function htmlProblemaGestor() {
    var p = problemaGestor(), al = alergiasPerdidas(); if (!p && !al) return '';
    return '<div class="barra-roja">⚠︎ <b>Lectura del gestor sin aplicar.</b> ' + (p ? esc(p.txt) + ' No se ha cambiado ninguna comida, menú ni turno.' : 'Han desaparecido todas las alergias. Se conservan las que había.') +
      (p && p.tipo === 'datos' ? '<br>Hay que revisar la hoja del gestor: puede que falte una pestaña o que se haya cambiado el nombre de una columna.'
        : esAdmin() ? '<button onclick="A.gestorEsCorrecto()">Es correcto: aplicar el cambio</button>' : '<br>Si el cambio es correcto, lo aplica administración.') + '</div>';
  }
  /** 0.15.0: lo que hizo el puente esta noche (copia, archivo y revisión). En rojo si falla o si hace más de 36 horas. Solo administración. */
  function htmlNoche() {
    var v = esAdmin() && HOJA ? Datos.ajuste('meta.puente.noche') : null; if (!v || !v.en) return '';
    var h = (Date.now() - new Date(v.en).getTime()) / 36e5, mal = [], rev = v.revision || {}, n = rev.ok && rev.dato ? rev.dato.n : 0;
    if (h > 36) mal.push('No hay copia desde el ' + momento(v.en));
    if (!v.copia || !v.copia.ok) mal.push('La copia de la hoja ha fallado' + (v.copia && v.copia.error ? ': ' + v.copia.error : ''));
    if (v.archivo && !v.archivo.ok) mal.push('El archivo de lo antiguo ha fallado');
    if (v.revision && !v.revision.ok) mal.push('La revisión ha fallado');
    if (mal.length) return '<div class="barra-roja">⚠︎ <b>Copia de seguridad de la hoja.</b> ' + esc(mal.join('. ')) + '.</div>';
    return '<details class="tarjeta fina noche"><summary><b>' + (n ? plural(n, 'dato por revisar', 'datos por revisar') : '✓ Copia y revisión de anoche, bien') + '</b> <span class="sub peq">' + esc(momento(v.en)) + '</span></summary>' +
      '<p class="sub">Copia guardada en Drive (se conservan ' + esc(String(v.copia.dato || 30)) + '). ' + (v.gestor ? 'Última lectura del gestor: ' + esc(momento(v.gestor)) + '.' : '') + '</p>' +
      (n ? '<ul class="sub">' + rev.dato.lista.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + (n > rev.dato.lista.length ? '<li>y ' + (n - rev.dato.lista.length) + ' más</li>' : '') + '</ul>' : '') + '</details>';
  }
  /** Busca la comida o cena de un evento por día y turno: su código ya no dice la fecha si la reserva se movió. */
  function servicioEn(eid, fecha, turno) { return serviciosPropios(eid).filter(function (s) { return s.fecha === fecha && s.turno === turno; })[0] || null; }
  /** 0.13.0: la reserva cambia de fecha → sus comidas se mueven con ella, con su menú, raciones especiales y turnos (el código de la comida no cambia y los turnos la siguen). */
  function moverComidas(e, base, pide, lineas) {
    var hay = serviciosPropios(e.id).filter(esComida), esta = function (f, t) { return hay.some(function (s) { return s.fecha === f && s.turno === t; }); };
    var pideEn = function (f, t) { return pide.some(function (g) { return g.fecha === f && g.servicio === t; }); };
    var faltan = pide.filter(function (g) { return !esta(g.fecha, g.servicio); }), sobran = hay.filter(function (s) { return !pideEn(s.fecha, s.turno); });
    if (!faltan.length || !sobran.length) return 0;
    var d = 0, dE = base ? difDias(base.e, e.entrada) : 0, dS = base ? difDias(base.s, e.salida) : 0;
    if (dE && dE === dS) d = dE;                                                             // toda la estancia se corre los mismos días
    else if (!hay.some(function (s) { return pideEn(s.fecha, s.turno); })) d = dE || difDias(sobran[0].fecha, faltan.map(function (g) { return g.fecha; }).sort()[0]);   // no coincide ninguna
    if (!d) return 0;                                                                        // solo se alarga o se acorta: lo que coincide se queda en su día
    var mueve = hay.filter(function (s) { return s.fecha >= hoyT() || s.fecha < e.entrada; }), ocupa = {}, plan = [];
    hay.forEach(function (s) { if (mueve.indexOf(s) < 0) ocupa[s.fecha + s.turno] = 1; });
    mueve = mueve.filter(function (s) {
      var f = sumaDias(s.fecha, d), k = f + s.turno; if (!pideEn(f, s.turno) || ocupa[k]) return true;
      ocupa[k] = 1; plan.push([s, f]); return false;
    });
    // lo que no cae en el mismo hueco (cambia también la duración) ocupa, por orden, el siguiente libre de su turno
    mueve.filter(function (s) { return !servicioVacio(s) || turnosDe(s.id).length; }).forEach(function (s) {
      var g = pide.filter(function (x) { return x.servicio === s.turno && !ocupa[x.fecha + x.servicio]; }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : 1; })[0];
      if (g) { ocupa[g.fecha + g.servicio] = 1; plan.push([s, g.fecha]); }
    });
    var en = ahora(), n = 0;
    plan.forEach(function (x) {
      var s = x[0]; if (s.fecha === x[1]) return;
      s.movida = { de: s.fecha, en: en }; s.fecha = x[1]; s.foto = null; Datos.poner('servicios', s); n++;
    });
    if (!n) return 0;
    // el cartel: fuera los textos a mano que llevaban la fecha antigua
    var k = Datos.uno('carteles', idCartel(e.id)), toca = false;
    if (k && k.textos) { Object.keys(k.textos).forEach(function (c) { if (/^dia:/.test(c) || (c === 'subtitulo' && /\d/.test(k.textos[c]))) { delete k.textos[c]; toca = true; } }); if (toca) Datos.poner('carteles', k); }
    lineas.push('Cambia de fecha' + (base && dE ? ': antes, del ' + fechaCorta(base.e) + ' al ' + fechaCorta(base.s) + '; ahora, del ' + fechaCorta(e.entrada) + ' al ' + fechaCorta(e.salida) : '') +
      '. ' + (n === 1 ? 'Se ha movido 1 comida o cena' : 'Se han movido ' + n + ' comidas y cenas') + ' con su menú y su cocinera');
    return n;
  }
  /** Dos veces la misma comida en un evento (la creó un móvil con una versión anterior): fuera la que está vacía y sin cocinera. */
  function quitarRepetidas(e) {
    var v = {};
    serviciosPropios(e.id).filter(esComida).forEach(function (s) { var k = s.fecha + s.turno; (v[k] = v[k] || []).push(s); });
    Object.keys(v).forEach(function (k) {
      if (v[k].length < 2) return;
      var lleno = function (s) { return !servicioVacio(s) || (s.especiales || []).length || Datos.lista('turnos').some(function (t) { return t.servicio === s.id; }); }, l = v[k], buenas = l.filter(lleno);
      l.filter(function (s) { return !lleno(s); }).slice(buenas.length ? 0 : 1).forEach(function (s) { Datos.borrar('servicios', s.id); });
    });
  }
  function sincronizarGestor(aceptado) {
    if (Datos.sincroPuente && Datos.sincroPuente()) return;          // 0.15.0: lo hace el puente (A2.11), aunque nadie tenga la app abierta
    if (!aceptado && !puedoSincronizar()) return;
    if (!aceptado && problemaGestor()) return;                       // 0.13.0: lectura dudosa, no se toca nada
    var hoy = hoyT(), foto = Datos.ajuste('meta.gestorFoto') || {}, fotoCambia = false, nuevos = [];
    if (typeof foto !== 'object' || Array.isArray(foto)) foto = {};
    var fec = fechasGestor(), fecAntes = JSON.stringify(fec), t = Date.now();
    var dS = function (fecha, turno) { return turnoN(turno).toLowerCase() + ' del ' + fechaCorta(fecha); };
    var quitar = function (s, lineas) {
      var pl = platosServicio(s).map(function (x) { return nombrePlato(x.id); });
      Datos.borrar('servicios', s.id);
      if (foto.hasOwnProperty(s.id)) { delete foto[s.id]; fotoCambia = true; }
      lineas.push('Quitada la ' + dS(s.fecha, s.turno) + (pl.length ? ' (tenía menú: ' + pl.join(', ') + ')' : ''));
    };
    var espera = function (id, f) {                                  // true = todavía no: puede estar a medio guardar en el gestor
      if (aceptado || !HOJA) return false;
      f.w = f.w || t; fec[id] = f; return t - f.w < ESPERA_GESTOR;
    };
    Datos.lista('eventos').forEach(function (e) {
      if (!fechaOk(e.entrada) || !fechaOk(e.salida)) return;
      if (e.salida < hoy || eventoBloqueado(e)) { delete fec[e.id]; return; }
      var base = fec[e.id] || (e.visto && fechaOk(e.visto.entrada) && fechaOk(e.visto.salida) ? { e: e.visto.entrada, s: e.visto.salida } : null);
      var pide = pideGestor(e).filter(function (g) { return fechaOk(g.fecha); }), vivos = serviciosPropios(e.id), lineas = [];
      if (base && !fec[e.id] && vivos.some(function (s) { return esComida(s) && (s.fecha < base.e || s.fecha > base.s); })) base = null;   // «visto» antiguo: no sirve de referencia
      if (eventoConMenu(e) && vivos.some(function (s) { return esComida(s) && s.fecha >= hoy; })) {
        var movida = base && (base.e !== e.entrada || base.s !== e.salida), filas = (e.servicios || []).length;
        var fuera = pide.some(function (g) { return g.fecha < e.entrada || g.fecha > e.salida; });
        if ((!filas || (fuera && !(base && base.ok))) && espera(e.id, { e: base ? base.e : e.entrada, s: base ? base.s : e.salida, g: e.grupo, w: (fec[e.id] || {}).w })) return;
        if (movida || !base || fec[e.id]) { if (moverComidas(e, base, pide, lineas)) vivos = serviciosPropios(e.id); }
        fec[e.id] = { e: e.entrada, s: e.salida, g: e.grupo }; if (fuera) fec[e.id].ok = 1;
      } else fec[e.id] = { e: e.entrada, s: e.salida, g: e.grupo };
      pide.forEach(function (gs) {
        var s = vivos.filter(function (x) { return x.fecha === gs.fecha && x.turno === gs.servicio; })[0];
        if (!s) {
          s = crearServicio(e.id, gs.fecha, gs.servicio);
          lineas.push('Añadida la ' + dS(gs.fecha, gs.servicio) + (servicioVacio(s) ? '' : ' (recupera su menú)'));
        }
        var rac = racionesPropias(s);
        if (foto[s.id] != null && foto[s.id] !== rac) lineas.push(cap(dS(gs.fecha, gs.servicio)) + ': ' + num(foto[s.id]) + ' → ' + num(rac) + ' raciones');
        if (foto[s.id] !== rac) { foto[s.id] = rac; fotoCambia = true; }
      });
      vivos.forEach(function (s) {
        if (!esComida(s)) return;
        if (s.fecha < hoy) return;                                   // lo ya servido no se toca
        if (pide.some(function (gs) { return gs.fecha === s.fecha && gs.servicio === s.turno; })) return;
        quitar(s, lineas);
      });
      quitarRepetidas(e);
      if (lineas.length) nuevos.push({ ev: e.id, grupo: e.grupo, lineas: lineas });
    });
    // 0.13.0: reservas que ya no están en el gestor (borradas): sus comidas pendientes se quitan, con aviso
    if (HOJA) {
      var sueltas = {};
      Datos.lista('servicios').forEach(function (s) { if (esComida(s) && s.fecha >= hoy && !Datos.uno('eventos', s.evento)) (sueltas[s.evento] = sueltas[s.evento] || []).push(s); });
      Object.keys(sueltas).forEach(function (id) {
        var f = fec[id] || {}; if (espera(id, f)) return;
        var lineas = ['La reserva ya no está en la app de gestión'];
        sueltas[id].forEach(function (s) { quitar(s, lineas); });
        nuevos.push({ ev: id, grupo: f.g || 'Reserva eliminada', lineas: lineas }); delete fec[id];
      });
      Object.keys(fec).forEach(function (id) { if (!Datos.uno('eventos', id) && !sueltas[id]) delete fec[id]; });
    }
    if (nuevos.length) {
      var log = Datos.ajuste('meta.avisosGestor');
      if (!Array.isArray(log)) log = [];
      log = log.concat([{ n: Date.now(), t: ahora(), por: yoTurnos().nombre, eventos: nuevos }]).slice(-30);
      Datos.ponerAjuste('meta.avisosGestor', log);
    }
    if (fotoCambia) Datos.ponerAjuste('meta.gestorFoto', foto);
    if (HOJA && JSON.stringify(fec) !== fecAntes) Datos.ponerAjuste('meta.gestorFechas', fec);
  }
  function avisosGestorPendientes() {
    var log = Datos.ajuste('meta.avisosGestor'), visto = Number(Datos.ajuste('meta.gestorVisto.' + yoTurnos().id)) || 0;
    return Array.isArray(log) ? log.filter(function (x) { return x.n > visto; }) : [];
  }
  function mostrarAvisosGestor() {
    if (HOJA && !Datos.haySesion()) return;
    if (!$('#modal').hidden) return;
    var l = avisosGestorPendientes(); if (!l.length) { mostrarAvisosTurnos(); return; }
    var porEv = {}, orden = [];
    l.forEach(function (x) { (x.eventos || []).forEach(function (ev) {
      if (!porEv[ev.ev]) { porEv[ev.ev] = { grupo: ev.grupo, lineas: [] }; orden.push(ev.ev); }
      porEv[ev.ev].lineas = porEv[ev.ev].lineas.concat(ev.lineas || []);
    }); });
    var m = $('#modal');
    m.innerHTML = '<div class="modal-caja avisos-gestor" role="alertdialog" aria-modal="true"><h2><span>Cambios del gestor</span></h2>' +
      '<p class="sub">Menús se ha puesto al día con lo que tiene apuntado la app de gestión:</p><div class="lista-cambios">' +
      orden.map(function (k) { var x = porEv[k]; return '<div class="cambio-ev"><b>' + esc(x.grupo) + '</b><ul>' + x.lineas.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul></div>'; }).join('') +
      '</div><p class="sub peq">La lista de la compra se recalcula sola: revisa los pedidos ya hechos.</p>' +
      '<button class="btn ancho" id="agOk">Enterados</button></div>';
    m.hidden = false;
    m.onclick = null;                                               // solo se cierra con «Enterados»
    $('#agOk').onclick = function () {
      var max = l.reduce(function (a, x) { return Math.max(a, x.n); }, 0);
      Datos.ponerAjuste('meta.gestorVisto.' + yoTurnos().id, max);
      cerrar(); render();
    };
  }

  // ===== Aviso al abrir: «Cambios en tus turnos» =====
  // Sale de los pasos que ya guarda cada turno. Lo visto va en el ajuste común «meta.turnosVisto.<persona>» (no cambia la hoja ni el puente).
  // Solo turnos de hoy en adelante, solo lo que ha hecho otra persona (o el gestor) y, por servicio, solo el último cambio.
  function avisosTurnos() {
    var yo = yoTurnos(), hoy = hoyT(), v = Datos.ajuste('meta.turnosVisto.' + yo.id), vistos = Array.isArray(v) ? v : [], items = [], claves = [];
    Datos.listaTodo('turnos').forEach(function (t) {
      if (t.persona !== yo.id || (t.papel || 'titular') !== 'titular') return;
      var s = Datos.unoTodo('servicios', t.servicio);
      if (!s || s.fecha < hoy) return;
      var kA = s.id + '|anulada', ultimo = null;
      (t.pasos || []).slice().sort(function (a, b) { return (a.en || '') < (b.en || '') ? -1 : 1; }).forEach(function (p) {
        if (p.por === yo.nombre) { if (p.tipo === 'apunta' || p.tipo === 'suelta' || p.tipo === 'asigna') ultimo = null; return; }   // lo de antes ya lo sabía
        if (['asigna', 'confirma', 'quita'].indexOf(p.tipo) < 0) return;
        var k = s.id + '|' + p.tipo + '|' + p.en;
        claves.push(k);
        if (vistos.indexOf(k) < 0) ultimo = p;
      });
      var otra = s.borrado && serviciosFranja(s)[0]; if (otra) s = otra;   // 0.9.0: quitan una reserva, pero a esa hora come otra
      if (!t.borrado && s.borrado) {
        claves.push(kA);
        if (vistos.indexOf(kA) < 0) items.push({ s: s, cl: 'quita', txt: 'Anulada: ya no está en la app de gestión. No tienes que venir a este servicio.' });
        return;
      }
      if (s.borrado || (t.borrado && turnosDe(s.id).some(function (x) { return x.persona === yo.id; }))) return;
      // 0.13.0: la reserva cambió de fecha y el turno va con ella
      if (!t.borrado && s.movida && s.movida.en > (t.apuntadoEn || '')) {
        var kM = s.id + '|mueve|' + s.movida.en; claves.push(kM);
        if (vistos.indexOf(kM) < 0) { items.push({ s: s, cl: 'asigna', txt: 'Cambia de día: era el ' + fechaCorta(s.movida.de) + ' y pasa al ' + fechaCorta(s.fecha) + '. Sigues con este turno.' }); return; }
      }
      if (ultimo) {
        var ahoraT = turnosDe(s.id).filter(function (x) { return x.persona !== yo.id; }).map(function (x) { return x.nombre; });
        var txt = ultimo.tipo === 'asigna' ? 'Te la ha asignado ' + ultimo.por + '. Queda confirmada.'
          : ultimo.tipo === 'confirma' ? 'Te la ha confirmado ' + ultimo.por + '.'
            : 'Ya no la tienes: te ha quitado ' + ultimo.por + '. ' + (ahoraT.length ? 'Ahora la tiene ' + ahoraT.join(' y ') + '.' : 'Ha quedado libre.');
        items.push({ s: s, cl: ultimo.tipo, txt: txt, motivo: ultimo.motivo, en: ultimo.en });
      } else if (!t.borrado && vistos.indexOf(kA) >= 0) items.push({ s: s, cl: 'asigna', txt: 'Vuelve a estar en la app de gestión: sigues con este turno.' });
    });
    items.sort(function (a, b) { return a.s.fecha + (a.s.turno === 'cena' ? 2 : 1) < b.s.fecha + (b.s.turno === 'cena' ? 2 : 1) ? -1 : 1; });
    return { items: items, claves: claves };
  }
  function mostrarAvisosTurnos() {
    if (!HOJA || !Datos.haySesion() || !$('#modal').hidden) return;
    var a = avisosTurnos(); if (!a.items.length) return;
    var m = $('#modal');
    m.innerHTML = '<div class="modal-caja avisos-gestor avisos-turnos" role="alertdialog" aria-modal="true"><h2><span>Cambios en tus turnos</span></h2><div class="lista-cambios">' +
      a.items.map(function (x) {
        var e = evento(x.s.evento);
        return '<div class="cambio-ev ' + x.cl + '"><b>' + esc(turnoN(x.s.turno) + ' del ' + fechaCorta(x.s.fecha) + (e ? ' · ' + nombreFranja(x.s) : '')) + '</b><p>' + esc(x.txt) + '</p>' +
          (x.motivo ? '<p>«' + esc(x.motivo) + '»</p>' : '') + (x.en ? '<p class="sub peq">' + esc(momento(x.en)) + '</p>' : '') + '</div>';
      }).join('') + '</div><button class="btn ancho" id="atOk">Enterada</button></div>';
    m.hidden = false;
    m.onclick = null;                                               // solo se cierra con «Enterada»
    $('#atOk').onclick = function () { Datos.ponerAjuste('meta.turnosVisto.' + yoTurnos().id, a.claves); cerrar(); render(); };
  }

  function crearServicio(eid, fecha, turno) {
    var id = idServicio(eid, fecha, turno), l = Datos.listaTodo('servicios').filter(function (s) { return s.evento === eid; });
    // 0.13.0: la que ya hubo ese día (mejor la que tenga menú); si su código lo lleva una comida que se movió, código nuevo
    var ex = l.filter(function (s) { return s.fecha === fecha && s.turno === turno; }).sort(function (a, b) { return (servicioVacio(a) ? 1 : 0) - (servicioVacio(b) ? 1 : 0); })[0];
    if (!ex) for (var n = 2, b = id; l.some(function (s) { return s.id === id; }); n++) id = b + '-' + n;
    if (ex) {
      ex.borrado = false;
      return Datos.poner('servicios', ex);
    }
    return Datos.poner('servicios', {
      id: id, evento: eid, fecha: fecha, turno: turno, modalidad: '',
      platos: { primero: [], segundo: [], postre: [] },
      especiales: [], revisarEsp: false, foto: null
    });
  }

  /** Raciones totales de un servicio según adultos / niños del gestor y factores de Ajustes. */
  function racionesServicio(s) {
    if (!hayUnion(s.evento)) return racionesPropias(s);
    return Math.round(comenEn(s).reduce(function (t, id) { return t + racionesPropias({ evento: id, fecha: s.fecha, turno: s.turno }); }, 0) * 100) / 100;
  }
  function racionesPropias(s) {
    var e = evento(s.evento);
    if (!e) return 0;
    if (Array.isArray(e.servicios) && e.servicios.length) {
      for (var i = 0; i < e.servicios.length; i++) {
        var gs = e.servicios[i];
        if (gs.fecha === s.fecha && gs.servicio === s.turno) {
          var rAd = Number(Datos.ajuste('racion.adulto'));
          var r58 = Number(Datos.ajuste('racion.nino58'));
          var r04 = Number(Datos.ajuste('racion.nino04'));
          var tot = (Number(gs.adultos) || 0) * (isNaN(rAd) ? 1 : rAd) +
                    (Number(gs.ninos58) || 0) * (isNaN(r58) ? 0.5 : r58) +
                    (Number(gs.ninos04) || 0) * (isNaN(r04) ? 0 : r04);
          return Math.round(tot * 100) / 100;
        }
      }
    }
    return Number(e.personas) || 0;
  }

  function racionesGrupo(s) {
    return Math.max(0, Math.round((racionesServicio(s) - (s.especiales || []).length) * 100) / 100);
  }

  /** Foto fija de un servicio para eventos pasados ya cerrados. */
  function fotoServicio(s) {
    var e = evento(s.evento);
    function pf(pid) { var p = plato(pid); return { id: pid, nombre: p ? p.nombre : '¿?', alergenos: p ? alergenosPlato(p) : [], duda: !p || dudaAlPlato(p), familia: p ? p.familia : '' }; }
    return {
      fecha: ahora(), ev: evFoto(s), real: realDe(s),
      personas: e ? e.personas : 0,
      raciones: racionesGrupo(s),
      racionesServicio: racionesServicio(s),
      platos: CURSOS.map(function (c) { return { curso: c.id, platos: (s.platos[c.id] || []).map(pf) }; }),
      especiales: (s.especiales || []).map(function (x) { return { comensal: x.comensal, platos: (x.platos || []).map(pf) }; })
    };
  }

  function vistoDe(e) {
    return {
      entrada: e.entrada, salida: e.salida,
      horaEntrada: e.horaEntrada || '', horaSalida: e.horaSalida || '',
      personas: e.personas, estado: e.estado,
      horaConfirmada: e.horaConfirmada !== false,
      servicios: clonar(e.servicios || [])
    };
  }

  function revisarEventos() {
    sincronizarGestor();
    if (problemaGestor()) return;      // 0.13.0: con una lectura dudosa tampoco se tocan alergias ni menús comunes
    var sinAlergias = alergiasPerdidas() || (Datos.sincroPuente && Datos.sincroPuente());
    if (puedoSincronizar()) alinearUniones();
    if (!puedoSincronizar()) return;   // 0.6.0: «visto», comensales y fotos fijas, también solo el aparato con el turno
    Datos.lista('eventos').forEach(function (e) {
      // Modo hoja: la primera vez que se ve un evento próximo se apunta su «visto» (se guarda en Estado del evento).
      if (HOJA && !e.visto && e.salida >= hoyT()) {
        e.visto = vistoDe(e);
        if (!Datos.autoFallido || !Datos.autoFallido('eventos', e.id)) Datos.poner('eventos', e, { auto: true });
      }
      // Modo hoja: los eventos cerrados solo admiten la foto fija (el puente rechaza crear servicios o comensales).
      if (!(HOJA && eventoBloqueado(e)) && !sinAlergias) {
        sincronizarComensales(e);
      }
      if (eventoBloqueado(e)) {
        serviciosPropios(e.id).forEach(function (s) {       // 0.14.0: también las de las reservas unidas, y con los datos del evento
          if ((!s.foto || !s.foto.ev) && !(Datos.autoFallido && Datos.autoFallido('servicios', s.id))) {   // 0.6.4: si el puente la rechazó, no se insiste
            if (s.foto) s.foto.ev = evFoto(s); else s.foto = fotoServicio(s);
            Datos.poner('servicios', s, { auto: true });
          }
        });
      }
    });
  }

  // ---------- Cálculos ----------
  function platosServicio(s) {
    var r = [];
    CURSOS.forEach(function (c) {
      (s.platos[c.id] || []).forEach(function (id) { r = r.concat([{ curso: c.id, id: id }]); });
    });
    return r;
  }
  function servicioVacio(s) { return platosServicio(s).length === 0; }
  function nombrePlato(id) { var p = plato(id); return p ? p.nombre : '¿?'; }

  /** 0.6.0: servicios de cada plato (índice por versión de datos) para «Última vez». */
  function usosPlatos() {
    return memo('usosPlatos', function () {
      var m = {};
      serviciosVivos().forEach(function (s) {
        var ids = {};
        platosServicio(s).forEach(function (x) { ids[x.id] = 1; });
        (s.especiales || []).forEach(function (es) { (es.platos || []).forEach(function (pid) { ids[pid] = 1; }); });
        Object.keys(ids).forEach(function (pid) { (m[pid] = m[pid] || []).push({ id: s.id, fecha: s.fecha, turno: s.turno }); });
      });
      return m;
    });
  }
  function ultimaVez(pid, ref, excluir) {
    ref = ref || hoyT();
    var mejor = null;
    (usosPlatos()[pid] || []).forEach(function (s) {
      if (s.id === excluir || s.fecha > ref) return;
      if (!mejor || s.fecha > mejor.fecha || (s.fecha === mejor.fecha && s.turno === 'cena')) mejor = s;
    });
    if (!mejor) return { txt: 'Nunca servido', dias: null };
    var d = difDias(mejor.fecha, ref);
    var t;
    if (d === 0) t = 'el mismo día (' + mejor.turno + ')';
    else if (d === 1) t = 'el día anterior (' + mejor.turno + ')';
    else if (d < 14) t = 'hace ' + d + ' días';
    else if (d < 60) t = 'hace ' + Math.round(d / 7) + ' semanas';
    else t = 'hace ' + Math.round(d / 30) + ' meses';
    return { txt: 'Última vez: ' + t, dias: d };
  }

  /** Compra de un evento: { ingId: { total, especial } } con el margen aplicado. */
  function calcularCompra(eid) { return copiaJ(memo('compra|' + eid, function () { return calcularCompra0(eid); })); }
  function calcularCompra0(eid) {
    var tot = {};
    var margenGen = margenCompraGeneral();
    function suma(pid, n, esp) {
      var p = plato(pid); if (!p || p.borrado) return;
      var marg = 1 + ((p.margen != null ? p.margen : margenGen) || 0) / 100;
      (p.ingredientes || []).forEach(function (x) {
        var t = tot[x.ing] = tot[x.ing] || { total: 0, especial: false, platos: [] };
        t.total += x.cant * n * (esp ? 1 : marg);
        if (esp) t.especial = true;
        var k = p.id + (esp ? '|esp' : ''), u = t.platos.filter(function (z) { return z.k === k; })[0];
        if (u) u.veces++; else t.platos.push({ k: k, id: p.id, nombre: p.nombre, esp: !!esp, veces: 1 });
      });
    }
    serviciosDe(eid).forEach(function (s) {
      var n = racionesGrupo(s);
      platosServicio(s).forEach(function (x) { suma(x.id, n, false); });
      (s.especiales || []).forEach(function (es) { (es.platos || []).forEach(function (pid) { suma(pid, 1, true); }); });
    });
    // 0.5.16: desayuno estándar (cantidad por persona × personas que desayunan cada día según el gestor)
    if (esSeguidor(eid)) return {};   // 0.9.0: su compra va en la común
    var des = desayunosEv(evento(eid)), est = des.length ? desayunoEst() : [];
    if (est.length) {
      var pers = des.reduce(function (t, d) { return t + d.personas; }, 0), marg = 1 + (margenGen || 0) / 100;
      est.forEach(function (x) {
        if (!(Number(x.cant) > 0)) return;
        var t = tot[x.ing] = tot[x.ing] || { total: 0, especial: false, platos: [] };
        var q = Number(x.cant) * pers * marg;
        t.total += q; t.desayuno = (t.desayuno || 0) + q;
        t.platos.push({ k: 'desayuno', nombre: 'Desayuno estándar (' + plural(des.length, 'día', 'días') + ', ' + pers + ' desayunos)', esp: false, veces: 1 });
      });
    }
    return tot;
  }

  function lineaCompra(eid, iid, crear) {
    var id = idCompra(eid, iid);
    var c = Datos.uno('compras', id);
    if (!c && crear) {
      c = Datos.poner('compras', { id: id, evento: eid, ing: iid, despensa: '', ajuste: '', hecho: false, nota: '', marcaRecibida: '' });
    }
    return c || { id: id, evento: eid, ing: iid, despensa: '', ajuste: '', hecho: false, nota: '', marcaRecibida: '' };
  }

  function usosPlato(pid) {
    return Datos.lista('servicios').filter(function (s) {
      return platosServicio(s).some(function (x) { return x.id === pid; }) ||
        (s.especiales || []).some(function (es) { return (es.platos || []).indexOf(pid) >= 0; });
    }).length;
  }
  /** 0.12.1: dónde está un plato: comidas de hoy en adelante, comidas pasadas, menús guardados y variantes. Las reservas unidas cuentan una vez. */
  function dondePlato(pid) {
    var r = { futuros: [], pasados: [], menus: [], variantes: [] }, ya = {}, hoy = hoyT();
    Datos.lista('servicios').forEach(function (s) {
      if (!platosServicio(s).some(function (x) { return x.id === pid; }) && !(s.especiales || []).some(function (es) { return (es.platos || []).indexOf(pid) >= 0; })) return;
      var c = s.fecha >= hoy ? servComun(s) : s, k = c.fecha + '|' + c.turno + '|' + principalDe(c.evento); if (ya[k]) return; ya[k] = 1;
      (c.fecha >= hoy ? r.futuros : r.pasados).push(c);
    });
    r.futuros.sort(function (a, b) { return (a.fecha + (a.turno === 'cena' ? 1 : 0)).localeCompare(b.fecha + (b.turno === 'cena' ? 1 : 0)); });
    r.menus = Datos.lista('menus').filter(function (m) { return CURSOS.some(function (c) { return ((m.platos || {})[c.id] || []).indexOf(pid) >= 0; }); });
    r.variantes = Datos.lista('platos').filter(function (x) { return x.varianteDe === pid; });
    return r;
  }
  function usosIngrediente(iid) {
    return Datos.lista('platos').filter(function (p) { return (p.ingredientes || []).some(function (x) { return x.ing === iid; }); }).length;
  }
  function familiaN(id) { var f = familias().filter(function (x) { return x.id === id; })[0]; return f ? f.nombre : 'Sin familia'; }
  function tipoN(id) { var t = TIPOS.filter(function (x) { return x.id === id; })[0]; return t ? t.nombre : ''; }

  // =====================================================================
  // INTERFAZ BÁSICA
  // =====================================================================
  var SVG = {
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    izq: '<svg viewBox="0 0 24 24"><path d="M15 18l-6-6 6-6"/></svg>',
    der: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>',
    candado: '<svg class="candado" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
    tel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg>'
  };
  var estado = {
    vistaEv: 'lista', vistaPlatosEv: 'dias', modoDias: 'detalle', mesCal: null,
    filtroPlatos: 'todos', famPlatos: '', sinAl: '', buscaPlatos: '', buscaPasados: '', periodo: 'anio', anio: null
  };

  // 0.5.13: la app recuerda el camino; «‹», Guardar y Cancelar vuelven a donde se venía.
  // 0.8.4: cada paso guarda su posición y, en Turnos, lo que se estaba viendo. «‹» y el botón atrás del móvil hacen lo mismo:
  // cada entrada del historial del navegador lleva su número (history.state.mmN) y así se distingue volver de avanzar.
  var pilaNav = [], pilaPos = [], pilaFoto = [], navVuelta = false, regreso = false, volviendo = false, scrollVuelta = 0, fotoVuelta = null, forzarPaso = false;
  var histRutas = [], histN = 0;
  function rutaActual() { return (location.hash || '#/panel').slice(1); }
  function anotarNav() {
    var p = rutaActual(), i = pilaNav.lastIndexOf(p), st = null, porHistorial = false, forzado = forzarPaso;
    var atras = volviendo; volviendo = false;
    forzarPaso = false; navVuelta = false; regreso = false; fotoVuelta = null;
    try {
      st = history.state;
      if (st && typeof st.mmN === 'number') { porHistorial = st.mmN !== histN; histN = st.mmN; }
      else { histN++; history.replaceState({ mmN: histN }, ''); histRutas.length = histN; }
      histRutas[histN] = p;
    } catch (e) { /* sin historial: «‹» sigue funcionando con la pila */ }
    function dejar(n) { pilaNav = pilaNav.slice(0, n); pilaPos = pilaPos.slice(0, n); pilaFoto = pilaFoto.slice(0, n); }
    if (estado.pilaReset) { estado.pilaReset = false; dejar(0); pilaNav.push(p); return; }
    if (pilaNav.length && pilaNav[pilaNav.length - 1] === p) return;
    if (i >= 0 && !(forzado && !porHistorial)) { scrollVuelta = pilaPos[i] || 0; fotoVuelta = pilaFoto[i] || null; dejar(i + 1); navVuelta = true; regreso = porHistorial || atras; return; }
    if (porHistorial) dejar(0);                                       // atrás del navegador hasta algo anterior al último toque en la barra
    pilaNav.push(p); if (pilaNav.length > 40) { pilaNav.shift(); pilaPos.shift(); pilaFoto.shift(); }
  }
  function anterior() { return pilaNav.length > 1 ? pilaNav[pilaNav.length - 2] : null; }
  function volver(defecto) {
    var a = anterior();
    volviendo = true;
    if (a && histRutas[histN - 1] === a) { history.back(); return; }
    ir(a || defecto);
  }
  window.addEventListener('scroll', function () { if (pilaNav[pilaNav.length - 1] === rutaActual()) pilaPos[pilaNav.length - 1] = window.scrollY; }, { passive: true });
  function titulo(vista, atras) {
    $('#tituloVista').textContent = vista; $('#tituloVista').classList.toggle('largo', String(vista).length > 36);
    var b = $('#btnAtras');
    if (!atras && vista !== 'Entrar') atras = anterior();               // 0.8.4: también en las pantallas principales, si se llega desde otro sitio
    if (atras) { b.hidden = false; b.onclick = function () { volver(atras); }; } else b.hidden = true;
    document.title = vista + ' · Menús María Madre';
  }
  function marcarMenu(nombre) {
    $$('#menu button').forEach(function (b) { b.classList.toggle('activo', b.dataset.ir === nombre); });
  }
  function pintar(html) { var v = $('#vista'); v.innerHTML = html; window.scrollTo(0, 0); medirBarra(); }
  /** 0.6.9: alto real de la barra del título, para que lo fijo de debajo no quede tapado. */
  function medirBarra() { var b = document.querySelector('.barra'); if (b) document.documentElement.style.setProperty('--alto-barra', b.offsetHeight + 'px'); }
  if (window.ResizeObserver && document.querySelector('.barra')) new ResizeObserver(medirBarra).observe(document.querySelector('.barra')); else window.addEventListener('resize', medirBarra);
  /** 0.6.9: «Guardar» siempre a la vista en los formularios largos, con su mensaje de error al lado. */
  function guardarFijo(accion, idErr) {
    return '<div class="guardar-fijo"><button class="btn" onclick="' + accion + '">Guardar</button><p class="error-txt" id="' + idErr + '" role="alert" hidden></p></div>';
  }
  /** 0.6.9: vuelve a pintar la pantalla sin moverla de sitio. */
  function renderQuieto() { var y = window.scrollY; render(); window.scrollTo(0, y); }
  function ir(ruta) { if (location.hash === '#' + ruta) render(); else location.hash = ruta; }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function modal(tituloM, cuerpo, sinFoco) {
    var m = $('#modal');
    m.innerHTML = '<div class="modal-caja" role="dialog" aria-modal="true"><h2><span>' + esc(tituloM) + '</span>' +
      '<button class="quitar" aria-label="Cerrar" onclick="A.cerrar()">' + SVG.x + '</button></h2>' + cuerpo + '</div>';
    m.hidden = false;
    m.onclick = function (ev) { if (ev.target === m) cerrar(); };
    var f = $('input:not([type=checkbox]):not([type=radio]):not([type=file]), textarea', m); if (f && !sinFoco) setTimeout(function () { f.focus(); }, 50);
  }
  function cerrar() {
    $('#modal').hidden = true; $('#modal').innerHTML = '';
    if (refrescoPendiente) { refrescoPendiente = false; setTimeout(refrescar, 0); }
  }
  function pedirTexto(tituloM, etiqueta, valor, fn, alCancelar) {
    modal(tituloM, '<label class="campo"><span>' + esc(etiqueta) + '</span><input class="entrada" id="ptTxt" value="' + esc(valor == null ? '' : valor) + '"></label>' +
      '<p class="error-txt" id="ptErr" hidden></p><div class="fila-btns"><button class="btn borde" id="ptNo">Cancelar</button><button class="btn" id="ptOk">Aceptar</button></div>');
    $('#ptNo').onclick = function () { cerrar(); if (alCancelar) alCancelar(); };
    $('#ptOk').onclick = function () {
      var v = $('#ptTxt').value.trim();
      if (!v) { var x = $('#ptErr'); x.textContent = 'Escribe algo.'; x.hidden = false; return; }
      cerrar(); fn(v);
    };
    $('#ptTxt').onkeydown = function (ev) { if (ev.key === 'Enter') $('#ptOk').click(); };
  }
  function confirmar(texto, siTxt, fn, peligro) {
    modal('¿Seguro?', '<p>' + esc(texto) + '</p><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button>' +
      '<button class="btn ' + (peligro ? 'peligro' : '') + '" id="btnSi">' + esc(siTxt) + '</button></div>');
    $('#btnSi').onclick = function () { cerrar(); fn(); };
  }
  function recomendarCopia() { Datos.guardarMeta({ copiaRecomendada: true }); }

  // =====================================================================
  // RUTAS
  // =====================================================================
  function render() {
    refrescoPendiente = false;
    limpiarCacheTurnos();
    cerrar();
    document.body.classList.remove('modo-cartel'); document.body.classList.remove('cartel-varias'); document.body.classList.remove('sin-servicio');
    document.body.classList.remove('modo-hoja');
    document.body.classList.remove('modo-compra');
    document.body.classList.remove('modo-hermanas'); document.body.classList.remove('dedo');
    document.body.removeAttribute('data-vista');
    if (HOJA) {
      var dentro = Datos.haySesion();
      $('#menu').hidden = !dentro;
      pintarEstado();
      if (!dentro) { vEntrar(); return; }
    }
    var h = (location.hash || '#/panel').slice(2).split('/');
    var r = h[0], a = h[1] ? decodeURIComponent(h[1]) : h[1], b = h[2] ? decodeURIComponent(h[2]) : h[2];
    if (r !== 'elegir') estado.volverEleg = null;
    if (a && ['hoja', 'pasar-hoja', 'cartel', 'compras', 'compra-imprimir'].indexOf(r) >= 0 && esSeguidor(a)) { location.replace('#/' + r + '/' + encodeURIComponent(principalDe(a))); return; }   // 0.9.0
    if (vistaReducida() && RUTAS_REDUCIDA.indexOf(r) < 0) {
      if ((r === 'evento' || r === 'servicio') && a) { var eR = r === 'evento' ? a : (servicio(a) || {}).evento; if (eR) { location.replace('#/hoja/' + encodeURIComponent(eR)); return; } }
      location.replace('#/turnos'); return;
    }
    if (r === 'valoraciones' && !veOpiniones()) { location.replace('#/panel'); return; }   // 0.11.0
    if (r === 'ingredientes-tabla') { location.replace('#/ingredientes'); return; }   // 0.10.1: la tabla de ingredientes se quitó
    if (!a && ['panel', 'eventos', 'turnos', 'platos', 'compras'].indexOf(r) >= 0) estado.masAb = '';   // 0.9.4: «Más» se abre siempre plegado
    anotarNav();
    var rutaAnt = estado.rutaAct; estado.rutaAct = r; estado.rutaAnt = rutaAnt;
    if (r !== 'gestor-demo') borradorGestor = null;
    try {
      switch (r) {
        case 'panel': marcarMenu('panel'); if (estado.rutaAnt !== 'panel' && !regreso) estado.arbolPanel = {}; vPanel(); break;
        case 'eventos': marcarMenu('eventos'); vEventos(); break;
        case 'turnos': marcarMenu('turnos'); entrarTurnos(a, b); vTurnos(); pilaFoto[pilaNav.length - 1] = fotoTurnos(); break;
        case 'pasados': marcarMenu('eventos'); vPasados(); break;
        case 'evento': marcarMenu('eventos'); vEvento(a); break;
        case 'servicio': marcarMenu('eventos'); vServicio(a); break;
        case 'elegir': marcarMenu('eventos'); vElegir(a, b); break;
        case 'cartel': marcarMenu('eventos'); vCartel(a); break;
        case 'hoja': marcarMenu('eventos'); vHojaCocina(a); break;
        case 'pasar-hoja': marcarMenu('eventos'); vPasarHoja(a); break;
        case 'precios': marcarMenu('compras'); vPrecios(); break;
        case 'estadisticas': marcarMenu('panel'); vEstadisticas(); break;
        case 'valoraciones': marcarMenu('panel'); vOpiniones(); break;
        case 'ingredientes-familias': marcarMenu('compras'); vFamIng(); break;
        case 'compra-imprimir': marcarMenu('compras'); vCompraImprimir(a); break;
        case 'platos': marcarMenu('platos'); if (!regreso && ['platos', 'plato', 'plato-editar'].indexOf(estado.rutaAnt) < 0) estado.arbolPlatos = {}; vPlatos(); break;
        case 'plato': marcarMenu('platos'); vPlato(a); break;
        case 'plato-editar': marcarMenu('platos'); vPlatoForm(a); break;
        case 'receta': marcarMenu('platos'); vReceta(a); break;
        case 'imprimir-receta': marcarMenu(a === 'plato' ? 'platos' : 'eventos'); vRecetaImprimir(a, b); break;
        case 'compras': marcarMenu('compras'); if (!a && !regreso && estado.rutaAnt !== 'compras') estado.comprasTodo = false; a ? vCompra(a) : vCompras(); break;
        case 'ingredientes': marcarMenu('compras'); if (!regreso && ['ingredientes', 'ingrediente'].indexOf(estado.rutaAnt) < 0) { estado.arbolIng = {}; estado.buscaIng = ''; } vIngredientes(); break;
        case 'ingrediente': marcarMenu('compras'); vIngredienteForm(a); break;
        case 'mas': marcarMenu('mas'); vMas(); break;
        case 'menus': marcarMenu('platos'); if (!regreso && ['menus', 'menu-editar'].indexOf(estado.rutaAnt) < 0) estado.arbolMenus = {}; vMenus(); break;
        case 'menu-editar': marcarMenu('platos'); vMenuForm(a); break;
        case 'sugerencias': marcarMenu('mas'); vSugerencias(); break;
        case 'ayuda': marcarMenu('mas'); vAyuda(); break;
        case 'guia': marcarMenu('mas'); vGuia(a); break;
        case 'gestor-demo': marcarMenu('mas'); if (HOJA) { ir('/mas'); break; } vGestorDemo(a); break;
        case 'personas': marcarMenu('mas'); vPersonas(a); break;
        case 'categorias': marcarMenu('mas'); vCategorias(); break;
        case 'duplicados': marcarMenu('mas'); vDuplicados(); break;
        case 'familias': marcarMenu('mas'); vFamilias(); break;
        case 'factura': marcarMenu('compras'); vFactura(a, b); break;   // 0.17.0
        case 'proveedores': marcarMenu('mas'); vProveedores(); break;
        case 'alergenos': marcarMenu('mas'); vAlPorConfirmar(); break;
        case 'alergenos-tabla': marcarMenu('mas'); vAlTabla(); break;
        case 'alergenos-proveedores': marcarMenu('mas'); vAlProveedores(); break;
        case 'proveedor': marcarMenu('mas'); vProveedorForm(a); break;
        case 'plazos': marcarMenu('mas'); vPlazos(); break;
        case 'necesidades': marcarMenu('mas'); vNecesidades(a); break;
        case 'necesidades-imprimir': marcarMenu('mas'); vNecesidadesImprimir(a); break;
        case 'necesidades-hoja': marcarMenu('mas'); vHojaNecesidades(a); break;
        case 'desayuno': marcarMenu('mas'); vDesayuno(); break;
        default: ir('/panel');
      }
      pintarBadgeTurnos();
      pintarMenuReducido();
      if (navVuelta && scrollVuelta) { var yv = scrollVuelta; setTimeout(function () { window.scrollTo(0, yv); }, 0); }
      setTimeout(mostrarAvisosGestor, 0);
    } catch (err) {
      console.error(err);
      pintar('<div class="tarjeta"><b>Algo ha fallado en esta pantalla.</b><p class="sub">' + esc(err.message) +
        '</p><p class="sub">Anótalo en Más → Sugerencia o fallo.</p><button class="btn" onclick="A.ir(\'/panel\')">Volver al inicio</button></div>');
    }
  }

  // =====================================================================
  // AVISOS (Panel y lista de eventos)
  // =====================================================================
  /** 0.5.6: comidas y cenas de reservas Día / sala que el gestor no pide (las creó la antigua regla por fechas), vacías y sin turnos. */
  function listaAvisos() {
    var hoy = hoyT(), items = [];
    var platosVivos = Datos.lista('platos');
    var pend = platosVivos.filter(function (p) { return p.estado === 'pendiente'; }).length;
    var corr = platosVivos.filter(function (p) { return p.estado === 'corregir'; }).length;
    if (pend) items = items.concat([{ txt: plural(pend, 'plato pendiente', 'platos pendientes') + ' de aprobar', acc: "A.filtrarPlatos('pendiente')" }]);
    if (corr) items = items.concat([{ txt: plural(corr, 'plato requiere', 'platos requieren') + ' corrección', acc: "A.filtrarPlatos('corregir')" }]);
    Datos.lista('eventos').forEach(function (e) {
      if (e.salida < hoy) return;
      var cam = cambiosEvento(e);
      if (cam.length) items = items.concat([{ txt: 'El evento «' + nombreSolo(e) + '» ha cambiado en gestión: ' + cam.join(' · '), acc: "A.ir('/evento/" + jsq(e.id) + "')", fuerte: true }]);
      if (!eventoConMenu(e)) {
        if (eventoCancelado(e) && serviciosDe(e.id).some(function (s) { return !servicioVacio(s); })) {
          items = items.concat([{ txt: '«' + nombreSolo(e) + '» está cancelado y tiene menús asignados', acc: "A.ir('/evento/" + jsq(e.id) + "')" }]);
        }
        return;
      }
      var vac = serviciosDe(e.id).filter(servicioVacio).length;
      if (vac && difDias(hoy, e.entrada) <= 14) items = items.concat([{ txt: nombreEv(e) + ': ' + plural(vac, 'servicio sin menú', 'servicios sin menú'), acc: "A.ir('/evento/" + jsq(e.id) + "')", tipo: 'sinMenu' }]);
      var fuera = serviciosDe(e.id).filter(function (s) { return s.fecha < evU(e).entrada || s.fecha > evU(e).salida; }).length;
      if (fuera) items = items.concat([{ txt: nombreEv(e) + ': ' + plural(fuera, 'servicio queda', 'servicios quedan') + ' fuera de las fechas del evento', acc: "A.ir('/evento/" + jsq(e.id) + "')", fuerte: true }]);
    });
    if (puedoProveedores()) Datos.lista('eventos').forEach(function (e) {   // 0.14.0: hojas de cocina sin pasar (dos semanas)
      if (!eventoConMenu(e) || esSeguidor(e.id) || e.salida >= hoy || e.salida < '2026-12-20' || difDias(e.salida, hoy) > 14) return;
      var l = servidas(e.id), n = l.filter(function (s) { return !hayReal(realDe(s)); }).length;
      if (l.length && n === l.length) items = items.concat([{ txt: nombreEv(e) + ': falta pasar la hoja de cocina (cómo fue)', acc: "A.ir('/pasar-hoja/" + jsq(e.id) + "')" }]);
    });
    serviciosVivos().forEach(function (s) {
      if (s.fecha < hoy) return;
      var e = evento(s.evento); if (!e) return;
      var sin = (s.especiales || []).filter(function (es) { return !(es.platos || []).length; });
      if (sin.length) items = items.concat([{ txt: 'Ración especial sin plato: ' + nombreEv(e) + ', ' + fechaCorta(s.fecha) + ' (' + s.turno + ')', acc: "A.ir('/servicio/" + jsq(s.id) + "')" }]);
      if (s.revisarEsp) items = items.concat([{ txt: 'Revisa las raciones especiales: ' + nombreEv(e) + ', ' + fechaCorta(s.fecha) + ' (' + s.turno + '). Se cambió un plato.', acc: "A.ir('/servicio/" + jsq(s.id) + "')", fuerte: true }]);
      var noAprob = platosServicio(s).filter(function (x) { var p = plato(x.id); return !p || p.borrado || p.estado !== 'aprobado'; });
      if (noAprob.length) items = items.concat([{ txt: nombreEv(e) + ', ' + fechaCorta(s.fecha) + ': hay platos no aprobados en el menú', acc: "A.ir('/servicio/" + jsq(s.id) + "')" }]);
    });

    // 0.9.3: una sola línea, y solo por lo que se va a servir (el resto del catálogo no avisa hasta usarlo)
    var alp = alProximos().filter(function (x) { return x.usos.length; });
    if (alp.length) items = items.concat([{ txt: plural(alp.length, 'ingrediente', 'ingredientes') + ' de los próximos menús con alérgenos por confirmar', acc: "A.ir('/alergenos')", fuerte: alp.some(function (x) { return x.para.length; }) }]);
    var m = Datos.meta();
    var dc = m.ultimaCopia ? difDias(m.ultimaCopia.slice(0, 10), hoy) : null;
    if (dc === null || dc > 7) items = items.concat([{ txt: dc === null ? 'Aún no has guardado ninguna copia de seguridad' : 'La última copia de seguridad es de hace ' + dc + ' días', acc: 'A.copia()', fuerte: true }]);
    else if (m.copiaRecomendada) items = items.concat([{ txt: 'Hay cambios importantes desde la última copia: guarda una', acc: 'A.copia()' }]);
    return items;
  }
  function htmlAvisos(items) {
    if (!items.length) return '';
    return '<div class="avisos">' + items.map(function (i) {
      return '<button onclick="' + i.acc + '"' + (i.fuerte ? ' class="fuerte"' : '') + '>⚠︎ <span>' + esc(i.txt) + '</span></button>';
    }).join('') + '</div>';
  }

  // =====================================================================
  // EVENTOS
  // =====================================================================
  function etiquetasEvento(e) {
    var t = '';
    if (eventoCancelado(e)) t += '<span class="etiqueta corregir">Cancelado</span> ';
    else if (e.estado === 'Provisional') t += '<span class="etiqueta pendiente">Provisional</span> ';
    if (e.tipo && e.tipo !== 'Alojamiento') t += '<span class="etiqueta borrador">' + esc(e.tipo) + '</span> ';
    if (eventoBloqueado(e)) t += '<span class="etiqueta borrador">Cerrado</span> ';
    else if (e.salida < hoyT()) t += '<span class="etiqueta pendiente">Margen para corregir</span> ';
    else if (e.entrada <= hoyT()) t += '<span class="etiqueta">En curso</span> ';
    if (cambiosEvento(e).length && e.salida >= hoyT()) t += '<span class="etiqueta corregir">Ha cambiado</span> ';
    return t;
  }
  function tarjetaEvento(e) {
    var d = fechaD(e.entrada);
    var servs = serviciosPropios(e.id);
    var vac = servs.filter(function (s) { return servicioVacio(servComun(s)); }).length;
    var com = comensalesPropios(e.id).length;
    return '<button class="reserva' + (eventoPasado(e) || eventoCancelado(e) ? ' pasada' : '') + '" onclick="A.ir(\'/evento/' + jsq(e.id) + '\')">' +
      '<div class="fecha"><span class="d">' + d.getDate() + '</span><span class="m">' + MESES_C[d.getMonth()] + '</span></div>' +
      '<div class="info"><b>' + esc(nombreSolo(e)) + '</b><div>' + etiquetasEvento(e) + '</div><div class="sub">' + rango(e) + ' · ' + e.personas + ' personas</div>' +
      (hayUnion(e.id) ? '<div class="sub">Comen juntos con ' + esc(unidosDe(e.id).filter(function (x) { return x !== e.id; }).map(function (x) { return nombreSolo(evento(x)); }).join(' · ')) + '</div>' : '') +
      (eventoConMenu(e) ? '<div class="sub">' + servs.length + ' servicios' + (com ? ' · ' + com + ' con alergias' : '') +
      (vac ? ' · <span class="ambar">' + vac + ' sin menú</span>' : '') + '</div>' : '') + '</div></button>';
  }

  function vEventos() {
    titulo(vistaReducida() ? 'Calendario' : 'Eventos');
    var hoy = hoyT();
    if (vistaReducida()) estado.vistaEv = 'cal';
    var seg = '<div class="segmento"><button class="' + (estado.vistaEv === 'lista' ? 'activo' : '') + '" onclick="A.vistaEv(\'lista\')">Lista</button>' +
      '<button class="' + (estado.vistaEv === 'cal' ? 'activo' : '') + '" onclick="A.vistaEv(\'cal\')">Calendario</button></div>';
    if (estado.vistaEv === 'cal') {
      document.body.setAttribute('data-vista', 'calendario');
      pintar((vistaReducida() ? '' : seg) + calendario());
      enlazarCalendario();
      return;
    }
    var ord = Datos.lista('eventos').filter(function (e) { return e.tipo !== 'Bloqueo'; }).sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; });
    var curso = ord.filter(function (e) { return e.entrada <= hoy && e.salida >= hoy; });
    var prox = ord.filter(function (e) { return e.entrada > hoy; });
    var margen = ord.filter(function (e) { return e.salida < hoy && !eventoBloqueado(e); });
    var pas = ord.filter(function (e) { return eventoBloqueado(e); });
    var html = seg + '<p class="sub peq">Los eventos vienen de la app de gestión y no se modifican aquí. Si algún dato está mal, avisa por teléfono.</p>';
    if (curso.length) html += '<h3>En curso</h3>' + curso.map(tarjetaEvento).join('');
    html += '<h3>Próximos</h3>' + (prox.length ? prox.map(tarjetaEvento).join('') : '<div class="vacio">No hay eventos próximos.</div>');
    if (margen.length) html += '<h3>Recién terminados · aún se puede corregir lo servido</h3>' + margen.map(tarjetaEvento).join('');
    html += '<button class="btn borde ancho" onclick="A.ir(\'/pasados\')">Ver eventos pasados (' + pas.length + ')</button>';
    pintar(html);
  }

  function vPasados() {
    titulo('Eventos pasados', '/eventos');
    var html = '<input class="entrada" id="buscaPas" placeholder="Buscar por grupo o fecha (2026-10)…" value="' + esc(estado.buscaPasados) + '" style="margin-bottom:10px">' +
      '<p class="sub peq">Solo para consultar: los eventos cerrados no se pueden modificar. Se ve lo que se sirvió tal como quedó.</p><div id="listaPas"></div>';
    pintar(html);
    function lista() {
      var q = norm(estado.buscaPasados);
      var ps = eventosTodos().filter(function (e) { return eventoBloqueado(e) && e.tipo !== 'Bloqueo' && (!q || norm(e.grupo + ' ' + nombreSolo(e)).indexOf(q) >= 0 || e.entrada.indexOf(q) >= 0); })
        .sort(function (a, b) { return a.entrada < b.entrada ? 1 : -1; });
      $('#listaPas').innerHTML = ps.length ? ps.map(tarjetaEvento).join('') : '<div class="vacio">No hay eventos pasados con ese filtro.</div>';
    }
    lista();
    $('#buscaPas').oninput = function () { estado.buscaPasados = this.value; lista(); };
  }

  function mesCalendarioActual() {
    if (estado.mesCal) return fechaD(estado.mesCal);
    var hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  }

  function calendario() {
    var hoy = hoyT();
    var m = mesCalendarioActual();
    var primero = new Date(m.getFullYear(), m.getMonth(), 1);
    var inicio = new Date(primero);
    inicio.setDate(1 - ((primero.getDay() + 6) % 7));
    var todos = eventosTodos();
    var acts = ordenarCal(todos.filter(function (r) { return r.estado !== 'Cancelada' && r.salida >= hoy; }));
    var canc = todos.filter(function (r) { return r.estado === 'Cancelada' && r.salida >= hoy; });
    var semanas = '';
    for (var w = 0; w < 6; w++) {
      var lunes = new Date(inicio);
      lunes.setDate(inicio.getDate() + w * 7);
      if (w >= 4 && lunes.getMonth() !== m.getMonth() && lunes > primero) break;
      var dias = [];
      for (var i = 0; i < 7; i++) {
        var d = new Date(lunes);
        d.setDate(lunes.getDate() + i);
        dias = dias.concat([fechaT(d)]);
      }
      var ini = dias[0], fin = dias[6];
      var celdas = dias.map(function (t, idx) {
        var df = fechaD(t);
        var cs = t >= hoy ? canc.filter(function (r) { return t >= r.entrada && t <= r.salida; }) : [];
        var cls = 'cdia' + (df.getMonth() !== m.getMonth() ? ' fuera' : '') + (t === hoy ? ' hoy' : '') + (t < hoy ? ' pasado' : '') + (idx >= 5 ? ' fsem' : '');
        return '<button class="' + cls + '" style="grid-column:' + (idx + 1) + ';grid-row:1/-1" data-f="' + t + '"' +
          (cs.length ? ' title="Cancelada: ' + esc(cs.map(function (r) { return r.grupo; }).join(', ')) + '"' : '') + '>' +
          '<span class="n">' + df.getDate() + '</span>' +
          (cs.length ? '<span class="marca-canc" aria-label="Reserva cancelada">✕</span>' : '') + (t >= hoy ? marcaTurnosDia(t) : '') + '</button>';
      }).join('');

      var segs = acts.filter(function (r) { return r.entrada <= fin && r.salida >= ini; }).map(function (r) {
        var a = r.entrada < ini ? 0 : dias.indexOf(r.entrada);
        var b = r.salida > fin ? 6 : dias.indexOf(r.salida);
        return { r: r, a: a, b: b, empieza: r.entrada >= ini, acaba: r.salida <= fin };
      });
      var carriles = [], ocultos = [0, 0, 0, 0, 0, 0, 0];
      segs.forEach(function (s) {
        var c = 0;
        while (carriles[c] && carriles[c].some(function (o) { return !(s.b < o.a || s.a > o.b); })) c++;
        carriles[c] = (carriles[c] || []).concat([s]);
        s.c = c;
      });
      var MAXC = 3;
      var franjas = segs.map(function (s) {
        if (s.c >= MAXC) {
          for (var k = s.a; k <= s.b; k++) ocultos[k]++;
          return '';
        }
        var r = s.r;
        var corta = s.b - s.a < 1;
        var esBloq = tipoEv(r) === 'Bloqueo';
        var conHoras = !corta && !esBloq && r.horaConfirmada !== false;
        var txt = (s.empieza && conHoras && r.horaEntrada ? '<b>' + esc(r.horaEntrada) + '</b> ' : '') +
                  esc(nombreSolo(r)) +
                  (s.acaba && conHoras && r.entrada !== r.salida && r.horaSalida ? ' <b>→' + esc(r.horaSalida) + '</b>' : '');
        var tit = esBloq
          ? (r.grupo + ' · ' + legible(r.entrada) + ' → ' + legible(r.salida))
          : (r.grupo + ' · ' + legible(r.entrada) + (hE(r) ? ' ' + hE(r) : '') + ' → ' + legible(r.salida) + (hS(r) ? ' ' + hS(r) : ''));
        return '<button class="franja ' + clasesCal(r) + (s.empieza ? ' ini' : '') + (s.acaba ? ' fin' : '') + '" data-id="' + esc(r.id) + '" ' +
          'style="grid-column:' + (s.a + 1) + '/' + (s.b + 2) + ';grid-row:' + (s.c + 2) + '" title="' + esc(tit) + '">' +
          '<span class="punto"></span><span class="t">' + txt + '</span></button>';
      }).join('');
      var mas = ocultos.map(function (n, idx) {
        return n ? '<span class="mas" style="grid-column:' + (idx + 1) + ';grid-row:' + (MAXC + 2) + '">+' + n + '</span>' : '';
      }).join('');
      semanas += '<div class="semana" style="grid-template-rows:22px repeat(' + Math.max(1, Math.min(carriles.length, MAXC)) + ',auto)' + (ocultos.some(Boolean) ? ' 16px' : '') + ' minmax(4px, 1fr)">' + celdas + franjas + mas + '</div>';
    }
    return '<div class="cal-solo">' +
      '<div class="mes-cab"><div class="mes-nav"><button class="icono" id="cAnt" aria-label="Mes anterior">‹</button>' +
      '<div class="mes-centro"><h2>' + esc(nombreMes(m)) + '</h2>' +
      '<button class="hoy-btn" id="cHoy">Hoy</button></div>' +
      '<button class="icono" id="cSig" aria-label="Mes siguiente">›</button></div></div>' +
      '<div class="dias-sem"><div>L</div><div>M</div><div>X</div><div>J</div><div>V</div><div>S</div><div>D</div></div>' +
      '<div id="rejilla">' + semanas + '</div></div>' +
      '<div class="cal-accesos"><button class="btn sec" id="calProx">Próximos</button><button class="btn sec" id="calPas">Pasados</button></div>';
  }

  function enlazarCalendario() {
    var m = mesCalendarioActual();
    if ($('#cAnt')) $('#cAnt').onclick = function () { estado.mesCal = fechaT(new Date(m.getFullYear(), m.getMonth() - 1, 1)); render(); };
    if ($('#cSig')) $('#cSig').onclick = function () { estado.mesCal = fechaT(new Date(m.getFullYear(), m.getMonth() + 1, 1)); render(); };
    if ($('#cHoy')) $('#cHoy').onclick = function () { estado.mesCal = null; render(); };
    if ($('#calProx')) $('#calProx').onclick = function () { estado.vistaEv = 'lista'; render(); };
    if ($('#calPas')) $('#calPas').onclick = function () { ir('/pasados'); };
    var rej = $('#rejilla');
    if (!rej) return;
    rej.onclick = function (ev) {
      var f = ev.target.closest('.franja');
      if (f) {
        var r = evento(f.dataset.id);
        if (r && tipoEv(r) !== 'Bloqueo') ir('/evento/' + r.id);
        return;
      }
      var b = ev.target.closest('.cdia');
      if (b) hojaDia(b.dataset.f);
    };
    var x0 = null;
    rej.addEventListener('touchstart', function (ev) { x0 = ev.touches[0].clientX; }, { passive: true });
    rej.addEventListener('touchend', function (ev) {
      if (x0 === null) return;
      var dx = ev.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 60) (dx < 0 ? $('#cSig') : $('#cAnt')).click();
    }, { passive: true });
  }

  function hojaDia(f) {
    limpiarCacheTurnos();
    var lista = ordenarCal(eventosTodos().filter(function (r) { return f >= r.entrada && f <= r.salida; }));
    var lineas = lista.length ? lista.map(function (r) {
      var esBloq = tipoEv(r) === 'Bloqueo';
      var horario;
      if (esBloq) {
        horario = legible(r.entrada) + ' → ' + legible(r.salida);
      } else if (r.horaConfirmada === false) {
        horario = legible(r.entrada) + ' → ' + legible(r.salida) + ' · hora por confirmar';
      } else {
        horario = (r.horaEntrada ? esc(r.horaEntrada) + ' ' : '') + legible(r.entrada) + ' → ' +
                  (r.horaSalida ? esc(r.horaSalida) + ' ' : '') + legible(r.salida);
      }
      return '<button class="linea-dia ' + clasesCal(r) + '" data-id="' + esc(r.id) + '"><span class="punto"></span><span><b>' + esc(nombreSolo(r)) + '</b><br>' +
        '<small>' + horario + '</small> ' + etiquetasEvento(r) + '</span></button>';
    }).join('') : '<p class="sub">Día libre.</p>';
    var cuerpo = lineas + diaDetalle(f) +
      '<div class="fila-btns" style="margin-top:12px"><button class="btn borde ancho" onclick="A.cerrar()">Cerrar</button></div>';
    modal(cap(fechaLarga(f)), cuerpo);
    $$('#modal .linea-dia').forEach(function (btn) {
      btn.onclick = function () {
        var r = evento(btn.dataset.id);
        if (!r || tipoEv(r) === 'Bloqueo') return;
        cerrar();
        ir('/evento/' + r.id);
      };
    });
  }

  function vistaServicio(s) {
    var e = evento(s.evento);
    if (s.foto && eventoBloqueado(e)) {
      return {
        cerrado: true,
        raciones: s.foto.raciones,
        racionesServicio: s.foto.racionesServicio != null ? s.foto.racionesServicio : (s.foto.raciones + (s.foto.especiales || []).length),
        filas: [].concat.apply([], s.foto.platos.map(function (c) { return c.platos.map(function (p) { return { curso: c.curso, id: p.id, nombre: p.nombre, alergenos: p.alergenos, duda: !!p.duda, familia: p.familia }; }); })),
        especiales: s.foto.especiales.map(function (x) { return { comensal: x.comensal, platos: x.platos }; })
      };
    }
    return {
      cerrado: false,
      raciones: racionesGrupo(s),
      racionesServicio: racionesServicio(s),
      filas: platosServicio(s).map(function (x) { var p = plato(x.id); return { curso: x.curso, id: x.id, nombre: p ? p.nombre : '¿?', alergenos: p ? alergenosPlato(p) : [], duda: !p || dudaAlPlato(p), familia: p ? p.familia : '', estado: p ? p.estado : '' }; }),
      especiales: (s.especiales || []).map(function (x) { return { comensal: x.comensal, platos: (x.platos || []).map(function (pid) { var p = plato(pid); return { id: pid, nombre: p ? p.nombre : '¿?', alergenos: p ? alergenosPlato(p) : [] }; }) }; })
    };
  }

  function diaDetalle(t) {
    if (!t) return '';
    var servs = serviciosVivos().filter(function (s) { var e = evento(s.evento); return s.fecha === t && e && eventoConMenu(e); });
    var html = '<h3>' + cap(fechaLarga(t)) + '</h3>';
    if (!servs.length) return html + '<div class="vacio">No hay servicios este día.</div>';
    ['comida', 'cena'].forEach(function (turno) {
      var ss = servs.filter(function (s) { return s.turno === turno; });
      if (!ss.length) return;
      var total = 0;
      var cuerpo = ss.map(function (s) {
        var e = evento(s.evento), v = vistaServicio(s);
        total += v.racionesServicio;
        var filas = v.filas.map(function (x) {
          return '<div class="fila"><span class="izq">' + esc(x.nombre) + ' ' + iconosDuda(x.alergenos, x.duda, 'p') + '</span><span class="der">' + num(v.raciones) + '</span></div>';
        }).join('');
        if (!filas) filas = '<div class="fila"><span class="izq sub">Sin menú asignado</span></div>';
        if (v.especiales.length) filas += '<div class="fila especial"><span class="izq">Raciones especiales (' + v.especiales.map(function (x) { return x.comensal; }).join(', ') + ')</span><span class="der">' + v.especiales.length + '</span></div>';
        var lt = eventoConTurnos(e) && t >= hoyT() ? textoTurno(s.id) : null;
        return '<div class="fila toca" onclick="A.ir(\'/servicio/' + jsq(s.id) + '\')" style="border:0;padding-bottom:2px"><b class="izq">' + esc(nombreServ(s)) + ' · ' + paxTxt(s) + '</b>' +
          (s.modalidad ? '<span class="etiqueta modalidad">' + esc(s.modalidad) + '</span>' : '') + '</div>' +
          (lt ? '<div class="fila toca" onclick="A.cerrar();A.ir(\'/turnos\')" style="border:0;padding:2px 0 6px"><span class="izq sub">Cocina:</span><span class="etq-turno ' + lt.clase + '">' + esc(lt.txt) + '</span>' + (ayudaDe(s.id) ? ' ' + ETQ_AYUDA : '') + '</div>' : '') + filas;
      }).join('<div style="height:8px"></div>');
      html += '<div class="tarjeta fina"><div class="servicio-cab"><b>' + turnoN(turno) + '</b>' +
        (ss.length > 1 ? '<span class="sub">Total: ' + num(total) + ' raciones</span>' : '') + '</div>' + cuerpo + '</div>';
    });
    return html;
  }

  // ---------- Ficha de un evento ----------
  // ---------- Plazos por evento (0.5.5): Turnos (dom) → Menú (lun) → Pedidos (lun) → Cierre (mar) ----------
  // 0.5.13: cada plazo = N días antes del primer día del evento (Administración → Plazos).
  var PLAZOS_DEF = { turnos: 5, menu: 4, pedidos: 4, cierre: 3 };
  function diasPlazo(k) { var raw = Datos.ajuste('plazo.dias.' + k), v = Number(raw); return raw != null && raw !== '' && v >= 0 && v <= 60 ? Math.round(v) : PLAZOS_DEF[k]; }
  function fechasHitos(e) {
    return { turnos: sumaDias(e.entrada, -diasPlazo('turnos')), menu: sumaDias(e.entrada, -diasPlazo('menu')),
      pedidos: sumaDias(e.entrada, -diasPlazo('pedidos')), cierre: sumaDias(e.entrada, -diasPlazo('cierre')) };
  }
  /** 0.6.8: «Pedidos» marcado a mano (pedido fuera de la app o no hace falta). { estado: 'hecho'|'no', nota, por, fecha } o null. */
  function pedidoMarcado(eid) { var m = Datos.ajuste('meta.pedidos.' + eid); return m && (m.estado === 'hecho' || m.estado === 'no') ? m : null; }
  // ---------- 0.8.0 · Pedidos por proveedor (preparado → enviado → recibido) y lista de cierre ----------
  function idPedido(eid, g) { return 'pe-' + eid + '-' + (g === SIN_PROV || !g ? 'sin' : g); }
  function grupoPed(i) { return i && i.proveedor && nombreProv(i.proveedor) ? i.proveedor : SIN_PROV; }
  /** Estado de los pedidos de un evento, uno por proveedor: { g, total, sinRev, pide:{ing:cantidad}, reg, estado, cambios } */
  function pedidosEvento(eid) {
    var tot = calcularCompra(eid), gr = {};
    Object.keys(tot).forEach(function (k) {
      var i = ingC(eid, k); if (!i) return;
      var g = grupoPed(i), r = lineaCompra(eid, k), x = gr[g] = gr[g] || { g: g, total: 0, sinRev: 0, pide: {} };
      x.total++; if (!r.despensa) x.sinRev++;
      if (r.despensa === 'poco' || r.despensa === 'comprar') x.pide[k] = r.ajuste || cantidad(tot[k].total, i.unidad);
    });
    // un pedido ya enviado a un proveedor que ha dejado de salir en la compra también cuenta (hay que avisarle)
    Datos.lista('pedidos').forEach(function (p) { var g = p.proveedor || SIN_PROV; if (p.evento === eid && p.estado && !gr[g]) gr[g] = { g: g, total: 0, sinRev: 0, pide: {} }; });
    return Object.keys(gr).sort(function (a, b) { return a === SIN_PROV ? 1 : b === SIN_PROV ? -1 : nombreProv(a).localeCompare(nombreProv(b), 'es'); }).map(function (g) {
      var x = gr[g], reg = Datos.uno('pedidos', idPedido(eid, g)), n = Object.keys(x.pide).length;
      x.reg = reg && reg.estado ? reg : null; x.n = n; x.cambios = [];
      if (x.reg) {
        var f = x.reg.foto || {};
        Object.keys(x.pide).forEach(function (k) { if (!f[k]) x.cambios.push('+ ' + ingrediente(k).nombre + ' ' + x.pide[k]); else if (f[k] !== x.pide[k]) x.cambios.push(ingrediente(k).nombre + ': ' + f[k] + ' → ' + x.pide[k]); });
        Object.keys(f).forEach(function (k) { if (!x.pide[k]) x.cambios.push('− ' + ((ingrediente(k) || {}).nombre || 'un producto')); });
      }
      x.estado = x.reg ? (x.reg.estado === 'recibido' ? 'recibido' : x.cambios.length ? 'reenviar' : 'enviado') : x.sinRev ? 'revisar' : n ? 'preparado' : 'nada';
      return x;
    });
  }
  var ETQ_PED = { revisar: ['por revisar', 'pend'], preparado: ['sin enviar', 'pend'], reenviar: ['ha cambiado', 'mal'], enviado: ['✓ enviado', 'ok'], recibido: ['✓ recibido', 'ok'], nada: ['nada que pedir', 'ok'] };
  function nomGrupoPed(g) { return g === SIN_PROV ? 'Sin proveedor' : nombreProv(g) || 'Proveedor'; }
  function pedidoHtml(eid, x, bloq) {
    if (!x || x.estado === 'revisar' || x.estado === 'nada') return '';
    var ed = puedoProveedores() && !bloq, b = function (a, t, c) { return ed ? '<button class="btn mini' + (c || '') + '" onclick="A.pedEstado(\'' + jsq(eid) + '\',\'' + jsq(x.g) + '\',\'' + a + '\')">' + t + '</button>' : ''; }, p = x.reg;
    var quien = p ? (p.estado === 'recibido' ? 'Recibido' + (p.recibidoEl ? ' el ' + fechaCorta(p.recibidoEl) : '') + (p.recibidoPor ? ' por ' + p.recibidoPor : '') + ' · enviado ' : 'Enviado ') + (p.enviadoEl ? 'el ' + fechaCorta(p.enviadoEl) : '') + (p.enviadoPor ? ' por ' + p.enviadoPor : '') : 'Preparado: ' + plural(x.n, 'producto', 'productos') + ' sin enviar';
    return '<div class="ped-estado ' + x.estado + '"><span class="sub peq"><b>' + esc(quien) + '</b></span>' +
      (x.estado === 'reenviar' ? '<div class="sub peq">Ha cambiado después: ' + esc(x.cambios.join(' · ')) + '</div>' : '') +
      '<div class="ped-btns">' + (x.estado === 'preparado' ? b('enviado', '✓ Marcar enviado') : x.estado === 'reenviar' ? b('enviado', 'Avisado: guardar el cambio') + b('recibido', 'Recibido', ' borde') : x.estado === 'enviado' ? b('recibido', '✓ Recibido') : '') + (p ? b('deshacer', 'Deshacer', ' borde') : '') + '</div></div>';
  }
  function cierreEv(eid) { return Datos.ajuste('meta.cierre.' + eid) || {}; }
  var CIERRE = [['alergias', 'Alergias revisadas con el grupo'], ['hoja', 'Hoja de cocina impresa']];
  function hitosEvento(e) {
    e = evU(e);
    var f = fechasHitos(e), hoy = hoyT(), prov = e.estado === 'Provisional';
    var servs = serviciosDe(e.id).filter(function (s) { return s.turno === 'comida' || s.turno === 'cena'; });
    var sinCoc = servs.filter(function (s) { return estadoTurno(s.id).estado !== 'confirmado'; }).length;
    var sinMenu = servs.filter(servicioVacio).length;
    var ids = Object.keys(calcularCompra(e.id));
    var sinRev = ids.filter(function (k) { return !lineaCompra(e.id, k).despensa; }).length;
    var marca = pedidoMarcado(e.id), revisada = ids.length > 0 && !sinRev;
    var porEnv = revisada && !marca ? pedidosEvento(e.id).filter(function (x) { return x.estado === 'preparado' || x.estado === 'reenviar'; }) : [];   // 0.8.0
    var tOk = servs.length > 0 && !sinCoc, mOk = servs.length > 0 && !sinMenu, pOk = !!marca || (mOk && revisada && !porEnv.length);
    var ci = cierreEv(e.id), tres = tOk && mOk && pOk, faltaC = [tOk ? '' : 'Turnos', mOk ? '' : 'Menú', pOk ? '' : 'Pedidos'].filter(Boolean).join(', ');
    var l = [
      { id: 'turnos', n: 'Turnos', f: f.turnos, ok: tOk, falta: sinCoc ? plural(sinCoc, 'sin cocinera confirmada', 'sin cocinera confirmada') : '' },
      { id: 'menu', n: 'Menú', f: f.menu, ok: mOk, falta: sinMenu ? plural(sinMenu, 'servicio sin menú', 'servicios sin menú') : '' },
      { id: 'pedidos', n: 'Pedidos', f: f.pedidos, ok: pOk, no: !!marca && marca.estado === 'no', falta: !mOk ? 'falta el menú' : (sinRev ? plural(sinRev, 'línea sin revisar', 'líneas sin revisar') : porEnv.length ? plural(porEnv.length, 'pedido sin enviar', 'pedidos sin enviar') + ' (' + porEnv.map(function (x) { return nomGrupoPed(x.g); }).join(', ') + ')' : '') },
      { id: 'cierre', n: 'Cierre', f: f.cierre, ok: !!ci.cerrado && tres, falta: ci.cerrado ? 'ha cambiado después de cerrar: ' + faltaC : tres ? 'se marca a mano' : 'cuando estén los otros tres' }
    ];
    var man = sumaDias(hoy, 1);
    l.forEach(function (h) {
      h.bloq = prov; h.vencido = !h.ok && !prov && h.f < hoy && e.entrada > hoy;
      h.pronto = !h.ok && !prov && !h.vencido && e.entrada > hoy && (h.f === hoy || h.f === man) ? (h.f === hoy ? 'hoy' : 'mañana') : '';
    });
    return l;
  }
  function htmlHitos(e) {
    var l = hitosEvento(e);
    var venc = l.filter(function (h) { return h.vencido; });
    var html = venc.length ? '<div class="barra-roja">⏰ Esta tarea debería estar hecha: ' + esc(venc.map(function (h) { return h.n + ' (' + fechaCorta(h.f) + ')'; }).join(' · ')) + '</div>' : '';
    var pr = l.filter(function (h) { return h.pronto; });
    if (pr.length) html += '<div class="barra-ambar">⏳ ' + esc(pr.map(function (h) { return h.n + ': vence ' + h.pronto; }).join(' · ')) + '</div>';
    html += '<div class="hitos">' + l.map(function (h) {
      var cl = h.no ? 'ok no' : h.ok ? 'ok' : h.bloq ? 'bloq' : h.vencido ? 'vencido' : h.pronto ? 'pronto' : 'pend';
      var est = h.no ? 'No hace falta' : h.ok ? '✓ Hecho' : h.bloq ? 'Previsión' : h.vencido ? 'Vencido' : h.pronto ? 'Vence ' + h.pronto : 'Pendiente';
      var toca = !h.bloq, ab = toca && estado.hitoAbierto && estado.hitoAbierto.ev === e.id && estado.hitoAbierto.h === h.id;
      var dentro = '<b>' + h.n + (toca ? ' <span class="flecha-hito" aria-hidden="true">' + (ab ? '▾' : '▸') + '</span>' : '') + '</b><span>' + cap(fechaCorta(h.f)) + '</span><span class="est">' + est + '</span>';
      return toca ? '<button type="button" class="hito toca ' + cl + (ab ? ' abierto' : '') + '" aria-expanded="' + !!ab + '" title="' + esc(h.ok ? '' : h.falta) + '" onclick="A.hito(\'' + jsq(e.id) + '\',\'' + h.id + '\')">' + dentro + '</button>'
        : '<div class="hito ' + cl + '" title="' + esc(h.ok ? '' : h.falta) + '">' + dentro + '</div>';
    }).join('') + '</div>';
    var hab = estado.hitoAbierto && estado.hitoAbierto.ev === e.id ? estado.hitoAbierto.h : '';
    if (hab === 'turnos') html += panelHitoTurnos(e);
    if (hab === 'menu') html += panelHitoMenu(e);
    if (hab === 'pedidos') html += panelHitoPedidos(e, l[2]);
    if (hab === 'cierre') html += panelHitoCierre(e, l);
    var faltas = l.filter(function (h) { return !h.ok && !h.bloq && h.id !== 'cierre' && h.falta; });
    if (faltas.length) html += '<p class="sub peq" style="margin:4px 2px 0">Falta: ' + esc(faltas.map(function (h) { return h.n + ', ' + h.falta; }).join(' · ')) + '</p>';
    if (l[0].bloq) html += '<p class="sub peq" style="margin:4px 2px 0">Reserva provisional: los plazos no vencen hasta que se confirme.</p>';
    return html;
  }
  // 0.5.10: los plazos se tocan y se resuelven desde la ficha del evento
  function panelHitoTurnos(e) {
    var servs = serviciosDe(e.id).filter(function (s) { return s.turno === 'comida' || s.turno === 'cena'; });
    var html = '<div class="panel-hito">';
    if (!eventoConTurnos(e)) return html + '<p class="sub" style="margin:4px 0">Los turnos se abren cuando el evento esté confirmado.</p></div>';
    if (!servs.length) return html + '<p class="sub" style="margin:4px 0">Este evento no tiene comidas ni cenas.</p></div>';
    var yo = yoTurnos(), abS = estado.hitoServ, dia = '';
    servs.forEach(function (s) {
      if (s.fecha !== dia) { dia = s.fecha; html += '<div class="dia-hito">' + esc(cap(fechaLarga(s.fecha))) + '</div>'; }
      var x = { s: s, et: estadoTurno(s.id), ay: ayudaDe(s.id) }, tt = textoTurno(s.id), abierto = abS === s.id;
      html += '<div class="hoja-serv' + (abierto ? ' abierto' : '') + '"><button class="nodo n2 serv ' + s.turno + (abierto ? ' abierto' : '') + '" aria-expanded="' + abierto + '" onclick="A.hitoServ(\'' + jsq(s.id) + '\')">' +
        '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(turnoN(s.turno)) + '</b>' + (x.ay ? ETQ_AYUDA : '') + '</span>' +
        '<span class="etq-turno ' + tt.clase + '">' + esc(tt.txt) + '</span></button>' + (abierto ? fichaTurno(x, yo) : '') + '</div>';
    });
    return html + '</div>';
  }
  /** 0.6.8: marcar el pedido como hecho (por teléfono, en tienda…) o que no hace falta, sin pasar por la lista de la compra. */
  /** 0.8.0: lista de cierre. Turnos, Menú y Pedidos salen solos; el resto lo marca la supervisora o administración. */
  function panelHitoCierre(e, l) {
    var c = cierreEv(e.id), puede = puedoProveedores() && !eventoBloqueado(e), quien = function (m) { return m ? ' <span class="sub peq">' + esc((m.por || '') + (m.fecha ? ' · ' + fechaCorta(m.fecha) : '')) + '</span>' : ''; };
    var html = '<div class="panel-hito cierre">' + l.slice(0, 3).map(function (h) { return '<div class="ci-fila ' + (h.ok ? 'ok' : '') + '">' + (h.ok ? '✓' : '○') + ' ' + h.n + (h.ok ? (h.no ? ' <span class="sub peq">no hace falta</span>' : '') : ' <span class="sub peq">' + esc(h.falta || 'pendiente') + '</span>') + '</div>'; }).join('') +
      CIERRE.map(function (x) { return '<label class="ci-fila check"><input type="checkbox"' + (c[x[0]] ? ' checked' : '') + (puede && !c.cerrado ? '' : ' disabled') + ' onchange="A.cierreMarca(\'' + jsq(e.id) + '\',\'' + x[0] + '\',this.checked)"> ' + x[1] + quien(c[x[0]]) + '</label>'; }).join('');
    if (c.otros || (puede && !c.cerrado)) html += '<label class="campo" style="margin-top:8px"><span>Otros</span><input class="entrada" id="ciOtros" maxlength="200" value="' + esc(c.otros || '') + '"' + (puede && !c.cerrado ? '' : ' disabled') + ' placeholder="Necesidades de la casa, llaves…" onchange="A.cierreOtros(\'' + jsq(e.id) + '\',this.value)"></label>';
    if (c.cerrado) html += '<p style="margin:6px 0"><b>✓ Preparación cerrada</b>' + quien(c.cerrado) + (l[3].ok ? '' : '<br><span class="error-txt">' + esc(cap(l[3].falta)) + '</span>') + '</p>';
    if (puede) html += '<div class="fila-btns"><button class="btn mini' + (c.cerrado ? ' borde' : '') + '" onclick="A.cierreCerrar(\'' + jsq(e.id) + '\',' + !c.cerrado + ')">' + (c.cerrado ? 'Volver a abrir' : '✓ Cerrar la preparación') + '</button></div>';
    return html + '</div>';
  }
  function cierrePoner(eid, f) { if (!puedoProveedores()) { toast('Lo marcan la supervisora o administración.'); return; } var c = cierreEv(eid); f(c); Datos.ponerAjuste('meta.cierre.' + eid, c); renderQuieto(); }
  function panelHitoPedidos(e, h) {
    var m = pedidoMarcado(e.id), puede = puedoProveedores() && !eventoBloqueado(e);
    var ver = '<button class="enlace" onclick="A.ir(\'/compras/' + jsq(e.id) + '\')">Ver la compra ›</button>';
    var html = '<div class="panel-hito pedidos">';
    if (m) {
      return html + '<p style="margin:4px 0"><b>' + (m.estado === 'no' ? 'No hace falta pedido' : '✓ Pedido hecho') + '</b>' + (m.nota ? ' · ' + esc(m.nota) : '') +
        '<br><span class="sub peq">Marcado por ' + esc(m.por || '—') + (m.fecha ? ' · ' + esc(fechaCorta(m.fecha)) : '') + '</span></p>' +
        '<div class="fila-btns">' + (puede ? '<button class="btn mini borde" onclick="A.pedidoDeshacer(\'' + jsq(e.id) + '\')">Deshacer</button>' : '') + ver + '</div></div>';
    }
    var peds = pedidosEvento(e.id);
    if (peds.length) html += '<div class="ped-lista">' + peds.map(function (x) { var t = ETQ_PED[x.estado]; return '<div class="fila"><span class="izq">' + esc(nomGrupoPed(x.g)) + '</span><span class="nodo-res"><span class="r ' + t[1] + '">' + t[0] + (x.estado === 'revisar' ? ' (' + x.sinRev + ')' : '') + '</span></span></div>'; }).join('') + '</div>';
    if (h.ok) return html + '<p class="sub" style="margin:4px 0">✓ Compra revisada y pedidos enviados.</p>' + ver + '</div>';
    if (puede) html += '<p class="sub" style="margin:4px 0 8px">Si todo el pedido se hace fuera de la app, márcalo aquí de una vez. La lista de la compra no cambia.</p>' +
      '<label class="campo"><span>Nota (opcional)</span><input class="entrada" id="phNota" maxlength="120" placeholder="Por teléfono, en la tienda…"></label>' +
      '<div class="fila-btns"><button class="btn mini" onclick="A.pedidoMarcar(\'' + jsq(e.id) + '\',\'hecho\')">✓ Pedido hecho</button>' +
      '<button class="btn mini borde" onclick="A.pedidoMarcar(\'' + jsq(e.id) + '\',\'no\')">No hace falta pedido</button></div>';
    else html += '<p class="sub" style="margin:4px 0">Pendiente: ' + esc(h.falta || 'sin revisar') + '.</p>';
    return html + ver + '</div>';
  }
  function panelHitoMenu(e) {
    var sin = serviciosDe(e.id).filter(function (s) { return (s.turno === 'comida' || s.turno === 'cena') && servicioVacio(s); });
    var html = '<div class="panel-hito">';
    if (!sin.length) return html + '<p class="sub" style="margin:4px 0">✓ Todas las comidas y cenas tienen menú.</p></div>';
    return html + sin.map(function (s) {
      return '<div class="fila"><span class="izq"><b>' + esc(turnoN(s.turno)) + '</b> · ' + esc(fechaLarga(s.fecha)) + '</span>' +
        '<button class="btn mini" onclick="A.ir(\'/servicio/' + jsq(s.id) + '\')">Poner el menú</button></div>';
    }).join('') + '</div>';
  }

  function buscador(inpId, resId, fuente, elegir, crear) {
    var inp = $('#' + inpId), res = $('#' + resId); if (!inp || !res) return;
    function pinta() {
      var t = inp.value.trim(), q = norm(t);
      if (!q) { res.innerHTML = ''; return; }
      var l = fuente().filter(function (x) { return norm(x.nombre).indexOf(q) >= 0; }).sort(function (a, b) {
        var ia = norm(a.nombre).indexOf(q) === 0 ? 0 : 1, ib = norm(b.nombre).indexOf(q) === 0 ? 0 : 1;
        return (a.orden || 0) - (b.orden || 0) || ia - ib || a.nombre.localeCompare(b.nombre, 'es');
      }).slice(0, 8);
      var h = l.map(function (x) {
        return '<button type="button" class="res-bus" data-id="' + esc(x.id) + '"><span class="izq">' + esc(x.nombre) + (x.sub ? ' <span class="sub peq">' + esc(x.sub) + '</span>' : '') + '</span>' + (x.iconos || '') + '</button>';
      }).join('');
      if (!l.length) h = '<p class="sub peq" style="margin:6px 2px">Ninguno con «' + esc(t) + '».</p>';
      if (crear && !l.some(function (x) { return norm(x.nombre) === q; })) h += '<button type="button" class="enlace" data-crear="1">+ Crear «' + esc(t) + '»</button>';
      res.innerHTML = h;
      Array.prototype.forEach.call(res.querySelectorAll('[data-id]'), function (b) { b.onclick = function () { elegir(b.getAttribute('data-id')); }; });
      var c = res.querySelector('[data-crear]'); if (c) c.onclick = function () { crear(inp.value.trim()); };
    }
    inp.oninput = pinta; pinta();
  }

  /**
   * 0.6.7: campo de texto con lista propia (igual en ordenador, móvil y tablet; la lista del navegador no se abre en todos los móviles).
   * Al tocar el campo o la flecha salen todas las opciones; al escribir se filtran (sin acentos). Se puede escribir un valor nuevo.
   */
  function desplegable(inpId, opciones) {
    var inp = $('#' + inpId); if (!inp) return;
    var caja = document.createElement('div'), flecha = document.createElement('button'), lista = document.createElement('div');
    var marcada = -1, filtrar = false;
    caja.className = 'desp';
    inp.parentNode.insertBefore(caja, inp); caja.appendChild(inp);
    flecha.type = 'button'; flecha.className = 'desp-flecha'; flecha.tabIndex = -1; flecha.textContent = '▾'; flecha.setAttribute('aria-label', 'Ver la lista');
    lista.className = 'desp-lista'; lista.id = inpId + '-lista'; lista.hidden = true; lista.setAttribute('role', 'listbox');
    caja.appendChild(flecha); caja.appendChild(lista);
    inp.setAttribute('autocomplete', 'off'); inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list');
    inp.setAttribute('aria-controls', lista.id); inp.setAttribute('aria-expanded', 'false');
    function botones() { return lista.querySelectorAll('[data-v]'); }
    function cerrarLista() { lista.hidden = true; marcada = -1; inp.setAttribute('aria-expanded', 'false'); inp.removeAttribute('aria-activedescendant'); }
    function pinta() {
      var t = inp.value.trim(), q = filtrar ? norm(t) : '', todas = opciones();
      var l = todas.filter(function (o) { return !q || norm(o).indexOf(q) >= 0; });
      marcada = -1; inp.removeAttribute('aria-activedescendant');
      if (!todas.length) { cerrarLista(); return; }
      lista.innerHTML = l.map(function (o, n) {
        var si = norm(o) === norm(t);
        return '<button type="button" tabindex="-1" role="option" class="res-bus' + (si ? ' puesta' : '') + '" id="' + lista.id + '-' + n + '" aria-selected="' + si + '" data-v="' + esc(o) + '">' + esc(o) + '</button>';
      }).join('') || '<p class="sub peq">No está en la lista: se guardará «' + esc(t) + '».</p>';
      lista.hidden = false; lista.scrollTop = 0; inp.setAttribute('aria-expanded', 'true');
    }
    function abrir() {
      filtrar = false; pinta(); if (lista.hidden) return;
      var p = lista.querySelector('.puesta'); if (p) lista.scrollTop = p.offsetTop;
      aLaVista(); setTimeout(aLaVista, 350);   // otra vez cuando ya ha salido el teclado del móvil
    }
    // Si la lista queda tapada (barra de abajo o teclado), sube el campo
    function aLaVista() {
      if (lista.hidden || !document.contains(lista)) return;
      var vv = window.visualViewport, alto = vv ? vv.offsetTop + vv.height : window.innerHeight, m = $('#menu');
      if (m && !m.hidden && !inp.closest('.modal')) alto = Math.min(alto, m.getBoundingClientRect().top || alto);
      if (lista.getBoundingClientRect().bottom > alto) caja.scrollIntoView({ block: 'start' });
    }
    function elegir(v) {
      inp.value = v; cerrarLista();
      if (inp.oninput) inp.oninput.call(inp);
      inp.blur();   // en el móvil, esconde el teclado
    }
    function marca(n) {
      var bs = botones(); if (!bs.length) return;
      if (bs[marcada]) bs[marcada].classList.remove('marcada');
      marcada = (n + bs.length) % bs.length;
      bs[marcada].classList.add('marcada'); bs[marcada].scrollIntoView({ block: 'nearest' }); inp.setAttribute('aria-activedescendant', bs[marcada].id);
    }
    inp.addEventListener('focus', abrir);
    inp.addEventListener('click', function () { if (lista.hidden) abrir(); });
    inp.addEventListener('input', function () { filtrar = true; pinta(); });
    inp.addEventListener('blur', cerrarLista);
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); if (lista.hidden) abrir();
        marca(e.key === 'ArrowDown' ? marcada + 1 : marcada < 0 ? -1 : marcada - 1);
      } else if (e.key === 'Enter' && !lista.hidden) { e.preventDefault(); var b = botones()[marcada]; if (b) elegir(b.getAttribute('data-v')); else cerrarLista(); }
      else if (e.key === 'Escape' && !lista.hidden) { e.stopPropagation(); cerrarLista(); }
    });
    // Tocar la flecha o la lista no quita el foco del campo (si no, se cerraría antes de elegir)
    flecha.addEventListener('mousedown', function (e) { e.preventDefault(); });
    lista.addEventListener('mousedown', function (e) { e.preventDefault(); });
    flecha.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!lista.hidden) cerrarLista(); else if (document.activeElement === inp) abrir(); else inp.focus();
    });
    lista.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();   // está dentro de la etiqueta del campo: que no vuelva a abrirse
      var b = e.target.closest('[data-v]'); if (b) elegir(b.getAttribute('data-v'));
    });
  }

  // 0.5.10: proponer alérgenos al dar de alta un producto
  var AL_NATURAL = [
    ['gluten', /(^| )(trigo|harina|pan|panes|pan rallado|pasta|macarrones?|espaguetis?|fideos?|tallarines|lasana|canelones|cebada|centeno|avena|espelta|cuscus|semola|galletas?|bizcochos?|rebozad[oa]s?|empanad[oa]s?|picatostes|croutons?|seitan)( |$)/, /(maiz|arroz|garbanzo|sin gluten)/],
    ['crustaceos', /(^| )(gambas?|langostinos?|cigalas?|cangrejos?|bogavantes?|langostas?|carabineros?|necoras?|centollos?|quisquillas?|camarones?|krill)( |$)/],
    ['huevo', /(^| )(huevos?|clara|claras|yema|yemas|mayonesa|alioli|tortilla|merengue)( |$)/],
    ['pescado', /(^| )(pescados?|merluza|bacalao|atun|bonito|salmon|sardinas?|boquerones?|anchoas?|dorada|lubina|rape|gallo|lenguado|caballa|emperador|pez espada|rodaballo|abadejo|panga|trucha|perca|palometa|jurel|surimi)( |$)/],
    ['cacahuete', /(^| )(cacahuetes?|mani|manises)( |$)/],
    ['soja', /(^| )(soja|tofu|edamame|tempeh|miso)( |$)/],
    ['lacteos', /(^| )(leche|lacteos?|queso|quesos|yogur|yogures|nata|mantequilla|requeson|cuajada|bechamel|flan|natillas|kefir|arroz con leche)( |$)/, /(leche de (coco|almendra|avena|arroz|soja)|sin lactosa)/],
    ['frutos_cascara', /(^| )(almendras?|nuez|nueces|avellanas?|anacardos?|pistachos?|pinones?|macadamias?|pecanas?|frutos secos)( |$)/],
    ['apio', /(^| )(apio)( |$)/],
    ['mostaza', /(^| )(mostaza)( |$)/],
    ['sesamo', /(^| )(sesamo|tahin|tahini)( |$)/],
    ['sulfitos', /(^| )(vino|vinos|vinagre|sidra)( |$)/],
    ['altramuces', /(^| )(altramuz|altramuces)( |$)/],
    ['moluscos', /(^| )(mejillon|mejillones|almejas?|calamar|calamares|sepias?|pulpo|chipirones?|berberechos?|navajas?|ostras?|vieiras?|caracoles?|chocos?|puntillitas?|zamburinas?)( |$)/]
  ];
  function alergenosPorNombre(n) {
    var t = norm(n), r = [];
    AL_NATURAL.forEach(function (x) { if (x[1].test(t) && !(x[2] && x[2].test(t)) && r.indexOf(x[0]) < 0) r.push(x[0]); });
    if (/leche de soja/.test(t) && r.indexOf('soja') < 0) r.push('soja');
    if (/leche de almendra/.test(t) && r.indexOf('frutos_cascara') < 0) r.push('frutos_cascara');
    return ordenAl(r);
  }
  var OFF_AL = { 'en:gluten': 'gluten', 'en:crustaceans': 'crustaceos', 'en:eggs': 'huevo', 'en:fish': 'pescado', 'en:peanuts': 'cacahuete', 'en:soybeans': 'soja',
    'en:milk': 'lacteos', 'en:nuts': 'frutos_cascara', 'en:celery': 'apio', 'en:mustard': 'mostaza', 'en:sesame-seeds': 'sesamo',
    'en:sulphur-dioxide-and-sulphites': 'sulfitos', 'en:lupin': 'altramuces', 'en:molluscs': 'moluscos' };
  function alDeOFF(tags) {
    var r = []; (tags || []).forEach(function (t) { var a = OFF_AL[t]; if (a && r.indexOf(a) < 0) r.push(a); }); return ordenAl(r);
  }
  function buscarOFF(texto) {
    var u = 'https://search.openfoodfacts.org/search?page_size=10&langs=es' +
      '&fields=code,product_name,product_name_es,brands,allergens,traces,image_small_url&q=' + encodeURIComponent(texto);
    var limpia = function (m) { return (Array.isArray(m) ? m : [m || '']).map(function (x) { return String(x).replace(/^[a-z]{2}:/, ''); }).filter(Boolean).join(', '); };
    return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error('OFF ' + r.status); return r.json(); }).then(function (j) {
      return (j.hits || []).map(function (p) {
        var al = alDeOFF(p.allergens), tr = alDeOFF(p.traces).filter(function (a) { return al.indexOf(a) < 0; });
        return { codigo: p.code || '', nombre: p.product_name_es || p.product_name || '', marca: limpia(p.brands), img: p.image_small_url || '', al: al, tr: tr,
          sinDato: !Array.isArray(p.allergens) };
      }).filter(function (p) { return p.nombre; }).slice(0, 8);
    });
  }
  // ===== 0.9.9 · Alérgenos publicados en las webs de Makro y Unilever (catalogo-alergenos.json) =====
  var CATAL = null, catalP = null;
  /** Baja el catálogo una vez. Si no se puede, se sigue sin él (y se reintenta la próxima vez). */
  function cargarCatal() {
    if (CATAL) return Promise.resolve(CATAL);
    if (!catalP) catalP = fetch('catalogo-alergenos.json').then(function (x) { if (!x.ok) throw new Error('catálogo ' + x.status); return x.json(); }).then(function (j) {
      var de = function (n) { return j.ids.filter(function (_, k) { return n & (1 << k); }); };
      CATAL = j.p.map(function (x) {
        return { origen: 'cat', nombre: x[0], alt: x[1], marca: x[2], ref: x[3], al: ordenAl(de(x[4])), tr: ordenAl(de(x[5])), web: j.fuentes[x[6]], publica: x[7] === 'w', fecha: j.v,
          pn: palCat(x[0]), pa: palCat(x[1]), pm: palCat(x[2]) };
      });
      return CATAL;
    }).catch(function (e) { catalP = null; throw e; });
    return catalP;
  }
  var CAT_VACIAS = /^(de|del|la|el|los|las|al|con|en|sin|y|a|d|para|por|kg|g|gr|l|ml|cl|ud|uds|unidad|unidades|raciones|caja|bolsa|bote|botella|cubo|lata|brik|paquete|bandeja|estuche|contiene|total|aprox|gne|pieza|congelado|congelada|chef|premium|metro)$/;
  /** Palabras que distinguen un producto, en singular y sin medidas. */
  function palCat(t) {
    return norm(t).split(/[^a-z0-9ñ]+/).filter(function (w) { return w.length > 1 && !/^\d/.test(w) && !CAT_VACIAS.test(w); }).map(function (w) { return w.length > 4 ? w.replace(/(es|s)$/, '') .replace(/e$/, '') : w.replace(/s$/, ''); })
      .filter(function (w, k, l) { return l.indexOf(w) === k; });
  }
  function marcaCat(t) { return norm(t).split(/[^a-z0-9ñ]+/).filter(function (w) { return w.length > 1; }); }
  /** Productos del catálogo que cuadran. Cada uno lleva .cabe (0 a 1: palabras encontradas) y .sobra (palabras suyas que no se han escrito). */
  function buscarCatal(nombre, marca) {
    if (!CATAL) return [];
    var m = marcaCat(marca), ref = (String(nombre).match(/(^|\D)(\d{4,9})(\D|$)/) || [])[2], q = palCat(nombre).filter(function (w) { return m.indexOf(w) < 0 && palCat(marca).indexOf(w) < 0; });
    return CATAL.map(function (x) {
      if (ref && x.ref === ref) return Object.assign({}, x, { cabe: 1, sobra: 0 });
      var mm = marcaCat(x.marca + ' ' + x.nombre);
      if (m.length && !m.every(function (w) { return mm.indexOf(w) >= 0; })) return null;
      if (!q.length) return null;
      var mejor = null;
      [x.pn, x.pa].forEach(function (l) {
        if (!l.length) return;
        var si = q.filter(function (w) { return l.indexOf(w) >= 0; }).length, o = { cabe: si / q.length, sobra: l.filter(function (w) { return q.indexOf(w) < 0 && x.pm.indexOf(w) < 0 && m.indexOf(w) < 0; }).length };
        if (!mejor || o.cabe > mejor.cabe || o.cabe === mejor.cabe && o.sobra < mejor.sobra) mejor = o;
      });
      return mejor && mejor.cabe >= 0.5 ? Object.assign({}, x, mejor) : null;
    }).filter(Boolean).sort(function (a, b) { return b.cabe - a.cabe || a.sobra - b.sobra; });
  }
  /** El producto, solo si no hay duda: misma marca, todas las palabras y un único candidato (o varios con los mismos alérgenos). */
  function catalSeguro(nombre, marca) {
    if (!marcaCat(marca).length) return null;
    var l = buscarCatal(nombre, marca).filter(function (x) { return x.cabe === 1; });
    if (!l.length) return null;
    var ig = function (a, b) { return a.al.join() === b.al.join() && a.tr.join() === b.tr.join(); };
    if (l.every(function (x) { return ig(x, l[0]); })) return l[0];
    var ex = l.filter(function (x) { return x.sobra === 0; });
    return ex.length && ex.every(function (x) { return ig(x, ex[0]); }) ? ex[0] : null;
  }
  function tituloCat(p) { return p.nombre + (p.marca && norm(p.nombre).indexOf(norm(p.marca)) < 0 ? ' · ' + p.marca : ''); }
  /** El texto empieza como pide fuerzaFuente: «Según la web…» (3) o «Indicios…» (2). */
  function fuenteCat(p) { return (p.publica ? 'Según la web de ' : 'Indicios (ingredientes o nombre) de la web de ') + p.web + ': ' + tituloCat(p) + ' · ' + p.fecha; }
  /** Lo que se propone a un producto nuevo: web de Makro o Unilever y, si no está, por el nombre. { al, tr, fuente, cat } */
  function alDeNuevo(nombre, marca, cong) {
    var c = catalSeguro(nombre, marca), nat = esNatural({ nombre: nombre, marca: marca, congelado: cong }) && alergenosTipicos(nombre).join() === alergenosPorNombre(nombre).join();
    if (c) { var t = c.publica ? [] : alergenosTipicos(nombre).filter(function (a) { return c.al.indexOf(a) < 0; }); return { al: ordenAl(c.al.concat(t)), tr: c.tr.filter(function (a) { return t.indexOf(a) < 0; }), fuente: fuenteCat(c), cat: c }; }
    return { al: nat ? alergenosPorNombre(nombre) : alergenosTipicos(nombre), tr: [], fuente: (nat ? 'Por el nombre' : 'Probable por el nombre') + ' · ' + hoyT(), cat: null };
  }
  /** Producto nuevo: al escribir nombre o marca, busca y marca los alérgenos. No toca lo que la persona haya marcado o quitado a mano. */
  function alSolo(s) {
    if (!s || s.id !== 'nuevo' && s.id !== 'rapido') return;
    var n = (s.b.nombre || '').trim(), m = (s.b.marca || '').trim(), clave = norm(n) + '|' + norm(m) + '|' + !!s.b.congelado;
    if (n.length < 3 || s.solo && s.solo.clave === clave || s.manual) return;
    if (!s.solo && s.tocado) {   // ya se ha marcado a mano: se enseña, sin marcar nada
      if (!s.prop && CATAL) { var c0 = catalSeguro(n, m); if (c0) { s.prop = { origen: 'cat', titulo: tituloCat(c0), al: c0.al, tr: c0.tr, marca: c0.marca, web: c0.web, publica: c0.publica, fuente: fuenteCat(c0) }; pintaZonaAl(s); } }
      return;
    }
    var pon = function (x, estado) {
      if (s.solo) { s.sel = quitaLista(s.sel, s.solo.al); s.tr = quitaLista(s.tr, s.solo.tr); }
      var t = s.tocado || {}, a = x.al.filter(function (k) { return !t[k] && s.sel.indexOf(k) < 0; });
      a.forEach(function (k) { s.sel.push(k); });
      var tr = window.CONFIG.TRAZAS ? x.tr.filter(function (k) { return !t['t:' + k] && s.sel.indexOf(k) < 0 && s.tr.indexOf(k) < 0; }) : [];
      tr.forEach(function (k) { s.tr.push(k); }); s.tr = quitaLista(s.tr, a);
      s.solo = { clave: clave, al: a, tr: tr, x: x, estado: estado };
      s.fuente = x.al.length || x.tr.length || x.cat || x.off ? x.fuente : ''; s.off = x.codigo || '';
      pintaZonaAl(s);
    };
    var base = function () {
      var x = alDeNuevo(n, m, s.b.congelado), dudas = x.cat || !m ? [] : buscarCatal(n, m).filter(function (c) { return c.cabe === 1; });
      x.dudas = dudas.length;
      var falta = !x.cat && !dudas.length && !!m; pon(x, falta ? 'buscando' : '');
      if (!falta) return;
      buscarProductoOFF({ nombre: n, marca: m }).then(function (p) {
        if (!s.solo || s.solo.clave !== clave || A._ing !== s) return;
        if (p) pon({ al: ordenAl(p.al.concat(x.al.filter(function (a) { return p.al.indexOf(a) < 0; }))), tr: p.tr.filter(function (a) { return x.al.indexOf(a) < 0; }), fuente: 'Open Food Facts: ' + p.nombre + (p.marca ? ' · ' + p.marca : '') + ' · ' + hoyT(), off: p, codigo: p.codigo, dudas: 0 }, '');
        else { s.solo.estado = ''; pintaZonaAl(s); }
      }).catch(function () { if (s.solo && s.solo.clave === clave) { s.solo.estado = 'sinred'; pintaZonaAl(s); } });
    };
    if (CATAL) base(); else cargarCatal().catch(function () {}).then(function () { if (A._ing === s) base(); });
  }
  // Si se sale del campo tocando un botón, primero va ese toque: repintar a la vez lo perdería
  var tocando = false;
  document.addEventListener('pointerdown', function () { tocando = true; }, true);
  ['pointerup', 'pointercancel'].forEach(function (t) { document.addEventListener(t, function () { setTimeout(function () { tocando = false; }, 30); }, true); });
  function trasToque(fn) { var n = 0; (function ve() { if (tocando && n++ < 40) setTimeout(ve, 40); else fn(); })(); }
  function quitaLista(l, q) { return l.filter(function (a) { return q.indexOf(a) < 0; }); }
  function pintaZonaAl(s) { var z = $('#alZona'); if (z && A._ing === s && s.zona) z.innerHTML = s.zona(); }
  function htmlSolo(s) {
    var o = s.solo; if (!o || s.prop) return '';
    var x = o.x, h = '<div class="propuesta">';
    if (x.cat || x.off) {
      h += '<b>Encontrado: ' + esc(x.cat ? tituloCat(x.cat) : x.off.nombre) + '</b> <span class="sub peq">(' + (x.cat ? 'web de ' + esc(x.cat.web) : 'Open Food Facts') + ')</span><br>';
      if (x.cat && !x.cat.publica) h += '<span class="sub peq">La web no da la lista de alérgenos: salen de sus ingredientes y del nombre.</span><br>';
    } else if (x.dudas) h += '<b>Hay varios productos parecidos con alérgenos distintos.</b> Pulsa «Buscar nombre y marca» y elige el tuyo.<br>';
    else h += '<b>' + (s.b.marca ? 'No está en las webs: por el nombre.' : 'Por el nombre.') + '</b>' + (s.b.marca ? '' : ' <span class="sub peq">Si es comercial, escribe la marca y lo busco.</span>') + '<br>';
    h += x.al.length ? 'Marcados: ' + iconosDe(x.al, 'p') + ' <span class="sub">' + esc(nombresAl(x.al)) + '</span>' : x.cat && x.cat.publica ? 'No declara alérgenos.' : 'No se ve ninguno, pero puede tenerlos: mira la etiqueta.';
    if (x.tr.length) h += '<br>Trazas: <span class="sub">' + esc(nombresAl(x.tr)) + '</span>';
    if (o.estado === 'buscando') h += '<br><span class="sub peq">Buscando en Open Food Facts…</span>';
    if (o.estado === 'sinred') h += '<br><span class="sub peq">No se ha podido consultar Open Food Facts.</span>';
    return h + '<br><span class="sub peq">Es una ayuda: comprueba la etiqueta y cambia lo que haga falta.</span></div>';
  }
  // ===== 0.6.5 · Formatos de compra (uno por proveedor y presentación), familias y alérgenos claros / en duda =====
  /** Formatos del ingrediente. Si aún no tiene lista, el único formato es el de las columnas de siempre (el habitual). */
  function formatosDe(i) {
    if (!i) return [];
    if (Array.isArray(i.formatos) && i.formatos.length) return i.formatos.map(function (f) { return Object.assign({}, f); });
    return [{ id: 'f1', proveedor: i.proveedor || '', presentacion: i.presentacion || '', cantPres: Number(i.cantPres) || 0, precio: Number(i.precio) || 0,
      precioFecha: i.precioFecha || '', marca: i.marca || '', ref: '', activo: true, habitual: true }];
  }
  function formatoHabitual(i) {
    var l = formatosDe(i), act = l.filter(function (f) { return f.activo !== false; });
    return act.filter(function (f) { return f.habitual; })[0] || act[0] || l[0] || null;
  }
  /** Guarda la lista en el ingrediente: un solo habitual (activo) y sus datos copiados a las columnas de siempre (la hoja se sigue leyendo igual). */
  function ponerFormatos(i, lista) {
    lista = (lista || []).filter(Boolean);
    if (!lista.length) return i;
    var act = lista.filter(function (f) { return f.activo !== false; });
    var h = act.filter(function (f) { return f.habitual; })[0] || act[0] || lista[0];
    lista.forEach(function (f) { f.habitual = f === h; f.cantPres = Number(f.cantPres) || 0; f.precio = Math.round((Number(f.precio) || 0) * 100) / 100; });
    i.formatos = lista;
    i.proveedor = h.proveedor || ''; i.presentacion = h.presentacion || ''; i.cantPres = h.cantPres; i.precio = h.precio;
    i.precioFecha = h.precio > 0 ? (h.precioFecha || '') : ''; i.marca = h.marca || '';
    if (i.proveedor && i.proveedorTxt) delete i.proveedorTxt;
    return i;
  }
  function idFormatoNuevo(lista) { var n = 1; while (lista.some(function (f) { return f.id === 'f' + n; })) n++; return 'f' + n; }
  function uBase(u) { return u === 'g' ? 'kg' : u === 'ml' ? 'l' : 'ud.'; }
  /** Precio comparable: €/kg, €/l o €/ud. */
  function precioBase(f, u) { if (!f || !(f.precio > 0) || !(f.cantPres > 0)) return null; return u === 'ud.' ? f.precio / f.cantPres : f.precio / f.cantPres * 1000; }
  function nombreProv(id) { var p = id ? Datos.unoTodo('proveedores', id) : null; return p ? p.nombre : ''; }
  /** Ingrediente tal como se compra en un evento: con el formato elegido en esa línea («Pedir a…») o el habitual. */
  function ingLinea(eid, k) {   // 0.9.9: lo que se compra en esa línea (puede ser otro producto «solo esta vez»)
    var c = Datos.uno('compras', idCompra(eid, k)), x = c && c.cambio ? Datos.uno('ingredientes', c.cambio) : null; return x || ingrediente(k);
  }
  function ingC(eid, k) {
    var i = ingLinea(eid, k); if (!i) return i;
    var c = Datos.uno('compras', idCompra(eid, k)), fid = c && c.formato;
    if (!fid) return i;
    var f = formatosDe(i).filter(function (x) { return x.id === fid && x.activo !== false; })[0];
    if (!f || f.habitual) return i;
    var o = Object.assign({}, i, { proveedor: f.proveedor, presentacion: f.presentacion, cantPres: f.cantPres, precio: f.precio, precioFecha: f.precioFecha, marca: f.marca });
    o._formato = f.id;
    return o;
  }
  function formatoDeLinea(eid, k) { var i = ingC(eid, k); if (!i) return null; var b = ingLinea(eid, k), l = formatosDe(b); return l.filter(function (f) { return f.id === i._formato; })[0] || formatoHabitual(b); }

  // Alérgenos: «claro» (producto natural o con cortes simples: directo), «duda» (a confirmar con la etiqueta) y «confirmado».
  var AL_NO_CLARO = /(^| )(congelad[oa]s?|ultracongelad[oa]s?|empanad[oa]s?|empanadillas?|rebozad[oa]s?|cocid[oa]s?|conserva|en lata|lata|latas|bote|botes|tarro|salsa|salsas|preparad[oa]s?|precocinad[oa]s?|elaborad[oa]s?|ahumad[oa]s?|marinad[oa]s?|fritos?|fritas?|caldo|caldos|pastilla|sazonador|relleno|rellena|nuggets?|varitas?|croquetas?|hamburguesas?|salchichas?|embutidos?|chorizo|salchichon|fiambre|jamon cocido|pavo cocido|mortadela|galletas?|bollos?|bolleria|masa|masas|hojaldre|helados?|tartas?|postres?|mayonesa|ketchup|tomate frito|pure|cremas?|sopas?|concentrado|polvo|sobre|sobres|mezcla|surtido|aliñ[oa]d[oa]s?|light|bebida|refresco|zumo)( |$)/;
  var AL_ES_NATURAL = /(^| )(huevos?|leche|arroz|lentejas?|garbanzos?|alubias?|judias?|habas?|guisantes?|patatas?|cebollas?|cebolletas?|ajos?|puerros?|zanahorias?|calabacin(es)?|calabazas?|berenjenas?|pimientos?|tomates?|lechugas?|escarolas?|espinacas?|acelgas?|coles?|coliflor(es)?|brocoli|repollo|lombarda|alcachofas?|esparragos?|champinones?|setas?|pepinos?|apio|nabos?|remolachas?|maiz|manzanas?|peras?|platanos?|naranjas?|mandarinas?|limon(es)?|uvas?|melon(es)?|sandias?|fresas?|kiwis?|pinas?|melocotones?|ciruelas?|cerezas?|aguacates?|mangos?|higos?|granadas?|pollo|pavo|ternera|vaca|buey|cerdo|cordero|conejo|cabrito|carne|lomo|solomillo|costillas?|chuletas?|pechugas?|muslos?|contramuslos?|alitas?|higado|pescados?|merluza|bacalao|atun|bonito|salmon|sardinas?|boquerones?|dorada|lubina|rape|gallo|lenguado|caballa|emperador|rodaballo|abadejo|trucha|jurel|gambas?|langostinos?|mejillones?|almejas?|calamar(es)?|sepias?|pulpo|chipirones?|almendras?|nueces|nuez|avellanas?|pinones?|cacahuetes?|harina|azucar|sal|aceite|vinagre|pan|perejil|cilantro|albahaca|oregano|laurel|tomillo|romero|pimienta|pimenton|comino|canela|agua)( |$)/;
  /** Producto natural o con cortes simples (en rodajas, filetes, troceado…) sin marca ni congelar: sus alérgenos salen directos del nombre. */
  function esNatural(i) {
    if (!i) return false;
    var t = norm(i.nombre || '');
    if (i.congelado || String(i.marca || '').trim()) return false;
    if (AL_NO_CLARO.test(t)) return false;
    return AL_ES_NATURAL.test(t);
  }
  function estadoAl(i) { if (!i) return ''; if (i.revisar) return 'duda'; if (i.revEtiqueta) return 'confirmado'; return 'claro'; }
  /** 0.15.0: solo la supervisora o administración quitan un alérgeno ya puesto; las demás pueden añadir. true = se ha conservado alguno. */
  function conservarAl(i, s) {
    if (puedoConfirmarAl()) return false;
    var falta = (i.alergenos || []).filter(function (a) { return (s.sel || []).indexOf(a) < 0; }), traz = (i.trazas || []).filter(function (a) { return (s.tr || []).indexOf(a) < 0 && (s.sel || []).indexOf(a) < 0 && falta.indexOf(a) < 0; });
    if (!falta.length && !traz.length) return false;
    s.sel = (s.sel || []).concat(falta); s.tr = (s.tr || []).concat(traz);
    setTimeout(function () { toast('Los alérgenos que ya tenía se conservan: solo los quitan la supervisora o administración.'); }, 900);
    return true;
  }
  function puedoConfirmarAl() { return puedoProveedores(); }   // administración y supervisora
  /** 0.9.3: ingredientes sin confirmar que están en algún plato: { i, usos: [{ s, p }] por fecha, para: [comensales con ración especial], platos }. */
  function alProximos() {
    var hoy = hoyT(), m = {}, pon = function (iid) { if (iid in m) return m[iid]; var i = Datos.uno('ingredientes', iid); return (m[iid] = i && ingSinConfirmar(i) ? { i: i, usos: [], para: [], platos: [] } : null); };
    Datos.lista('platos').forEach(function (p) { (p.ingredientes || []).forEach(function (x) { var o = pon(x.ing); if (o && o.platos.indexOf(p.nombre) < 0) o.platos.push(p.nombre); }); });
    serviciosVivos().filter(function (s) { var e = evento(s.evento); return s.fecha >= hoy && e && eventoConMenu(e); }).sort(function (a, b) { return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : a.turno === b.turno ? 0 : a.turno === 'comida' ? -1 : 1; }).forEach(function (s) {
      var usa = function (pid, cod) { var p = plato(pid); (p && p.ingredientes || []).forEach(function (x) { var o = pon(x.ing); if (!o) return; if (!o.usos.some(function (u) { return u.s.id === s.id && u.p === p; })) o.usos.push({ s: s, p: p }); if (cod && o.para.indexOf(cod) < 0) o.para.push(cod); }); };
      platosServicio(s).forEach(function (x) { usa(x.id, ''); });
      (s.especiales || []).forEach(function (es) { (es.platos || []).forEach(function (pid) { usa(pid, es.comensal); }); });
    });
    var f = function (x) { return x.usos.length ? x.usos[0].s.fecha : '9'; };
    return Object.keys(m).map(function (k) { return m[k]; }).filter(Boolean).sort(function (a, b) { return f(a) < f(b) ? -1 : f(a) > f(b) ? 1 : a.i.nombre.localeCompare(b.i.nombre, 'es'); });
  }
  /** 0.9.7: por comprobar de verdad = sin confirmar y en algún plato. El resto del catálogo no lleva avisos. */
  function porComprobar(i) { return !!usadosEnPlatos()[i.id] && ingSinConfirmar(i); }
  function catalogoSinVer() { return Datos.lista('ingredientes').filter(function (i) { return i.revisar && !noAlimento(i); }); }
  /** Nombres parecidos (para no crear dos veces lo mismo). */
  function ingParecidos(nombre, excepto) {
    var t = norm(nombre || '').trim(); if (t.length < 3) return [];
    var pal = t.split(' ').filter(function (w) { return w.length >= 4; });
    return Datos.lista('ingredientes').filter(function (i) {
      if (i.id === excepto) return false;
      var n = norm(i.nombre);
      if (n === t || n.indexOf(t) >= 0 || t.indexOf(n) >= 0) return true;
      return pal.length && pal[0] === n.split(' ')[0];
    }).slice(0, 6);
  }
  function familiasIng() {
    var s = {}; Datos.lista('ingredientes').forEach(function (i) { var f = String(i.familia || '').trim(); if (f) s[f] = 1; });
    return Object.keys(s).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  }
  /** Une dos ingredientes repetidos: platos, compras, desayuno estándar y formatos pasan al que se queda; el otro se elimina. */
  function unirIngredientes(idSale, idQueda) {
    var o = Datos.uno('ingredientes', idSale), d = Datos.uno('ingredientes', idQueda);
    if (!o || !d || o.id === d.id) return null;
    var r = { platos: 0, compras: 0 };
    var alAntes = JSON.stringify(ordenAl(d.alergenos || []));
    // 1. El ingrediente que se queda recibe formatos, alérgenos, trazas y lo que le falte
    var lf = formatosDe(d), lo = formatosDe(o).map(function (f) { var g = Object.assign({}, f); g.id = idFormatoNuevo(lf); g.habitual = false; lf.push(g); return g; });
    ponerFormatos(d, lf);
    d.alergenos = ordenAl((d.alergenos || []).concat((o.alergenos || []).filter(function (a) { return (d.alergenos || []).indexOf(a) < 0; })));
    if (o.trazas || d.trazas) d.trazas = ordenAl((d.trazas || []).concat((o.trazas || []).filter(function (a) { return (d.trazas || []).indexOf(a) < 0 && d.alergenos.indexOf(a) < 0; })));
    if (o.revisar) d.revisar = true;
    ['hojaNec', 'familia', 'notas'].forEach(function (k) { if (!d[k] && o[k]) d[k] = o[k]; });
    if (d.hojaNec && !d.ordenNec && o.ordenNec) d.ordenNec = o.ordenNec;
    Datos.poner('ingredientes', d);
    var alCambia = JSON.stringify(d.alergenos) !== alAntes;
    // 2. Platos
    Datos.lista('platos').forEach(function (p) {
      if (!(p.ingredientes || []).some(function (x) { return x.ing === o.id; })) return;
      var ya = p.ingredientes.filter(function (x) { return x.ing === d.id; })[0], l = [];
      p.ingredientes.forEach(function (x) {
        if (x.ing !== o.id) { l.push(x); return; }
        if (ya) ya.cant = (Number(ya.cant) || 0) + (Number(x.cant) || 0); else { ya = { ing: d.id, cant: x.cant }; l.push(ya); }
      });
      p.ingredientes = l;
      if (alCambia && p.estado === 'aprobado') p.estado = 'pendiente';
      Datos.poner('platos', p); r.platos++;
    });
    // 3. Líneas de compra (su ID lleva el ingrediente: se crea la del que se queda si no existe)
    Datos.lista('compras').filter(function (c) { return c.ing === o.id; }).forEach(function (c) {
      var nid = idCompra(c.evento, d.id);
      if (!Datos.uno('compras', nid)) { var n = Object.assign({}, c); n.id = nid; n.ing = d.id; delete n.formato; delete n.mod; delete n.por; Datos.poner('compras', n); }
      Datos.borrar('compras', c.id); r.compras++;
    });
    // 4. Desayuno estándar
    var des = Datos.ajuste('desayuno.estandar');
    if (Array.isArray(des) && des.some(function (x) { return x && x.ing === o.id; })) {
      var dl = [];
      des.forEach(function (x) { if (!x) return; if (x.ing !== o.id) { dl.push(x); return; } var y = dl.filter(function (z) { return z.ing === d.id; })[0] || des.filter(function (z) { return z && z.ing === d.id; })[0]; if (y) y.cant = (Number(y.cant) || 0) + (Number(x.cant) || 0); else dl.push({ ing: d.id, cant: x.cant }); });
      Datos.ponerAjuste('desayuno.estandar', dl);
    }
    // 5. Fuera el repetido
    Datos.borrar('ingredientes', o.id, { unidoCon: d.id });
    r.formatos = lo.length;
    return r;
  }

  // ===== 0.9.9 · Platos e ingredientes repetidos =====
  /** Cambia servicios sin tocar dos veces el mismo registro: primero los comunes (copian a las reservas unidas) y luego lo que quede. Los cerrados no se tocan. */
  function porServicioUnico(fn) {
    var n = 0, l = Datos.lista('servicios').filter(function (s) { var e = evento(s.evento); return e && !eventoBloqueado(e); }), comun = function (s) { return servComun(s).id === s.id; };
    l.filter(comun).concat(l.filter(function (s) { return !comun(s); })).forEach(function (x) { var s = Datos.uno('servicios', x.id); if (s && fn(s)) { Datos.poner('servicios', s); n++; } });   // se vuelve a leer: la copia de las unidas ya está puesta
    return n;
  }
  function claveRep(t) {
    return norm(t).split(/[^a-z0-9ñ]+/).filter(function (w) { return w && !/^(de|del|la|el|los|las|al|con|en|y|a|para)$/.test(w); }).map(function (w) { return w.length > 3 ? w.replace(/s$/, '').replace(/e$/, '') : w; }).join(' ');
  }
  function gruposRep(lista, clave, mejor) {
    var g = {}; lista.forEach(function (x) { var k = clave(x); if (k) (g[k] = g[k] || []).push(x); });
    return Object.keys(g).filter(function (k) { return g[k].length > 1; }).map(function (k) { return g[k].sort(mejor); }).sort(function (a, b) { return a[0].nombre.localeCompare(b[0].nombre, 'es'); });
  }
  function platosRepetidos() {
    var ms = Datos.lista('menus'), u = {}; Datos.lista('platos').forEach(function (p) { u[p.id] = usosPlato(p.id) + ms.filter(function (m) { return platosDeMenu(m).some(function (x) { return x.id === p.id; }); }).length; });
    return gruposRep(Datos.lista('platos'), function (p) { return claveRep(p.nombre); }, function (a, b) { return (b.estado === 'aprobado') - (a.estado === 'aprobado') || u[b.id] - u[a.id]; }).map(function (l) { l.usos = l.map(function (p) { return u[p.id]; }); return l; });
  }
  function ingRepetidos() {
    var u = {}; Datos.lista('platos').forEach(function (p) { (p.ingredientes || []).forEach(function (x) { u[x.ing] = (u[x.ing] || 0) + 1; }); });
    return gruposRep(Datos.lista('ingredientes'), function (i) { return claveRep(i.nombre) + '|' + i.unidad; }, function (a, b) { return (u[b.id] || 0) - (u[a.id] || 0) || (b.revEtiqueta ? 1 : 0) - (a.revEtiqueta ? 1 : 0) || (b.proveedor ? 1 : 0) - (a.proveedor ? 1 : 0); }).map(function (l) { l.usos = l.map(function (i) { return u[i.id] || 0; }); return l; });
  }
  /** Une dos platos repetidos: menús, comidas, raciones especiales y carteles pasan al que se queda; el otro se elimina. */
  function unirPlatos(idSale, idQueda) {
    var o = Datos.uno('platos', idSale), d = Datos.uno('platos', idQueda); if (!o || !d || o.id === d.id) return null;
    var r = { menus: 0, servicios: 0 }, otrosAl = alergenosPlato(o).slice().sort().join() !== alergenosPlato(d).slice().sort().join();
    var cambia = function (l) { var v = []; (l || []).forEach(function (x) { x = x === o.id ? d.id : x; if (v.indexOf(x) < 0) v.push(x); }); return v; };
    var enCursos = function (pl) { var si = false; CURSOS.forEach(function (c) { if (((pl || {})[c.id] || []).indexOf(o.id) >= 0) { pl[c.id] = cambia(pl[c.id]); si = true; } }); return si; };
    Datos.lista('menus').forEach(function (m) { if (enCursos(m.platos)) { Datos.poner('menus', m); r.menus++; } });
    r.servicios = porServicioUnico(function (s) {
      var si = enCursos(s.platos); (s.especiales || []).forEach(function (es) { if ((es.platos || []).indexOf(o.id) >= 0) { es.platos = cambia(es.platos); si = true; } });
      if (si && otrosAl && (s.especiales || []).length) s.revisarEsp = true; return si;
    });
    Datos.lista('carteles').forEach(function (k) { var a = 'plato:' + o.id, b = 'plato:' + d.id; if (k.textos && k.textos[a]) { if (!k.textos[b]) k.textos[b] = k.textos[a]; delete k.textos[a]; Datos.poner('carteles', k); } });
    Datos.lista('platos').forEach(function (p) { if (p.varianteDe === o.id) { p.varianteDe = p.id === d.id ? '' : d.id; Datos.poner('platos', p); } });
    Datos.borrar('platos', o.id, { unidoCon: d.id });
    return r;
  }
  function vDuplicados() {
    titulo('Repetidos', '/mas');
    if (!esAdmin()) { pintar('<div class="vacio">Solo administración une repetidos.</div>'); return; }
    var P = platosRepetidos(), I = ingRepetidos(), sel = estado.rep || (estado.rep = {});
    A._rep = { p: P, i: I };
    var det = function (t, x) {
      if (t === 'p') return (x.ingredientes || []).map(function (y) { var i = ingrediente(y.ing); return (i ? i.nombre : '¿?') + ' ' + num(y.cant) + (i ? ' ' + i.unidad : ''); }).join(', ');
      return [x.marca, nombreProv(x.proveedor), x.presentacion, x.alergenos.length ? nombresAl(x.alergenos) : 'sin alérgenos marcados', x.revEtiqueta ? 'etiqueta revisada' : ''].filter(Boolean).join(' · ');
    };
    var bloque = function (t, l) {
      return l.map(function (g) {
        var k = t + g[0].id, o = sel[k] || (sel[k] = { q: g[0].id, no: false });
        return '<div class="tarjeta fina"><label class="check"><input type="checkbox"' + (o.no ? '' : ' checked') + ' onchange="A.repMarca(\'' + jsq(k) + '\',this.checked)"> <b>Unir estos ' + g.length + '</b></label><p class="sub peq" style="margin:0">¿Cuál se queda?</p>' + g.map(function (x, n) {
          return '<label class="opcion"><input type="radio" name="rp-' + esc(k) + '" ' + (o.q === x.id ? 'checked' : '') + ' onchange="A.repQueda(\'' + jsq(k) + '\',\'' + jsq(x.id) + '\')"> <span><b>' + esc(x.nombre) + '</b> <span class="sub peq">' + (g.usos[n] ? 'se usa ' + plural(g.usos[n], 'vez', 'veces') : 'sin usar') + '</span><br><span class="sub peq">' + esc(det(t, x)) + '</span></span></label>';
        }).join('') + '</div>';
      }).join('');
    };
    var n = P.length + I.length;
    pintar((n ? '<div class="btns-arriba"><button class="btn" onclick="A.repUnir()">Unir los marcados</button></div><p class="sub">El que se queda sustituye a los demás en los menús, las comidas, las raciones especiales, los carteles, los platos y la compra. Los eventos cerrados no cambian.</p>' : '<div class="vacio">No hay platos ni ingredientes repetidos.</div>') +
      (P.length ? '<h3>Platos · ' + P.length + '</h3>' + bloque('p', P) : '') + (I.length ? '<h3>Ingredientes · ' + I.length + '</h3><p class="sub peq">Se suman los alérgenos y los proveedores de los dos. No se juntan los que tienen unidades distintas.</p>' + bloque('i', I) : ''));
  }
  function htmlProponerAl(s, i) {
    var pleg = !!i && 'prAb' in s;   // 0.16.0: en la ficha de uno que ya existe, plegado; con una propuesta a la vista, abierto
    var h = (pleg ? '<details class="tarjeta fina pleg prop-al"' + (s.prop || s.solo || s.fuente || s.prAb ? ' open' : '') + ' ontoggle="A._ing&&(A._ing.prAb=this.open)"><summary><span class="izq"><b>¿No sabes cuáles?</b><br><span class="sub">' + (i.alFuente ? 'Origen: ' + esc(i.alFuente) : 'Proponer por el nombre o buscar en internet') + '</span></span></summary>' : '<div class="tarjeta fina prop-al">') + '<span class="sub peq">' + (pleg ? '' : '¿No sabes cuáles? ') + '<b>Natural</b> (fruta, verdura, carne, pescado…): por el nombre. <b>Elaborado o comercial</b>: búscalo por nombre y marca (webs de Makro y Unilever, y Open Food Facts).</span>' +
      '<div class="acciones"><button type="button" class="btn mini sec" onclick="A.alNatural()">Por el nombre</button><button type="button" class="btn mini borde" onclick="A.alOFF()">Buscar nombre y marca</button></div>';
    var p = s.prop;
    if (p) {
      h += '<div class="propuesta"><b>' + (p.origen === 'off' ? 'Open Food Facts: ' : p.origen === 'cat' ? 'Web de ' + esc(p.web) + ': ' : 'Por el nombre: ') + esc(p.titulo) + '</b><br>';
      if (p.al.length) h += 'Contiene: ' + iconosDe(p.al, 'p') + ' <span class="sub">' + esc(nombresAl(p.al)) + '</span>';
      else h += p.origen === 'cat' ? (p.publica ? 'No declara alérgenos.' : 'La web solo da los ingredientes y no se ve ninguno: mira la etiqueta.') : p.origen === 'off' ? (p.sinDato ? 'Este producto no tiene datos de alérgenos: míralos en la etiqueta.' : 'No declara alérgenos.') : 'No reconozco alérgenos en el nombre. Si es un producto natural sin elaborar, lo normal es que no tenga; si es comercial, búscalo por nombre y marca.';
      if (p.tr && p.tr.length) h += '<br>Puede contener trazas de: <span class="sub">' + esc(nombresAl(p.tr)) + '</span>';
      h += '<div class="acciones">' + (p.al.length || p.origen === 'cat' || (window.CONFIG.TRAZAS && p.tr && p.tr.length) ? '<button type="button" class="btn mini ok" onclick="A.alAplicar()">Marcar estos</button>' : '') +
        '<button type="button" class="btn mini borde" onclick="A.alDescartar()">Descartar</button></div>' +
        '<span class="sub peq">Es una ayuda: comprueba la etiqueta. Al guardar, quedará «Revisa la etiqueta» hasta que pulses «Etiqueta revisada».</span></div>';
    } else if (s.solo) h += htmlSolo(s);
    else if (s.fuente) h += '<p class="sub peq" style="margin:6px 0 0">Propuesta aplicada (' + esc(s.fuente) + '). Guarda para conservarla.</p>';
    else if (i && i.alFuente) h += '<p class="sub peq" style="margin:6px 0 0">Alérgenos propuestos: ' + esc(i.alFuente) + '.</p>';
    return h + (pleg ? '</details>' : '</div>');
  }


  // ===== 0.5.13 · Vista reducida (cocineras y pinches) =====
  var RUTAS_REDUCIDA = ['eventos', 'turnos', 'mas', 'hoja', 'imprimir-receta', 'ayuda', 'guia', 'sugerencias'];
  function vistaReducida() {
    if (!HOJA || !Datos.haySesion()) return false;
    var p = (Datos.persona() || {}).papel;
    return (p === 'cocinera' || p === 'pinche') && Datos.ajuste('vista.reducida') !== false;
  }
  function pintarMenuReducido() {
    var red = vistaReducida();
    $$('#menu button').forEach(function (b) { b.hidden = red && ['eventos', 'turnos', 'mas'].indexOf(b.dataset.ir) < 0; });
    document.body.classList.toggle('reducida', red);
  }

  // ===== 0.5.13 · Plazos (Administración) =====
  function vPlazos() {
    if (!esAdmin()) { ir('/mas'); return; }
    titulo('Plazos de cada evento', '/mas');
    var ej = null, hoy = hoyT();
    Datos.lista('eventos').filter(function (e) { return eventoConMenu(e) && e.entrada > hoy; }).sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; }).some(function (e) { ej = e; return true; });
    var nombres = { turnos: 'Turnos', menu: 'Menú', pedidos: 'Pedidos', cierre: 'Cierre' };
    var html = '<p class="sub">Cada plazo se cuenta en <b>días antes del primer día</b> del evento. El día antes sale en ámbar («vence mañana», «vence hoy») y, si pasa sin hacerse, en rojo.</p><div class="tarjeta fina">' +
      ['turnos', 'menu', 'pedidos', 'cierre'].map(function (k) {
        return '<div class="fila"><span class="izq"><b>' + nombres[k] + '</b></span><span class="der plazo-num"><input class="entrada" type="number" min="0" max="60" inputmode="numeric" id="pz-' + k + '" value="' + diasPlazo(k) + '"> días antes</span></div>';
      }).join('') + '</div>';
    if (ej) {
      var f = fechasHitos(ej);
      html += '<p class="sub peq">Ejemplo con <b>' + esc(nombreEv(ej)) + '</b> (empieza el ' + fechaLarga(ej.entrada) + '): turnos ' + fechaCorta(f.turnos) + ' · menú ' + fechaCorta(f.menu) + ' · pedidos ' + fechaCorta(f.pedidos) + ' · cierre ' + fechaCorta(f.cierre) + '.</p>';
    }
    html += '<div class="btns-arriba"><button class="btn" onclick="A.guardarPlazos()">Guardar</button><button class="btn borde" onclick="A.plazosDefecto()">Volver a los de siempre (5 · 4 · 4 · 3)</button></div>';
    pintar(html);
  }

  // ===== 0.5.13 · Necesidades de la casa (reposición semanal) =====
  function lunesDe(t) { var d = fechaD(t).getDay(); return sumaDias(t, d === 0 ? -6 : 1 - d); }
  function evNec(lunes) { return 'casa-' + lunes; }
  function lineasNec(lunes) {
    var ev = evNec(lunes);
    return Datos.lista('compras').filter(function (c) { return c.evento === ev; }).map(function (c) { return { c: c, i: ingrediente(c.ing) }; })
      .filter(function (x) { return x.i; }).sort(function (a, b) { return ordenCategoria(a.i.categoria || 'Otros', b.i.categoria || 'Otros') || a.i.nombre.localeCompare(b.i.nombre, 'es'); });
  }
  function vNecesidades(l) {
    if (!esAdmin()) { ir('/mas'); return; }
    var lunes = l && /^\d{4}-\d{2}-\d{2}$/.test(l) ? lunesDe(l) : lunesDe(hoyT()), dom = sumaDias(lunes, 6);
    titulo('Necesidades de la casa', '/mas');
    var ls = lineasNec(lunes), pend = ls.filter(function (x) { return !x.c.hecho; }).length;
    var html = '<div class="semana-nec"><button class="btn mini borde" onclick="A.ir(\'/necesidades/' + sumaDias(lunes, -7) + '\')" aria-label="Semana anterior">‹</button>' +
      '<b>Semana del ' + fechaCorta(lunes) + ' al ' + fechaCorta(dom) + '</b>' +
      '<button class="btn mini borde" onclick="A.ir(\'/necesidades/' + sumaDias(lunes, 7) + '\')" aria-label="Semana siguiente">›</button></div>' +
      '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/necesidades-hoja/' + lunes + '\')">Imprimir hoja de necesidades</button><button class="btn borde" onclick="A.ir(\'/necesidades-imprimir/' + lunes + '\')">Imprimir lo que falta</button><button class="btn borde" onclick="A.entregaNec()">Entrega del papel</button></div>' +
      '<p class="sub peq">Solo lo que <b>falta</b> esta semana (desayunos, droguería, habitaciones, comedor…). Los artículos son los ingredientes del catálogo: si no está, créalo con su categoría.</p>' +
      '<input class="entrada" id="necBus" placeholder="Añadir lo que falta: buscar artículo…" autocomplete="off"><div id="necRes" class="lista-bus"></div>';
    if (!ls.length) html += '<div class="vacio">Esta semana no se ha apuntado nada.</div>';
    else {
      html += '<p class="sub peq" style="margin:10px 2px 4px">' + plural(ls.length, 'artículo', 'artículos') + (pend < ls.length ? ' · ' + (ls.length - pend) + ' comprados' : '') + '</p>';
      var cat = null;
      ls.forEach(function (x) {
        var c = x.i.categoria || 'Otros';
        if (c !== cat) { html += (cat ? '</div>' : '') + '<h3>' + esc(c) + '</h3><div class="tarjeta fina">'; cat = c; }
        html += '<div class="fila nec' + (x.c.hecho ? ' hecho' : '') + '"><label class="izq"><input type="checkbox" ' + (x.c.hecho ? 'checked ' : '') + 'onchange="A.necHecho(\'' + jsq(x.c.id) + '\',this.checked)"> <b>' + esc(x.i.nombre) + '</b>' +
          (x.c.ajuste ? ' · ' + esc(x.c.ajuste) : '') + (x.i.presentacion ? ' <span class="sub peq">(' + esc(x.i.presentacion) + ')</span>' : '') +
          (x.c.nota ? '<br><span class="sub peq">' + esc(x.c.nota) + '</span>' : '') + '</label>' +
          '<span class="der"><button class="btn mini borde" onclick="A.necEditar(\'' + jsq(x.c.id) + '\')">Cambiar</button></span></div>';
      });
      html += '</div>';
    }
    pintar(html);
    buscador('necBus', 'necRes', function () {
      var ya = ls.map(function (x) { return x.c.ing; });
      return Datos.lista('ingredientes').filter(function (i) { return ya.indexOf(i.id) < 0; }).map(function (i) { return { id: i.id, nombre: i.nombre, sub: i.categoria || '' }; });
    }, function (iid) { necPedir(lunes, iid); }, function (t) {
      ingRapido(t, function (i) { necPedir(lunes, i.id); });
    });
  }
  function necPedir(lunes, iid, cid) {
    var i = ingrediente(iid), c = cid ? Datos.uno('compras', cid) : null;
    if (!i) return;
    modal(i.nombre, '<label class="campo"><span>¿Cuántos? (opcional)</span><input class="entrada" id="ncCant" value="' + esc(c ? c.ajuste || '' : '') + '" placeholder="p. ej. 3 paquetes"></label>' +
      '<label class="campo"><span>Nota (opcional)</span><input class="entrada" id="ncNota" value="' + esc(c ? c.nota || '' : '') + '"></label>' +
      '<div class="fila-btns">' + (c ? '<button class="btn borde" id="ncQuitar">Quitar de la lista</button>' : '') + '<button class="btn" id="ncOk">' + (c ? 'Guardar' : 'Añadir') + '</button></div>');
    $('#ncOk').onclick = function () {
      var r = c || { id: idCompra(evNec(lunes), iid), evento: evNec(lunes), ing: iid, despensa: '', hecho: false, marcaRecibida: '' };
      r.ajuste = $('#ncCant').value.trim(); r.nota = $('#ncNota').value.trim(); r.pedir = true;
      Datos.poner('compras', r); cerrar(); render();
    };
    if (c) $('#ncQuitar').onclick = function () { Datos.borrar('compras', c.id); cerrar(); render(); };
  }
  function vNecesidadesImprimir(l) {
    if (!esAdmin()) { ir('/mas'); return; }
    var lunes = lunesDe(l || hoyT()), ls = lineasNec(lunes);
    titulo('Imprimir necesidades', '/necesidades/' + lunes);
    document.body.classList.add('modo-hoja');
    var html = '<div class="no-imprimir fila-btns"><button class="btn" onclick="A.imprimir()">Imprimir</button></div>' +
      '<div class="hoja-cocina"><h2>Necesidades de la casa</h2><p class="sub">Semana del ' + fechaLarga(lunes) + ' al ' + fechaLarga(sumaDias(lunes, 6)) + '</p>';
    if (!ls.length) html += '<p>No hay nada apuntado.</p>';
    var cat = null;
    ls.forEach(function (x) {
      var c = x.i.categoria || 'Otros';
      if (c !== cat) { html += (cat ? '</tbody></table>' : '') + '<h3>' + esc(c) + '</h3><table class="hc-tabla hc-compra"><thead><tr><th>Comprado</th><th>Artículo</th><th>Cuántos</th><th>Nota</th></tr></thead><tbody>'; cat = c; }
      html += '<tr><td class="hc-c">' + (x.c.hecho ? '☑' : '☐') + '</td><td>' + esc(x.i.nombre) + (x.i.presentacion ? ' <span class="sub">(' + esc(x.i.presentacion) + ')</span>' : '') + '</td><td>' + esc(x.c.ajuste || '') + '</td><td>' + esc(x.c.nota || '') + '</td></tr>';
    });
    if (cat) html += '</tbody></table>';
    pintar(html + '</div>');
  }

  // ===== 0.5.15 · Hoja de necesidades en papel (para entregar en mano a las hermanas) =====
  var HOJA_NEC = [{ id: 'desayunos', n: 'Desayunos' }, { id: 'cocina', n: 'Cocina y comedor' }, { id: 'drogueria', n: 'Droguería y baños' }, { id: 'habitaciones', n: 'Habitaciones y salas' }];
  function idHojaNec(t) { var k = norm(t); if (!k || k === 'no' || k === '(no sale)' || k === 'no sale') return ''; var x = HOJA_NEC.filter(function (h) { return norm(h.n) === k || h.id === k || norm(h.n).split(' ')[0] === k; })[0]; return x ? x.id : null; }
  function articulosNec(sec) {
    return Datos.lista('ingredientes').filter(function (i) { return i.hojaNec === sec; }).sort(function (a, b) {
      var oa = Number(a.ordenNec) || 9999, ob = Number(b.ordenNec) || 9999; return oa !== ob ? oa - ob : a.nombre.localeCompare(b.nombre, 'es');
    });
  }
  function entregaNec() { var v = Datos.ajuste('necesidades.entrega'); return v && typeof v === 'object' ? v : {}; }
  function fechaNum(t) { var d = fechaD(t); return ('0' + d.getDate()).slice(-2) + ' / ' + ('0' + (d.getMonth() + 1)).slice(-2) + ' / ' + d.getFullYear(); }
  function vHojaNecesidades(l) {
    if (!esAdmin()) { ir('/mas'); return; }
    var lunes = lunesDe(l && /^\d{4}-\d{2}-\d{2}$/.test(l) ? l : hoyT()), ent = entregaNec();
    titulo('Hoja de necesidades', '/necesidades/' + lunes);
    document.body.classList.add('modo-hoja');
    document.body.classList.add('modo-hermanas');
    var secs = {}; HOJA_NEC.forEach(function (h) { secs[h.id] = articulosNec(h.id); });
    var alerg = false;
    function tabla(id, n, lst, filasVacias) {
      if (!lst.length && !filasVacias) return '';
      var h = '<div class="hn-sec"><div class="hn-st">' + esc(n) + '</div><table class="hn-t"><thead><tr><th>Producto</th><th class="hn-f">Falta</th><th class="hn-q">¿Cuántos?</th></tr></thead><tbody>';
      lst.forEach(function (i) { var sin = /\bsin (gluten|lactosa)\b/i.test(i.nombre); if (sin) alerg = true; h += '<tr><td>' + esc(i.nombre) + (sin ? ' *' : '') + '</td><td class="hn-f"><span class="hn-x"></span></td><td class="hn-q"><span class="hn-l"></span></td></tr>'; });
      for (var k = 0; k < (filasVacias || 0); k++) h += '<tr><td><span class="hn-l"></span></td><td class="hn-f"><span class="hn-x"></span></td><td class="hn-q"><span class="hn-l"></span></td></tr>';
      return h + '</tbody></table></div>';
    }
    var cab = function (cara) {
      return '<div class="hn-cab"><div><div class="hn-tit">HOJA DE NECESIDADES' + (cara ? ' · cara 2' : '') + '</div><div class="hn-sub">Casa María Madre · se renueva cada lunes</div></div>' +
        '<img class="hn-logo" src="icons/logo-casa-maria-madre.png" alt=""></div>';
    };
    var L = function (k) { return secs[k].length || 1; };
    var f1 = Math.min(8.6, (229 - 16) / L('desayunos'), (229 - 16 - 25) / L('cocina')), f2 = Math.min(8.6, (174 - 32) / (secs.drogueria.length + 5), (174 - 16) / L('habitaciones'));
    var st = function (f) { return ' style="--hnf:' + Math.max(4.2, f).toFixed(2) + 'mm' + (f < 6 ? ';font-size:9pt' : '') + '"'; };
    var p1 = '<div class="hn-pag"' + st(f1) + '>' + cab(false) +
      '<div class="hn-datos"><span>Semana del lunes: <b>' + fechaNum(lunes) + '</b></span><span>Rellena: <span class="hn-l hn-ancho"></span></span></div>' +
      '<div class="hn-instr">Si <b>falta</b> algo, pon una <b>X</b> en la casilla y escribe <b>cuántos</b>. <span class="hn-x"></span> = falta</div>' +
      '<div class="hn-cols"><div>' + tabla('desayunos', 'Desayunos', secs.desayunos) + '</div><div>' + tabla('cocina', 'Cocina y comedor', secs.cocina) +
      '<p class="hn-nota" id="hnNota"></p><div class="hn-sigue">Sigue por detrás →</div></div></div></div>';
    var p2 = '<div class="hn-pag"' + st(f2) + '>' + cab(true) +
      '<div class="hn-cols"><div>' + tabla('drogueria', 'Droguería y baños', secs.drogueria) + tabla('otros', 'Otros', [], 5) + '</div><div>' + tabla('habitaciones', 'Habitaciones y salas', secs.habitaciones) + '</div></div>' +
      '<div class="hn-sec hn-arr"><div class="hn-st">Arreglos: ¿qué está roto o no funciona?</div><table class="hn-t"><thead><tr><th>¿Qué está roto? (ejemplo: grifo que gotea)</th><th>¿Dónde? (ejemplo: habitación 12)</th></tr></thead><tbody>' +
      '<tr><td><span class="hn-l"></span></td><td><span class="hn-l"></span></td></tr><tr><td><span class="hn-l"></span></td><td><span class="hn-l"></span></td></tr><tr><td><span class="hn-l"></span></td><td><span class="hn-l"></span></td></tr></tbody></table></div>' +
      '<div class="hn-pie"><div>Entregar el <b>lunes</b> en ' + (ent.lugar ? '<b>' + esc(ent.lugar) + '</b>' : '<span class="hn-l hn-ancho"></span>') + ' antes de las ' + (ent.hora ? '<b>' + esc(ent.hora) + '</b>' : '<span class="hn-l hn-corto"></span>') + ' h</div>' +
      '<div class="hn-dos"><span>Recibido por: <span class="hn-l hn-ancho"></span></span><span>Fecha: ___ / ___ / ______</span></div></div></div>';
    var n = HOJA_NEC.reduce(function (t, h) { return t + secs[h.id].length; }, 0);
    var html = '<div class="no-imprimir"><div class="semana-nec"><button class="btn mini borde" onclick="A.ir(\'/necesidades-hoja/' + sumaDias(lunes, -7) + '\')" aria-label="Semana anterior">‹</button><b>Semana del ' + fechaCorta(lunes) + '</b>' +
      '<button class="btn mini borde" onclick="A.ir(\'/necesidades-hoja/' + sumaDias(lunes, 7) + '\')" aria-label="Semana siguiente">›</button></div>' +
      '<div class="fila-btns" style="margin:0 0 10px"><button class="btn" onclick="A.imprimir()">Imprimir (A4, dos caras)</button><button class="btn borde" onclick="A.volver(\'/necesidades/' + lunes + '\')">Volver</button></div>' +
      (n ? '' : '<div class="avisos">Ningún artículo está marcado para la hoja. En la ficha de cada ingrediente, «En la hoja de necesidades», elige su apartado (o impórtalos con el Excel).</div>') + '</div>' +
      '<div class="hn-vista">' + p1 + p2 + '</div>';
    pintar(html);
    if (alerg) $('#hnNota').textContent = '* Para personas con alergia (sin gluten, sin lactosa).';
  }
  // ===== 0.5.16 · Desayuno estándar (cantidad por persona y día; solo cuenta en la compra y en el coste) =====
  function desayunoEst() { var v = Datos.ajuste('desayuno.estandar'); return Array.isArray(v) ? v.filter(function (x) { return x && x.ing && ingrediente(x.ing); }) : []; }
  function costeProp(i, cant) { return i && i.precio > 0 && i.cantPres > 0 ? i.precio * cant / i.cantPres : null; }
  function costeDesayunoPersona() {
    var t = 0, faltan = 0; desayunoEst().forEach(function (x) { var c = costeProp(ingrediente(x.ing), Number(x.cant) || 0); if (c == null) faltan++; else t += c; });
    return { coste: t, faltan: faltan };
  }
  function desayunoTexto() {
    var l = desayunoEst(); if (!l.length) return 'Sin configurar: lo que lleva cada desayuno por persona';
    var c = costeDesayunoPersona();
    return plural(l.length, 'artículo', 'artículos') + (c.coste ? ' · ≈ ' + euros(c.coste) + ' por persona' + (c.faltan ? ' (' + c.faltan + ' sin precio)' : '') : '');
  }
  /** Desayunos de un evento según el gestor: [{ fecha, personas }]. Solo eventos con comidas (no bloqueos ni cancelados). */
  function desayunosEv(e) {
    if (!e || !eventoConMenu(e)) return [];
    if (!esSeguidor(e.id) && hayUnion(e.id)) {
      var m = {}; unidosDe(e.id).forEach(function (id) { desayunosSolo(evento(id)).forEach(function (d) { m[d.fecha] = (m[d.fecha] || 0) + d.personas; }); });
      return Object.keys(m).sort().map(function (f) { return { fecha: f, personas: m[f] }; });
    }
    return desayunosSolo(e);
  }
  function desayunosSolo(e) {
    return (e.servicios || []).filter(function (gs) { return gs.servicio === 'desayuno' && personasGs(gs) > 0; }).map(function (gs) { return { fecha: gs.fecha, personas: personasGs(gs) }; });
  }
  function vDesayuno() {
    if (!esAdmin()) { ir('/mas'); return; }
    titulo('Desayuno estándar', '/mas');
    var l = desayunoEst(), c = costeDesayunoPersona();
    var html = '<p class="sub">Lo que lleva <b>un desayuno por persona</b>. En la compra de cada evento se suma: cantidad × personas que desayunan cada día <b>según el gestor</b> (con el margen general). Cuenta para la compra y el coste; no tiene turnos ni sale en la hoja de cocina.</p>' +
      '<input class="entrada" id="deBus" placeholder="Añadir artículo: buscar…" autocomplete="off"><div id="deRes" class="lista-bus"></div>';
    if (!l.length) html += '<div class="vacio">Aún no hay nada. Añade leche, café, pan, mermelada…</div>';
    else html += '<div class="tarjeta fina">' + l.map(function (x, k) {
      var i = ingrediente(x.ing), cp = costeProp(i, Number(x.cant) || 0);
      return '<div class="fila des-fila"><span class="izq"><b>' + esc(i.nombre) + '</b><br><span class="sub peq">' + (cp != null ? '≈ ' + euros(cp) + ' por persona' : 'sin precio en la ficha') + '</span></span>' +
        '<span class="der"><input class="entrada peq" type="number" min="0" step="any" inputmode="decimal" value="' + (x.cant || '') + '" onchange="A.desCant(' + k + ',this.value)"> ' + esc(i.unidad) +
        ' <button class="quitar" aria-label="Quitar" onclick="A.desQuitar(' + k + ')">' + SVG.x + '</button></span></div>';
    }).join('') + '</div><p class="sub">Coste por persona y desayuno: <b>' + euros(c.coste) + '</b>' + (c.faltan ? ' (' + plural(c.faltan, 'artículo', 'artículos') + ' sin precio)' : '') + '.</p>';
    pintar(html);
    buscador('deBus', 'deRes', function () {
      var ya = l.map(function (x) { return x.ing; });
      return Datos.lista('ingredientes').filter(function (i) { return ya.indexOf(i.id) < 0; }).map(function (i) { return { id: i.id, nombre: i.nombre, sub: i.unidad, orden: i.hojaNec === 'desayunos' ? 0 : 1 }; });
    }, function (iid) { desPoner(l.concat([{ ing: iid, cant: 0 }])); toast('Añadido: pon la cantidad por persona'); }, function (t) {
      ingRapido(t, function (i) { desPoner(desayunoEst().concat([{ ing: i.id, cant: 0 }])); });
    });
  }
  function desPoner(l) { Datos.ponerAjuste('desayuno.estandar', l.map(function (x) { return { ing: x.ing, cant: Number(x.cant) || 0 }; })); render(); }

  // ===== 0.5.13 · Cuadrante de cobertura (Turnos) =====
  // 0.5.14: Cuadrante en árbol («Por evento | Por semana»), todo plegado y en acordeón. La versión plana es la que se imprime.
  function chipCuad(s, conEv, donde) {
    var abS = estado.arbolCuad || {}, ver = abS.serv === s.id && (abS.donde || '') === (donde || '');
    var et = estadoTurno(s.id), ay = ayudaDe(s.id), yo = yoTurnos(), cl, txt;
    var n = function (t) { return t.persona === yo.id ? 'Tú' : t.nombre; };
    if (et.estado === 'libre') { cl = 'libre'; txt = 'Sin cubrir'; }
    else if (et.estado === 'conflicto') { cl = 'libre'; txt = et.turnos.map(n).join(' / '); }
    else { cl = et.estado === 'confirmado' ? 'ok' : 'pend'; txt = n(et.turnos[0]); }
    if (ay) cl += ' ayuda';
    if (ver) cl += ' viendo';
    return '<button class="cq-chip ' + cl + '" aria-expanded="' + ver + '" onclick="A.cuadTurno(\'' + jsq(s.id) + '\',\'' + (donde || '') + '\')"><span class="cq-t">' + esc(turnoN(s.turno)) + '</span><span class="cq-n">' + esc(txt) + (ay ? ' · pide ayuda' : '') + '</span>' +
      (conEv ? '<span class="cq-ev">' + esc(nombreFranja(s)) + '</span>' : '') + '</button>';
  }
  // ===== Periodo del cuadrante: 2 semanas (15 días) al entrar; de 1 a 26 a elección =====
  var MAX_SEM = 26, TODO_PER = 999;   // TODO_PER: «Todos», todas las fechas futuras (0.15.2)
  function semCuad() { return estado.semCuad || 2; }
  function finCuad() {
    if (semCuad() !== TODO_PER) return sumaDias(hoyT(), 7 * semCuad());
    var l = serviciosTurnos(); return l.length ? l[l.length - 1].fecha : sumaDias(hoyT(), 14);
  }
  /** Comidas y cenas del periodo. Un evento que empieza dentro sale entero, aunque acabe después. */
  function serviciosCuad() {
    var fin = finCuad(), ini = {}, l = serviciosTurnos();
    l.forEach(function (s) { var p = principalDe(s.evento); if (!ini[p]) ini[p] = s.fecha; });
    return l.filter(function (s) { return ini[principalDe(s.evento)] <= fin; });
  }
  /** 0.15.2: si lo que se quiere abrir empieza después del periodo elegido, se pasa a «Todos». */
  function abarcarEv(eid) { if (!serviciosCuad().some(function (s) { return principalDe(s.evento) === principalDe(eid); })) estado.semCuad = TODO_PER; }
  /** 0.15.2: lo que queda después del periodo, para que nada se olvide. */
  function htmlDespues(pest) {
    if (semCuad() === TODO_PER) return '';
    var ya = {}, yo = yoTurnos(), n = 0, lib = 0, pen = 0, mio = 0; serviciosCuad().forEach(function (s) { ya[s.id] = 1; });
    unaPorFranja(serviciosTurnos().filter(function (s) { return !ya[s.id]; })).forEach(function (s) {
      var et = estadoTurno(s.id); n++; if (et.estado === 'libre') lib++; else if (et.estado !== 'confirmado') pen++;
      if (et.turnos.some(function (t) { return t.persona === yo.id; })) mio++;
    });
    var l = lib ? plural(lib, 'libre', 'libres') : '', c = pen ? pen + ' por confirmar' : '';
    var t = pest === 'libres' ? l : pest === 'confirmar' ? c : pest === 'mios' ? (mio ? plural(mio, 'turno tuyo', 'turnos tuyos') : '') : [l, c].filter(Boolean).join(' y ') || (n ? plural(n, 'comida o cena, ya confirmada', 'comidas y cenas, ya confirmadas') : '');
    return t ? '<button class="mas-tarde no-imprimir" onclick="A.semCuad(' + TODO_PER + ')"><span>Después del ' + esc(finTxt()) + ': <b>' + t + '</b></span><span class="vt">Ver todos ›</span></button>' : '';
  }
  function finTxt() { var f = finCuad(); return fechaCorta(f) + (f.slice(0, 4) !== hoyT().slice(0, 4) ? ' ' + f.slice(0, 4) : ''); }   // con año si se pasa de año
  function txtPeriodo() { return 'Del ' + fechaCorta(hoyT()) + ' al ' + finTxt(); }
  /** Cuadro «Cuadrante» de la barra de Turnos: título, fechas que se ven y desplegable de semanas. */
  function cabCuadrante(activo) {
    var n = semCuad(), ops = [1, 2, 3, 4];
    if (n > 4 && n !== TODO_PER) ops.push(n);
    ops.push(TODO_PER);
    return '<div class="cab-cuad' + (activo ? ' activo' : '') + '"><button class="' + (activo ? 'activo' : '') + '" onclick="A.tabTurnos(\'cuadrante\')"><span>Cuadrante</span><span class="fechas">' + esc(cap(fechaCorta(hoyT())) + ' – ' + finTxt()) + '</span></button>' +
      '<select id="semCuad" aria-label="Periodo a la vista" onchange="A.semCuadSel(this)">' + ops.map(function (k) {
        return '<option value="' + k + '"' + (k === n ? ' selected' : '') + '>' + (k === TODO_PER ? 'Todos' : plural(k, 'semana', 'semanas')) + '</option>';
      }).join('') + '<option value="otro">Otro número…</option></select></div>';
  }
  /** Una entrada por persona: quien cocina (aunque no tenga turnos) y cualquiera que tenga alguno. */
  function cuadPorCocinera() {
    var yo = yoTurnos(), ix = {}, libres = [];
    personasEquipo().forEach(function (p) { if (p.papel === 'cocinera' || p.papel === 'supervisora') ix[p.id] = { id: p.id, nombre: p.nombre, items: [] }; });
    unaPorFranja(serviciosCuad()).forEach(function (s) {
      var x = { s: s, et: estadoTurno(s.id), ay: ayudaDe(s.id) };
      if (x.et.estado === 'libre') { libres.push(x); return; }
      x.et.turnos.forEach(function (t) { (ix[t.persona] = ix[t.persona] || { id: t.persona, nombre: t.nombre, items: [] }).items.push(x); });
    });
    var l = Object.keys(ix).map(function (k) { return ix[k]; }).sort(function (a, b) {
      if ((a.id === yo.id) !== (b.id === yo.id)) return a.id === yo.id ? -1 : 1;
      return norm(a.nombre) < norm(b.nombre) ? -1 : 1;
    });
    l.forEach(function (p) { if (p.id === yo.id) p.nombre += ' (tú)'; });
    return { personas: l, libres: libres };
  }
  function cuentaServ(items) {
    var c = items.filter(function (x) { return x.s.turno === 'comida'; }).length, n = items.length - c;
    return [c ? plural(c, 'comida', 'comidas') : '', n ? plural(n, 'cena', 'cenas') : ''].filter(Boolean).join(' · ') || 'Sin turnos en este periodo';
  }
  function estadoServCoc(x) {
    var et = x.et;
    return et.estado === 'libre' ? { c: 'libre', t: 'Sin cubrir' } : et.estado === 'confirmado' ? { c: 'ok', t: 'Confirmado' } : et.estado === 'conflicto' ? { c: 'conflicto', t: 'Dos cocineras' } : { c: 'pend', t: 'Pendiente' };
  }
  function htmlArbolCocinera(ab) {
    var d = cuadPorCocinera(), h = '<div class="arbol cq-arbol" role="tree">';
    function rama(k, tit, items) {
      var abierto = ab.n1 === k && items.length > 0;
      h += nodoCuad(1, k, tit, cuentaServ(items), items.length ? chipsTurnos(items) : '', abierto);
      if (!abierto) return;
      h += '<div class="rama" role="group">' + items.map(function (x) {
        var z = estadoServCoc(x);
        var fi = fichaAbierta([x], '');
        return '<button class="nodo n2 serv ' + x.s.turno + (fi ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + !!fi + '" onclick="A.cuadTurno(\'' + jsq(x.s.id) + '\',\'\')"><span class="nodo-tit"><b>' + esc(cap(fechaCorta(x.s.fecha)) + ' · ' + turnoN(x.s.turno)) + '</b>' +
          '<span class="sub">' + esc(nombreFranja(x.s) + ' · ' + num(racionesFranja(x.s)) + ' raciones') + '</span>' + (x.ay ? ETQ_AYUDA : '') + '</span><span class="etq-turno ' + z.c + '">' + z.t + '</span></button>' + fi;
      }).join('') + '</div>';
    }
    d.personas.forEach(function (p) { rama('p:' + p.id, p.nombre, p.items); });
    if (d.libres.length) rama('libres', 'Sin cubrir', d.libres);
    return h + '</div>';
  }
  function htmlCocineraImprimir() {
    var d = cuadPorCocinera(), l = d.personas.filter(function (p) { return p.items.length; });
    if (d.libres.length) l = l.concat([{ nombre: 'Sin cubrir', items: d.libres }]);
    if (!l.length) return '<p>No hay comidas ni cenas en este periodo.</p>';
    return '<div class="cuadrante">' + l.map(function (p) {
      return '<div class="cq-bloque"><div class="cq-tit">' + esc(p.nombre.replace(/ \(tú\)$/, '') + ' · ' + cuentaServ(p.items)) + '</div>' + p.items.map(function (x) {
        return '<div class="cq-dia"><div class="cq-fecha"><b>' + esc(cap(fechaCorta(x.s.fecha))) + '</b></div><div>' + esc(turnoN(x.s.turno) + ' · ' + nombreFranja(x.s) + ' · ' + num(racionesFranja(x.s)) + ' raciones · ' + estadoServCoc(x).t.toLowerCase() + (x.ay ? ' · pide ayuda' : '')) + '</div></div>';
      }).join('') + '</div>';
    }).join('') + '</div>';
  }
  function htmlCuadranteArbol() {
    var hoy = hoyT(), lun = lunesDe(hoy), agr = estado.agrCuad || 'evento';
    var ab = estado.arbolCuad || (estado.arbolCuad = {});
    var curso = Datos.lista('eventos').filter(function (e) { return e.entrada <= hoy && e.salida >= hoy && eventoConTurnos(e) && !esSeguidor(e.id); }).map(function (e) { return e.id; });
    var items = serviciosCuad().map(function (s) { return { s: s, et: estadoTurno(s.id), ay: ayudaDe(s.id) }; });
    var deS = function (x) { return x.s; }, enC = function (x) { return curso.indexOf(principalDe(x.s.evento)) >= 0; };
    var enCurso = unaPorFranja(items.filter(enC), deS), resto = items.filter(function (x) { return !enC(x); });
    if (agr !== 'evento') resto = unaPorFranja(resto, deS);
    var html = '<div class="barra-arbol cuad"><div class="segmento peq tres"><button class="' + (agr === 'evento' ? 'activo' : '') + '" onclick="A.agrCuad(\'evento\')">Por evento</button>' +
      '<button class="' + (agr === 'semana' ? 'activo' : '') + '" onclick="A.agrCuad(\'semana\')">Por semana</button>' +
      '<button class="' + (agr === 'cocinera' ? 'activo' : '') + '" onclick="A.agrCuad(\'cocinera\')">Por cocinera</button></div><button class="btn borde" onclick="A.imprimir()">Imprimir</button></div>';
    function porDias(lst) { var g = [], ix = {}; lst.forEach(function (x) { if (!ix[x.s.fecha]) { ix[x.s.fecha] = { k: x.s.fecha, items: [] }; g.push(ix[x.s.fecha]); } ix[x.s.fecha].items.push(x); }); return g; }
    if (enCurso.length) {
      html += '<div class="cq-bloque curso"><div class="cq-tit">En curso · ' + esc(curso.map(function (id) { return nombreEv(evento(id)); }).join(' · ')) + '</div>' +
        porDias(enCurso).map(function (d) { return '<div class="cq-dia"><div class="cq-fecha"><b>' + esc(cap(fechaCorta(d.k))) + '</b></div><div class="cq-chips">' + d.items.map(function (x) { return chipCuad(x.s, false, 'curso'); }).join('') + '</div></div>' + fichaAbierta(d.items, 'curso'); }).join('') + '</div>';
    }
    if (agr === 'cocinera') return html + htmlArbolCocinera(ab);
    if (!resto.length) return html + '<div class="vacio">No hay' + (enCurso.length ? ' más' : '') + ' comidas ni cenas de eventos confirmados en este periodo.</div>';
    var grupos = [], ix = {};
    resto.forEach(function (x) {
      var k = agr === 'evento' ? 'e:' + principalDe(x.s.evento) : 's:' + lunesDe(x.s.fecha);
      if (!ix[k]) { ix[k] = { k: k, items: [] }; grupos.push(ix[k]); } ix[k].items.push(x);
    });
    if (agr === 'evento') grupos.sort(function (a, b) { return a.items[0].s.fecha < b.items[0].s.fecha ? -1 : a.items[0].s.fecha > b.items[0].s.fecha ? 1 : 0; });
    var arbol = '<div class="arbol cq-arbol" role="tree">';
    grupos.forEach(function (g) {
      var ab1 = ab.n1 === g.k, tit, sub;
      var f1 = g.items[0].s.fecha, f2 = g.items[g.items.length - 1].s.fecha;
      if (agr === 'evento') { tit = nombreEv(evento(g.k.slice(2))); sub = cap(fechaCorta(f1)) + (f2 !== f1 ? ' – ' + fechaCorta(f2) : ''); }
      else { var l = g.k.slice(2); tit = l === lun ? 'Esta semana' : 'Semana del ' + fechaCorta(l) + ' al ' + fechaCorta(sumaDias(l, 6)); sub = ''; }
      arbol += nodoCuad(1, g.k, tit, sub, chipsTurnos(g.items), ab1);
      if (!ab1) return;
      arbol += '<div class="rama" role="group">';
      porDias(g.items).forEach(function (d) {
        var k2 = g.k + '|' + d.k, ab2 = ab.n2 === k2, evs = [];
        d.items.forEach(function (x) { var nm = nombreFranja(x.s); if (evs.indexOf(nm) < 0) evs.push(nm); });
        arbol += nodoCuad(2, k2, cap(fechaLarga(d.k)), agr === 'semana' ? evs.join(' · ') : '', chipsTurnos(d.items), ab2);
        if (ab2) arbol += '<div class="rama" role="group"><div class="cq-chips cq-rama">' + d.items.map(function (x) { return chipCuad(x.s, agr === 'semana' && evs.length > 1, ''); }).join('') + '</div>' + fichaAbierta(d.items, '') + '</div>';
      });
      arbol += '</div>';
    });
    return html + arbol + '</div><p class="cq-leyenda"><span class="cq-chip ok mini">Confirmado</span><span class="cq-chip pend mini">Pendiente</span><span class="cq-chip libre mini">Sin cubrir</span><span class="cq-chip ok ayuda mini">Pide ayuda</span></p>';
  }
  function nodoCuad(niv, k, tit, sub, chips, abierto) {
    return '<button class="nodo n' + niv + (abierto ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + abierto + '" onclick="A.arbolCuad(' + niv + ',\'' + jsq(k) + '\')">' +
      '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(tit) + '</b>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</span>' +
      '<span class="nodo-res">' + chips + '</span></button>';
  }
  function htmlCuadrante() {
    var hoy = hoyT(), servs = unaPorFranja(serviciosCuad());
    var curso = Datos.lista('eventos').filter(function (e) { return e.entrada <= hoy && e.salida >= hoy && eventoConTurnos(e) && !esSeguidor(e.id); }).map(function (e) { return e.id; });
    var lun = lunesDe(hoy), bloques = [{ t: 'En curso', cl: 'curso', items: [] }], porSem = {}, tope = finCuad();
    servs.forEach(function (s) { if (s.fecha > tope) tope = s.fecha; });
    for (var l = lun; l <= tope; l = sumaDias(l, 7)) {
      porSem[l] = { t: l === lun ? 'Esta semana' : 'Semana del ' + fechaCorta(l) + ' al ' + fechaCorta(sumaDias(l, 6)), items: [] };
      bloques.push(porSem[l]);
    }
    servs.forEach(function (s) { (curso.indexOf(principalDe(s.evento)) >= 0 ? bloques[0] : porSem[lunesDe(s.fecha)]).items.push(s); });
    if (curso.length) bloques[0].t = 'En curso · ' + curso.map(function (id) { return nombreEv(evento(id)); }).join(' · ');
    var yo = yoTurnos();
    function chip(s) {
      var et = estadoTurno(s.id), ay = ayudaDe(s.id), cl, txt;
      var n = function (t) { return t.persona === yo.id ? 'Tú' : t.nombre; };
      if (et.estado === 'libre') { cl = 'libre'; txt = 'Sin cubrir'; }
      else if (et.estado === 'conflicto') { cl = 'libre'; txt = et.turnos.map(n).join(' / '); }
      else { cl = et.estado === 'confirmado' ? 'ok' : 'pend'; txt = n(et.turnos[0]); }
      if (ay) cl += ' ayuda';
      return '<button class="cq-chip ' + cl + '" onclick="A.cuadTurno(\'' + jsq(s.id) + '\')"><span class="cq-t">' + esc(turnoN(s.turno)) + '</span><span class="cq-n">' + esc(txt) + (ay ? ' · pide ayuda' : '') + '</span></button>';
    }
    var html = '<div class="cuadrante">';
    bloques.forEach(function (b) {
      if (!b.items.length && (b.cl === 'curso' || b.t === 'Esta semana' || semCuad() > 4)) return;
      html += '<div class="cq-bloque ' + (b.cl || '') + '"><div class="cq-tit">' + esc(b.t) + '</div>';
      if (!b.items.length) { html += '<p class="sub peq cq-vacio">Sin comidas ni cenas.</p></div>'; return; }
      var porDia = {}, orden = [];
      b.items.forEach(function (s) { if (!porDia[s.fecha]) { porDia[s.fecha] = []; orden.push(s.fecha); } porDia[s.fecha].push(s); });
      orden.forEach(function (f) {
        var grupos = [];
        porDia[f].forEach(function (s) { var g = nombreFranja(s); if (grupos.indexOf(g) < 0) grupos.push(g); });
        html += '<div class="cq-dia"><div class="cq-fecha"><b>' + esc(cap(fechaCorta(f))) + '</b>' + (b.cl === 'curso' ? '' : '<span class="sub peq">' + esc(grupos.join(' · ')) + '</span>') + '</div><div class="cq-chips">' + porDia[f].map(chip).join('') + '</div></div>';
      });
      html += '</div>';
    });
    html += '<p class="cq-leyenda"><span class="cq-chip ok mini">Confirmado</span><span class="cq-chip pend mini">Pendiente</span><span class="cq-chip libre mini">Sin cubrir</span><span class="cq-chip ok ayuda mini">Pide ayuda</span></p></div>';
    return html;
  }

  function vencidosTodos() {
    var hoy = hoyT(), r = [];
    Datos.lista('eventos').forEach(function (e) {
      if (!eventoConMenu(e) || esSeguidor(e.id) || evU(e).entrada <= hoy) return;
      hitosEvento(e).forEach(function (h) { if (h.vencido) r.push({ e: e, h: h }); });
    });
    return r;
  }
  function prontosTodos() {
    var hoy = hoyT(), r = [];
    Datos.lista('eventos').forEach(function (e) {
      if (!eventoConMenu(e) || esSeguidor(e.id) || evU(e).entrada <= hoy) return;
      hitosEvento(e).forEach(function (h) { if (h.pronto) r.push({ e: e, h: h }); });
    });
    return r;
  }

  // ---------- Hoja de cocina imprimible (0.5.5) ----------
  function vHojaCocina(eid) {
    var e = eventoU(eid);
    if (!e) { ir('/eventos'); return; }
    titulo('Hoja de cocina · ' + nombreEv(e), vistaReducida() ? '/turnos' : '/evento/' + eid);
    document.body.classList.add('modo-hoja');
    var html = '<div class="no-imprimir fila-btns" style="margin:0 0 12px"><button class="btn" onclick="A.imprimir()">Imprimir / Guardar PDF</button>' +
      '<button class="btn borde" onclick="A.volver(\'' + (vistaReducida() ? '/turnos' : '/evento/' + jsq(e.id)) + '\')">Volver</button></div>';
    pintar(html + htmlHojaCocina(e));
  }
  /** La hoja de cocina: la información de cada comida y, desde la 0.14.0, las casillas para apuntar cómo fue. Sale también con el cartel. */
  function htmlHojaCocina(e) {
    var hor = Datos.horarios() || {}, com = comensalesDe(e.id), html = '';
    html += '<div class="hoja-cocina hc-cocina"><div class="hc-cab"><div><div class="hc-t">Hoja de cocina</div><div class="hc-g">' + esc(nombreEv(e)) + '</div>' + (nombreEv(e) !== e.grupo ? '<div class="hc-s">' + esc(e.grupo) + '</div>' : '') +
      '<div class="hc-s">' + cap(fechaLarga(e.entrada)) + (e.salida !== e.entrada ? ' → ' + fechaLarga(e.salida) : '') + ' · ' + e.personas + ' personas' +
      (e.horaConfirmada === false ? ' · <b>hora por confirmar</b>' : '') + '</div></div><div class="hc-fecha">Impresa el ' + esc(fechaCorta(hoyT())) + '</div></div>';
    html += '<div class="hc-al"><b>Alergias del grupo:</b> ' + (com.length ? com.map(function (c) { return '<span class="hc-com"><b>' + esc(c.cod) + '</b> ' + esc(textoAlComensal(c)) + (c.evN ? ' <i>(' + esc(c.evN) + ')</i>' : '') + '</span>'; }).join('') : 'ninguna') + '</div>';
    // 0.6.5: ingredientes con alérgenos aún sin confirmar (salen igual, por si acaso)
    (function () {
      var dudas = {};
      serviciosDe(e.id).forEach(function (s) {
        var pls = platosServicio(s).map(function (x) { return x.id; });
        (s.especiales || []).forEach(function (es) { pls = pls.concat(es.platos || []); });
        pls.forEach(function (pid) { var p = plato(pid); (p && p.ingredientes || []).forEach(function (x) { var i = ingrediente(x.ing); if (i && ingSinConfirmar(i)) dudas[i.id] = i; }); });
      });
      var l = Object.keys(dudas).map(function (k) { return dudas[k]; });
      if (l.length) html += '<div class="hc-al hc-duda"><b>⚠ Alérgenos sin confirmar</b> (se cuentan igual): ' + l.map(function (i) { return esc(i.nombre) + (i.alergenos.length ? ' (' + esc(nombresAl(i.alergenos)) + ')' : ''); }).join(' · ') + '</div>';
    })();
    var diaAnt = '';
    serviciosDe(e.id).forEach(function (s) {
      var nuevoDia = s.fecha !== diaAnt;   // 0.15.3: el día va en un bloque con su primera comida o cena, para que no se quede solo al pie (Safari no respeta break-after)
      if (nuevoDia) { html += '<div class="hc-dia-bl"><div class="hc-dia">' + cap(fechaLarga(s.fecha)) + '</div>'; diaAnt = s.fecha; }
      var v = vistaServicio(s), et = (s.turno === 'comida' || s.turno === 'cena') ? estadoTurno(s.id) : null;
      var coc = !et ? '' : et.estado === 'libre' ? '<span class="hc-falta">Sin cocinera</span>' : esc(et.turnos.map(function (t) { return t.nombre; }).join(' y ')) + (et.estado === 'confirmado' ? '' : ' (sin confirmar)');
      var ay = et && ayudaDe(s.id), aten = et && ayudaHecha(s.id);
      html += '<div class="hc-serv"><div class="hc-serv-cab"><b>' + turnoN(s.turno) + (hor[s.turno] ? ' · ' + esc(hor[s.turno]) : '') + (soloDe(s) ? ' · solo ' + esc(soloDe(s)) : '') + '</b>' +
        '<span>' + (v.cerrado ? '' : esc(paxTxt(s)) + ' · ') + num(v.racionesServicio) + ' raciones' + (v.especiales.length ? ' (' + num(v.raciones) + ' grupo + ' + v.especiales.length + ' especiales)' : '') + '</span>' +
        (s.modalidad ? '<span class="hc-mod">' + esc(s.modalidad) + '</span>' : '') + '</div>';
      if (et) html += '<div class="hc-linea">Cocina: ' + coc + (ay ? ' · <b>pide ayuda</b>' : aten ? ' · ayuda: ' + esc(aten.atendidaPor || '') : '') + '</div>';
      var re = realDe(s) || {}, cas = function (m) { return MARCAS.map(function (k) { return '<td class="hs-c"><i>' + (m === k[0] ? '✕' : '') + '</i></td>'; }).join(''); };
      if (esComida(s) && v.filas.length) html += '<div class="hc-linea hs-cab"><span>Comieron: <i class="hs-raya">' + (re.n != null ? num(re.n) : '') + '</i></span><span class="hs-todo"><i></i> Todo justo</span></div>';
      html += v.filas.length ? '<table class="hc-tabla hs-t"><thead><tr><th></th><th></th><th></th><th class="hs-c">Sobró</th><th class="hs-c">Justo</th><th class="hs-c">Faltó</th></tr></thead><tbody>' + v.filas.map(function (x) {
        var c = CURSOS.filter(function (cc) { return cc.id === x.curso; })[0];
        return '<tr><td class="hc-curso">' + esc(c ? c.nombre : x.curso) + '</td><td>' + esc(x.nombre) + (!v.cerrado && plato(x.id) ? ' <button class="enlace no-imprimir ri-ver" onclick="A.ir(\'/imprimir-receta/' + jsq(s.id) + '/' + jsq(x.id) + '\')">Receta</button>' : '') + '</td><td class="hc-als">' + (x.alergenos.length ? esc(nombresAl(x.alergenos)) : x.duda ? '<b>sin confirmar</b>' : '—') + '</td>' + cas((re.p || {})[x.id]) + '</tr>';
      }).join('') + (v.especiales.length ? '<tr><td class="hc-curso">Especiales</td><td colspan="2">' + v.especiales.map(function (x) { return '<b>' + esc(x.comensal) + ':</b> ' + (x.platos.length ? esc(x.platos.map(function (p) { return p.nombre; }).join(', ')) : '<span class="hc-falta">sin plato</span>'); }).join(' · ') + '</td>' + cas(re.esp) + '</tr>' : '') + '</tbody></table>' : '<div class="hc-falta">Sin menú asignado</div>';
      if (v.especiales.length && !v.filas.length) html += '<div class="hc-linea"><b>Raciones especiales:</b> ' + v.especiales.map(function (x) { return esc(x.comensal) + ': ' + (x.platos.length ? esc(x.platos.map(function (p) { return p.nombre; }).join(', ')) : '<span class="hc-falta">sin plato</span>'); }).join(' · ') + '</div>';
      var conEsp = v.especiales.map(function (x) { return x.comensal; });
      var choques = comensalesServ(s).filter(function (c) { return conEsp.indexOf(c.cod) < 0; }).map(function (c) {
        var no = v.filas.filter(function (x) { return x.alergenos.some(function (a) { return (c.alergias || []).indexOf(a) >= 0; }); });
        return no.length ? c.cod + ' no puede comer: ' + no.map(function (x) { return x.nombre; }).join(', ') : '';
      }).filter(Boolean);
      var dudC = v.cerrado ? [] : comensalesServ(s).filter(function (c) { return conEsp.indexOf(c.cod) < 0; }).map(function (c) {
        var du = v.filas.filter(function (x) { return x.duda && !x.alergenos.some(function (a) { return (c.alergias || []).indexOf(a) >= 0; }); });
        return du.length ? c.cod + ': ' + du.map(function (x) { return x.nombre; }).join(', ') : '';
      }).filter(Boolean);
      if (!v.cerrado) (s.especiales || []).forEach(function (es) { var du = (es.platos || []).filter(function (pid) { return dudaAlPlato(plato(pid) || {}); }); if (du.length) dudC.push(es.comensal + ': ' + du.map(nombrePlato).join(', ')); });
      if (dudC.length) html += '<div class="hc-linea hc-aviso">⚠︎ Sin confirmar, no servir hasta mirar la etiqueta → ' + esc(dudC.join(' · ')) + '</div>';
      if (choques.length) html += '<div class="hc-linea hc-aviso">⚠︎ ' + esc(choques.join(' · ')) + '</div>';
      if (!v.cerrado && v.filas.length) html += '<button class="btn mini sec no-imprimir" style="margin-top:8px" onclick="A.ir(\'/imprimir-receta/' + jsq(s.id) + '\')">Ver e imprimir las recetas</button>';
      html += '<div class="hc-notas">Notas / extras:' + (re.nota ? ' <b>' + esc(re.nota) + '</b>' : '') + '</div></div>' + (nuevoDia ? '</div>' : '');
    });
    html += '<div class="hs-pie"><span>Al acabar, marca cómo fue (si todo fue bien, basta con «Todo justo») y dásela a la supervisora.</span><span>Rellenada por: <i class="hs-raya larga"></i></span></div>';
    html += '<div class="hc-pie">Los alérgenos salen de los ingredientes del catálogo. Comprueba siempre la etiqueta del producto.</div></div>';
    return html;
  }

  /** 0.14.0 · Pasar a la app lo apuntado en la hoja de cocina: todas las comidas servidas del evento, en el mismo orden que en el papel. */
  function vPasarHoja(eid) {
    var e = eventoU(eid);
    if (!e) { ir('/eventos'); return; }
    if (!puedoProveedores()) { ir('/evento/' + eid); return; }
    titulo('Cómo fue · ' + nombreEv(e), '/evento/' + eid);
    var l = servidas(eid), dia = '';
    var html = '<p class="sub">Pasa aquí lo apuntado en la hoja de cocina. Si todo fue bien, toca «Todo justo». Los cambios se guardan solos.</p>';
    if (!l.length) html += '<div class="vacio">Todavía no se ha servido ninguna comida de este evento.</div>';
    l.forEach(function (s) {
      var v = vistaServicio(s), r = realDe(s) || {}, b = function (k, m) {
        return '<span class="hs-op">' + MARCAS.map(function (x) { return '<button class="chip' + (m === x[0] ? ' activo' : '') + '" aria-pressed="' + (m === x[0]) + '" onclick="A.comoFue(\'' + jsq(s.id) + '\',\'' + jsq(k) + '\',\'' + x[0] + '\')">' + x[1] + '</button>'; }).join('') + '</span>';
      };
      if (s.fecha !== dia) { html += '<h3>' + esc(cap(fechaLarga(s.fecha))) + '</h3>'; dia = s.fecha; }
      html += '<div class="tarjeta hs-pasar"><div class="servicio-cab"><b>' + turnoN(s.turno) + '</b>' + (hayReal(r) ? '<span class="etiqueta aprobado">✓ apuntada</span>' : '<span class="etiqueta borrador">sin apuntar</span>') + '</div>' +
        '<div class="hs-fila"><label>Comieron <input class="entrada" inputmode="numeric" type="number" min="0" max="999" placeholder="' + num(paxServ(s).n) + '" value="' + (r.n != null ? esc(String(r.n)) : '') + '" onchange="A.comieron(\'' + jsq(s.id) + '\',this.value)"></label>' +
        '<button class="btn mini ok" onclick="A.todoJusto(\'' + jsq(s.id) + '\')">Todo justo</button></div>' +
        v.filas.map(function (x) { return '<div class="hs-fila"><span class="izq">' + esc(x.nombre) + '</span>' + b(x.id, (r.p || {})[x.id]) + '</div>'; }).join('') +
        (v.especiales.length ? '<div class="hs-fila"><span class="izq">Raciones especiales (' + esc(v.especiales.map(function (x) { return x.comensal; }).join(', ')) + ')</span>' + b('', r.esp) + '</div>' : '') +
        '<input class="entrada" maxlength="300" placeholder="Nota (opcional)" aria-label="Nota" value="' + esc(r.nota || '') + '" onchange="A.notaFue(\'' + jsq(s.id) + '\',this.value)">' +
        (r.por ? '<p class="sub peq" style="margin:6px 0 0">' + esc(r.por) + ' · ' + esc(momento(r.en)) + '</p>' : '') + '</div>';
    });
    pintar(html);
  }

  function vEvento(id) {
    var e = evento(id);
    if (!e) { ir('/eventos'); return; }
    titulo(nombreEv(e), eventoBloqueado(e) ? '/pasados' : '/eventos');
    var bloq = eventoBloqueado(e);
    var tel = (window.CONFIG && CONFIG.TELEFONO_AVISO) || '';
    var html = '<div class="tarjeta"><div class="servicio-cab"><b>' + esc(nombreSolo(e)) + '</b><span class="solo-lectura">' + SVG.candado + ' De gestión</span></div>' +
      '<div class="sub peq nombre-gestor">' + (nombreSolo(e) !== e.grupo ? 'En gestión: «' + esc(e.grupo) + '»' : '') + (esAdmin() ? ' <button class="enlace" onclick="A.nombreCorto(\'' + jsq(e.id) + '\')">Cambiar el nombre</button>' : '') + '</div>' +
      '<div>' + etiquetasEvento(e) + '</div>' +
      '<div class="sub">' + cap(fechaLarga(e.entrada)) + (e.salida !== e.entrada ? ' → ' + fechaLarga(e.salida) : '') +
      (e.horaConfirmada === false ? ' <span class="etiqueta pendiente">Hora por confirmar</span>' : '') + '</div>' +
      '<div class="sub"><b style="color:var(--texto)">' + e.personas + ' personas</b>' + (hayUnion(e.id) ? ' <span class="pax">' + num(unidosDe(e.id).reduce(function (t, id) { return t + (Number((evento(id) || {}).personas) || 0); }, 0)) + ' pax con las reservas unidas</span>' : '') + (e.tipo ? ' · ' + esc(e.tipo) : '') + '</div>' +
      (e.observaciones ? '<div class="obs"><span class="sub peq">Observaciones</span><br>' + esc(e.observaciones) + '</div>' : '') +
      '<div class="sub peq" style="margin-top:8px">Código del evento: <b>' + esc(e.gestorId || e.id) + '</b>. ¿Algún dato mal? ' +
      (tel ? '<a class="btn mini sec" href="tel:' + esc(tel) + '">' + SVG.tel + ' Llamar a gestión</a>' : 'Avisa por teléfono a gestión.') + '</div></div>';

    html += cajaUnion(e);
    if (eventoConMenu(e) && !esSeguidor(e.id)) html += '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/cartel/' + jsq(e.id) + '\')">Cartel para la puerta</button>' +
      '<button class="btn sec" onclick="A.ir(\'/compras/' + jsq(e.id) + '\')">Lista de la compra</button>' +
      '<button class="btn sec" onclick="A.ir(\'/hoja/' + jsq(e.id) + '\')">Hoja de cocina</button>' +
      (puedoProveedores() && servidas(e.id).length ? '<button class="btn sec" onclick="A.ir(\'/pasar-hoja/' + jsq(e.id) + '\')">Cómo fue</button>' : '') + '</div>';

    var cam = cambiosEvento(e);
    if (cam.length) html += '<div class="avisos"><b>⚠︎ Ha cambiado en gestión:</b> ' + esc(cam.join(' · ')) +
      '<div class="sub peq" style="color:inherit">Revisa los servicios y las raciones.</div><button class="btn mini" style="margin-top:6px" onclick="A.vistoEvento(\'' + jsq(e.id) + '\')">Entendido</button></div>';
    if (eventoCancelado(e)) html += '<div class="avisos">Este evento está <b>cancelado</b> en gestión. No hace falta preparar menús.</div>';
    else if (eventoConMenu(e) && !eventoPasado(e) && !pideGestor(e).length) html += '<div class="avisos gris"><b>Sin comidas en el gestor.</b> Este evento no tiene comidas ni cenas apuntadas en la app de gestión. Cuando se apunten, aparecerán aquí solas.</div>';
    if (bloq) html += '<div class="avisos gris">' + SVG.candado + ' Evento cerrado: solo consulta. Se muestra lo que se sirvió tal como quedó.</div>';
    else if (eventoPasado(e)) html += '<div class="avisos">Este evento terminó el ' + fechaCorta(e.salida) + '. Hasta el ' + fechaCorta(sumaDias(e.salida, margenBloqueoDias())) + ' puedes corregir lo que se sirvió de verdad; después se cierra.</div>';

    // Alergias
    var com = comensalesDe(e.id);
    html += '<h3>Comensales con alergias (anónimos)</h3><div class="tarjeta fina">';
    html += com.length ? com.map(function (c) {
      var manual = c.origen === 'mano';
      return '<div class="fila' + (manual && !bloq ? ' toca" onclick="A.editarComensal(\'' + jsq(c.evento) + '\',\'' + jsq(c.id) + '\')' : '') + '"><span class="izq"><b>' + esc(c.cod) + '</b> · ' + esc(textoAlComensal(c)) +
        (c.evN ? ' <span class="sub peq">' + esc(c.evN) + '</span>' : '') + (manual ? ' <span class="etiqueta borrador">a mano</span>' : '') + '</span><span>' + iconosDe(c.alergias, 'p') + '</span></div>';
    }).join('') : '<p class="sub" style="margin:6px 0">Nadie con alergias en este grupo.</p>';
    if (!bloq) html += '<button class="enlace" onclick="A.editarComensal(\'' + jsq(e.id) + '\',\'\')">+ Apuntar comensal con alergias a mano</button>';
    html += '</div>';

    if (!eventoConMenu(e) || esSeguidor(e.id)) { pintar(html); return; }
    if (!eventoPasado(e)) html += '<h3>Plazos</h3>' + htmlHitos(e);

    html += '<h3>Menú del evento</h3><div class="segmento"><button class="' + (estado.vistaPlatosEv === 'dias' ? 'activo' : '') + '" onclick="A.vistaPlatosEv(\'dias\')">Por días</button>' +
      '<button class="' + (estado.vistaPlatosEv === 'familias' ? 'activo' : '') + '" onclick="A.vistaPlatosEv(\'familias\')">Por familias</button></div>';
    html += estado.vistaPlatosEv === 'familias' ? vistaFamilias(e) : vistaDias(e);

    if (!bloq) html += '<p class="sub peq" style="margin:6px 2px">Las comidas y cenas salen de la app de gestión: para añadir o quitar una, se cambia allí.</p>';
    pintar(html);
  }

  /** 0.8.7: quién cocina un servicio, junto a «Comida» o «Cena» (para elegir platos pensando en ella). */
  function cocineraServ(s, bloq) {
    if (s.turno !== 'comida' && s.turno !== 'cena') return '';
    var x = estadoTurno(s.id), n = x.turnos.map(function (t) { return esc(t.nombre || '¿?'); }).join(' / ');
    if (x.estado === 'libre') return bloq ? '' : ' <span class="cocinera-serv falta">Sin cocinera</span>';
    if (x.estado === 'conflicto' && !bloq) return ' <span class="cocinera-serv falta" title="Dos cocineras">' + n + ' · elegid una</span>';
    return ' <span class="cocinera-serv' + (x.estado === 'confirmado' || bloq ? '' : ' duda') + '" title="Cocinera">' + n + (x.estado === 'confirmado' || bloq ? '' : ' · por confirmar') + '</span>';
  }
  function vistaDias(e) {
    var bloq = eventoBloqueado(e);
    var html = '<div class="segmento peq"><button class="' + (estado.modoDias === 'detalle' ? 'activo' : '') + '" onclick="A.modoDias(\'detalle\')">Detalle</button>' +
      '<button class="' + (estado.modoDias === 'lista' ? 'activo' : '') + '" onclick="A.modoDias(\'lista\')">Lista</button></div>';
    var servs = serviciosDe(e.id);
    if (!servs.length) return html + '<div class="vacio">Sin comidas ni cenas.</div>';
    var diaAnt = '';
    if (estado.modoDias === 'lista') {
      html += '<div class="tarjeta fina lista-dias">';
      servs.forEach(function (s) {
        if (s.fecha !== diaAnt) { html += '<div class="dia-l">' + cap(fechaLarga(s.fecha)) + '</div>'; diaAnt = s.fecha; }
        var v = vistaServicio(s);
        html += '<div class="serv-l"><span class="turno-l">' + turnoN(s.turno) + paxHtml(s) + cocineraServ(s, bloq) + (soloDe(s) ? ' <span class="sub peq">solo ' + esc(soloDe(s)) + '</span>' : '') + '</span><span class="platos-l">' + (v.filas.length ? v.filas.map(function (x) {
          var c = CURSOS.filter(function (cc) { return cc.id === x.curso; })[0];
          return '<button class="plato-l" ' + (bloq ? 'disabled' : 'onclick="A.tocarPlato(\'' + jsq(s.id) + '\',\'' + x.curso + '\',\'' + jsq(x.id) + '\')"') + '><span class="sub">' + c.corto + '</span> ' + esc(x.nombre) + '</button>';
        }).join('') : '<button class="plato-l ambar" onclick="A.ir(\'/servicio/' + jsq(s.id) + '\')">Sin menú · asignar</button>') + '</span></div>';
      });
      return html + '</div><p class="sub peq">Toca un plato para cambiarlo o quitarlo.</p>';
    }
    servs.forEach(function (s) {
      if (s.fecha !== diaAnt) { html += '<div class="dia-titulo">' + cap(fechaLarga(s.fecha)) + '</div>'; diaAnt = s.fecha; }
      var v = vistaServicio(s);
      var filas = v.filas.map(function (x) {
        var c = CURSOS.filter(function (cc) { return cc.id === x.curso; })[0];
        return '<div class="fila"><span class="izq"><span class="curso">' + c.nombre + '</span><br>' + esc(x.nombre) + ' ' + iconosDuda(x.alergenos, x.duda, 'p') +
          (x.estado && x.estado !== 'aprobado' ? ' <span class="etiqueta pendiente">no aprobado</span>' : '') + '</span><span class="der">' + num(v.raciones) + '</span></div>';
      }).join('');
      if (!filas) filas = '<div class="fila"><span class="izq ambar">Sin menú · toca para asignar</span></div>';
      v.especiales.forEach(function (es) {
        filas += '<div class="fila especial"><span class="izq">' + esc(es.comensal) + ' → ' + esc(es.platos.length ? es.platos.map(function (p) { return p.nombre; }).join(', ') : 'sin asignar') + '</span><span class="der">1</span></div>';
      });
      html += '<div class="tarjeta fina toca" onclick="A.ir(\'/servicio/' + jsq(s.id) + '\')"><div class="servicio-cab"><span><b>' + turnoN(s.turno) + '</b>' + paxHtml(s) + cocineraServ(s, bloq) + (soloDe(s) ? ' <span class="sub peq">solo ' + esc(soloDe(s)) + '</span>' : '') + '</span>' +
        (s.modalidad ? '<span class="etiqueta modalidad">' + esc(s.modalidad) + '</span>' : '') + (s.revisarEsp ? '<span class="etiqueta corregir">revisar raciones especiales</span>' : '') + '</div>' + filas + '</div>';
    });
    return html;
  }

  function vistaFamilias(e) {
    var bloq = eventoBloqueado(e);
    var grupos = {}, usos = {};
    var servs = serviciosDe(e.id);
    servs.forEach(function (s) {
      vistaServicio(s).filas.forEach(function (x) {
        var f = familias().some(function (y) { return y.id === x.familia; }) ? x.familia : '';
        grupos[f] = (grupos[f] || []).concat([{ s: s, x: x }]);
        usos[x.id] = (usos[x.id] || 0) + 1;
      });
    });
    var av = [];
    FAM_PRINCIPALES.forEach(function (f) { if (!grupos[f] && familias().some(function (x) { return x.id === f; })) av = av.concat(['Ningún plato de ' + familiaN(f).toLowerCase()]); });
    Object.keys(usos).forEach(function (pid) { if (usos[pid] > 1 && !/fruta/i.test(nombrePlato(pid))) av = av.concat(['«' + nombrePlato(pid) + '» se repite ' + usos[pid] + ' veces']); });
    for (var i = 1; i < servs.length; i++) {
      var a = vistaServicio(servs[i - 1]).filas.filter(function (x) { return x.curso === 'segundo'; }).map(function (x) { return x.familia; });
      var b = vistaServicio(servs[i]).filas.filter(function (x) { return x.curso === 'segundo'; }).map(function (x) { return x.familia; });
      a.forEach(function (f) { if (f && b.indexOf(f) >= 0) av = av.concat([familiaN(f) + ' de segundo en dos servicios seguidos (' + fechaCorta(servs[i - 1].fecha) + ' ' + servs[i - 1].turno + ' y ' + fechaCorta(servs[i].fecha) + ' ' + servs[i].turno + ')']); });
    }
    var html = '<div class="tarjeta fina"><div class="chips">' + familias().concat([{ id: '', nombre: 'Sin familia' }]).filter(function (f) { return grupos[f.id] || FAM_PRINCIPALES.indexOf(f.id) >= 0; }).map(function (f) {
      var n = (grupos[f.id] || []).length;
      return '<span class="chip' + (n ? '' : ' cero') + '">' + esc(f.nombre) + ' <b>' + n + '</b></span>';
    }).join('') + '</div></div>';
    if (av.length) html += '<div class="avisos">' + av.map(function (t) { return '<div>⚠︎ ' + esc(t) + '</div>'; }).join('') + '</div>';
    familias().concat([{ id: '', nombre: 'Sin familia' }]).forEach(function (f) {
      var g = grupos[f.id]; if (!g) return;
      html += '<h3>' + esc(f.nombre) + ' · ' + g.length + '</h3><div class="tarjeta fina">' + g.map(function (y) {
        var c = CURSOS.filter(function (cc) { return cc.id === y.x.curso; })[0];
        return '<div class="fila' + (bloq ? '' : ' toca" onclick="A.tocarPlato(\'' + jsq(y.s.id) + '\',\'' + y.x.curso + '\',\'' + jsq(y.x.id) + '\')') + '"><span class="izq">' + esc(y.x.nombre) + ' ' + iconosDuda(y.x.alergenos, y.x.duda, 'p') +
          '<br><span class="sub peq">' + cap(fechaCorta(y.s.fecha)) + ' · ' + y.s.turno + ' · ' + c.nombre.toLowerCase() + '</span></span></div>';
      }).join('') + '</div>';
    });
    if (!Object.keys(grupos).length) html += '<div class="vacio">Todavía no hay platos asignados.</div>';
    else if (!bloq) html += '<p class="sub peq">Toca un plato para cambiarlo por otro en su servicio. La familia es un dato del plato (se cambia en su ficha).</p>';
    return html;
  }

  function tocarPlato(sid, curso, pid) {
    var s = servicio(sid);
    modal(nombrePlato(pid), '<p class="sub">' + cap(fechaCorta(s.fecha)) + ' · ' + s.turno + ' · ' + curso + '</p>' +
      '<div class="fila-btns"><button class="btn" onclick="A.cerrar();A.volverEleg(\'/evento/' + jsq(s.evento) + '\');A.ir(\'/elegir/' + jsq(sid) + '/' + curso + '~' + jsq(pid) + '\')">Cambiar por otro</button>' +
      '<button class="btn peligro" onclick="A.quitarPlatoId(\'' + jsq(sid) + '\',\'' + curso + '\',\'' + jsq(pid) + '\')">Quitar</button></div>' +
      '<button class="btn borde ancho" style="margin-top:10px" onclick="A.cerrar();A.ir(\'/servicio/' + jsq(sid) + '\')">Abrir el servicio</button>');
  }
  function marcarRevisionEsp(s) {
    if ((s.especiales || []).length) {
      s.revisarEsp = true;
      toast('El servicio tiene raciones especiales (' + s.especiales.map(function (x) { return x.comensal; }).join(', ') + '): revísalas');
    }
  }

  function nuevoServicio(eid) {
    var e = evento(eid), ops = '';
    for (var i = 0; i <= difDias(e.entrada, e.salida); i++) {
      var f = sumaDias(e.entrada, i);
      ops += '<option value="' + f + '">' + cap(fechaCorta(f)) + '</option>';
    }
    modal('Añadir comida o cena',
      '<label class="campo"><span>Día</span><select class="entrada" id="nsFecha">' + ops + '</select></label>' +
      '<label class="campo"><span>Servicio</span><select class="entrada" id="nsTurno"><option value="comida">Comida</option><option value="cena">Cena</option></select></label>' +
      '<p class="error-txt" id="nsError" hidden></p><button class="btn ancho" id="nsOk">Añadir</button>');
    $('#nsOk').onclick = function () {
      var f = $('#nsFecha').value, t = $('#nsTurno').value;
      if (servicioEn(eid, f, t)) { var x = $('#nsError'); x.textContent = 'Ese servicio ya existe.'; x.hidden = false; return; }
      var s = crearServicio(eid, f, t); cerrar(); ir('/servicio/' + s.id);
    };
  }

  function editarComensal(eid, cid) {
    var c = cid ? Datos.uno('comensales', cid) : null;
    var sel = c ? c.alergias.slice() : [];
    var cod = c ? c.cod : (function () {
      var usados = comensalesPropios(eid).map(function (x) { return x.cod; });
      for (var k = 0; k < 26; k++) { var l = String.fromCharCode(65 + k); if (usados.indexOf(l) < 0) return l; }
      return 'Z1';
    })();
    function cuerpo() {
      return '<p class="sub peq">Siempre anónimo: solo una letra. Nada de nombres.</p><label class="campo"><span>Código</span><input class="entrada" id="cCod" value="' + esc(cod) + '" maxlength="3" ' + (c ? 'disabled' : '') + '></label>' +
        '<label class="campo"><span>Alergias o intolerancias</span></label>' + selectorAl(sel, 'A.togAlCom') +
        '<button class="enlace" onclick="A.nuevoPropio(\'com\')">+ Otra alergia que no está en la lista</button>' +
        '<p class="error-txt" id="cError" hidden></p>' +
        '<div class="fila-btns">' + (c ? '<button class="btn peligro" id="cBorrar">Quitar</button>' : '') + '<button class="btn" id="cOk">Guardar</button></div>';
    }
    A._com = {
      sel: sel,
      guardaCod: function () { var x = $('#cCod'); if (x) cod = x.value; },
      repintar: function () { modal(c ? 'Comensal ' + c.cod : 'Nuevo comensal', cuerpo()); enlazar(); }
    };
    function enlazar() {
      $('#cOk').onclick = function () {
        var v = c ? c.cod : $('#cCod').value.trim().toUpperCase();
        var x = $('#cError');
        if (!/^[A-Z][0-9]?$/.test(v)) { x.textContent = 'Pon una letra (A, B, C…).'; x.hidden = false; return; }
        if (!c && comensalesPropios(eid).some(function (o) { return o.cod === v; })) { x.textContent = 'Ese código ya existe en el grupo.'; x.hidden = false; return; }
        if (!sel.length) { x.textContent = 'Marca al menos una alergia.'; x.hidden = false; return; }
        Datos.poner('comensales', {
          id: c ? c.id : idComensal(eid, v),
          evento: eid,
          cod: v,
          alergias: ordenAl(sel),
          otras: c ? (c.otras || '') : '',
          origen: 'mano'
        });
        cerrar(); render();
      };
      if (c) $('#cBorrar').onclick = function () {
        var cu = c.cod + sufijoU(eid);
        Datos.borrar('comensales', c.id);
        serviciosDe(principalDe(eid)).forEach(function (s) {
          var n = (s.especiales || []).length;
          s.especiales = (s.especiales || []).filter(function (es) { return es.comensal !== cu; });
          if (n !== s.especiales.length) Datos.poner('servicios', s);
        });
        cerrar(); render(); toast('Comensal quitado');
      };
    }
    modal(c ? 'Comensal ' + c.cod : 'Nuevo comensal', cuerpo()); enlazar();
  }

  function selectorAl(sel, fn) {
    return '<div class="sel-al">' + todosAlergenos().map(function (a) {
      return '<button type="button" class="' + (sel.indexOf(a) >= 0 ? 'activo' : '') + '" onclick="' + fn + '(\'' + jsq(a) + '\', this)">' + AL.icono(a) + '<span>' + esc(AL.info(a).nombre) + '</span></button>';
    }).join('') + '</div>';
  }
  function togSel(lista, a, btn) {
    var i = lista.indexOf(a);
    if (i >= 0) lista.splice(i, 1); else lista.splice(lista.length, 0, a);
    btn.classList.toggle('activo', i < 0);
  }
  function nuevoPropio(origen) {
    if (origen === 'com') A._com.guardaCod();
    var volver = origen === 'com' ? function () { A._com.repintar(); } : origen === 'gestor' ? function () { A._gesAl.repintar(); } : function () { A._ing.repintar(); };
    pedirTexto('Otra alergia o intolerancia', 'Nombre (por ejemplo, Kiwi)', '', function (nombre) {
      var id = 'p:' + cap(nombre);
      var propios = (Datos.meta().propios || []).slice();
      if (propios.indexOf(id) < 0) {
        propios = propios.concat([id]);
        Datos.guardarMeta({ propios: propios });
      }
      if (origen === 'com') { if (A._com.sel.indexOf(id) < 0) A._com.sel.splice(A._com.sel.length, 0, id); A._com.repintar(); }
      else if (origen === 'gestor') { if (A._gesAl.sel.indexOf(id) < 0) A._gesAl.sel.splice(A._gesAl.sel.length, 0, id); A._gesAl.repintar(); }
      else { if (A._ing.sel.indexOf(id) < 0) A._ing.sel.splice(A._ing.sel.length, 0, id); A._ing.repintar(); }
    }, volver);
    if (origen === 'ing') vuelveAlIng(A._ing);
  }

  // =====================================================================
  // SERVICIO (asignar menú)
  // =====================================================================
  function vServicio(id) {
    var s = servicio(id);
    if (!s) { ir('/eventos'); return; }
    if (servComun(s).id !== s.id) { location.replace('#/servicio/' + encodeURIComponent(servComun(s).id)); return; }   // 0.9.0: el menú común
    var e = evento(s.evento);
    if (!e) { ir('/eventos'); return; }
    titulo(cap(fechaCorta(s.fecha)) + ' · ' + turnoN(s.turno), '/evento/' + principalDe(e.id));
    if (eventoBloqueado(e)) { vServicioCerrado(s, e); return; }
    var n = racionesGrupo(s);
    var totalServ = racionesServicio(s);
    var mods = (Datos.meta().modalidades || []).slice();
    if (s.modalidad && mods.indexOf(s.modalidad) < 0) mods = mods.concat([s.modalidad]);
    var html = '<div class="guardar-fijo"><button class="btn" onclick="A.listoServicio(\'' + jsq(s.id) + '\')">Listo</button>' +
      '<button class="btn sec" onclick="A.guardarMenu(\'' + jsq(s.id) + '\')">Guardar como menú</button><span class="sub peq">Los cambios se guardan solos.</span></div>' +
      '<div class="sub" style="margin-bottom:10px">' + esc(nombreServ(s)) + ' · ' + paxTxt(s) + cocineraServ(s) + (eventoPasado(e) ? ' · <b>corrigiendo lo que se sirvió</b>' : '') + '<br><button class="enlace" style="padding:6px 0" onclick="A.ir(\'/imprimir-receta/' + jsq(s.id) + '\')">Imprimir recetas</button></div>';
    if (s.fecha < evU(e).entrada || s.fecha > evU(e).salida) html += '<div class="avisos fuerte">⚠︎ Este servicio queda fuera de las fechas del evento (' + rango(e) + '). Revísalo o elimínalo.</div>';
    if (s.revisarEsp) html += '<div class="avisos"><b>⚠︎ Se cambió un plato:</b> revisa que las raciones especiales siguen siendo correctas.<br><button class="btn mini" style="margin-top:6px" onclick="A.espRevisadas(\'' + jsq(s.id) + '\')">Ya están revisadas</button></div>';
    html += '<div class="tarjeta"><h2>Modalidad del grupo</h2><div class="chips">' + mods.map(function (m) {
      return '<button class="chip' + (s.modalidad === m ? ' activo' : '') + '" onclick="A.modalidad(\'' + jsq(s.id) + '\',\'' + jsq(m) + '\')">' + esc(m) + '</button>';
    }).join('') + '<button class="chip" onclick="A.otraModalidad(\'' + jsq(s.id) + '\')">+ Otra</button></div></div>';

    var menus = Datos.lista('menus');
    if (menus.length) {
      html += '<div class="tarjeta fina"><div class="sub" style="margin-bottom:6px">Usar un menú guardado</div><div class="chips">' +
        menus.map(function (m) { return '<button class="chip" onclick="A.aplicarMenu(\'' + jsq(s.id) + '\',\'' + jsq(m.id) + '\')">' + esc(m.nombre) + '</button>'; }).join('') + '</div></div>';
    }

    html += '<h3>Platos · ' + num(n) + ' raciones</h3><div class="tarjeta fina">';
    CURSOS.forEach(function (c) {
      var lista = s.platos[c.id] || [];
      lista.forEach(function (pid) {
        var p = plato(pid);
        html += '<div class="fila"><span class="izq"><span class="curso">' + c.nombre + '</span><br>' + esc(p ? p.nombre : '¿?') + ' ' + (p ? iconosPlato(p, 'p') : '') +
          (p && p.estado !== 'aprobado' ? ' <span class="etiqueta pendiente">no aprobado</span>' : '') + '</span>' +
          '<button class="enlace" style="padding:4px 8px" onclick="A.ir(\'/elegir/' + jsq(s.id) + '/' + c.id + '~' + jsq(pid) + '\')">Cambiar</button>' +
          '<button class="quitar" aria-label="Quitar" onclick="A.quitarPlatoId(\'' + jsq(s.id) + '\',\'' + c.id + '\',\'' + jsq(pid) + '\')">' + SVG.x + '</button></div>';
      });
      html += '<div class="fila"><span class="izq"><span class="curso">' + c.nombre + '</span><br><button class="enlace" style="padding:2px 0" onclick="A.ir(\'/elegir/' + jsq(s.id) + '/' + c.id + '\')">+ Elegir ' + c.nombre.toLowerCase() + (lista.length ? ' (otro)' : '') + '</button></span></div>';
    });
    html += '</div>';

    var com = comensalesServ(s);
    html += '<h3>Alergias del grupo</h3><div class="tarjeta fina">';
    if (!com.length) html += '<p class="sub" style="margin:6px 0">Nadie con alergias en este grupo.</p>';
    com.forEach(function (c) {
      var choca = platosServicio(s).filter(function (x) { var p = plato(x.id); return p && alergenosPlato(p).some(function (a) { return (c.alergias || []).indexOf(a) >= 0; }); });
      html += '<div class="fila"><span class="izq"><b>' + esc(c.cod) + '</b> · ' + esc(textoAlComensal(c)) + (c.evN ? ' <span class="sub peq">' + esc(c.evN) + '</span>' : '') +
        (choca.length ? '<br><span class="sub peq" style="color:var(--error)">No puede comer: ' + esc(choca.map(function (x) { return nombrePlato(x.id); }).join(', ')) + '</span>' : '') +
        (function () {
          if (!window.CONFIG.TRAZAS) return '';
          var tz = platosServicio(s).filter(function (x) { var p = plato(x.id); return p && choca.indexOf(x) < 0 && trazasPlato(p).some(function (a) { return (c.alergias || []).indexOf(a) >= 0; }); });
          return tz.length ? '<br><span class="sub peq" style="color:#8A5A00">Ojo, puede tener trazas: ' + esc(tz.map(function (x) { return nombrePlato(x.id); }).join(', ')) + '</span>' : '';
        })() + (function () {
          var du = (s.especiales || []).some(function (es) { return es.comensal === c.cod; }) ? [] : platosServicio(s).filter(function (x) { return choca.indexOf(x) < 0 && dudaAlPlato(plato(x.id) || {}); });
          return du.length ? '<br><span class="sub peq" style="color:#8A4B00"><b>Sin confirmar, no servir hasta comprobarlo: ' + esc(du.map(function (x) { return nombrePlato(x.id); }).join(', ')) + '</b></span>' : '';
        })() + '</span>' + iconosDe(c.alergias, 'p') + '</div>';
    });
    if ((s.especiales || []).length) {
      html += '<div class="sub" style="margin-top:10px;font-weight:600">Raciones especiales en este servicio</div>';
      s.especiales.forEach(function (es, i) {
        var ps = (es.platos || []).map(function (pid) { var p = plato(pid); return p ? esc(p.nombre) + ' ' + iconosPlato(p, 'p') + (dudaAlPlato(p) ? ' <span class="etiqueta pendiente">sin confirmar</span>' : '') : '¿?'; });
        html += '<div class="fila especial"><span class="izq"><b>' + esc(es.comensal) + '</b> → ' + (ps.length ? ps.join(' · ') : '<i>sin plato</i>') +
          '<br><button class="enlace" style="padding:2px 0" onclick="A.ir(\'/elegir/' + jsq(s.id) + '/esp-' + encodeURIComponent(es.comensal) + '\')">+ Añadir plato</button>' +
          (ps.length ? ' <button class="enlace" style="padding:2px 0;margin-left:10px;color:var(--texto-2)" onclick="A.vaciarEsp(\'' + jsq(s.id) + '\',' + i + ')">Vaciar</button>' : '') + '</span>' +
          '<button class="quitar" aria-label="Quitar ración especial" onclick="A.quitarEsp(\'' + jsq(s.id) + '\',' + i + ')">' + SVG.x + '</button></div>';
      });
    }
    var libres = com.filter(function (c) { return !(s.especiales || []).some(function (es) { return es.comensal === c.cod; }); });
    if (libres.length) html += '<button class="enlace" onclick="A.nuevaEsp(\'' + jsq(s.id) + '\')">+ Ración especial</button>';
    html += '<p class="sub peq" style="margin:6px 0 0">Si un comensal puede comer el menú del grupo, no hagas nada.</p></div>';

    html += '<div class="tarjeta fina"><div class="fila"><span class="izq">Menú del grupo</span><span class="der">' + num(n) + '</span></div>' +
      '<div class="fila especial"><span class="izq">Raciones especiales</span><span class="der">' + (s.especiales || []).length + '</span></div>' +
      '<div class="fila"><b class="izq">Total</b><b class="der">' + num(totalServ) + '</b></div></div>';

    html += '<div class="fila-btns"><button class="btn peligro" onclick="A.borrarServicio(\'' + jsq(s.id) + '\')">Eliminar servicio</button></div>';
    pintar(html);
  }

  function vServicioCerrado(s, e) {
    var v = vistaServicio(s);
    var html = '<div class="avisos gris">' + SVG.candado + ' Evento cerrado: así se sirvió. No se puede modificar.' + (s.foto ? '<br><span class="sub peq">Foto fija del ' + momento(s.foto.fecha) + '.</span>' : '') + '</div>';
    html += '<div class="sub" style="margin-bottom:10px">' + esc(nombreServ(s)) + ' · ' + paxTxt(s) + (s.modalidad ? ' · ' + esc(s.modalidad) : '') + '</div>';
    html += '<div class="tarjeta fina">' + (v.filas.length ? v.filas.map(function (x) {
      var c = CURSOS.filter(function (cc) { return cc.id === x.curso; })[0];
      return '<div class="fila"><span class="izq"><span class="curso">' + c.nombre + '</span><br>' + esc(x.nombre) + ' ' + iconosDuda(x.alergenos, x.duda, 'p') + '</span><span class="der">' + num(v.raciones) + '</span></div>';
    }).join('') : '<p class="sub">Sin menú.</p>') + '</div>';
    if (v.especiales.length) html += '<h3>Raciones especiales</h3><div class="tarjeta fina">' + v.especiales.map(function (es) {
      return '<div class="fila especial"><span class="izq"><b>' + esc(es.comensal) + '</b> → ' + es.platos.map(function (p) { return esc(p.nombre) + ' ' + iconosDe(p.alergenos, 'p'); }).join(' · ') + '</span><span class="der">1</span></div>';
    }).join('') + '</div>';
    var r = realDe(s); if (hayReal(r)) html += '<h3>Cómo fue</h3><div class="tarjeta fina">' + (r.n != null ? '<div class="fila"><span class="izq">Comieron</span><span class="der">' + num(r.n) + '</span></div>' : '') +
      v.filas.filter(function (x) { return (r.p || {})[x.id]; }).map(function (x) { return '<div class="fila"><span class="izq">' + esc(x.nombre) + '</span><span class="der">' + MARCAS.filter(function (m) { return m[0] === r.p[x.id]; })[0][1] + '</span></div>'; }).join('') + (r.nota ? '<p class="sub">' + esc(r.nota) + '</p>' : '') + '</div>';
    pintar(html);
  }

  function nuevaEsp(sid) {
    var s = servicio(sid);
    var libres = comensalesServ(s).filter(function (c) { return !(s.especiales || []).some(function (es) { return es.comensal === c.cod; }); });
    modal('Ración especial', '<p class="sub">¿Para quién?</p>' + libres.map(function (c) {
      return '<button class="reserva" onclick="A.crearEsp(\'' + jsq(sid) + '\',\'' + jsq(c.cod) + '\')"><div class="info"><b>' + esc(c.cod) + '</b><div class="sub">' + esc(textoAlComensal(c)) + ' ' + iconosDe(c.alergias, 'p') + '</div></div></button>';
    }).join(''));
  }
  function crearEsp(sid, cod) {
    var s = servicio(sid);
    s.especiales = (s.especiales || []).concat([{ comensal: cod, platos: [] }]);
    Datos.poner('servicios', s);
    cerrar(); ir('/elegir/' + sid + '/esp-' + encodeURIComponent(cod));
  }

  // ---------- Elegir plato ----------
  var filtroElegir = { tipo: null, txt: '' };
  function vElegir(sid, destino) {
    var s = servicio(sid);
    if (!s) { ir('/eventos'); return; }
    var e = evento(s.evento);
    if (eventoBloqueado(e)) { ir('/servicio/' + sid); return; }
    var esEsp = destino.indexOf('esp-') === 0;
    var cod = esEsp ? decodeURIComponent(destino.slice(4)) : null;
    var curso = esEsp ? null : destino.split('~')[0];
    var reemplaza = esEsp ? null : destino.split('~')[1] || null;
    var com = esEsp ? comensalesServ(s).filter(function (c) { return c.cod === cod; })[0] : null;
    if (filtroElegir.clave !== sid + destino) filtroElegir = { clave: sid + destino, tipo: esEsp ? 'todos' : curso, txt: '' };
    var cursoN = (CURSOS.filter(function (c) { return c.id === curso; })[0] || {}).nombre || '';
    titulo(esEsp ? 'Plato para ' + cod : reemplaza ? 'Cambiar ' + cursoN.toLowerCase() : 'Elegir ' + cursoN.toLowerCase(), '/servicio/' + sid);
    var html = '<div class="sub" style="margin-bottom:8px">' + esc(nombreServ(s)) + ' · ' + cap(fechaCorta(s.fecha)) + ' · ' + s.turno + cocineraServ(s) + '</div>';
    if (reemplaza) html += '<div class="tarjeta fina">Sustituye a <b>' + esc(nombrePlato(reemplaza)) + '</b></div>';
    if (com) html += '<div class="tarjeta fina"><b>' + esc(com.cod) + '</b> · ' + esc(textoAlComensal(com)) + ' ' + iconosDe(com.alergias, 'p') + '<div class="sub peq">No salen los platos que llevan sus alérgenos. Los que tienen algo sin confirmar van aparte. Puedes añadir varios.</div>' + (String(com.otras || '').trim() ? '<div class="sub" style="color:var(--error)"><b>«' + esc(com.otras) + '»</b>: la app no puede comprobarlo. Mira tú los ingredientes.</div>' : '') + '</div>';
    var alergiasGrupo = [];
    comensalesServ(s).forEach(function (c) { (c.alergias || []).forEach(function (a) { if (alergiasGrupo.indexOf(a) < 0) alergiasGrupo = alergiasGrupo.concat([a]); }); });
    html += '<input class="entrada" id="buscaEleg" placeholder="Buscar plato…" value="' + esc(filtroElegir.txt) + '" style="margin-bottom:10px">';
    html += '<div class="chips" style="margin-bottom:10px">' + TIPOS.concat([{ id: 'todos', nombre: 'Todos' }]).map(function (t) {
      return '<button class="chip' + (filtroElegir.tipo === t.id ? ' activo' : '') + '" onclick="A.tipoEleg(\'' + t.id + '\')">' + t.nombre + (t.id === 'todos' ? '' : 's') + '</button>';
    }).join('') + '</div><div id="listaEleg"></div>';
    html += '<button class="enlace" onclick="A.nuevoPlato()">+ Crear plato nuevo</button><p class="sub peq">Los platos nuevos deben aprobarse antes de poder elegirse.</p>';
    pintar(html);
    var yaEsp = esEsp ? ((s.especiales || []).filter(function (x) { return x.comensal === cod; })[0] || { platos: [] }).platos : [];
    function lista() {
      var q = norm(filtroElegir.txt);
      var ps = Datos.lista('platos').filter(function (p) {
        if (p.estado !== 'aprobado') return false;
        if (filtroElegir.tipo !== 'todos' && p.tipo !== filtroElegir.tipo) return false;
        if (q && norm(p.nombre).indexOf(q) < 0) return false;
        if (com && alergenosPlato(p).some(function (a) { return (com.alergias || []).indexOf(a) >= 0; })) return false;
        return true;
      }).map(function (p) { return { p: p, u: ultimaVez(p.id, s.fecha, s.id) }; });
      ps.sort(function (a, b) { return a.p.nombre.localeCompare(b.p.nombre, 'es'); });
      var yaGrupo = platosServicio(s).map(function (x) { return x.id; });
      // 0.9.3: para alguien con alergias, lo que no es seguro va aparte y se avisa al elegirlo
      var motivo = {};
      if (com) ps.forEach(function (x) {
        var dd = dudasDePlato(x.p), tz = window.CONFIG.TRAZAS ? trazasPlato(x.p).filter(function (a) { return (com.alergias || []).indexOf(a) >= 0; }) : [];
        if (tz.length) motivo[x.p.id] = 'Puede tener trazas de ' + nombresAl(tz); else if (dd.length) motivo[x.p.id] = 'Sin confirmar: ' + dd.join(', '); else if (dudaAlPlato(x.p)) motivo[x.p.id] = 'Sin ingredientes: no se sabe qué lleva';
      });
      A._motivoEsp = motivo;
      var seg = ps.filter(function (x) { return !motivo[x.p.id]; }), dud = ps.filter(function (x) { return motivo[x.p.id]; });
      // 0.16.0: con muchos platos, primero los usados hace poco y el resto por familias plegadas; al buscar, la lista directa
      var pinta = function (l) {
        if (q || l.length <= 8) return pintaL(l);
        var rec = l.filter(function (x) { return x.u.dias !== null && x.u.dias >= 0 && x.u.dias <= 45; }).sort(function (a, b) { return a.u.dias - b.u.dias; }).slice(0, 4), fams = {};
        l.forEach(function (x) { var f = x.p.familia ? familiaN(x.p.familia) : 'Sin familia'; (fams[f] = fams[f] || []).push(x); });
        return (rec.length ? '<h3>Usados hace poco</h3>' + pintaL(rec) : '') + '<h3>Por familia</h3>' + Object.keys(fams).sort(function (a, b) { return a === 'Sin familia' ? 1 : b === 'Sin familia' ? -1 : a.localeCompare(b, 'es'); }).map(function (f) {
          var puesto = fams[f].some(function (x) { return (esEsp ? yaEsp : yaGrupo).indexOf(x.p.id) >= 0; });
          return '<details class="tarjeta fina fam-eleg"' + (puesto ? ' open' : '') + '><summary><b>' + esc(f) + '</b><span class="sub">' + fams[f].length + '</span></summary>' + pintaL(fams[f], true) + '</details>';
        }).join('');
      };
      var pintaL = function (l, dentro) { return '<div class="' + (dentro ? '' : 'tarjeta fina') + '">' + l.map(function (x) {
        var ya = esEsp ? yaEsp.indexOf(x.p.id) >= 0 : yaGrupo.indexOf(x.p.id) >= 0;
        var reciente = x.u.dias !== null && x.u.dias <= 7;
        var als = alergenosPlato(x.p);
        var afecta = !esEsp && als.filter(function (a) { return alergiasGrupo.indexOf(a) >= 0; }).length;
        return '<div class="fila toca" onclick="A.elegido(\'' + jsq(sid) + '\',\'' + jsq(destino) + '\',\'' + jsq(x.p.id) + '\')"><span class="izq">' + esc(x.p.nombre) + ' ' + iconosDuda(als, !als.length && dudaAlPlato(x.p), 'p') +
          (motivo[x.p.id] ? '<br><span class="sub peq" style="color:#8A4B00"><b>' + esc(motivo[x.p.id]) + '</b></span>' : '') +
          '<br><span class="sub peq' + (reciente ? ' ambar' : '') + '">' + esc(x.u.txt) + (x.p.familia ? ' · ' + esc(familiaN(x.p.familia)) : '') + '</span>' +
          (afecta ? '<br><span class="sub peq" style="color:var(--error)">Afecta a alguien del grupo: necesitará ración especial</span>' : '') + '</span>' +
          '<span class="der" style="color:' + (ya ? 'var(--ok)' : 'var(--linea)') + ';font-size:22px">' + (ya ? '●' : '○') + '</span></div>';
      }).join('') + '</div>'; };
      $('#listaEleg').innerHTML = !ps.length ? '<div class="vacio">No hay platos aprobados con ese filtro.</div>' : !com ? pinta(ps) :
        (seg.length ? pinta(seg) : '<div class="vacio">Ningún plato con todo confirmado y sin sus alérgenos.</div>') +
        (dud.length ? '<h3>Sin confirmar · no servir hasta comprobarlo</h3>' + pinta(dud) : '');
    }
    lista();
    $('#buscaEleg').oninput = function () { filtroElegir.txt = this.value; lista(); };
  }

  function elegido(sid, destino, pid, seguro) {
    var s = servicio(sid), mot = destino.indexOf('esp-') === 0 && !seguro && (A._motivoEsp || {})[pid];
    if (mot) { confirmar('«' + nombrePlato(pid) + '» para ' + decodeURIComponent(destino.slice(4)) + '. ' + mot + '. No se puede servir hasta comprobarlo con la etiqueta.', 'Ponerlo y comprobarlo', function () { elegido(sid, destino, pid, true); }, true); return; }
    if (destino.indexOf('esp-') === 0) {
      var cod = decodeURIComponent(destino.slice(4));
      s.especiales = s.especiales || [];
      var es = s.especiales.filter(function (x) { return x.comensal === cod; })[0];
      if (!es) {
        es = { comensal: cod, platos: [] };
        s.especiales = s.especiales.concat([es]);
      }
      if (es.platos.indexOf(pid) < 0) es.platos = es.platos.concat([pid]);
      Datos.poner('servicios', s);
      toast('Añadido para ' + cod + (seguro ? ': queda por comprobar' : ''));
      ir('/servicio/' + sid);
      return;
    }
    var curso = destino.split('~')[0], reemplaza = destino.split('~')[1];
    var l = (s.platos[curso] || []).slice();
    if (reemplaza) {
      var k = l.indexOf(reemplaza);
      if (k >= 0) { if (l.indexOf(pid) >= 0 && pid !== reemplaza) l.splice(k, 1); else l[k] = pid; }
      else if (l.indexOf(pid) < 0) l = l.concat([pid]);
      if (pid !== reemplaza) marcarRevisionEsp(s);
    } else if (l.indexOf(pid) < 0) l = l.concat([pid]);
    s.platos[curso] = l;
    Datos.poner('servicios', s);
    var dd = dudasDePlato(plato(pid));
    if (!reemplaza || !(s.especiales || []).length) toast((reemplaza ? 'Plato cambiado' : 'Plato añadido') + (dd.length ? '. Antes del ' + fechaCorta(s.fecha) + ', comprobad los alérgenos de: ' + dd.join(', ') : ''));
    var volver = estado.volverEleg || '/servicio/' + sid; estado.volverEleg = null;
    ir(volver);
  }

  // =====================================================================
  // CARTEL PARA LA PUERTA (A4)
  // =====================================================================
  function cartelDe(eid, crear) {
    var id = idCartel(eid), k = Datos.uno('carteles', id);
    if (!k && crear) {
      var d = Datos.meta().cartelDefecto;
      k = Datos.poner('carteles', { id: id, evento: eid, textos: {}, color: d.color, escala: d.escala, mostrarModalidad: d.mostrarModalidad, leyenda: d.leyenda });
    }
    return k;
  }
  var cartelEdicion = false;
  function vCartel(eid) {
    var e = eventoU(eid);
    if (!e) { ir('/eventos'); return; }
    titulo('Cartel · ' + nombreEv(e), '/evento/' + eid);
    document.body.classList.add('modo-cartel');
    var bloq = eventoBloqueado(e);
    if (bloq) cartelEdicion = false;
    var def = Datos.meta().cartelDefecto;
    var k = cartelDe(eid, false) || { textos: {}, color: def.color, escala: def.escala, mostrarModalidad: def.mostrarModalidad, leyenda: def.leyenda };
    var servs = serviciosDe(eid), av = [];
    var vacios = servs.filter(servicioVacio);
    if (vacios.length && !bloq) av = av.concat([plural(vacios.length, 'servicio sin menú', 'servicios sin menú') + ': ' + vacios.map(function (s) { return fechaCorta(s.fecha) + ' ' + s.turno; }).join(', ') + '. No saldrán en el cartel.']);
    var noAp = [];
    if (!bloq) servs.forEach(function (s) { platosServicio(s).forEach(function (x) { var p = plato(x.id); if (!p || p.borrado || p.estado !== 'aprobado') noAp = noAp.concat([nombrePlato(x.id)]); }); });
    if (noAp.length) av = av.concat(['Platos no aprobados (no salen en el cartel): ' + noAp.join(', ') + '.']);
    if (!bloq) {
      var dudas = {}, sinMarca = [];
      servs.forEach(function (s) { platosServicio(s).forEach(function (x) { var p = plato(x.id); if (!p || p.estado !== 'aprobado' || !dudaAlPlato(p)) return; if (!alergenosPlato(p).length && sinMarca.indexOf(p.nombre) < 0) sinMarca.push(p.nombre); (p.ingredientes || []).forEach(function (y) { var i = ingrediente(y.ing); if (i && ingSinConfirmar(i)) dudas[i.nombre] = 1; }); }); });
      var ld = Object.keys(dudas);
      if (ld.length) av = av.concat(['Alérgenos sin confirmar: ' + ld.join(', ') + '.' + (sinMarca.length ? ' En el cartel sale «Alérgenos: consultar» en: ' + sinMarca.join(', ') + '.' : '')]);
    }
    var html = '<div class="no-imprimir barra-cartel">' +
      (av.length ? '<div class="avisos">' + av.map(function (t) { return '<div>⚠︎ ' + esc(t) + '</div>'; }).join('') + '</div>' : '') +
      '<div class="fila-btns" style="margin-top:0"><button class="btn" onclick="A.imprimir()">Imprimir / Guardar PDF</button>' +
      (bloq ? '' : '<button class="btn ' + (cartelEdicion ? 'ok' : 'sec') + '" onclick="A.personalizar()">' + (cartelEdicion ? 'Terminar de personalizar' : 'Personalizar') + '</button>') + '</div>' +
      '<label class="check"><input type="checkbox" id="kServ"' + (estado.hojaServ === false ? '' : ' checked') + '> Imprimir también la hoja de cocina, en página aparte</label>' +
      '';
    if (cartelEdicion) {
      html += '<div class="tarjeta fina panel-cartel">' +
        '<p class="sub peq" style="margin-top:0">Toca cualquier texto del cartel para cambiarlo. Si lo dejas vacío, vuelve al original. Los platos y sus alérgenos no se cambian aquí: el nombre del plato solo cambia en el cartel.</p>' +
        '<div class="dos"><label class="campo"><span>Color</span><input type="color" class="entrada" id="kColor" value="' + esc(k.color) + '"></label>' +
        '<label class="campo"><span>Tamaño de letra: <b id="kEscTxt">' + k.escala + '%</b></span><input type="range" min="80" max="125" step="5" id="kEsc" value="' + k.escala + '" style="width:100%"></label></div>' +
        '<label class="check"><input type="checkbox" id="kMod" ' + (k.mostrarModalidad ? 'checked' : '') + '> Mostrar la modalidad (Ligero, Con carne…)</label>' +
        '<label class="campo"><span>Leyenda de alérgenos</span><select class="entrada" id="kLey"><option value="todos"' + (k.leyenda === 'todos' ? ' selected' : '') + '>Completa (los 14)</option><option value="usados"' + (k.leyenda === 'usados' ? ' selected' : '') + '>Solo los que aparecen en el menú</option></select></label>' +
        (window.CONFIG.QR_OPINIONES ? '<label class="check"><input type="checkbox" id="kQr" ' + (k.qr !== false ? 'checked' : '') + '> Poner el QR para valorar la comida</label>' : '') +
        '<label class="check"><input type="checkbox" id="kNotas" ' + (estado.verNotasVacias !== false ? 'checked' : '') + '> Ver los huecos para notas por servicio («Cena fría»…)</label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.restaurarCartel(\'' + jsq(eid) + '\')">Volver todo al original</button>' +
        '<button class="btn borde" onclick="A.cartelPorDefecto(\'' + jsq(eid) + '\')">Guardar como formato por defecto</button></div></div>';
    }
    html += '<div id="kAviso" class="avisos" hidden></div></div>';
    html += '<div class="a4-marco" id="a4Marco"><div class="a4' + (cartelEdicion ? ' editando' : '') + (cartelEdicion && estado.verNotasVacias !== false ? ' ver-notas' : '') + '" id="a4" style="--k-color:' + esc(k.color) + ';--k-esc:' + (k.escala / 100) + '">' + htmlCartel(e, k) + '</div></div>' + '<div id="hsCaja">' + htmlHojaCocina(e) + '</div>';
    pintar(html);
    document.body.classList.toggle('sin-servicio', estado.hojaServ === false);
    $('#kServ').onchange = function () { estado.hojaServ = this.checked; document.body.classList.toggle('sin-servicio', !this.checked); };
    if (cartelEdicion) enlazarCartel(eid);
    ajustarCartel();
  }

  /** 0.10.0: nombre de un plato detrás de «y»: en minúscula, salvo siglas. */
  function trasY(n) { return /^[A-ZÁÉÍÓÚÑ][a-záéíóúñ]/.test(n) ? n.charAt(0).toLowerCase() + n.slice(1) : n; }
  function htmlCartel(e, k) {
    var t = k.textos || {}, d = Datos.meta().cartelDefecto, edit = cartelEdicion;
    function txt(clave, original, clase, etiqueta) {
      var v = t[clave] != null && t[clave] !== '' ? t[clave] : original;
      etiqueta = etiqueta || 'div';
      return '<' + etiqueta + ' class="' + clase + (t[clave] ? ' cambiado' : '') + '"' + (edit ? ' contenteditable="true" data-k="' + esc(clave) + '" data-orig="' + esc(original) + '"' : '') + '>' + esc(v) + '</' + etiqueta + '>';
    }
    var usados = {}, propiosUsados = {};
    var cuerpo = '', diaAnt = '', abierto = false;
    serviciosDe(e.id).forEach(function (s) {
      var v = vistaServicio(s);
      var filas = v.filas.filter(function (x) { return v.cerrado || x.estado === 'aprobado'; });
      if (!filas.length) return;
      if (s.fecha !== diaAnt) {
        if (abierto) cuerpo += '</section>';
        cuerpo += '<section class="k-dia">' + txt('dia:' + s.fecha, cap(fechaLarga(s.fecha)), 'k-dia-t', 'h2');
        diaAnt = s.fecha; abierto = true;
      }
      cuerpo += '<div class="k-serv"><div class="k-serv-t">' + txt('serv:' + s.id, turnoN(s.turno) + (soloDe(s) ? ' (' + soloDe(s) + ')' : ''), 'k-turno', 'span') +
        (k.mostrarModalidad && s.modalidad ? '<span class="k-mod">' + esc(s.modalidad) + '</span>' : '') + '</div>';
      var nota = t['nota:' + s.id] || '';
      if (nota || edit) cuerpo += '<div class="k-nota' + (nota ? '' : ' vacia') + '"' + (edit ? ' contenteditable="true" data-k="nota:' + esc(s.id) + '" data-orig="" data-ph="Nota para este servicio (opcional)"' : '') + '>' + esc(nota) + '</div>';
      // 0.10.0: los platos del mismo curso, en una línea; los iconos, detrás de cada plato
      CURSOS.forEach(function (c) {
        var l = filas.filter(function (x) { return x.curso === c.id; }); if (!l.length) return;
        cuerpo += '<div class="k-plato' + (l.length > 1 ? ' varios' : '') + '"><span class="k-curso">' + c.corto + '</span><span class="k-linea">' + l.map(function (x, n) {
          x.alergenos.forEach(function (a) { usados[a] = 1; if (/^p:/.test(a)) propiosUsados[a] = 1; });
          var nom = t['plato:' + x.id] || (n ? trasY(x.nombre) : x.nombre), nexo = !n ? '' : n < l.length - 1 ? ', ' : /^h?i(?!e)/.test(norm(nom)) ? ' e ' : ' y ';
          return (nexo ? '<span class="k-nexo">' + nexo + '</span>' : '') + '<span class="k-uno">' + (n && !edit && t['plato:' + x.id] ? '<span class="k-nombre cambiado">' + esc(trasY(nom)) + '</span>' : txt('plato:' + x.id, n ? trasY(x.nombre) : x.nombre, 'k-nombre', 'span')) +
            ' <span class="k-iconos">' + (x.alergenos.length ? x.alergenos.map(function (a) {
              return /^p:/.test(a) ? '<span class="k-propio">' + AL.icono(a) + '<small>' + esc(AL.info(a).nombre.toLowerCase()) + '</small></span>' : AL.icono(a);
            }).join('') : x.duda ? '<span class="k-duda"><small>Alérgenos: consultar</small></span>' : '<span class="k-ok"><span class="sin-al">✓</span><small>Sin alérgenos</small></span>') + '</span></span>';
        }).join('') + '</span></div>';
      });
      cuerpo += '</div>';
    });
    if (abierto) cuerpo += '</section>';
    if (!cuerpo) cuerpo = '<div class="vacio">Todavía no hay menús asignados.</div>';
    var ley = k.leyenda === 'usados' ? ordenAl(Object.keys(usados).filter(function (a) { return !/^p:/.test(a); })) : window.ALERGENOS.map(function (a) { return a.id; });
    var props = Object.keys(propiosUsados);
    var leyenda = ley.map(function (a) { return '<span class="k-ley">' + AL.icono(a) + '<small>' + esc(AL.info(a).nombre) + '</small></span>'; }).join('') +
      (props.length ? '<span class="k-ley">' + AL.icono(props[0]) + '<small>Otros (' + esc(props.map(function (p) { return AL.info(p).nombre.toLowerCase(); }).join(', ')) + ')</small></span>' : '');
    var sub = e.grupo + ' · ' + (e.entrada === e.salida ? cap(fechaLarga(e.entrada)) : 'del ' + fechaD(e.entrada).getDate() + (e.entrada.slice(5, 7) !== e.salida.slice(5, 7) ? ' de ' + MESES[fechaD(e.entrada).getMonth()] : '') + ' al ' + fechaD(e.salida).getDate() + ' de ' + MESES[fechaD(e.salida).getMonth()]);
    return '<div class="a4-contenido" id="a4c">' +
      '<header class="k-cab"><img class="k-logo" src="icons/logo-casa-maria-madre.png" alt="Casa de Espiritualidad María Madre · Guadalajara">' +
      txt('titulo', 'Menú', 'k-titulo', 'h1') + txt('subtitulo', sub, 'k-sub', 'p') + qrCartel(e.id, k) + '</header>' +
      '<div class="k-cuerpo">' + cuerpo + '</div>' +
      '<footer class="k-pie"><div class="k-ley-t">Alérgenos</div><div class="k-leyenda">' + leyenda + '</div>' +
      txt('aviso', d.aviso, 'k-aviso', 'p') +
      (t.pie || d.pie || edit ? '<p class="k-pie-txt' + (t.pie || d.pie ? '' : ' vacia') + '"' + (edit ? ' contenteditable="true" data-k="pie" data-orig="' + esc(d.pie) + '" data-ph="Texto libre al pie (opcional)"' : '') + '>' + esc(t.pie || d.pie) + '</p>' : '') +
      '</footer></div>';
  }

  function enlazarCartel(eid) {
    var k = cartelDe(eid, true);
    $$('#a4 [data-k]').forEach(function (el) {
      el.onkeydown = function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); el.blur(); } };
      el.onblur = function () {
        var v = el.innerText.replace(/\s+/g, ' ').trim(), clave = el.dataset.k, orig = el.dataset.orig || '';
        var antes = k.textos[clave] || '';
        if (!v || v === orig) delete k.textos[clave]; else k.textos[clave] = v;
        if ((k.textos[clave] || '') !== antes) { k = Datos.poner('carteles', k); }
        if (!v && orig) el.textContent = orig;
        el.classList.toggle('cambiado', !!k.textos[clave]);
        el.classList.toggle('vacia', !v && !orig);
        ajustarCartel();
      };
    });
    $('#kColor').oninput = function () { k.color = this.value; $('#a4').style.setProperty('--k-color', k.color); };
    $('#kColor').onchange = function () { k = Datos.poner('carteles', k); };
    $('#kEsc').oninput = function () { k.escala = +this.value; $('#kEscTxt').textContent = k.escala + '%'; $('#a4').style.setProperty('--k-esc', k.escala / 100); ajustarCartel(); };
    $('#kEsc').onchange = function () { k = Datos.poner('carteles', k); };
    $('#kMod').onchange = function () { k.mostrarModalidad = this.checked; k = Datos.poner('carteles', k); render(); };
    if ($('#kQr')) $('#kQr').onchange = function () { k.qr = this.checked; k = Datos.poner('carteles', k); render(); };
    $('#kLey').onchange = function () { k.leyenda = this.value; k = Datos.poner('carteles', k); render(); };
    $('#kNotas').onchange = function () { estado.verNotasVacias = this.checked; render(); };
  }

  function ajustarCartel() {
    var a4 = $('#a4'), c = $('#a4c'), marco = $('#a4Marco');
    if (!a4 || !c) return;
    var auto = 1;
    a4.style.setProperty('--k-auto', 1);
    a4.classList.remove('dos-hojas');
    var lg = c.querySelector('img'); if (lg && !lg.complete) { lg.onload = lg.onerror = function () { ajustarCartel(); }; }   // el logo cuenta en la altura
    var alto = 1123;
    while (c.scrollHeight > alto && auto > 0.72) { auto -= 0.04; a4.style.setProperty('--k-auto', auto.toFixed(2)); }
    var aviso = $('#kAviso');
    var varias = c.scrollHeight > alto;
    document.body.classList.toggle('cartel-varias', varias);
    if (varias) {   // 0.9.9: si va en más de una hoja, la letra a su tamaño, márgenes en todas y sin partir comidas
      a4.style.setProperty('--k-auto', 1);
      a4.classList.add('dos-hojas');
      if (aviso) { aviso.hidden = false; aviso.className = 'avisos gris'; aviso.textContent = 'No cabe en una hoja: sale en ' + (c.scrollHeight > 1950 ? 'varias' : 'dos') + ', con la letra a su tamaño y sin partir ninguna comida. Para que quepa en una, baja el tamaño de letra u oculta la modalidad.'; }
    } else if (aviso) {
      aviso.hidden = auto > 0.99;
      aviso.textContent = auto < 0.99 ? 'La letra se ha reducido al ' + Math.round(auto * 100) + ' % para que quepa en un A4.' : '';
      aviso.className = 'avisos gris';
    }
    var w = marco.clientWidth || 794, esc2 = Math.min(1, w / 794);
    a4.style.transform = 'scale(' + esc2 + ')';
    marco.style.height = (a4.offsetHeight * esc2) + 'px';
  }
  window.addEventListener('resize', function () { if (document.body.classList.contains('modo-cartel')) ajustarCartel(); });

  // =====================================================================
  // PLATOS
  // =====================================================================
  function segmentoPlatos(act) {
    return '<div class="segmento" style="margin-bottom:12px"><button class="' + (act === 'platos' ? 'activo' : '') + '" onclick="A.ir(\'/platos\')">Platos</button>' +
      '<button class="' + (act === 'menus' ? 'activo' : '') + '" onclick="A.ir(\'/menus\')">Menús</button></div>';
  }
  function vPlatos() {
    titulo('Platos');
    var f = estado.filtroPlatos;
    var todosVivos = Datos.lista('platos');
    var cont = function (st) { return todosVivos.filter(function (p) { return p.estado === st; }).length; };
    var html = segmentoPlatos('platos') + '<div class="btns-arriba"><button class="btn" onclick="A.nuevoPlato()">+ Nuevo plato</button><button class="btn borde" onclick="A.ir(\'/receta\')">+ Añadir receta</button><button class="btn borde" onclick="A.ir(\'/ingrediente/nuevo\')">+ Nuevo ingrediente</button></div>';
    html += '<input class="entrada" id="buscaPl" placeholder="Buscar plato…" value="' + esc(estado.buscaPlatos) + '" style="margin-bottom:10px">';
    html += '<div class="chips" style="margin-bottom:10px">' + [['todos', 'Todos'], ['aprobado', 'Aprobados'], ['pendiente', 'Pendientes (' + cont('pendiente') + ')'], ['corregir', 'Corregir (' + cont('corregir') + ')']].map(function (x) {
      return '<button class="chip' + (f === x[0] ? ' activo' : '') + '" onclick="A.filtrarPlatos(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join('') + '</div>';
    html += '<div class="dos"><label class="campo"><span>Familia</span><select class="entrada" id="famPl"><option value="">(todas)</option>' +
      opcionesFam(estado.famPlatos) +
      '<option value="-"' + (estado.famPlatos === '-' ? ' selected' : '') + '>Sin familia</option></select></label>';
    html += '<label class="campo"><span>Solo platos sin…</span><select class="entrada" id="sinAl"><option value="">(cualquier alérgeno)</option>' +
      todosAlergenos().map(function (a) { return '<option value="' + esc(a) + '"' + (estado.sinAl === a ? ' selected' : '') + '>' + esc(AL.info(a).nombre) + '</option>'; }).join('') + '</select></label></div>';
    html += '<div id="listaPl"></div>';
    pintar(html);
    function lista() {
      var q = norm(estado.buscaPlatos);
      var ps = Datos.lista('platos').filter(function (p) {
        return (f === 'todos' || p.estado === f) && (!q || norm(p.nombre).indexOf(q) >= 0) && (!estado.sinAl || alergenosPlato(p).indexOf(estado.sinAl) < 0) &&
          (!estado.famPlatos || (estado.famPlatos === '-' ? !p.familia : p.familia === estado.famPlatos));
      }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
      // 0.5.6: árbol Tipo › Familia › Plato, plegado; con búsqueda o filtros se abren las ramas con resultados
      var ab = estado.arbolPlatos || (estado.arbolPlatos = {});
      var filtrando = !!(q || estado.sinAl || estado.famPlatos || f !== 'todos');
      var html2 = '';
      function chipsPl(l) {
        var pe = l.filter(function (p) { return p.estado !== 'aprobado'; }).length;
        return '<span class="r ok">' + l.length + '</span>' + (pe ? '<span class="r pend">' + pe + ' por aprobar</span>' : '');
      }
      TIPOS.forEach(function (t) {
        var g = ps.filter(function (p) { return p.tipo === t.id; });
        if (!g.length) return;
        var k1 = t.id, a1 = filtrando || ab.n1 === k1;
        html2 += '<button class="nodo n1' + (a1 ? ' abierto' : '') + '" aria-expanded="' + a1 + '" onclick="A.arbolPlatos(1,\'' + k1 + '\')"><span class="flecha" aria-hidden="true">›</span>' +
          '<span class="nodo-tit"><b>' + t.nombre + 's</b></span><span class="nodo-res">' + chipsPl(g) + '</span></button>';
        if (!a1) return;
        html2 += '<div class="rama">';
        var famIds = familias().map(function (x) { return x.id; }), fams = famIds.concat(['']);
        fams.forEach(function (fid) {
          var g2 = g.filter(function (p) { return (famIds.indexOf(p.familia) >= 0 ? p.familia : '') === fid; });
          if (!g2.length) return;
          var k2 = k1 + '|' + fid, a2 = filtrando || ab.n2 === k2;
          html2 += '<button class="nodo n2' + (a2 ? ' abierto' : '') + '" aria-expanded="' + a2 + '" onclick="A.arbolPlatos(2,\'' + jsq(k2) + '\')"><span class="flecha" aria-hidden="true">›</span>' +
            '<span class="nodo-tit"><b>' + esc(fid ? familiaN(fid) : 'Sin familia') + '</b></span><span class="nodo-res">' + chipsPl(g2) + '</span></button>';
          if (!a2) return;
          html2 += '<div class="rama">' + g2.map(function (p) {
            var st = ESTADOS[p.estado] || ESTADOS.pendiente;
            return '<button class="nodo n3 hoja-plato" onclick="A.ir(\'/plato/' + jsq(p.id) + '\')"><span class="nodo-tit"><b>' + esc(p.nombre) + '</b>' +
              (p.estado !== 'aprobado' ? '<span class="tags"><span class="etiqueta ' + st.clase + '">' + st.nombre + '</span></span>' : '') + '</span>' + iconosPlato(p, 'p') + '</button>';
          }).join('') + '</div>';
        });
        html2 += '</div>';
      });
      if (html2) html2 = (filtrando ? '<p class="sub peq" style="margin:0 2px 6px">' + plural(ps.length, 'plato encontrado', 'platos encontrados') + '</p>' : '') + '<div class="arbol" role="tree">' + html2 + '</div>';
      $('#listaPl').innerHTML = html2 || '<div class="vacio">No hay platos con ese filtro.</div>';
    }
    lista();
    $('#buscaPl').oninput = function () { estado.buscaPlatos = this.value; lista(); };
    $('#sinAl').onchange = function () { estado.sinAl = this.value; lista(); };
    $('#famPl').onchange = function () { estado.famPlatos = this.value; lista(); };
  }

  function vPlato(id) {
    var p = Datos.uno('platos', id);
    if (!p) { ir('/platos'); return; }
    titulo(p.nombre, '/platos');
    var st = ESTADOS[p.estado] || ESTADOS.pendiente;
    var als = alergenosPlato(p);
    var margenGen = margenCompraGeneral();
    // 0.6.9: lo más usado, arriba; duplicar y eliminar, al final
    var html = '<div class="btns-arriba">' + (p.estado !== 'aprobado' && esGestoraTurnos() ? '<button class="btn ok" onclick="A.aprobar(\'' + jsq(p.id) + '\')">✓ Aprobar</button>' : '') +
      (p.estado !== 'corregir' && esGestoraTurnos() ? '<button class="btn sec" onclick="A.pedirCorreccion(\'' + jsq(p.id) + '\')">Pedir corrección</button>' : '') +
      '<button class="btn sec" onclick="A.editarPlato(\'' + jsq(p.id) + '\')">Editar</button><button class="btn sec" onclick="A.ir(\'/imprimir-receta/plato/' + jsq(p.id) + '\')">Imprimir receta</button></div>' +
      '<div class="tarjeta"><div class="servicio-cab"><span class="etiqueta ' + st.clase + '">' + st.nombre + '</span><span class="sub">' + tipoN(p.tipo) + ' · ' + esc(familiaN(p.familia)) + '</span></div>';
    if (p.estado === 'corregir' && p.comentario) html += '<div class="avisos" style="margin:10px 0 0;background:var(--error-suave);color:var(--error)"><b>Corrección pedida:</b> ' + esc(p.comentario) + '</div>';
    var revisar = p.ingredientes.map(function (x) { return ingrediente(x.ing); }).filter(function (i) { return i && ingSinConfirmar(i); });
    html += '<h3>Alérgenos (automáticos)</h3>' + (als.length ? '<div class="leyenda" style="font-size:14px;color:var(--texto)">' + als.map(function (a) { return '<span>' + AL.icono(a, 'g') + esc(AL.info(a).nombre) + '</span>'; }).join('') + '</div>' :
      revisar.length || !p.ingredientes.length ? '<div class="sub">Ninguno marcado</div>' : '<div><span class="sin-al">✓</span> Sin alérgenos</div>') + '</div>';
    var trz = window.CONFIG.TRAZAS ? trazasPlato(p) : [];
    if (trz.length) html += '<p class="sub" style="margin:6px 2px">Puede contener trazas de: ' + esc(nombresAl(trz)) + '</p>';
    if (revisar.length) html += '<div class="avisos">⚠︎ Alérgenos sin confirmar en: ' + esc(revisar.map(function (i) { return i.nombre; }).join(', ')) + '. Ya se cuentan los propuestos; los confirman la supervisora o administración con la etiqueta.</div>';
    html += '<h3>Ingredientes · por persona</h3><div class="tarjeta fina">' + (p.ingredientes.length ? p.ingredientes.map(function (x) {
      var i = ingrediente(x.ing);
      return '<div class="fila"><span class="izq">' + esc(i ? i.nombre : '¿?') + ' ' + (i && i.alergenos.length ? iconosDe(i.alergenos, 'p') : '') + '</span><span class="der">' + (i ? cantPorPersona(x.cant, i.unidad) : '') + '</span></div>';
    }).join('') : '<p class="sub">Sin ingredientes.</p>') + '</div>';
    var pasosP = pasosDe(p);
    if (p.condimentos) html += '<h3>Condimentos y básicos</h3><div class="tarjeta fina"><div class="sub">' + esc(p.condimentos) + '</div></div>';
    html += '<h3>Cómo se hace</h3><div class="tarjeta fina">' + (pasosP.length ? '<ol class="rpasos">' + pasosP.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '<p class="sub" style="margin:0">Sin pasos todavía. Se escriben en «Editar».</p>') + '</div>';
    if (p.notas) html += '<div class="tarjeta fina"><b>Notas</b><div class="sub">' + esc(p.notas) + '</div></div>';
    html += '<div class="sub" style="margin-bottom:12px">' + esc(ultimaVez(p.id).txt) + ' · Margen de compra: ' + (p.margen != null ? p.margen : margenGen) + ' %' + (p.margen != null ? ' (propio)' : ' (general)') + '</div>';
    var cp = costePlato(p); if (cp.n && cp.faltan < cp.n) html += '<div class="sub" style="margin:-6px 0 12px">Coste por adulto: <b>' + (cp.faltan ? 'al menos ' : '') + cp.coste.toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €</b>' + (cp.faltan ? ' · ' + plural(cp.faltan, 'ingrediente', 'ingredientes') + ' sin precio' : '') + '</div>';
    var sal = comoSalen()[p.id]; if (sal) html += '<div class="tarjeta fina"><b>Cómo sale</b><div class="sub">' + esc(txtSale(sal)) + '</div>' + (proponeSale(sal) ? '<div class="sub"><b>' + esc(proponeSale(sal)) + '</b></div>' : '') + '</div>';
    html += '<div class="fila-btns"><button class="btn borde" onclick="A.duplicar(\'' + jsq(p.id) + '\')">Duplicar (para variante)</button>' +
      '<button class="btn peligro" onclick="A.borrarPlato(\'' + jsq(p.id) + '\')">Eliminar</button></div>';
    pintar(html);
  }

  var borradorPlato = null;
  /** 0.10.0: «Añadir receta» vive en recetas.js, que solo se carga al abrirla. */
  function vReceta(sub) {
    var api = { Datos: Datos, esc: esc, num: num, plural: plural, cap: cap, titulo: titulo, pintar: pintar, toast: toast, ir: ir, modal: modal, cerrar: cerrar, buscador: buscador, ingRapido: ingRapido, ingrediente: ingrediente, iconosDe: iconosDe,
      TIPOS: TIPOS, familias: familias, opcionesFam: opcionesFam, cargarXLSX: cargarXLSX, camposPasos: camposPasos, limpiaPasos: limpiaPasos, coste: costeProp, sinConfirmar: ingSinConfirmar, usados: usadosEnPlatos, noAlimento: noAlimento, SVG: SVG,
      salta: function (r) { estado.pilaReset = true; ir(r); } };
    if (window.Recetas) { window.Recetas.vista(api, sub); return; }
    titulo('Añadir receta', '/platos'); pintar('<div class="vacio">Cargando…</div>');
    var sc = document.createElement('script'); sc.src = 'recetas.js';
    sc.onload = function () { if (/^#\/receta/.test(location.hash)) render(); };
    sc.onerror = function () { sc.remove(); pintar('<div class="vacio">No se ha podido cargar. Comprueba la conexión y vuelve a entrar.</div>'); };
    document.head.appendChild(sc);
  }
  /** 0.10.0: coste de una ración con los precios que haya: { coste, faltan, n }. */
  function costePlato(p) { var t = 0, f = 0; (p.ingredientes || []).forEach(function (x) { var c = costeProp(ingrediente(x.ing), Number(x.cant) || 0); if (c == null) f++; else t += c; }); return { coste: t, faltan: f, n: (p.ingredientes || []).length }; }
  function vPlatoForm(id) {
    var p = id === 'nuevo' ? null : Datos.uno('platos', id);
    if (!borradorPlato || borradorPlato.id !== (p ? p.id : 'nuevo')) {
      borradorPlato = p ? clonar(p) : { id: 'nuevo', nombre: '', tipo: 'segundo', familia: '', notas: '', condimentos: '', pasos: '', margen: null, ingredientes: [] };
    }
    var b = borradorPlato;
    var margenGen = margenCompraGeneral();
    titulo(p ? 'Editar plato' : 'Nuevo plato', p ? '/plato/' + p.id : '/platos'); document.body.classList.add('dedo');
    var ingsVivos = Datos.lista('ingredientes');
    var opsIng = '<option value="">Elige ingrediente…</option>' + categoriasConUsadas(ingsVivos).map(function (cat) {
      var g = ingsVivos.filter(function (i) { return (i.categoria || 'Otros') === cat; }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
      return g.length ? '<optgroup label="' + cat + '">' + g.map(function (i) { return '<option value="' + esc(i.id) + '">' + esc(i.nombre) + ' (' + i.unidad + ')</option>'; }).join('') + '</optgroup>' : '';
    }).join('');
    var html = guardarFijo('A.guardarPlato()', 'pError') + '<div class="tarjeta"><label class="campo"><span>Nombre del plato</span><input class="entrada" id="pNombre" value="' + esc(b.nombre) + '" placeholder="Merluza empanada"></label>' +
      '<div class="dos"><label class="campo"><span>Tipo (orden en que se sirve)</span><select class="entrada" id="pTipo">' + TIPOS.map(function (t) { return '<option value="' + t.id + '"' + (b.tipo === t.id ? ' selected' : '') + '>' + t.nombre + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Familia (ingrediente principal)</span><select class="entrada" id="pFam"><option value="">Elige…</option>' + opcionesFam(b.familia) + '</select></label></div>' +
      (puedoProveedores() ? '<button type="button" class="enlace" onclick="A.famNueva(true)">+ Nueva familia…</button>' : '') + '</div>';
    html += '<h3>Ingredientes · cantidad para una persona</h3><div class="tarjeta fina">';
    b.ingredientes.forEach(function (x, k) {
      var i = ingrediente(x.ing);
      html += '<div class="fila"><span class="izq">' + (i ? '<button type="button" class="enlace ing-al" onclick="A.alIngPlato(\'' + jsq(i.id) + '\')" title="Ver o corregir sus alérgenos">' + esc(i.nombre) + '</button> ' : '¿? ') + (i && i.alergenos.length ? iconosDe(i.alergenos, 'p') : '') +
        (i && ingSinConfirmar(i) ? ' <span class="etiqueta pendiente">sin confirmar</span>' : '') + '</span>' +
        '<input class="entrada" type="number" step="any" min="0" inputmode="decimal" style="width:90px;min-height:38px;padding:6px 8px;text-align:right" value="' + x.cant + '" onchange="A.cantIng(' + k + ', this.value)"><span class="sub" style="width:30px">' + (i ? i.unidad : '') + '</span>' +
        '<button class="quitar" aria-label="Quitar" onclick="A.quitarIng(' + k + ')">' + SVG.x + '</button></div>';
    });
    html += '<input class="entrada" id="pIngBus" placeholder="Buscar ingrediente para añadir…" autocomplete="off" style="margin-top:8px"><div id="pIngRes" class="lista-bus"></div>' +
      '<button class="enlace" onclick="A.ingRapido()">¿No está? Crear ingrediente</button>' +
      (b.ingredientes.length ? '<p class="sub peq">Toca el nombre de un ingrediente para ver o corregir sus alérgenos.</p>' : '') +
      '<p class="sub peq">Si usáis un producto comercial (merluza empanada congelada, preparado de paella…), ponedlo como un solo ingrediente con los alérgenos de su etiqueta.</p></div>';
    var als = alergenosPlato(b), dudaAl = b.ingredientes.map(function (x) { return ingrediente(x.ing); }).filter(function (i) { return i && ingSinConfirmar(i); });
    html += '<div class="tarjeta fina"><b>Alérgenos del plato:</b> ' + (als.length ? iconosDe(als) + ' <span class="sub">' + esc(nombresAl(als)) + '</span>' : (dudaAl.length || !b.ingredientes.length ? '<span class="sub">ninguno marcado</span>' : '<span class="sin-al">✓</span> ninguno')) +
      (dudaAl.length ? '<div class="avisos" style="margin:8px 0 0">⚠︎ Alérgenos sin confirmar en: ' + esc(dudaAl.map(function (i) { return i.nombre; }).join(', ')) + '. Mira la etiqueta.</div>' : '') + '</div>';
    html += '<h3>Cómo se hace</h3><div class="tarjeta">' + camposPasos('pCond', b.condimentos, 'pPasos', b.pasos) + '</div>';
    html += '<div class="tarjeta"><label class="campo"><span>Margen de compra propio (%) · vacío = el general (' + margenGen + ' %)</span><input class="entrada" type="number" min="0" max="100" inputmode="numeric" id="pMargen" value="' + (b.margen != null ? b.margen : '') + '" placeholder="' + margenGen + '"></label>' +
      '<label class="campo" style="margin:0"><span>Notas (opcional)</span><textarea class="entrada" id="pNotas" placeholder="Variante sin huevo: rebozar solo con harina y agua">' + esc(b.notas) + '</textarea></label></div>';
    html += '<p class="sub peq" style="text-align:center">Al guardar, el plato queda pendiente de aprobar por el jefe de cocina.</p>';
    pintar(html);
    $('#pNombre').oninput = function () { b.nombre = this.value; };
    $('#pTipo').onchange = function () { b.tipo = this.value; };
    $('#pFam').onchange = function () { b.familia = this.value; };
    $('#pNotas').oninput = function () { b.notas = this.value; };
    $('#pCond').oninput = function () { b.condimentos = this.value; };
    $('#pPasos').oninput = function () { b.pasos = this.value; };
    $('#pMargen').oninput = function () { var v = this.value.trim(); b.margen = v === '' ? null : Math.max(0, Math.min(100, parseInt(v, 10) || 0)); };
    buscador('pIngBus', 'pIngRes', function () {
      return ingsVivos.filter(function (i) { return !b.ingredientes.some(function (x) { return x.ing === i.id; }); })
        .map(function (i) { return { id: i.id, nombre: i.nombre, sub: i.unidad + (i.categoria ? ' · ' + i.categoria : ''), iconos: i.alergenos.length ? iconosDe(i.alergenos, 'p') : '' }; });
    }, function (v) {
      var i = ingrediente(v); if (!i) return;
      b.ingredientes = b.ingredientes.concat([{ ing: v, cant: i.unidad === 'ud.' ? 1 : 100 }]);
      vPlatoForm(id);
      var ult = $$('#vista input[type=number]'); ult = ult[ult.length - 2]; if (ult) { ult.focus(); ult.select(); }
      if (ingSinConfirmar(i)) ventanaIng(Datos.uno('ingredientes', v), null, null, 'plato');   // 0.9.3: el aviso salta al usarlo
    }, function (t) { ingRapido(t); });
  }
  function guardarPlato() {
    var b = borradorPlato;
    var err = !b.nombre.trim() ? 'Escribe el nombre del plato.' : !b.familia ? 'Elige la familia del plato.' : !b.ingredientes.length ? 'Añade al menos un ingrediente.' :
      b.ingredientes.some(function (x) { return !(x.cant > 0); }) ? 'Revisa las cantidades: deben ser mayores que 0.' : '';
    if (!err) { var rp = Datos.lista('platos').filter(function (y) { return y.id !== b.id && norm(y.nombre) === norm(b.nombre); })[0]; if (rp) err = 'Ya hay un plato «' + rp.nombre + '». Usa ese o ponle otro nombre (por ejemplo, «' + rp.nombre + ' sin gluten»).'; }
    if (err) { var x = $('#pError'); x.textContent = err; x.hidden = false; return; }
    var p;
    if (b.id === 'nuevo') {
      p = Datos.poner('platos', {
        nombre: b.nombre.trim(), tipo: b.tipo, familia: b.familia, estado: 'pendiente',
        comentario: '', notas: b.notas.trim(), condimentos: (b.condimentos || '').trim(), pasos: limpiaPasos(b.pasos), margen: b.margen, ingredientes: b.ingredientes
      });
      toast('Plato creado · pendiente de aprobar');
    } else {
      var actual = Datos.uno('platos', b.id);
      var antes = actual ? actual.estado : '';
      var nuevoP = Object.assign(actual ? clonar(actual) : {}, {
        id: b.id, nombre: b.nombre.trim(), tipo: b.tipo, familia: b.familia,
        notas: b.notas.trim(), condimentos: (b.condimentos || '').trim(), pasos: limpiaPasos(b.pasos), margen: b.margen, ingredientes: b.ingredientes
      });
      // 0.12.0: si solo cambian los pasos, un plato aprobado sigue aprobado
      var firma = function (x) { return JSON.stringify([x.nombre, x.tipo, x.familia, x.notas || '', x.condimentos || '', x.margen == null ? null : x.margen, (x.ingredientes || []).map(function (y) { return [y.ing, Number(y.cant)]; })]); };
      var soloPasos = antes === 'aprobado' && firma(actual) === firma(nuevoP);
      if (!soloPasos) { nuevoP.estado = 'pendiente'; nuevoP.comentario = ''; }
      p = Datos.poner('platos', nuevoP);
      toast(soloPasos ? 'Guardado' : antes === 'aprobado' ? 'Guardado · vuelve a revisión' : 'Guardado · pendiente de aprobar');
    }
    borradorPlato = null;
    ir('/plato/' + p.id);
  }
  // ===== 0.12.0 · Pasos de la receta y «Imprimir receta» =====
  /** Un paso por línea, sin numeración delante (la pone la app). */
  function limpiaPasos(t) {
    return String(t || '').split(/\r?\n/).map(function (l) { return l.replace(/^\s*(?:paso\s+\d+\s*[:.)\-–]?\s*|\d{1,2}\s*[.)]\s+|[-–•*]\s+)/i, '').trim(); }).filter(Boolean).join('\n');
  }
  function pasosDe(p) { var t = limpiaPasos(p && p.pasos); return t ? t.split('\n') : []; }
  function camposPasos(idC, cond, idP, pasos) {
    return '<label class="campo"><span>Condimentos y básicos (opcional)</span><input class="entrada" id="' + idC + '" maxlength="300" value="' + esc(cond || '') + '" placeholder="Sal, aceite de oliva, pimentón, laurel"></label>' +
      '<p class="sub peq" style="margin:-6px 0 12px">No cuentan para la compra <b>ni para los alérgenos</b>: lo que lleve alérgenos, ponlo como ingrediente.</p>' +
      '<label class="campo" style="margin:0"><span>Pasos (opcional) · uno por línea, sin numerar</span><textarea class="entrada" id="' + idP + '" rows="7" maxlength="4000" placeholder="Sofreír la cebolla 10 minutos a fuego suave.&#10;Añadir el tomate y cocer 15 minutos.">' + esc(pasos || '') + '</textarea></label>';
  }
  /** Lo que queda fuera de los ingredientes: el campo propio o, en recetas importadas antes, el «Sin contar» de las notas. */
  function condimentosDe(p) { if (p.condimentos) return p.condimentos; var m = /Sin contar: ([^\n]+?)\.?(?:\n|$)/.exec(p.notas || ''); return m ? m[1] : ''; }
  function notasReceta(p) {
    var t = (p.notas || '').replace(/^Receta para \d+( · (Excel [^\n]*?\.(xlsx|xlsm|xls|csv)|https?:\/\/\S+?))?(\.\s|\.?$|\n)/i, '');
    return t.replace(/Sin contar: [^\n]+/, '').trim();   // ya sale en «Condimentos y básicos»
  }
  /** Unidad en la que se escribe un total: los kilos y litros, desde 1.000. */
  function totalReceta(v, u) {
    if ((u === 'g' || u === 'ml') && v >= 999.5) return { t: num(v / 1000, 2), u: u === 'g' ? 'kg' : 'l', f: 1000 };
    if (u === 'ud.') return { t: num(Math.ceil(v - 1e-6), 0), u: u, f: 1 };
    return { t: num(v, v < 10 ? 1 : 0), u: u, f: 1 };
  }
  function leeCant(t, f) {
    t = String(t).trim().replace(/\s/g, '');
    if (f === 1 && /^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
    var v = /^\d+([.,]\d+)?$/.test(t) ? parseFloat(t.replace(',', '.')) : NaN;
    return v >= 0 ? v * f : null;
  }
  function racionAj(k, def) { var v = Number(Datos.ajuste('racion.' + k)); return isNaN(v) || Datos.ajuste('racion.' + k) == null ? def : v; }
  /** Platos de una comida o cena con las raciones de cada uno (grupo + especiales), como en la compra. */
  function recetasServ(s) {
    var l = [], g = racionesGrupo(s);
    function mas(pid, n, esp) {
      var p = plato(pid); if (!p || p.borrado) return;
      var x = l.filter(function (y) { return y.p.id === pid; })[0]; if (!x) { x = { p: p, grupo: 0, esp: 0 }; l.push(x); }
      if (esp) x.esp += n; else x.grupo += n;
    }
    platosServicio(s).forEach(function (x) { mas(x.id, g, false); });
    (s.especiales || []).forEach(function (es) { (es.platos || []).forEach(function (pid) { mas(pid, 1, true); }); });
    return l;
  }
  /** #/imprimir-receta/plato/<plato> (se escribe para cuántos) · #/imprimir-receta/<servicio>[/<plato>] (raciones ya puestas).
   *  Lo que se cambia aquí vale solo para la hoja: no toca la receta, ni la compra, ni el servicio. */
  function vRecetaImprimir(a, b) {
    var dePlato = a === 'plato', s = dePlato ? null : servicio(a), p0 = dePlato ? plato(b) : null;
    if (s && servComun(s).id !== s.id) { location.replace('#/imprimir-receta/' + encodeURIComponent(servComun(s).id) + (b ? '/' + encodeURIComponent(b) : '')); return; }
    if (dePlato ? !p0 || p0.borrado : !s) { ir(vistaReducida() ? '/turnos' : dePlato ? '/platos' : '/eventos'); return; }
    var e = s && evento(s.evento), red = vistaReducida(), clave = dePlato ? 'p|' + b : 's|' + a;
    var atras = dePlato ? (red ? '/turnos' : '/plato/' + b) : red ? '/hoja/' + principalDe(s.evento) : '/servicio/' + s.id;
    if (!estado.recImp || estado.recImp.clave !== clave) estado.recImp = { clave: clave, ad: 10, n58: 0, n04: 0, rac: {}, cant: {} };
    var R = estado.recImp, todas = dePlato ? [{ p: p0 }] : recetasServ(s), lista = b && !dePlato ? todas.filter(function (x) { return x.p.id === b; }) : todas;
    titulo(dePlato || lista.length === 1 ? 'Imprimir receta' : 'Imprimir recetas', atras);
    document.body.classList.add('modo-hoja');
    var deAd = Math.round((R.ad * racionAj('adulto', 1) + R.n58 * racionAj('nino58', 0.5) + R.n04 * racionAj('nino04', 0)) * 100) / 100;
    function raciones(x) { return R.rac[x.p.id] != null ? R.rac[x.p.id] : dePlato ? deAd : Math.round((x.grupo + x.esp) * 100) / 100; }
    var html = '<div class="no-imprimir"><div class="fila-btns" style="margin:0 0 12px"><button class="btn" onclick="A.imprimir()">Imprimir / Guardar PDF</button><button class="btn borde" onclick="A.volver(\'' + jsq(atras) + '\')">Volver</button></div>';
    if (dePlato) html += '<div class="tarjeta"><b>¿Para cuántos?</b><div class="ri-para">' + [['ad', 'Adultos'], ['n58', 'Niños 5–8'], ['n04', 'Niños 0–4']].map(function (x) {
      return '<label class="campo"><span>' + x[1] + '</span><input class="entrada" id="ri_' + x[0] + '" type="number" min="0" max="2000" inputmode="numeric" value="' + R[x[0]] + '"></label>'; }).join('') + '</div></div>';
    else if (todas.length > 1) html += '<div class="chips" style="margin-bottom:12px"><button class="chip' + (b ? '' : ' activo') + '" onclick="A.recImpVer(\'' + jsq(s.id) + '\')">Todas</button>' + todas.map(function (x) {
      return '<button class="chip' + (b === x.p.id ? ' activo' : '') + '" onclick="A.recImpVer(\'' + jsq(s.id) + '\',\'' + jsq(x.p.id) + '\')">' + esc(x.p.nombre) + '</button>'; }).join('') + '</div>';
    var tocado = Object.keys(R.cant).length || Object.keys(R.rac).length;
    html += '<p class="sub">Puedes cambiar las raciones y cualquier cantidad: vale <b>solo para esta hoja</b>; la receta y la compra no cambian.' + (tocado ? ' <button class="enlace" onclick="A.recImpDe0()">Deshacer los cambios</button>' : '') + '</p></div>';
    if (!lista.length) html += '<div class="vacio">Esta comida no tiene platos todavía.</div>';
    html += lista.map(function (x) {
      var p = x.p, n = raciones(x), als = alergenosPlato(p), trz = window.CONFIG.TRAZAS ? trazasPlato(p) : [], pasos = pasosDe(p), cond = condimentosDe(p), nt = notasReceta(p);
      var ings = (p.ingredientes || []).map(function (y) { return { x: y, i: ingrediente(y.ing) }; }), dud = ings.filter(function (y) { return y.i && ingSinConfirmar(y.i); }).map(function (y) { return y.i.nombre; });
      var para = dePlato ? plural(R.ad, 'adulto', 'adultos') + (R.n58 + R.n04 ? ' y ' + plural(R.n58 + R.n04, 'niño', 'niños') : '') : paxTxt(s);
      var h = '<div class="hoja-cocina ri-hoja"><div class="hc-cab"><div><div class="hc-t">Receta</div><div class="hc-g">' + esc(p.nombre) + '</div>' +
        '<div class="hc-s">' + (s ? esc(nombreEv(evU(e) || e)) + ' · ' + cap(fechaLarga(s.fecha)) + ' · ' + turnoN(s.turno) : esc(tipoN(p.tipo)) + (p.familia ? ' · ' + esc(familiaN(p.familia)) : '')) + '</div></div>' +
        '<div class="ri-rac"><label><input class="ri-in" data-rac="' + esc(p.id) + '" inputmode="decimal" aria-label="Raciones" value="' + esc(num(n)) + '"> raciones</label><div class="hc-fecha">' +
        (R.rac[p.id] != null ? 'cambiadas a mano' : x.esp && x.grupo ? num(x.grupo) + ' del grupo + ' + num(x.esp) + (x.esp === 1 ? ' especial' : ' especiales') : x.esp ? 'raciones especiales' : esc(para)) + '</div></div></div>' +
        (p.estado !== 'aprobado' ? '<div class="hc-al hc-duda"><b>Receta sin aprobar.</b></div>' : '') +
        '<div class="hc-al"><b>Alérgenos:</b> ' + (als.length ? '<span class="hc-aviso">' + esc(nombresAl(als)) + '</span>' : dud.length || !ings.length ? 'ninguno marcado' : 'ninguno') + (trz.length ? ' · Puede contener trazas de: ' + esc(nombresAl(trz)) : '') + '</div>' +
        (dud.length ? '<div class="hc-al hc-duda"><b>⚠ Sin confirmar en:</b> ' + esc(dud.join(', ')) + '. Mira la etiqueta.</div>' : '');
      h += '<table class="hc-tabla ri-tabla"><thead><tr><th>Ingrediente</th><th class="ri-n">Por adulto</th><th class="ri-n">Total</th><th class="ri-real">Real</th></tr></thead><tbody>' + ings.map(function (y) {
        var k = p.id + '|' + y.x.ing, u = y.i ? y.i.unidad : '', cu = R.cant[k] != null ? R.cant[k] : Number(y.x.cant) || 0, t = totalReceta(cu * n, u), cam = R.cant[k] != null;
        return '<tr' + (cam ? ' class="ri-cam"' : '') + '><td>' + esc(y.i ? y.i.nombre : '¿?') + (cam ? ' *' : '') + '</td><td class="ri-n"><input class="ri-in" data-cu="' + esc(k) + '" inputmode="decimal" aria-label="Por adulto" value="' + esc(num(cu, 2)) + '"><span class="ri-u">' + esc(u) + '</span></td>' +
          '<td class="ri-n"><input class="ri-in ri-tot" data-tot="' + esc(k) + '" data-f="' + t.f + '" data-n="' + n + '" inputmode="decimal" aria-label="Total"' + (n > 0 ? '' : ' disabled') + ' value="' + esc(t.t) + '"><span class="ri-u">' + esc(t.u) + '</span></td><td class="ri-real"></td></tr>';
      }).join('') + '</tbody></table>';
      if (ings.some(function (y) { return R.cant[p.id + '|' + y.x.ing] != null; })) h += '<div class="hc-nota">* Cantidad cambiada solo para esta hoja.</div>';
      if (cond) h += '<div class="hc-linea ri-bl"><b>Condimentos y básicos:</b> ' + esc(cond) + '</div>';
      h += '<div class="ri-bl"><b>Cómo se hace</b>' + (pasos.length ? '<ol class="rpasos">' + pasos.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ol>' : '<div class="hc-nota">La receta no tiene pasos escritos.</div>') + '</div>';
      if (nt) h += '<div class="hc-linea ri-bl"><b>Notas de la receta:</b> ' + esc(nt) + '</div>';
      h += '<div class="hc-notas ri-notas">Apuntes:</div><div class="hc-pie">La sal, el líquido y los tiempos no suben igual que los ingredientes: ajústalos probando. Cantidades sin margen de compra; las unidades, redondeadas hacia arriba. Comprueba siempre la etiqueta.</div></div>';
      return h;
    }).join('');
    pintar(html);
    ['ad', 'n58', 'n04'].forEach(function (k) { var c = $('#ri_' + k); if (c) c.onchange = function () { R[k] = Math.max(0, Math.min(2000, parseInt(this.value, 10) || 0)); R.rac = {}; renderQuieto(); }; });
    $$('#vista [data-rac]').forEach(function (c) { c.onchange = function () { var v = leeCant(this.value, 1); if (v != null) R.rac[c.dataset.rac] = v; renderQuieto(); }; });
    $$('#vista [data-cu]').forEach(function (c) { c.onchange = function () { var v = leeCant(this.value, 1); if (v != null) R.cant[c.dataset.cu] = v; renderQuieto(); }; });
    $$('#vista [data-tot]').forEach(function (c) { c.onchange = function () { var v = leeCant(this.value, Number(c.dataset.f)), m = Number(c.dataset.n); if (v != null && m > 0) R.cant[c.dataset.tot] = v / m; renderQuieto(); }; });
  }
  /** 0.8.6: lo que no se come (droguería, lencería…) no lleva alérgenos que confirmar. */
  function noAlimento(i) { return ['Droguería y limpieza', 'Lencería y habitaciones'].indexOf(i.categoria) >= 0; }
  /** 0.8.6: ¿queda «por confirmar»? No, si no es comida o si es natural y lleva lo que dice su nombre. */
  function alQuedaEnDuda(i) {
    if (noAlimento(i)) return false;
    return !(esNatural(i) && JSON.stringify(ordenAl(i.alergenos)) === JSON.stringify(alergenosPorNombre(i.nombre)));
  }
  /** Al cambiar los alérgenos de un ingrediente, los platos aprobados que lo llevan vuelven a revisión. */
  function platosARevision(ingId) {
    var n = 0;
    Datos.lista('platos').forEach(function (p) {
      if (p.estado === 'aprobado' && p.ingredientes.some(function (x) { return x.ing === ingId; })) { p.estado = 'pendiente'; Datos.poner('platos', p); n++; }
    });
    recomendarCopia();
    return n;
  }
  /** 0.8.6: las ventanas que se abren desde la del ingrediente (buscar, otro alérgeno) vuelven a ella al cerrarse. */
  function vuelveAlIng(s) {
    if (!s || !s.ventana) return;
    var v = function () { cerrar(); s.repintar(); };
    $('#modal .quitar').onclick = v;
    $('#modal').onclick = function (ev) { if (ev.target === this) v(); };
  }
  /** 0.8.6: ventana de ingrediente con alérgenos y trazas. Sirve para crear (ing = null) y para corregir los de uno que ya existe. */
  function ventanaIng(ing, nom, alCrear, modo) {   // modo (0.9.3): 'plato' = recién añadido a un plato; 'etiqueta' = con el producto delante
    var s = { id: ing ? ing.id : 'rapido', ventana: true, prop: null, fuente: '', off: '', etiqueta: false,
      b: ing ? { nombre: ing.nombre, marca: ing.marca || '' } : { nombre: typeof nom === 'string' && nom ? cap(nom) : '', unidad: 'g', categoria: categorias().indexOf('Despensa') >= 0 ? 'Despensa' : categorias()[0], marca: '', congelado: false },
      sel: ing ? ing.alergenos.slice() : [], tr: ing && ing.trazas ? ing.trazas.slice() : [] };
    if (modo === 'plato' && ing) {   // los que suele llevar por su nombre, ya marcados: mejor avisar de más
      var prob = alergenosTipicos(ing.nombre).filter(function (a) { return s.sel.indexOf(a) < 0; });
      if (prob.length) { s.sel = ordenAl(s.sel.concat(prob)); s.tr = s.tr.filter(function (a) { return prob.indexOf(a) < 0; }); s.fuente = 'Probable por el nombre · ' + hoyT(); }
    }
    var puedeEt = !!ing && modo === 'etiqueta' && puedoConfirmarAl();
    s.zona = function () {
      return '<h3>Toca los alérgenos que contiene</h3>' + htmlProponerAl(s, null) + selectorAl(s.sel, 'A.togAlIng') +
        '<button type="button" class="enlace" onclick="A.nuevoPropio(\'ing\')">+ Otro que no está en la lista (miel, girasol, kiwi…)</button>' +
        (window.CONFIG.TRAZAS ? '<h3>Puede contener trazas de</h3>' + selectorAl(s.tr, 'A.togTrIng') : '');
    };
    s.repintar = function () {
      var caja = $('#modal .modal-caja'), y = caja && $('#qOk') ? caja.scrollTop : s.y || 0, b = s.b;
      modal(ing ? 'Alérgenos de ' + ing.nombre : 'Nuevo ingrediente', '<div class="ing-guardar"><button class="btn" id="qOk">' + (puedeEt ? 'Comprobado: guardar' : modo === 'plato' ? 'Seguir' : ing ? 'Guardar' : 'Crear y añadir') + '</button>' + (puedeEt ? '<button class="btn borde" id="qSin">Guardar sin confirmar</button>' : '') + '<p class="error-txt" id="qErr" hidden></p></div>' +
        (modo === 'plato' ? '<div class="avisos"><b>Aún sin comprobar.</b> Ya está en el plato. ' + (s.sel.length ? 'Lo marcado es lo probable por su nombre; cámbialo si sabes más.' : 'Su nombre no da pistas: marca lo que sepas.') + ' La app os avisará para mirar la etiqueta antes de servirlo y al recibirlo.</div>' : puedeEt ? '<p class="sub">Mira la etiqueta o la ficha del proveedor, deja marcado lo que dice y pulsa «Comprobado».</p>' : modo === 'etiqueta' ? '<p class="sub">Puedes marcar lo que dice la etiqueta. Lo confirma la supervisora o administración.</p>' : '') + (ing ? '' :
        '<label class="campo"><span>Nombre</span><input class="entrada" id="qNom" value="' + esc(b.nombre) + '"></label>' +
        '<div class="dos"><label class="campo"><span>Unidad</span><select class="entrada" id="qUni">' + UNIDADES.map(function (u) { return '<option' + (b.unidad === u ? ' selected' : '') + '>' + u + '</option>'; }).join('') + '</select></label>' +
        '<label class="campo"><span>Categoría</span><select class="entrada" id="qCat">' + categorias().map(function (c) { return '<option' + (b.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label></div>' +
        '<label class="campo"><span>Marca</span><input class="entrada" id="qMarca" value="' + esc(b.marca) + '" placeholder="(opcional)"></label>' +
        '<label class="check"><input type="checkbox" id="qCong"' + (b.congelado ? ' checked' : '') + '> Congelado</label>') +
        '<div id="alZona">' + s.zona() + '</div>' +
        (puedoConfirmarAl() && !puedeEt ? '<label class="check" style="margin-top:12px"><input type="checkbox" id="qEti"' + (s.etiqueta ? ' checked' : '') + '> Los he comprobado en la etiqueta</label>' : '') +
        '<p class="sub peq">Los productos elaborados o con marca quedan «por confirmar» hasta que la supervisora o administración los compruebe con la etiqueta.' + (ing ? ' Si cambias los alérgenos, los platos aprobados que lo llevan vuelven a revisión.' : '') + '</p>' +
        '', s.pintada);
      s.pintada = true;
      caja = $('#modal .modal-caja'); caja.scrollTop = y; caja.onscroll = function () { s.y = caja.scrollTop; };
      if (!ing) {
        $('#qNom').oninput = function () { b.nombre = this.value; };
        $('#qUni').onchange = function () { b.unidad = this.value; };
        $('#qCat').onchange = function () { b.categoria = this.value; };
        $('#qMarca').oninput = function () { b.marca = this.value; };
        $('#qCong').onchange = function () { b.congelado = this.checked; alSolo(s); };
        $('#qNom').onchange = $('#qMarca').onchange = function () { trasToque(function () { alSolo(s); }); };
      }
      if ($('#qEti')) $('#qEti').onchange = function () { s.etiqueta = this.checked; };
      $('#qOk').onclick = function () { if (puedeEt) s.etiqueta = true; guardar(); };
      if ($('#qSin')) $('#qSin').onclick = function () { s.etiqueta = false; guardar(true); };
    };
    function guardar(sinConf) {
      var b = s.b; if (!ing) alSolo(s);
      if (!b.nombre.trim()) { var x = $('#qErr'); x.textContent = 'Escribe el nombre.'; x.hidden = false; return; }
      var i = ing ? Datos.uno('ingredientes', ing.id) : { nombre: b.nombre.trim(), unidad: b.unidad, categoria: b.categoria, presentacion: '', cantPres: 0, congelado: !!b.congelado, seccion: '', revEtiqueta: '', alergenos: [] };
      if (!i) { cerrar(); toast('Ese ingrediente ya no existe.'); return; }
      var cambia = !!ing && JSON.stringify(ordenAl(i.alergenos)) !== JSON.stringify(ordenAl(s.sel));
      if (ing) conservarAl(i, s);
      i.alergenos = ordenAl(s.sel);
      if (window.CONFIG.TRAZAS) i.trazas = ordenAl(s.tr);
      if (!ing) i.marca = b.marca.trim();
      if (s.fuente) { i.alFuente = s.fuente; if (s.off) i.offCodigo = s.off; }
      if (s.etiqueta && puedoConfirmarAl()) { i.revisar = false; i.revEtiqueta = hoyT() + ' por ' + ((Datos.persona() || {}).nombre || 'administración'); }
      else if (sinConf === true) { i.revisar = true; i.revEtiqueta = ''; }
      else if (!ing || cambia || s.fuente) { i.revisar = alQuedaEnDuda(i) || (!!ing && !puedoConfirmarAl()); i.revEtiqueta = ''; }
      if (modo === 'plato' && !s.etiqueta && !i.revisar && ingSinConfirmar(i)) i.revisar = true;
      i = Datos.poner('ingredientes', i);
      var n = cambia ? platosARevision(i.id) : 0;
      A._ing = null;
      if (!ing && alCrear) { cerrar(); alCrear(i); return; }
      if (!ing && borradorPlato) borradorPlato.ingredientes = borradorPlato.ingredientes.concat([{ ing: i.id, cant: i.unidad === 'ud.' ? 1 : 100 }]);
      cerrar(); renderQuieto();
      if (modo === 'plato' && !n) return;
      toast(s.etiqueta ? '«' + i.nombre + '»: alérgenos confirmados' + (n ? ' · ' + plural(n, 'plato vuelve', 'platos vuelven') + ' a revisión' : '') : ing ? (n ? 'Guardado · ' + plural(n, 'plato vuelve', 'platos vuelven') + ' a revisión' : 'Guardado') : 'Ingrediente creado');
    }
    A._ing = s; s.repintar(); if (!ing) alSolo(s);
  }
  function ingRapido(nom, alCrear) { ventanaIng(null, nom, alCrear); }
  function pedirCorreccion(id) {
    modal('Pedir corrección', '<label class="campo"><span>¿Qué hay que corregir?</span><textarea class="entrada" id="corrTxt" placeholder="Falta el pan rallado del rebozado"></textarea></label><p class="error-txt" id="corrErr" hidden></p><button class="btn ancho" id="corrOk">Enviar</button>');
    $('#corrOk').onclick = function () {
      var t = $('#corrTxt').value.trim();
      if (!t) { var x = $('#corrErr'); x.textContent = 'Escribe qué hay que corregir.'; x.hidden = false; return; }
      var p = Datos.uno('platos', id);
      p.estado = 'corregir'; p.comentario = t;
      Datos.poner('platos', p);
      cerrar(); render(); toast('Corrección pedida');
    };
  }

  // =====================================================================
  // INGREDIENTES
  // =====================================================================

  // ===== 0.9.2 · Agrupar los ingredientes por familias, por el principio de su nombre =====
  // Solo lo que no tiene duda: [familia, cómo empieza el nombre, salvo si dice…]. Manda la primera que encaja.
  var FAM_REGLAS = [
    ['Vino tinto', /^vinos? tinto/], ['Vino blanco', /^vinos? blanco/], ['Vino rosado', /^vinos? rosado/],
    ['Cerveza', /^cervezas?/], ['Cava', /^cavas?/], ['Champagne', /^(champagne|champan)/], ['Ginebra', /^ginebra/], ['Whisky', /^whisky/], ['Ron', /^ron/], ['Vodka', /^vodka/],
    ['Licor', /^licor(es)?/], ['Vermut', /^vermuth?s?/], ['Pedro Ximénez', /^pedro ximenez/], ['Tónica', /^tonicas?/], ['Refresco', /^refrescos?/], ['Agua mineral', /^agua mineral/],
    ['Bebida energética', /^bebida energetica/], ['Smoothie', /^smoothies?/], ['Sirope', /^siropes?/],
    ['Zumo melocotón', /^zumo (de )?melocoton/], ['Zumo piña', /^zumo (de )?pina/], ['Zumo', /^zumos?/, /concentrado/],
    ['Bombones', /^bombon(es)?/, /foie|pato|queso|morcilla|helad/], ['Turrón', /^turron(es)?/], ['Panettone', /^panettones?/], ['Mazapán', /^mazapan(es)?/],
    ['Tarta helada', /^tarta helada/], ['Tarta', /^tartas?/], ['Tartaleta', /^tartaletas? (de )?(frambuesa|limon|manzana|chocolate|fruta)/], ['Coulant', /^coulants?/], ['Brownie', /^brownies?/],
    ['Croissant', /^croissants?/], ['Napolitana', /^napolitanas?/], ['Galletas', /^galletas?/], ['Torrijas', /^torrijas?/], ['Helado', /^(helados?|bombon(es)? helados?)/], ['Sorbete', /^sorbetes?/],
    ['Arroz con leche', /^arroz con leche/], ['Arroz', /^arroz( (bomba|brillante|basmati|largo|redondo|vaporizado|integral|sos|la fallera|[\d,]+ ?kg).*)?$/],
    ['Pan rallado', /^pan rallado/], ['Pan de molde', /^pan (de molde|brioche de molde)/], ['Pan de hamburguesa', /^pan (de )?hamburguesas?/], ['Pan de barra', /^pan (de )?barra/],
    ['Pizza', /^pizzas?/], ['Panini', /^pann?inis?/], ['Lasaña', /^lasanas?/], ['Canelones', /^canelon(es)?/], ['Ravioli', /^raviolis?/], ['Espaguetis', /^espaguetis?/, /5ª gama/], ['Macarrones', /^macarron(es)?/, /5ª gama/],
    ['Paella', /^paellas?/], ['Croquetas', /^croquet(as?|on(es)?)/], ['Empanadillas', /^empanadillas?/], ['Empanada', /^empanadas?/], ['Hamburguesa', /^hamburguesas?/], ['Cachopo', /^cachopos?/],
    ['Nuggets', /^nuggets?/], ['Albóndigas', /^albondigas?/], ['Gyozas', /^gyozas?/], ['Rollitos', /^rollitos?/], ['Salchichas', /^salchichas?/],
    ['Ensaladilla', /^ensaladillas?/], ['Menestra', /^menestras?/],
    ['Jamón york', /^jamon (york|cocido)/], ['Jamón', /^jamon/, /pato|pavo|croqueta/], ['Paleta', /^paletas? /, /york|cocida|cordero|cabrito|helad/], ['Chorizo', /^chorizos?/, / y |,/], ['Salchichón', /^salchichon(es)?/, / y |,/],
    ['Morcilla', /^morcillas?/], ['Chistorra', /^chistorras?/], ['Cecina', /^cecinas?/], ['Lacón', /^lacon/], ['Bacon', /^bacon/], ['Pastrami', /^pastramis?/], ['Torreznos', /^torreznos?/],
    ['Paté', /^pates?/], ['Foie', /^(foie|bloc de foie|micuit)/], ['Mousse de pato', /^mousse de pato/],
    ['Queso', /^(quesos?|rulo de queso|mozzarella|burratas?|torta del casar|perlas de mozzarella)( |$)/, /crema de|relleno|rebozad|empanad/],
    ['Leche sin lactosa', /^leche.* (sin|s\/) ?lactosa/], ['Leche semidesnatada', /^leche semi/], ['Leche desnatada', /^leche desnatada/], ['Leche entera', /^leche entera/],
    ['Nata', /^natas?/], ['Mantequilla', /^mantequillas?/], ['Margarina', /^margarinas?/], ['Yogurt natural', /^yogur[t]? .*natural/], ['Yogurt fresa', /^yogur[t]? .*fresa/], ['Yogurt', /^yogur(t|es)?/], ['Natillas', /^natillas?/],
    ['Aceite de girasol', /^aceite (de )?girasol/], ['Aceite de oliva', /^(aceite (de )?oliva|aove)/], ['Vinagre', /^vinagres?/], ['Mayonesa', /^mayonesas?/], ['Mermelada', /^mermeladas?/], ['Miel', /^miel/], ['Azúcar', /^azucar/], ['Harina', /^harinas?/, /maiz|arroz|garbanzo|sin gluten/], ['Sal', /^sal( (fina|gorda|monodosis|marina).*)?$/], ['Caldo', /^caldos?/],
    ['Puré de fruta', /^pure de (fruta|maracuya|mango|frambuesa|fresa|coco|pina|limon)/],
    ['Huevo', /^huevos?( (entero|cocido|fresco|campero|liquido|clase|l|m|xl)( .*)?)?$/],
    ['Aceituna anchoa', /^aceitunas? .*anchoa/], ['Aceitunas', /^aceitunas?/], ['Guindillas', /^guindillas?/, /tempura/],
    ['Tomate frito', /^tomate frito/], ['Tomate triturado', /^tomate triturado/], ['Tomate seco', /^tomates? secos?/], ['Tomate Cherry', /^tomates? cherry/], ['Tomate', /^tomates?( (raf|rama|pera|ensalada|extra|canario).*)?$/],
    ['Cebolla caramelizada', /^cebollas? caramelizada/], ['Cebolla', /^cebollas?/, /frita|crujiente|rebozad|aros/], ['Ajo', /^ajos?( (seco|bolsa|malla|pelado|morado).*)?$/],
    ['Pimiento', /^pimientos?/, /rellen/], ['Zanahoria', /^zanahorias?/], ['Calabacín', /^calabacin(es)?/, /rebozad/], ['Puerro', /^puerros?/], ['Lechuga romana', /^lechuga romana/], ['Lechuga', /^lechugas?/],
    ['Judía plana', /^judias? (verdes? )?planas?/], ['Judía verde', /^judias? verdes?/], ['Guisantes', /^guisantes?/], ['Habas', /^habas?/], ['Espárragos', /^esparragos?/], ['Alcachofas', /^alcachofas?/], ['Champiñones', /^champinon(es)?/], ['Boletus', /^boletus/], ['Setas', /^setas?/], ['Espinacas', /^espinacas?/], ['Coliflor', /^coliflor/], ['Brócoli', /^brocoli/],
    ['Patatas', /^patatas?( (roja|nueva|gallega|lavada|agria|monalisa|malla|saco).*)?$/],
    ['Naranja', /^naranjas?/], ['Mandarina', /^mandarinas?/], ['Limón', /^limon(es)?( malla.*)?$/], ['Uva', /^uvas?/, /conserva/], ['Manzana', /^manzanas?/], ['Pera', /^peras?/], ['Plátanos', /^(platanos?|bananas?)/], ['Fresa', /^(fresas?|freson(es)?)/], ['Melón', /^melon(es)?/], ['Sandía', /^sandias?/],
    ['Detergente', /^detergentes?/], ['Lavavajillas', /^lavavajillas?/], ['Desengrasante', /^desengrasantes?/], ['Limpiador', /^limpiador(es)?/], ['Lejía', /^lejias?/], ['Papel higiénico', /^papel higienico/],
    ['Cochinillo', /^(medio )?cochinillos?/], ['Merluza', /^merluzas?/], ['Bacalao', /^bacala(o|da)s?/], ['Salmón', /^salmon(es)?/], ['Atún', /^atun(es)?/], ['Bonito', /^bonitos?/], ['Lubina', /^lubinas?/], ['Dorada', /^doradas?/], ['Rape', /^rapes?/], ['Palometa', /^palometas?/],
    ['Boquerón', /^boqueron(es)?/], ['Anchoa', /^(anchoas?|filetes? de anchoas?)/], ['Sardina', /^sardin(as?|illas?)/], ['Langostino', /^langostinos?/], ['Gambón', /^gambon(es)?/], ['Gamba', /^gambas?/], ['Carabinero', /^carabineros?/], ['Cigala', /^cigalas?/], ['Bogavante', /^bogavantes?/], ['Buey de mar', /^buey de mar/], ['Nécora', /^necoras?/],
    ['Almeja', /^almejas?/], ['Mejillón', /^mejillon(es)?/, /tigre/], ['Vieira', /^(vieiras?|carne de vieira)/], ['Zamburiña', /^zamburinas?/], ['Pulpo', /^(pulpos?|patas? de pulpo)/], ['Calamar', /^calamar(es)?/], ['Chipirón', /^chipiron(es)?/], ['Sepia', /^sepias?/], ['Puntilla', /^puntillas?/], ['Gulas', /^gulas?/], ['Mariscada', /^mariscadas?/],
    ['Pollo', /^pollos?/], ['Pavo', /^pavos?/], ['Conejo', /^conejos?/], ['Perdiz', /^perdi(z|ces)/], ['Pato', /^magrets? de pato/], ['Cerdo', /^(secretos?|presas?|plumas?) (de cerdo|iberic)/]
  ];
  // Cortes y piezas: la familia es el animal («Filete de salmón» → Salmón). Solo si el animal va justo detrás del corte.
  var FAM_CORTE = /^(medio |medallon(es)? de |mini )?(lomos?|filetes?|pechugas?|alas|alitas?|muslos?|contramuslos?|jamoncitos?|cuartos? traseros?|solomillos?|carrilladas?|carrilleras?|rabos?|colas?|rodajas?|porcion(es)?|tacos?|taquitos?|tiras?|anillas?|rejos?|rabas?|tubos?|vainas?|ventrescas?|varitas?|carpaccios?|entrecots?|chuletas?|chuletillas?|paletillas?|piernas?|costillas?|costillar|manitas?|orejas?|codillos?|magro|rotis?|churrascos?|picanha|osobuco|morcillo|callos?|mollejas?|tartar|steak tartar|dados|alto)( (altos?|centrales?|mini))? (de )?((filete|pechuga|contramuslo|muslo|solomillo|chuleton|lomo|centro|alto) de )?(pollo|pavo|pato|cerdo|vacuno|vaca|ternera|novillo|toro|anojo|wagyu|angus|cordero|cabrito|bacalao|merluza|salmon|atun|bonito|rape|calamar|poton|pota|bogavante|gambon|langostino|langosta)( |$)/;
  var FAM_ANIMAL = { vacuno: 'Ternera y vacuno', vaca: 'Ternera y vacuno', ternera: 'Ternera y vacuno', novillo: 'Ternera y vacuno', toro: 'Ternera y vacuno', anojo: 'Ternera y vacuno', wagyu: 'Ternera y vacuno', angus: 'Ternera y vacuno',
    pollo: 'Pollo', pavo: 'Pavo', pato: 'Pato', cerdo: 'Cerdo', cordero: 'Cordero', cabrito: 'Cabrito', bacalao: 'Bacalao', merluza: 'Merluza', salmon: 'Salmón', atun: 'Atún', bonito: 'Bonito', rape: 'Rape', calamar: 'Calamar', poton: 'Potón y pota', pota: 'Potón y pota', bogavante: 'Bogavante', gambon: 'Gambón', langostino: 'Langostino', langosta: 'Langosta' };
  // Nombres de familia mal escritos (se proponen marcados) y casi repetidos (se proponen sin marcar: lo decide la persona).
  var FAM_ERRATAS = { 'Natlillas': 'Natillas', 'Salchichon': 'Salchichón', 'Rabanos': 'Rábanos', 'Jamon york': 'Jamón york', 'Zumo melocoton': 'Zumo melocotón', 'Fanta limon': 'Fanta limón' };
  var FAM_JUNTAR = [['Merluza congelada', 'Merluza'], ['Patatas congeladas', 'Patatas'], ['Natillas chocolate', 'Natillas'], ['Coca Cola lata', 'Refresco'], ['Fanta Zero', 'Refresco'], ['Fanta limon', 'Refresco'], ['Vino crianza', 'Vino tinto'], ['Zumo melocoton', 'Zumo'], ['Zumo piña', 'Zumo']];
  /** Familia sin duda de un ingrediente, por su nombre; '' si no está claro. */
  function familiaSegura(i) {
    var t = norm(i && i.nombre);
    if (!t || / \+ |^(lotes?|surtidos?|tablas?|bandejas?|packs?|mezclas?|preparados?|selecciones?|seleccion) /.test(t)) return '';
    for (var k = 0; k < FAM_REGLAS.length; k++) {
      var x = FAM_REGLAS[k], m = x[1].exec(t);
      if (m && !/[a-z0-9]/.test(t.charAt(m[0].length) && !/[ \/]$/.test(m[0]) ? t.charAt(m[0].length) : '') && !(x[2] && x[2].test(t))) return x[0];
    }
    var c = FAM_CORTE.exec(t);
    return c ? FAM_ANIMAL[c[c.length - 2]] : '';
  }
  /** Al importar: familia propuesta para los nuevos que vienen sin ella. */
  function etqFam(d) { var f = d.familia ? '' : familiaSegura(d); return f ? ' · <span class="sub">familia propuesta: ' + esc(f) + '</span>' : ''; }
  function chkFam(l) { return l.some(etqFam) ? '<label class="check"><input type="checkbox" id="impFam" checked> Poner la familia propuesta a los nuevos que vienen sin ella</label>' : ''; }
  function ponFam(l) { if ($('#impFam') && $('#impFam').checked) l.forEach(function (d) { if (!d.familia) d.familia = familiaSegura(d); }); }
  function fgEst() { return estado.fg || (estado.fg = { off: {}, nom: {}, ren: {}, ab: {} }); }
  /** Propuesta: familias con 2 productos o más (o que ya existen) y cambios de nombre de las que ya hay. */
  function propuestaFam() {
    var g = {}, hay = {}, sin = 0;
    Datos.lista('ingredientes').forEach(function (i) {
      var f = String(i.familia || '').trim(); if (f) { (hay[f] = hay[f] || []).push(i); return; }
      sin++; f = familiaSegura(i); if (f) (g[f] = g[f] || []).push(i);
    });
    var gr = Object.keys(g).filter(function (f) { return g[f].length > 1 || hay[f] || Object.keys(hay).some(function (h) { return FAM_ERRATAS[h] === f; }); }).sort(function (a, b) { return a.localeCompare(b, 'es'); })
      .map(function (f) { return { f: f, l: g[f].sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }), hay: (hay[f] || []).length }; });
    var ren = Object.keys(FAM_ERRATAS).filter(function (f) { return hay[f]; }).map(function (f) { return { k: 'e:' + f, de: f, a: FAM_ERRATAS[f], n: hay[f].length, si: true }; })
      .concat(FAM_JUNTAR.filter(function (x) { return hay[x[0]]; }).map(function (x) { return { k: 'j:' + x[0], de: x[0], a: x[1], n: hay[x[0]].length, si: false }; }));
    return { gr: gr, ren: ren, sin: sin, hay: hay };
  }
  function fgMarcado(x) { var v = fgEst().ren[x.k]; return v === undefined ? x.si : v; }
  function fgCuenta(p) {
    var e = fgEst(), n = 0; p.gr.forEach(function (g) { g.l.forEach(function (i) { if (!e.off[i.id]) n++; }); });
    return { n: n, r: p.ren.filter(fgMarcado).length };
  }
  function vFamIng() {
    if (!puedoProveedores()) { ir('/ingredientes'); return; }
    titulo('Agrupar por familias', '/ingredientes');
    var p = propuestaFam(), e = fgEst(), tot = p.gr.reduce(function (n, g) { return n + g.l.length; }, 0);
    if (!p.gr.length && !p.ren.length) { pintar('<div class="vacio">No hay nada nuevo que agrupar. ' + (p.sin ? plural(p.sin, 'ingrediente sigue', 'ingredientes siguen') + ' sin familia: se pone en su ficha.' : 'Todos tienen familia.') + '</div>'); return; }
    var h = '<div class="guardar-fijo al-barra"><button class="btn" id="fgG" onclick="A.fgGuardar()">Guardar</button><span class="sub peq" id="fgT"></span></div>' +
      '<p class="sub peq">' + plural(p.sin, 'ingrediente', 'ingredientes') + ' sin familia. Por el nombre, ' + tot + ' tienen una clara. Desmarca lo que no encaje. No cambia los que ya tienen familia, y nada se guarda hasta pulsar «Guardar».</p>';
    if (p.ren.length) h += '<h3>Familias que ya tenéis</h3><div class="tarjeta fina">' + p.ren.map(function (x) {
      return '<label class="check"><input type="checkbox" data-ren="' + esc(x.k) + '"' + (fgMarcado(x) ? ' checked' : '') + '> <span>' + (x.si ? 'Corregir' : 'Juntar') + ' «' + esc(x.de) + '» → «' + esc(x.a) + '» <span class="sub">(' + x.n + ')</span></span></label>';
    }).join('') + '</div>';
    if (p.gr.length) h += '<h3>' + plural(p.gr.length, 'familia', 'familias') + '</h3><div class="btns-arriba"><button class="btn borde" onclick="A.fgTodas(true)">Marcar todas</button><button class="btn borde" onclick="A.fgTodas(false)">Desmarcar todas</button></div>' + p.gr.map(function (g) {
      var on = g.l.filter(function (i) { return !e.off[i.id]; }).length;
      return '<details class="tarjeta fina fg" data-f="' + esc(g.f) + '"' + (e.ab[g.f] ? ' open' : '') + '><summary><input type="checkbox" data-fam aria-label="Toda la familia"' + (on ? ' checked' : '') + '><b>' + esc(e.nom[g.f] || g.f) + '</b><span class="sub" data-n>' + on + ' de ' + g.l.length + (g.hay ? ' · ya hay ' + g.hay : '') + '</span></summary>' +
        '<div class="fg-cuerpo"><label class="campo"><span>Nombre de la familia</span><input class="entrada" data-nom value="' + esc(e.nom[g.f] || g.f) + '" maxlength="40"></label>' + g.l.map(function (i) {
          return '<label class="it"><input type="checkbox" data-i="' + esc(i.id) + '"' + (e.off[i.id] ? '' : ' checked') + '><span>' + esc(i.nombre) + '<br><span class="sub peq">' + esc([i.categoria, i.marca].filter(Boolean).join(' · ')) + '</span></span></label>';
        }).join('') + '</div></details>';
    }).join('');
    pintar(h);
    function bar() { var c = fgCuenta(p); $('#fgG').disabled = !c.n && !c.r; $('#fgG').textContent = c.n ? 'Guardar (' + c.n + ')' : 'Guardar'; $('#fgT').textContent = c.r ? plural(c.r, 'familia cambia de nombre', 'familias cambian de nombre') : ''; }
    bar();
    $$('[data-ren]').forEach(function (x) { x.onchange = function () { e.ren[x.dataset.ren] = x.checked; bar(); }; });
    $$('details.fg').forEach(function (d) {
      var f = d.dataset.f, g = p.gr.filter(function (x) { return x.f === f; })[0], cab = d.querySelector('[data-fam]'), it = [].slice.call(d.querySelectorAll('[data-i]'));
      function cuenta() { var on = it.filter(function (x) { return x.checked; }).length; cab.checked = on > 0; cab.indeterminate = on > 0 && on < it.length; d.querySelector('[data-n]').textContent = on + ' de ' + it.length + (g.hay ? ' · ya hay ' + g.hay : ''); bar(); }
      cuenta();
      d.ontoggle = function () { e.ab[f] = d.open; };
      cab.onclick = function (ev) { ev.stopPropagation(); };
      cab.onchange = function () { it.forEach(function (x) { x.checked = cab.checked; if (cab.checked) delete e.off[x.dataset.i]; else e.off[x.dataset.i] = 1; }); cuenta(); };
      it.forEach(function (x) { x.onchange = function () { if (x.checked) delete e.off[x.dataset.i]; else e.off[x.dataset.i] = 1; cuenta(); }; });
      d.querySelector('[data-nom]').oninput = function () { var v = this.value.trim(); if (v && v !== f) e.nom[f] = v; else delete e.nom[f]; d.querySelector('summary b').textContent = v || f; };
    });
  }
  var accionesFamIng = {
    fgTodas: function (si) { var e = fgEst(); e.off = {}; if (!si) propuestaFam().gr.forEach(function (g) { g.l.forEach(function (i) { e.off[i.id] = 1; }); }); renderQuieto(); },
    fgGuardar: function () {
      if (!puedoProveedores()) return;
      var p = propuestaFam(), c = fgCuenta(p), e = fgEst(); if (!c.n && !c.r) return;
      confirmar((c.n ? 'Se pone familia a ' + plural(c.n, 'ingrediente', 'ingredientes') + '. ' : '') + (c.r ? plural(c.r, 'familia cambia', 'familias cambian') + ' de nombre. ' : '') + 'Lo demás de cada ingrediente no cambia.', 'Guardar', function () {
        var n = 0, pon = function (id, f, era) { var i = Datos.uno('ingredientes', id); if (!i || String(i.familia || '').trim() !== era) return; i.familia = f; Datos.poner('ingredientes', i); n++; };
        var sube = {}; p.ren.filter(fgMarcado).forEach(function (x) { sube[x.de] = x.a; });   // si se juntan, manda «juntar» sobre la errata
        p.gr.forEach(function (g) { var f = e.nom[g.f] || g.f; g.l.forEach(function (i) { if (!e.off[i.id]) pon(i.id, f, ''); }); });
        Object.keys(sube).forEach(function (de) { p.hay[de].forEach(function (i) { pon(i.id, e.nom[sube[de]] || sube[de], de); }); });
        var o = e.off; estado.fg = null; fgEst().off = o;   // lo desmarcado sigue desmarcado
        recomendarCopia(); ir('/ingredientes'); toast(plural(n, 'ingrediente con su familia', 'ingredientes con su familia'));
      });
    }
  };

  // ===== 0.9.1 · Alérgenos en tabla: ver, marcar y proponer en bloque =====
  // Lo que suelen llevar los productos elaborados, por su nombre. Solo para proponer en bloque: siempre queda «por confirmar».
  var AL_TIPICO = [
    [['gluten'], /(^| )(empanadillas?|empanadas?)( |$)/, /sin gluten/],
    [['gluten', 'lacteos', 'huevo'], /(^| )(croquetas?|croqueton(es)?|villeroy|san jacobo|cachopo|flamenquin|brownie|coulant|cheesecake|tiramisu|carrot cake|tartas?|brioche|panettone|pandoro|torrijas?|petit fours)( |$)/, /sin gluten/],
    [['gluten'], /(^| )(enharinad[oa]s?|tempura|crispy|crujientes?|nuggets?|fingers?|kentucky|palomitas de pollo|chicken rings|a la romana|fritura|aritos|rollitos?|gyozas?|saquitos?|canapes?|canelon(es)?|hojaldre|vol-au-vent|tartaletas?|tostadas?|tostas?|picos?|regana|grissini|biscotes?|pizza|penne|linguine|tagliatelle|panko|barquillos?|mantecad[oa]s?|mantecaditos?|churros?|migas|bao|rissois|tequenos?|rings|stick|bocaditos?|tortitas?|cervezas?)( |$)/, /(sin gluten|patata|maiz|chupa chup|turron)/],
    [['lacteos'], /(^| )(mozzarella|burrata|gouda|cheddar|cabrales|camembert|parmesano|torta del casar|helados?|bombon(es)?|chocolates?|trufas de chocolate|nocilla|toblerone|kinder|ferrero|lindor|krona|margarina|pesto|baileys|crema de licor|crema ruavieja|crema con tequila|crema de tequila|anforas crema|pates?|mousse|bechamel|carbonara|gaten|graten)( |$)/, /(vegetal|bombon de foie)/],
    [['huevo'], /(^| )(turron(es)?|merengad[oa]|a la romana|ensaladilla|5 delicias|tortillon(es)?|gula|gulas|tempura)( |$)/],
    [['frutos_cascara'], /(^| )(turron(es)?|mazapan(es)?|bombon(es)?|ferrero|nocilla|pesto|kinder|toblerone|carrot cake|mantecad[oa]s?|mantecaditos?|petit fours)( |$)/, /bombon de foie/],
    [['soja'], /(^| )(chocolates?|bombon(es)?|nocilla|ferrero|lindor|kinder|teriyaki|hoisin|gyozas?|kimchi|margarina|5 delicias|gula|gulas)( |$)/, /bombon de foie/],
    [['gluten', 'sesamo'], /(^| )(hoisin|teriyaki)( |$)/],
    [['sesamo'], /(^| )(hummus)( |$)/],
    [['sulfitos'], /(^| )(champagne|champan|cavas?|prosecco|moscato|moscatel|espumoso|jerez|pedro ximenez|oporto|amontillado|oloroso|vermuts?|vermu|mosto|fino tio pepe|fino spritz|manzanilla solear)( |$)/, /(desechable|copa de cava)/],
    [['crustaceos'], /(^| )(gambon(es)?|alistados?|camaron|buey de mar|bocas|txangurro|mariscos?|mariscada|frutos del mar|manjares del mar|5 delicias)( |$)/],
    [['moluscos'], /(^| )(potas?|poton|rabas?|puntillas?|almejon(es)?|mariscos?|mariscada|frutos del mar|manjares del mar)( |$)/],
    [['pescado'], /(^| )(cazon|gildas?|mojama|esturion|gulas?|pil-pil|pil pil|worcestershire|kimchi|marinera)( |$)/],
    [['gluten'], /(^| )(worcestershire|gulas?|nocilla de galleta)( |$)/],
    [['apio'], /(^| )(caldos?)( |$)/]
  ];
  function alergenosTipicos(n) {
    var t = norm(n), l = alergenosPorNombre(n);
    AL_TIPICO.forEach(function (x) { if (x[1].test(t) && !(x[2] && x[2].test(t))) x[0].forEach(function (a) { if (l.indexOf(a) < 0) l.push(a); }); });
    return ordenAl(l);
  }
  function alEd() { return estado.alEd || (estado.alEd = {}); }
  /** Cambios sin guardar de un ingrediente: { al, tr, conf, prop, fuente }. */
  function alEdDe(i) { var e = alEd(); return e[i.id] || (e[i.id] = { al: (i.alergenos || []).slice(), tr: (i.trazas || []).slice(), conf: false, prop: false, fuente: '' }); }
  function alEdLimpia(i) {
    var e = alEd()[i.id]; if (!e) return;
    if (!e.conf && !e.prop && JSON.stringify(ordenAl(e.al)) === JSON.stringify(ordenAl(i.alergenos || [])) && JSON.stringify(ordenAl(e.tr)) === JSON.stringify(ordenAl(i.trazas || []))) delete alEd()[i.id];
  }
  function filtroAl() { return estado.alF || (estado.alF = { q: '', cat: '', prov: '', est: 'duda', n: 60 }); }
  function usadosEnPlatos() { return memo('usadosPl', function () { var m = {}; Datos.lista('platos').forEach(function (p) { (p.ingredientes || []).forEach(function (x) { m[x.ing] = 1; }); }); return m; }); }
  function listaAlTabla() {
    var f = filtroAl(), q = norm(f.q), us = usadosEnPlatos(), ed = alEd();
    return Datos.lista('ingredientes').filter(function (i) {
      if (noAlimento(i)) return false;
      if (q && norm(i.nombre + ' ' + (i.marca || '')).indexOf(q) < 0) return false;
      if (f.cat && (i.categoria || 'Otros') !== f.cat) return false;
      if (f.prov && (f.prov === '-' ? i.proveedor : i.proveedor !== f.prov)) return false;
      return f.est === 'duda' ? i.revisar || ed[i.id] : f.est === 'sin' ? !(i.alergenos || []).length : f.est === 'usados' ? us[i.id] : f.est === 'ed' ? ed[i.id] : true;
    }).sort(function (a, b) { return (us[b.id] ? 1 : 0) - (us[a.id] ? 1 : 0) || a.nombre.localeCompare(b.nombre, 'es'); });
  }
  function vAlTabla() {
    if (!puedoConfirmarAl()) { ir('/mas'); return; }
    titulo('Alérgenos en tabla', '/mas');
    var f = filtroAl(), todos = Datos.lista('ingredientes').filter(function (i) { return !noAlimento(i); }), op = function (v, t, sel) { return '<option value="' + esc(v) + '"' + (v === sel ? ' selected' : '') + '>' + esc(t) + '</option>'; };
    pintar('<div class="guardar-fijo al-barra"><button class="btn" id="atGuardar" onclick="A.atGuardar()">Guardar</button><button class="btn borde" id="atDescartar" onclick="A.atDescartar()">Descartar</button><span class="sub peq" id="atTxt"></span></div>' +
      '<p class="sub peq">Toca una casilla: <b>●</b> contiene, <b>t</b> puede tener trazas, vacía no. Marca «Etiqueta» solo si la has comprobado. Nada se guarda hasta pulsar «Guardar».</p>' +
      '<div class="tabla-filtros"><input class="entrada" id="atQ" placeholder="Buscar por nombre o marca…" value="' + esc(f.q) + '">' +
      '<select class="entrada" id="atEst" aria-label="Cuáles">' + op('duda', 'Por confirmar', f.est) + op('usados', 'Usados en platos', f.est) + op('sin', 'Sin ningún alérgeno marcado', f.est) + op('ed', 'Cambios sin guardar', f.est) + op('todos', 'Todos', f.est) + '</select>' +
      '<select class="entrada" id="atCat" aria-label="Categoría"><option value="">Todas las categorías</option>' + categoriasConUsadas(todos).filter(function (c) { return !noAlimento({ categoria: c }); }).map(function (c) { return op(c, c, f.cat); }).join('') + '</select>' +
      '<select class="entrada" id="atProv" aria-label="Proveedor"><option value="">Todos los proveedores</option>' + op('-', 'Sin proveedor', f.prov) + proveedoresLista().map(function (p) { return op(p.id, p.nombre, f.prov); }).join('') + '</select></div>' +
      '<div class="btns-arriba"><button class="btn sec" onclick="A.atProponer()">Proponer por el nombre</button><button class="btn borde" onclick="A.atBuscar()">Buscar en internet</button></div>' +
      '<p class="sub peq" id="atN"></p><div class="tabla-ing tabla-al"><table><thead><tr><th>Ingrediente</th>' + todosAlergenos().map(function (a) { return '<th class="al-c" title="' + esc(AL.info(a).nombre) + '">' + AL.icono(a) + '<small>' + esc(AL.info(a).nombre) + '</small></th>'; }).join('') + '<th>Etiqueta</th></tr></thead><tbody id="atB"></tbody></table></div><div id="atMas"></div>');
    function cambia(k, v) { f[k] = v; f.n = 60; filasAl(); }
    $('#atQ').oninput = function () { cambia('q', this.value); };
    $('#atEst').onchange = function () { cambia('est', this.value); };
    $('#atCat').onchange = function () { cambia('cat', this.value); };
    $('#atProv').onchange = function () { cambia('prov', this.value); };
    $('#atB').onclick = function (ev) {
      var b = ev.target.closest('button[data-a]'); if (!b) return;
      var i = Datos.uno('ingredientes', b.closest('tr').dataset.i); if (!i) return;
      var e = alEdDe(i), a = b.dataset.a, n = e.al.indexOf(a), t = e.tr.indexOf(a);
      if (n >= 0) { e.al.splice(n, 1); if (window.CONFIG.TRAZAS) { if (t < 0) e.tr.push(a); } else if (t >= 0) e.tr.splice(t, 1); }
      else if (t >= 0) e.tr.splice(t, 1);
      else e.al.push(a);
      alEdLimpia(i); pintaFilaAl(i);
    };
    $('#atB').onchange = function (ev) {
      if (!ev.target.matches('input[data-conf]')) return;
      var i = Datos.uno('ingredientes', ev.target.closest('tr').dataset.i); if (!i) return;
      alEdDe(i).conf = ev.target.checked; alEdLimpia(i); pintaFilaAl(i);
    };
    filasAl();
  }
  function filaAl(i) {
    var e = alEd()[i.id], al = e ? e.al : i.alergenos || [], tr = e ? e.tr : i.trazas || [], a0 = i.alergenos || [], t0 = i.trazas || [];
    var est = e && e.conf ? '<span class="r ok">etiqueta ✓</span>' : e && e.prop ? '<span class="r pend">propuesto</span>' : i.revEtiqueta ? '<span class="r ok">confirmado</span>' : '';
    return '<td class="nom"><a href="#/ingrediente/' + esc(i.id) + '">' + esc(i.nombre) + '</a><span class="sub peq">' + esc(i.marca || '') + (usadosEnPlatos()[i.id] ? ' · en platos' : '') + '</span> <span class="nodo-res">' + est + '</span></td>' +
      todosAlergenos().map(function (a) {
        var c = al.indexOf(a) >= 0, t = !c && tr.indexOf(a) >= 0, camb = c !== (a0.indexOf(a) >= 0) || t !== (a0.indexOf(a) < 0 && t0.indexOf(a) >= 0);
        return '<td class="al-c"><button type="button" data-a="' + esc(a) + '" class="' + (c ? 'si' : t ? 'tr' : '') + (camb ? ' camb' : '') + '" aria-label="' + esc(AL.info(a).nombre + ': ' + (c ? 'contiene' : t ? 'trazas' : 'no')) + '">' + (c ? '●' : t ? 't' : '') + '</button></td>';
      }).join('') + '<td class="c"><input type="checkbox" data-conf aria-label="Etiqueta comprobada"' + (e && e.conf ? ' checked' : '') + '></td>';
  }
  function pintaFilaAl(i) { var tr = $$('#atB tr').filter(function (x) { return x.dataset.i === i.id; })[0]; if (tr) { tr.innerHTML = filaAl(i); tr.classList.toggle('bien', !!alEd()[i.id]); } resumenAl(); }
  function resumenAl() {
    var n = Object.keys(alEd()).length;
    $('#atGuardar').disabled = !n; $('#atDescartar').hidden = !n; $('#atGuardar').textContent = n ? 'Guardar (' + n + ')' : 'Guardar';
    $('#atTxt').textContent = n ? 'Sin guardar' : '';
  }
  function filasAl() {
    var f = filtroAl(), l = listaAlTabla();
    $('#atB').innerHTML = l.slice(0, f.n).map(function (i) { return '<tr data-i="' + esc(i.id) + '"' + (alEd()[i.id] ? ' class="bien"' : '') + '>' + filaAl(i) + '</tr>'; }).join('');
    $('#atN').textContent = plural(l.length, 'ingrediente', 'ingredientes') + (l.length > f.n ? ' · se ven los primeros ' + f.n : '') + ' · primero, los que usáis en platos';
    $('#atMas').innerHTML = l.length > f.n ? '<button class="btn borde" onclick="A.atMas()">Ver 100 más</button>' : '';
    resumenAl();
  }
  /** Los que se pueden proponer: los del filtro que nadie ha confirmado con la etiqueta ni se están marcando ya a mano. */
  function proponiblesAl() { return listaAlTabla().filter(function (i) { var e = alEd()[i.id]; return !i.revEtiqueta && !(e && e.conf); }); }
  var accionesAlTabla = {
    atMas: function () { filtroAl().n += 100; filasAl(); },
    atDescartar: function () { confirmar('Se quitan los cambios sin guardar (' + Object.keys(alEd()).length + '). Lo guardado no cambia.', 'Descartar', function () { estado.alEd = {}; if (filtroAl().est === 'ed') filtroAl().est = 'duda'; render(); }, true); },
    atProponer: function () {
      var l = proponiblesAl(), con = 0, marcas = 0, solo = 0;
      l.forEach(function (i) {
        var e = alEd()[i.id], ya = e ? e.al : i.alergenos || [], nuevos = alergenosTipicos(i.nombre).filter(function (a) { return ya.indexOf(a) < 0; });
        if (nuevos.length) { e = alEdDe(i); e.al = ordenAl(e.al.concat(nuevos)); e.tr = e.tr.filter(function (a) { return nuevos.indexOf(a) < 0; }); e.prop = true; e.fuente = e.fuente || 'Propuesto en bloque por el nombre · ' + hoyT(); con++; marcas += nuevos.length; }
        else if (!ya.length && !i.revisar && !esNatural(i)) { e = alEdDe(i); e.prop = true; solo++; }   // elaborado sin alérgenos y sin avisar: que quede por confirmar
      });
      if (!con && !solo) { toast('No hay nada nuevo que proponer por el nombre en esta lista.'); return; }
      filtroAl().est = 'ed'; filtroAl().n = 60; render();
      modal('Propuestas por el nombre', '<p>' + (con ? '<b>' + plural(marcas, 'alérgeno propuesto', 'alérgenos propuestos') + '</b> en ' + plural(con, 'ingrediente', 'ingredientes') + '.' : '') + (solo ? ' ' + plural(solo, 'producto elaborado sin alérgenos pasa', 'productos elaborados sin alérgenos pasan') + ' a «por confirmar».' : '') + '</p>' +
        '<p class="sub">Es lo que suelen llevar por su nombre: puede faltar o sobrar alguno. No se quita nada de lo que ya estaba. Repásalos y pulsa «Guardar»: quedarán <b>por confirmar</b> hasta mirar la etiqueta o la ficha del proveedor.</p><button class="btn ancho" onclick="A.cerrar()">Repasarlos</button>');
    },
    atBuscar: function () {
      var vis = estado.offVisto || (estado.offVisto = {}), todos = proponiblesAl().filter(function (i) { return (i.marca || '').trim() && !vis[i.id]; }), l = todos.slice(0, 150);
      if (!l.length) { toast('En esta lista no queda ninguno con marca por buscar.'); return; }
      var parar = false, hechos = 0, hallados = 0, fallos = 0;
      modal('Buscar en internet', '<p>Webs de Makro y Unilever y Open Food Facts, ' + plural(l.length, 'producto con marca', 'productos con marca') + (todos.length > l.length ? ' (los primeros de ' + todos.length + ')' : '') + '. Solo vale si coinciden la marca y el nombre. Encuentra pocos de mayorista.</p><p id="obTxt"><b>0</b> de ' + l.length + '</p><div class="fila-btns"><button class="btn borde" id="obPara">Parar</button></div>');
      function fin() {
        var m = hechos + ' buscados · ' + hallados + ' con alérgenos' + (fallos ? ' · ' + fallos + ' sin respuesta' : '');
        if ($('#obTxt')) cerrar();
        if (hallados) filtroAl().est = 'ed';
        if (estado.rutaAct === 'alergenos-tabla') render();
        toast(m + (hallados ? '. Repásalos y guarda.' : '.'));
      }
      $('#obPara').onclick = function () { parar = true; };
      (function sig() {
        if (parar || hechos >= l.length || !$('#obTxt')) { fin(); return; }
        var i = l[hechos];
        buscarProducto(i).then(function (p) {
          vis[i.id] = 1;
          if (p) {
            var e = alEdDe(i); p.al.forEach(function (a) { if (e.al.indexOf(a) < 0) e.al.push(a); });
            if (window.CONFIG.TRAZAS) p.tr.forEach(function (a) { if (e.al.indexOf(a) < 0 && e.tr.indexOf(a) < 0) e.tr.push(a); });
            e.tr = e.tr.filter(function (a) { return e.al.indexOf(a) < 0; }); e.al = ordenAl(e.al);
            e.prop = true; e.fuente = p.origen === 'cat' ? fuenteCat(p) : 'Open Food Facts: ' + p.nombre + (p.marca ? ' · ' + p.marca : '') + ' · ' + hoyT(); hallados++;
          }
        }).catch(function () { fallos++; }).then(function () {
          hechos++; if (fallos >= 5 && fallos === hechos) parar = true;
          if ($('#obTxt')) $('#obTxt').innerHTML = '<b>' + hechos + '</b> de ' + l.length + ' · ' + hallados + ' con alérgenos';
          setTimeout(sig, 600);
        });
      })();
    },
    atGuardar: function () {
      if (!puedoConfirmarAl()) return;
      var ed = alEd(), ids = Object.keys(ed), nC = ids.filter(function (k) { return ed[k].conf; }).length; if (!ids.length) return;
      confirmar('Se guardan los alérgenos de ' + plural(ids.length, 'ingrediente', 'ingredientes') + (nC ? ', ' + nC + ' con la etiqueta comprobada por ti' : '') + '. Los platos aprobados que cambien de alérgenos vuelven a revisión.', 'Guardar', function () {
        var camb = {}, quien = hoyT() + ' por ' + ((Datos.persona() || {}).nombre || 'administración'), n = 0, pl = 0;
        ids.forEach(function (k) {
          var i = Datos.uno('ingredientes', k), e = ed[k]; if (!i) return;
          var distinto = JSON.stringify(ordenAl(i.alergenos || [])) !== JSON.stringify(ordenAl(e.al));
          i.alergenos = ordenAl(e.al); if (window.CONFIG.TRAZAS) i.trazas = ordenAl(e.tr);
          if (e.fuente) i.alFuente = e.fuente;
          if (e.conf) { i.revisar = false; i.revEtiqueta = quien; }
          else if (e.prop) { i.revisar = true; i.revEtiqueta = ''; }
          else if (distinto) { i.revisar = alQuedaEnDuda(i); i.revEtiqueta = ''; }
          Datos.poner('ingredientes', i); n++; if (distinto) camb[k] = 1;
        });
        Datos.lista('platos').forEach(function (p) { if (p.estado === 'aprobado' && p.ingredientes.some(function (x) { return camb[x.ing]; })) { p.estado = 'pendiente'; Datos.poner('platos', p); pl++; } });
        recomendarCopia(); estado.alEd = {}; if (filtroAl().est === 'ed') filtroAl().est = 'duda';
        render(); toast(plural(n, 'ingrediente guardado', 'ingredientes guardados') + (pl ? ' · ' + plural(pl, 'plato vuelve', 'platos vuelven') + ' a revisión' : ''));
      });
    }
  };
  /** 0.9.9: primero las webs de Makro y Unilever; si no está, Open Food Facts. */
  function buscarProducto(i) {
    return cargarCatal().catch(function () {}).then(function () { var c = catalSeguro(i.nombre, i.marca); return c && (c.al.length || c.tr.length) ? c : buscarProductoOFF(i); });
  }
  /** Producto de Open Food Facts con la misma marca y casi el mismo nombre, y con alérgenos declarados; si no hay, null. */
  function buscarProductoOFF(i) {
    var pal = function (t) { return norm(t).split(/[^a-z0-9]+/).filter(function (w) { return w.length > 3 && !/^\d+$/.test(w); }); };
    var m = pal(i.marca), n = pal(i.nombre).filter(function (w) { return m.indexOf(w) < 0; });
    if (!m.length || !n.length) return Promise.resolve(null);
    var elige = function (l) {
      return l.filter(function (p) {
        var b = norm(p.marca + ' ' + p.nombre), t = norm(p.nombre);
        return (p.al.length || p.tr.length) && m.some(function (w) { return b.indexOf(w) >= 0; }) && n.filter(function (w) { return t.indexOf(w.replace(/e?s$/, '')) >= 0; }).length / n.length >= 0.6;
      })[0] || null;
    };
    return buscarOFF(n.concat(m).join(' ')).then(function (l) { return elige(l) || buscarOFF(i.nombre).then(elige); });
  }
  /** 0.9.3: primero lo que se va a servir; el resto del catálogo, solo como número. */
  function vAlPorConfirmar() {
    titulo('Alérgenos por confirmar', '/mas');
    var puede = puedoConfirmarAl(), l = alProximos(), men = l.filter(function (x) { return x.usos.length; }), otros = l.filter(function (x) { return !x.usos.length; }), en = {};
    l.forEach(function (x) { en[x.i.id] = 1; });
    var cat = catalogoSinVer().filter(function (i) { return !en[i.id]; }), nat = puede ? catalogoSinVer().filter(esNatural) : [];
    function fila(x) {
      var us = x.usos.slice(0, 3).map(function (u) { return cap(fechaCorta(u.s.fecha)) + ' · ' + turnoN(u.s.turno) + ' · ' + u.p.nombre; });
      return '<div class="fila"><span class="izq"><button type="button" class="enlace ing-al" onclick="A.alEtiqueta(\'' + jsq(x.i.id) + '\')"><b>' + esc(x.i.nombre) + '</b></button> ' + (x.i.alergenos.length ? iconosDe(x.i.alergenos, 'p') : '<span class="al-q" title="Ninguno marcado">?</span>') +
        (x.para.length ? '<br><span class="sub" style="color:var(--error)"><b>Lo come alguien con alergias: ' + esc(x.para.join(', ')) + '</b></span>' : '') +
        '<br><span class="sub">' + (us.length ? us.map(esc).join('<br>') + (x.usos.length > 3 ? '<br>y ' + plural(x.usos.length - 3, 'vez más', 'veces más') : '') : 'En: ' + esc(x.platos.join(', ')) + ' · sin fecha') + (x.i.proveedor ? '<br>' + esc(nombreProv(x.i.proveedor)) : '') + '</span></span>' +
        '<button class="btn mini sec" onclick="A.alEtiqueta(\'' + jsq(x.i.id) + '\')">' + (puede ? 'Comprobar' : 'Ver') + '</button></div>';
    }
    var html = '<div class="btns-arriba">' + (puede ? '<button class="btn" onclick="A.ir(\'/alergenos-proveedores\')">Pedir a proveedores</button><button class="btn borde" onclick="A.ir(\'/alergenos-tabla\')">Ver en tabla</button>' : '') + '</div>' +
      '<h3>En los próximos menús</h3>' + (men.length ? '<p class="sub peq">Estos son los que hay que mirar, por fecha. Con la etiqueta o la ficha del proveedor delante.</p><div class="tarjeta fina">' + men.map(fila).join('') + '</div>' : '<div class="vacio">Nada por confirmar en los próximos menús.</div>') +
      (otros.length ? '<h3>En otros platos</h3><div class="tarjeta fina">' + otros.map(fila).join('') + '</div>' : '') +
      (cat.length ? '<h3>Resto del catálogo</h3><div class="tarjeta fina"><p class="sub" style="margin:6px 0">' + plural(cat.length, 'producto sin verificar', 'productos sin verificar') + '. No hace falta hacer nada: la app avisará al ponerlos en un plato y al recibirlos.</p></div>' : '');
    if (nat.length) html += '<div class="tarjeta fina"><details><summary>' + plural(nat.length, 'producto natural', 'productos naturales') + ' (fruta, verdura, carne, pescado… sin marca ni congelar)</summary><p class="sub peq">' + esc(nat.slice(0, 200).map(function (i) { return i.nombre; }).join(', ')) + (nat.length > 200 ? '…' : '') + '</p></details>' +
      '<p class="sub peq">Pueden quedar claros con los alérgenos de su nombre.</p><button class="btn mini ok" onclick="A.darClaros()">Dejarlos claros (' + nat.length + ')</button></div>';
    pintar(html);
  }
  // ---------- 0.9.3 · Pedir los alérgenos a cada proveedor ----------
  /** Productos de comida sin confirmar de cada proveedor (por cualquiera de sus formatos activos). */
  function alDeProveedores(todos) {
    var us = usadosEnPlatos(), g = {}, n = 0;
    Datos.lista('ingredientes').forEach(function (i) {
      if (noAlimento(i) || !(todos || us[i.id]) || !ingSinConfirmar(i)) return;
      var ps = {}; formatosDe(i).forEach(function (f) { if (f.activo !== false && f.proveedor && nombreProv(f.proveedor)) ps[f.proveedor] = f; });
      var k = Object.keys(ps); if (!k.length) { n++; return; }
      k.forEach(function (p) { (g[p] = g[p] || []).push({ i: i, f: ps[p], u: !!us[i.id] }); });
    });
    Object.keys(g).forEach(function (k) { g[k].sort(function (a, b) { return (b.u ? 1 : 0) - (a.u ? 1 : 0) || a.i.nombre.localeCompare(b.i.nombre, 'es'); }); });
    return { g: g, sin: n };
  }
  function textoAlProv(pid, l) {
    var p = Datos.uno('proveedores', pid) || {}, corto = l.length <= 25;
    return 'Buenos días' + (p.contacto ? ', ' + p.contacto : '') + ':\n\nSomos la cocina de la Casa de Espiritualidad María Madre (Guadalajara). Para informar bien a las personas con alergias, necesitamos por escrito los alérgenos y las trazas de ' + (corto ? 'estos productos' : 'los ' + l.length + ' productos del Excel adjunto') + ', o su ficha técnica:\n\n' +
      (corto ? l.map(function (x) { return '- ' + x.i.nombre + [x.f.marca, x.f.presentacion, x.f.ref ? 'ref. ' + x.f.ref : ''].filter(Boolean).map(function (t) { return ' · ' + t; }).join(''); }).join('\n') + '\n\n' : 'Basta con rellenarlo («Sí» si lo contiene, «Trazas» si puede contenerlo), poner «Sí» en «Datos completos» y devolvérnoslo.\n\n') + 'Muchas gracias.';
  }
  function vAlProveedores() {
    if (!puedoConfirmarAl()) { ir('/mas'); return; }
    titulo('Pedir alérgenos a proveedores', '/alergenos');
    var todos = !!estado.alProvTodos, d = alDeProveedores(todos), ks = Object.keys(d.g).sort(function (a, b) { return d.g[b].length - d.g[a].length; });
    var b = function (k, v, t, c) { return '<button class="btn mini ' + (c || 'borde') + '" onclick="A.alProv(\'' + jsq(k) + '\',\'' + v + '\')">' + t + '</button>'; };
    var html = '<div class="segmento peq"><button class="' + (todos ? '' : 'activo') + '" onclick="A.alProvTodos(false)">Los de vuestros platos</button><button class="' + (todos ? 'activo' : '') + '" onclick="A.alProvTodos(true)">Todo el catálogo</button></div>' +
      '<p class="sub peq">Productos sin confirmar de cada proveedor. Manda el mensaje o el Excel. Cuando devuelvan el Excel relleno: Compras › Ingredientes › «Importar Excel» (administración). Solo se leen las filas con «Datos completos: Sí».</p>';
    html += ks.length ? ks.map(function (k) {
      var l = d.g[k], p = Datos.uno('proveedores', k) || {};
      return '<div class="tarjeta fina"><b>' + esc(nombreProv(k)) + '</b> · ' + plural(l.length, 'producto', 'productos') + '<div class="sub peq">' + esc(l.slice(0, 6).map(function (x) { return x.i.nombre; }).join(', ')) + (l.length > 6 ? '…' : '') + '</div>' +
        '<div class="btns-arriba" style="margin:8px 0 0">' + b(k, 'excel', 'Excel para rellenar', 'sec') + (p.correo ? b(k, 'correo', 'Correo') : '') + b(k, 'copiar', 'Copiar mensaje') + '</div></div>';
    }).join('') : '<div class="vacio">' + (todos ? 'No hay productos por confirmar con proveedor.' : 'No hay nada que pedir de lo que usáis en platos.') + '</div>';
    if (d.sin) html += '<p class="sub peq">' + plural(d.sin, 'producto no tiene', 'productos no tienen') + ' proveedor puesto y no ' + (d.sin === 1 ? 'sale' : 'salen') + ' aquí. Se pone en la ficha de cada uno o, si son muchos, con «Exportar Excel» e «Importar Excel» en Ingredientes (administración).</p>';
    pintar(html);
  }
  function excelAlProv(pid, l) {
    cargarXLSX(function () {
      var X = window.XLSX, als = todosAlergenos(), nom = nombreProv(pid), wb = X.utils.book_new();
      var cab = ['ID', 'Nombre', 'Marca (solo informa)', 'Presentación (solo informa)', 'Referencia (solo informa)'].concat(als.map(function (a) { return AL.info(a).nombre; })).concat(['Datos completos', 'Observaciones (solo informa)']);
      var ws = X.utils.aoa_to_sheet([cab].concat(l.map(function (x) { return [x.i.id, x.i.nombre, x.f.marca || x.i.marca || '', x.f.presentacion || '', x.f.ref || ''].concat(als.map(function () { return ''; })).concat(['', '']); })));
      ws['!cols'] = [10, 38, 18, 22, 12].concat(als.map(function () { return 10; })).concat([11, 30]).map(function (w) { return { wch: w }; });
      X.utils.book_append_sheet(wb, ws, 'Ingredientes');
      var wa = X.utils.aoa_to_sheet([['Alérgenos de los productos de ' + nom], [''], ['1. En cada producto, escriba «Sí» en los alérgenos que contiene y «Trazas» en los que puede contener. Los demás, vacíos.'], ['2. Cuando la fila esté revisada, ponga «Sí» en «Datos completos», también si el producto no lleva ningún alérgeno. Las filas sin «Sí» no se tienen en cuenta.'], ['3. No cambie la columna ID.'], ['4. Si lo prefiere, mándenos las fichas técnicas.'], [''], ['Casa de Espiritualidad María Madre · ' + fechaLarga(hoyT())]]);
      wa['!cols'] = [{ wch: 120 }]; X.utils.book_append_sheet(wb, wa, 'Cómo rellenar');
      X.writeFile(wb, 'Alergenos_' + norm(nom).replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') + '_' + hoyT() + '.xlsx');
      toast('Excel descargado: ' + plural(l.length, 'producto', 'productos') + '.');
    });
  }
  var accionesAlLatente = {
    alProvTodos: function (v) { estado.alProvTodos = v; render(); },
    alProv: function (pid, via) {
      if (!puedoConfirmarAl()) return;
      var l = alDeProveedores(!!estado.alProvTodos).g[pid] || [], p = Datos.uno('proveedores', pid); if (!l.length || !p) return;
      if (via === 'excel') { excelAlProv(pid, l); return; }
      var t = textoAlProv(pid, l);
      if (via === 'copiar') copiarTexto(t);
      else location.href = 'mailto:' + encodeURIComponent(p.correo).replace('%40', '@') + '?subject=' + encodeURIComponent('Alérgenos de sus productos · Casa María Madre') + '&body=' + encodeURIComponent(t);
    },
    alEtiqueta: function (id) { var i = Datos.uno('ingredientes', id); if (i) ventanaIng(i, null, null, 'etiqueta'); }
  };
  function vIngredientes() {
    titulo('Ingredientes', '/compras');
    // 0.16.0: arriba, buscar y añadir; lo demás, en «Más acciones»
    var mas = (puedoProveedores() ? '<button class="btn borde" onclick="A.ir(\'/ingredientes-familias\')">Agrupar por familias</button>' : '') +
      (esAdmin() ? '<button class="btn borde" onclick="A.ir(\'/duplicados\')">Unir repetidos</button><button class="btn borde" onclick="A.exportarCatalogo()">Exportar Excel</button><button class="btn borde" onclick="A.importarIng()">Importar Excel</button><a class="btn borde" href="modelo-ingredientes.xlsx" download="Ingredientes_alta_rapida.xlsx">Modelo de alta rápida</a>' : '');
    var html = '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/ingrediente/nuevo\')">+ Nuevo ingrediente</button>' +
      (mas ? '<details class="mas-acc"><summary>Más acciones</summary><div class="btns-arriba">' + mas + '</div></details>' : '') + '</div><input class="entrada" id="buscaIng" placeholder="Buscar ingrediente…" style="margin-bottom:10px"><div id="listaIng"></div>';
    pintar(html);
    function lista(q) {
      q = norm(q);
      var h = '', ab = estado.arbolIng || (estado.arbolIng = {});
      var todos = Datos.lista('ingredientes');
      categoriasConUsadas(todos).forEach(function (cat) {
        var g = todos.filter(function (i) { return (i.categoria || 'Otros') === cat && (!q || norm(i.nombre).indexOf(q) >= 0 || norm(i.familia || '').indexOf(q) >= 0); })
          .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
        if (!g.length) return;
        var a1 = !!q || ab.n1 === cat, rev = g.filter(porComprobar).length;
        h += '<button class="nodo n1' + (a1 ? ' abierto' : '') + '" aria-expanded="' + a1 + '" onclick="A.arbolIng(\'' + jsq(cat) + '\')"><span class="flecha" aria-hidden="true">›</span>' +
          '<span class="nodo-tit"><b>' + esc(cat) + '</b></span><span class="nodo-res"><span class="r ok">' + g.length + '</span>' + (rev ? '<span class="r pend">' + rev + ' por comprobar</span>' : '') + '</span></button>';
        if (!a1) return;
        // 0.6.5: Categoría › Familia › Ingrediente (los que no tienen familia van sueltos)
        var hojaIng = function (i, niv) {
          var nf = formatosDe(i).filter(function (f) { return f.activo !== false; }).length;
          return '<button class="nodo ' + niv + ' hoja-plato" onclick="A.ir(\'/ingrediente/' + jsq(i.id) + '\')"><span class="nodo-tit"><b>' + esc(i.nombre) + '</b><span class="sub peq">' + i.unidad + (i.presentacion ? ' · ' + esc(i.presentacion) : '') + (i.precio ? ' · ' + euros(i.precio) : '') + (nf > 1 ? ' · ' + nf + ' formatos' : '') + (i.proveedor ? ' · ' + esc(nombreProv(i.proveedor)) : '') + '</span>' +
            (porComprobar(i) || i.congelado ? '<span class="tags">' + (porComprobar(i) ? '<span class="etiqueta pendiente">mirar etiqueta</span>' : '') + (i.congelado ? '<span class="etiqueta borrador">congelado</span>' : '') + '</span>' : '') + '</span>' +
            (i.alergenos.length ? iconosDe(i.alergenos, 'p') : '') + '</button>';
        };
        var porFam = {}, sueltos = [];
        g.forEach(function (i) { var f = String(i.familia || '').trim(); if (f) (porFam[f] = porFam[f] || []).push(i); else sueltos.push(i); });
        var items = Object.keys(porFam).map(function (f) { return { f: f, l: porFam[f] }; }).concat(sueltos.map(function (i) { return { i: i }; }))
          .sort(function (a, b) { return (a.f || a.i.nombre).localeCompare(b.f || b.i.nombre, 'es'); });
        h += '<div class="rama">' + items.map(function (x) {
          if (x.i) return hojaIng(x.i, 'n2');
          var kf = cat + '|' + x.f, a2 = !!q || ab.n2 === kf, rv = x.l.filter(porComprobar).length;
          return '<button class="nodo n2' + (a2 ? ' abierto' : '') + '" aria-expanded="' + a2 + '" onclick="A.arbolIngFam(\'' + jsq(kf) + '\')"><span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(x.f) + '</b></span><span class="nodo-res"><span class="r ok">' + x.l.length + '</span>' + (rv ? '<span class="r pend">' + rv + ' por comprobar</span>' : '') + '</span></button>' +
            (a2 ? '<div class="rama">' + x.l.map(function (i) { return hojaIng(i, 'n3'); }).join('') + '</div>' : '');
        }).join('') + '</div>';
      });
      if (h) h = (q ? '' : '') + '<div class="arbol" role="tree">' + h + '</div>';
      $('#listaIng').innerHTML = h || '<div class="vacio">No hay ingredientes con ese nombre.</div>';
    }
    lista(estado.buscaIng || '');
    $('#buscaIng').value = estado.buscaIng || '';
    $('#buscaIng').oninput = function () { estado.buscaIng = this.value; lista(this.value); };
    A._listaIng = lista;
  }

  // ---------- Categorías de ingredientes (0.5.7) ----------
  function vProveedores() {
    titulo('Proveedores', '/mas');
    var l = proveedoresLista(), ings = Datos.lista('ingredientes'), ed = puedoProveedores(), cuenta = cuentaPorProv();
    var html = ed ? '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/proveedor/nuevo\')">+ Nuevo proveedor</button></div>' : '';
    var sinProv = ings.filter(function (i) { return !i.proveedor; }).length;
    if (sinProv) html += '<p class="sub">' + plural(sinProv, 'ingrediente no tiene', 'ingredientes no tienen') + ' proveedor: se elige en la ficha de cada uno.</p>';
    if (!l.length) html += '<div class="vacio">Aún no hay proveedores.</div>';
    html += l.map(function (p) {
      var n = cuenta[p.id] || 0;
      var tel = function (t) { return t ? '<a href="tel:' + esc(String(t).replace(/[^0-9+]/g, '')) + '" onclick="event.stopPropagation()">' + esc(t) + '</a>' : ''; };
      return '<div class="tarjeta toca prov' + (p.activo === false ? ' inactivo' : '') + '" onclick="A.ir(\'/proveedor/' + jsq(p.id) + '\')"><b>' + esc(p.nombre) + '</b>' + (p.activo === false ? ' <span class="etiqueta">inactivo</span>' : '') +
        (p.localidad ? ' <span class="sub peq">· ' + esc(p.localidad) + '</span>' : '') +
        '<div class="sub peq">' + esc((p.secciones || []).join(', ') || '—') + ' · ' + plural(n, 'ingrediente', 'ingredientes') + '</div>' +
        '<div class="sub peq">' + [p.contacto ? esc(p.contacto) : '', tel(p.telefono), tel(p.telefono2), p.correo ? '<a href="mailto:' + esc(p.correo) + '" onclick="event.stopPropagation()">' + esc(p.correo) + '</a>' : ''].filter(Boolean).join(' · ') + '</div>' +
        ((p.canal || p.diaPedido || p.plazoEntrega) ? '<div class="sub peq">Pedido: ' + esc([p.canal, p.diaPedido, p.plazoEntrega ? 'entrega ' + p.plazoEntrega : ''].filter(Boolean).join(' · ')) + '</div>' : '') + '</div>';
    }).join('');
    pintar(html);
  }
  function vProveedorForm(id) {
    var p = id === 'nuevo' ? null : Datos.uno('proveedores', id);
    if (id !== 'nuevo' && !p) { ir('/proveedores'); return; }
    titulo(p ? p.nombre : 'Nuevo proveedor', '/proveedores');
    var ed = puedoProveedores(), deFac = /^\/factura/.test(anterior() || '');   // 0.17.0: se llega desde una factura
    var C = [['nombre', 'Empresa', 'Hnos. García Molinero'], ['localidad', 'Localidad', 'Guadalajara'], ['contacto', 'Contacto', 'Nombre de quien nos atiende'],
      ['telefono', 'Teléfono', ''], ['telefono2', 'Teléfono 2', ''], ['correo', 'Correo', ''], ['direccion', 'Dirección', ''], ['web', 'Web', ''],
      ['plazoEntrega', 'Plazo de entrega', '48 h'], ['pedidoMinimo', 'Pedido mínimo', '']];
    if (!A._prov || A._prov.id !== id) A._prov = { id: id, sec: p ? (p.secciones || []).slice() : [] };
    var s = A._prov;
    var cats = categorias().concat(['Congelados']).concat(s.sec.filter(function (x) { return categorias().indexOf(x) < 0 && x !== 'Congelados'; }));
    var sel = function (k, ops, v) { return '<select class="entrada" id="pv_' + k + '"' + (ed ? '' : ' disabled') + '><option value="">—</option>' + ops.map(function (o) { return '<option' + (o === v ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>'; };
    var fijo = guardarFijo('A.guardarProv()', 'pvErr'), corte = deFac && !p;
    if (corte) fijo = fijo.replace('>Guardar<', '>Guardar y seguir con la factura<');
    else if (ed && p && !deFac) fijo = fijo.replace('</button>', '</button><button class="btn sec" onclick="A.ir(\'/factura/' + jsq(p.id) + '\')">Pasar factura</button>');
    var campoP = function (c) {
      return '<label class="campo"><span>' + c[1] + '</span><input class="entrada" id="pv_' + c[0] + '" value="' + esc(p && p[c[0]] != null ? p[c[0]] : '') + '" placeholder="' + esc(c[2]) + '"' + (ed ? '' : ' disabled') + '></label>';
    }, basico = function (c) { return ['nombre', 'contacto', 'telefono', 'correo'].indexOf(c[0]) >= 0; };
    // Desde una factura, un proveedor nuevo: lo básico a la vista y el resto plegado
    var html = (ed ? fijo : '') + (corte ? '<div class="tarjeta">' + C.filter(basico).map(campoP).join('') + '</div><details class="tarjeta fina pleg"><summary><span class="izq"><b>Más datos</b><br><span class="sub">Se pueden completar después</span></span></summary><div style="padding-top:8px">' + C.filter(function (c) { return !basico(c); }).map(campoP).join('')
      : '<div class="tarjeta">' + C.map(campoP).join('')) +
      '<div class="dos"><label class="campo"><span>Cómo pedimos</span>' + sel('canal', CANALES, p && p.canal) + '</label><label class="campo"><span>Día de pedido</span>' + sel('diaPedido', DIAS_PEDIDO, p && p.diaPedido) + '</label></div>' +
      '<label class="campo"><span>Qué nos sirve</span></label><div class="chips" style="margin-bottom:12px">' + cats.map(function (c) {
        return '<button class="chip' + (s.sec.indexOf(c) >= 0 ? ' activo' : '') + '"' + (ed ? ' onclick="A.provSec(\'' + jsq(c) + '\')"' : ' disabled') + '>' + esc(c) + '</button>';
      }).join('') + '</div>' +
      '<label class="campo"><span>Notas</span><textarea class="entrada" id="pv_notas" rows="3"' + (ed ? '' : ' disabled') + '>' + esc(p && p.notas || '') + '</textarea></label>' +
      '<label class="check"><input type="checkbox" id="pv_activo" ' + (!p || p.activo !== false ? 'checked' : '') + (ed ? '' : ' disabled') + '> Activo</label></div>' + (corte ? '</details>' : '');
    if (p) {
      var ings = ingsDeProv(p.id).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
      html += '<h3>Ingredientes (' + ings.length + ')</h3><div class="tarjeta fina">' + (ings.length ? ings.map(function (i) { var f = formatosProv(i, p.id)[0] || i; return '<div class="fila toca" onclick="A.ir(\'/ingrediente/' + jsq(i.id) + '\')"><span class="izq">' + esc(i.nombre) + '<br><span class="sub peq">' + esc(f.presentacion || '') + (f.precio ? ' · ' + euros(f.precio) : '') + '</span></span><span class="der">›</span></div>'; }).join('') : '<p class="sub peq">Ninguno todavía: añádelos con «Pasar factura» o en la ficha de cada ingrediente.</p>') + '</div>';
    }
    if (ed && p) html += '<div class="fila-btns"><button class="btn peligro" onclick="A.borrarProv(\'' + jsq(p.id) + '\')">Eliminar</button></div>';
    pintar(html);
    A._prov.campos = C.map(function (c) { return c[0]; });
  }
  // =====================================================================
  // 0.17.0 · PASAR FACTURA: mantenimiento de ingredientes desde el proveedor (sin eventos)
  // =====================================================================
  /** Formatos de este ingrediente que sirve el proveedor (primero los activos y el habitual). */
  function formatosProv(i, pid) {
    var v = function (f) { return (f.activo === false ? 2 : 0) + (f.habitual ? 0 : 1); };
    return formatosDe(i).filter(function (f) { return f.proveedor === pid; }).sort(function (a, b) { return v(a) - v(b); });
  }
  /** Todo lo que se le compra a un proveedor, sea o no el habitual. */
  function ingsDeProv(pid) { return Datos.lista('ingredientes').filter(function (i) { return i.proveedor === pid || (i.formatos || []).some(function (f) { return f.proveedor === pid; }); }); }
  function cuentaPorProv() {
    var m = {};
    Datos.lista('ingredientes').forEach(function (i) { var ya = {}; [i.proveedor].concat((i.formatos || []).map(function (f) { return f.proveedor; })).forEach(function (p) { if (p && !ya[p]) { ya[p] = 1; m[p] = (m[p] || 0) + 1; } }); });
    return m;
  }
  function telProv(t) { return t ? '<a href="tel:' + esc(String(t).replace(/[^0-9+]/g, '')) + '" onclick="event.stopPropagation()">' + esc(t) + '</a>' : ''; }
  /** «1.250,50» → 1250.5. En cantidades, «1.000» son mil; en precios, «1.250» es 1,25. */
  function numFac(v, esCantidad) {
    var t = String(v == null ? '' : v).replace(/[€\s]/g, ''); if (!t) return 0;
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (esCantidad && /^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    return /^\d*\.?\d*$/.test(t) && t !== '.' ? Number(t) : NaN;
  }
  function numTxt(n) { return n ? String(n).replace('.', ',') : ''; }
  function factura(pid) {
    var f = estado.fact || (estado.fact = { fecha: hoyT(), hechos: {} });
    if (pid && f.prov !== pid) { f.prov = pid; f.fecha = hoyT(); f.q = ''; f.ver = 60; }
    return f;
  }
  function claveFac(iid) { return estado.fact.prov + '|' + estado.fact.fecha + '|' + iid; }   // otra fecha = otra factura
  function vFactura(pid, iid) {
    if (!puedoProveedores()) { titulo('Pasar factura', '/compras'); pintar('<div class="vacio">Las facturas las pasan administración o la supervisora.</div>'); return; }
    if (A._ing && A._ing.fac && !iid) A._ing = null;
    if (!pid) { vFacProv(); return; }
    var p = Datos.uno('proveedores', pid); if (!p) { ir('/factura'); return; }
    factura(pid);
    if (iid) vFacArt(p, iid); else vFacLista(p);
  }
  // ---- 1. Proveedor ----
  function vFacProv() {
    titulo('Pasar factura', '/compras');
    var l = proveedoresLista().filter(function (p) { return p.activo !== false; }), n = cuentaPorProv();
    pintar('<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/proveedor/nuevo\')">+ Nuevo proveedor</button></div><h3 style="margin-top:0">¿De quién es la factura?</h3>' +
      '<input class="entrada" id="facBP" placeholder="Buscar proveedor…" aria-label="Buscar proveedor" style="margin-bottom:10px"><div id="facLP"></div>');
    function lista(q) {
      q = norm(q);
      $('#facLP').innerHTML = l.filter(function (p) { return !q || norm(p.nombre).indexOf(q) >= 0; }).map(function (p) {
        return '<div class="tarjeta toca prov" onclick="A.ir(\'/factura/' + jsq(p.id) + '\')"><b>' + esc(p.nombre) + '</b>' + (p.localidad ? ' <span class="sub peq">· ' + esc(p.localidad) + '</span>' : '') +
          '<div class="sub peq">' + [telProv(p.telefono), esc(p.canal || ''), plural(n[p.id] || 0, 'artículo', 'artículos')].filter(Boolean).join(' · ') + '</div></div>';
      }).join('') || '<div class="vacio">' + (l.length ? 'No hay ningún proveedor con ese nombre.' : 'Aún no hay proveedores.') + '</div>';
    }
    lista(''); $('#facBP').oninput = function () { lista(this.value); };
  }
  // ---- 2. Sus artículos ----
  function vFacLista(p) {
    var F = factura(p.id); titulo('Pasar factura', '/factura');
    var dat = [[p.contacto ? esc(p.contacto) : '', telProv(p.telefono), telProv(p.telefono2)].filter(Boolean).join(' · '),
      p.correo ? '<a href="mailto:' + esc(p.correo) + '">' + esc(p.correo) + '</a>' : '',
      p.canal || p.diaPedido || p.plazoEntrega ? 'Pedido: ' + esc([p.canal, p.diaPedido, p.plazoEntrega ? 'entrega ' + p.plazoEntrega : ''].filter(Boolean).join(' · ')) : ''].filter(Boolean);
    pintar('<div class="tarjeta fac-prov"><div class="fac-cab"><b>' + esc(p.nombre) + '</b><button class="enlace" onclick="A.ir(\'/factura\')">Cambiar</button></div>' +
      '<div class="sub">' + (dat.join('<br>') || 'Sin teléfono ni correo.') + '</div><button class="enlace" onclick="A.ir(\'/proveedor/' + jsq(p.id) + '\')">Editar datos</button>' +
      '<label class="fac-fecha"><span>Fecha de la factura</span><input class="entrada" type="date" id="facFecha" max="' + hoyT() + '" value="' + esc(F.fecha) + '"></label></div>' +
      '<input class="entrada" id="facB" placeholder="Buscar artículo…" aria-label="Buscar en sus artículos o en todo el catálogo" value="' + esc(F.q || '') + '" style="margin-bottom:10px"><div id="facL"></div>');
    var suyos = ingsDeProv(p.id).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }), esSuyo = {};
    suyos.forEach(function (i) { esSuyo[i.id] = 1; });
    function fila(i, f, otro) {
      var h = F.hechos[claveFac(i.id)];
      return '<div class="fila toca" onclick="A.ir(\'/factura/' + jsq(p.id) + '/' + jsq(i.id) + '\')"><span class="izq"><b>' + esc(i.nombre) + '</b>' + (h ? ' <span class="etiqueta ok">✓ pasado</span>' : '') +
        '<br><span class="sub peq">' + esc([otro ? nombreProv(f.proveedor) || 'sin proveedor' : '', f.presentacion || 'sin presentación', f.marca].filter(Boolean).join(' · ')) + '</span></span>' +
        '<span class="der">' + (f.precio > 0 ? euros(f.precio) : '<span class="fac-sin">sin precio</span>') + '<br><span class="sub peq">' + (h ? (h.antes === h.precio ? 'igual' : h.antes ? 'antes ' + euros(h.antes) : 'primer precio') : f.precio > 0 && f.precioFecha ? esc(fechaCorta(f.precioFecha)) : '') + '</span></span></div>';
    }
    function lista() {
      var q = norm(F.q), pal = q.split(' ').filter(Boolean);
      var casa = function (i) { var t = norm([i.nombre, i.marca].concat((i.formatos || []).map(function (f) { return (f.marca || '') + ' ' + (f.ref || ''); })).join(' ')); return pal.every(function (w) { return t.indexOf(w) >= 0; }); };
      var hecho = function (i) { return F.hechos[claveFac(i.id)] ? 0 : 1; };
      var l = (q ? suyos.filter(casa) : suyos.slice()).sort(function (a, b) { return hecho(a) - hecho(b); }), nH = suyos.filter(function (i) { return !hecho(i); }).length, ver = F.ver || 60;
      var h = '<div class="tarjeta fina"><b>Sus artículos</b> <span class="sub">· ' + (q ? l.length + ' con «' + esc(F.q.trim()) + '»' : nH ? plural(nH, 'pasado', 'pasados') + ' de ' + suyos.length : suyos.length) + '</span>' +
        (l.slice(0, ver).map(function (i) { return fila(i, formatosProv(i, p.id)[0] || formatoHabitual(i)); }).join('') || '<p class="sub peq">' + (q ? 'Ninguno con ese nombre.' : 'Todavía ninguno. Búscalo arriba o créalo.') + '</p>') +
        (l.length > ver ? '<button class="enlace" id="facMas">Ver más (' + (l.length - ver) + ')</button>' : '') + '</div>';
      if (q.length >= 2) {
        var ot = Datos.lista('ingredientes').filter(function (i) { return !esSuyo[i.id] && casa(i); }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
        if (ot.length) h += '<div class="tarjeta fina" id="facOtros"><b>En el catálogo, de otros</b> <span class="sub">· al guardar se añade a este proveedor</span>' + ot.slice(0, 30).map(function (i) { return fila(i, formatoHabitual(i), true); }).join('') + (ot.length > 30 ? '<p class="sub peq">Hay ' + (ot.length - 30) + ' más: escribe otra palabra.</p>' : '') + '</div>';
      }
      h += '<div class="tarjeta fina"><b>¿No está?</b><br><button class="enlace" id="facCrear">+ Crear ' + (q ? '«' + esc(cap(F.q.trim())) + '»' : 'artículo') + '</button></div>';
      $('#facL').innerHTML = h;
      if ($('#facMas')) $('#facMas').onclick = function () { F.ver = ver + 100; lista(); };
      $('#facCrear').onclick = function () { A._ing = null; F.nombre = q ? cap(F.q.trim()) : ''; ir('/factura/' + p.id + '/nuevo'); };
    }
    lista();
    $('#facB').oninput = function () { F.q = this.value; F.ver = 60; lista(); };
    $('#facFecha').onchange = function () { if (!this.value || this.value > hoyT()) { toast('Pon la fecha de la factura, de hoy o anterior.'); this.value = F.fecha; return; } F.fecha = this.value; lista(); };
  }
  // ---- 3 y 4. Un artículo: el que ya existe (detalles plegados) o uno nuevo (abiertos) ----
  function nuevoEstadoFac(p, i) {
    var s = { fac: p.id, id: i ? i.id : 'nuevo', sel: i ? i.alergenos.slice() : [], tr: i && i.trazas ? i.trazas.slice() : [], fuente: '', off: '', prop: null, solo: null, tocado: null, manual: false, prAb: !i, detAb: !i, forzar: false };
    var cat = categorias().indexOf('Despensa') >= 0 ? 'Despensa' : categorias()[0];
    s.b = i ? { nombre: i.nombre, unidad: i.unidad, categoria: i.categoria, familia: i.familia || '', congelado: !!i.congelado, marca: '' } : { nombre: factura(p.id).nombre || '', unidad: 'g', categoria: cat, familia: '', congelado: false, marca: '' };
    s.nom0 = s.b.nombre;
    s.al0 = JSON.stringify([ordenAl(s.sel), ordenAl(s.tr)]);
    // El formato que se actualiza: el de este proveedor; si el ingrediente aún no tiene proveedor, ese mismo; si no, uno nuevo
    var f = i ? formatosProv(i, p.id)[0] : null, h = i ? formatoHabitual(i) : null;
    if (!f && h && !h.proveedor) f = h;
    ponFormatoFac(s, f);
    return s;
  }
  function ponFormatoFac(s, f) {
    s.f0 = f ? Object.assign({}, f) : null;
    s.x = f ? { pres: f.presentacion || '', cant: numTxt(f.cantPres), precio: f.precio > 0 ? f.precio.toFixed(2).replace('.', ',') : '', marca: f.marca || '', ref: f.ref || '' } : { pres: '', cant: '', precio: '', marca: '', ref: '' };
    s.b.marca = s.x.marca; s.forzar = false;
  }
  function facViejo(s) { var f = s.f0; return !!(f && f.precio > 0 && f.precioFecha && f.precioFecha > estado.fact.fecha); }
  function vFacArt(p, iid) {
    var F = factura(p.id), i = iid === 'nuevo' ? null : Datos.uno('ingredientes', iid);
    if (iid !== 'nuevo' && !i) { ir('/factura/' + p.id); return; }
    var s = A._ing && A._ing.fac === p.id && A._ing.id === iid ? A._ing : nuevoEstadoFac(p, i), b = s.b, x = s.x;
    A._ing = s; s.repintar = function () { vFacArt(p, iid); };
    titulo(i ? i.nombre : 'Artículo nuevo', '/factura/' + p.id); document.body.classList.add('dedo');
    var suyos = i ? formatosProv(i, p.id) : [], otros = i ? formatosDe(i).filter(function (f) { return f.proveedor && f.proveedor !== p.id && f.activo !== false; }) : [];
    s.zona = function () {
      return '<h3>Toca los alérgenos que contiene</h3>' + htmlProponerAl(s, i) + selectorAl(s.sel, 'A.togAlIng') + '<button type="button" class="enlace" onclick="A.nuevoPropio(\'ing\')">+ Otro que no está en la lista (miel, girasol, kiwi…)</button>' +
        (window.CONFIG.TRAZAS ? '<h3>Puede contener trazas de</h3>' + selectorAl(s.tr, 'A.togTrIng') : '');
    };
    var campo = function (id, t, v, ph, mas) { return '<label class="campo"><span>' + t + '</span><input class="entrada" id="' + id + '" value="' + esc(v) + '" placeholder="' + esc(ph || '') + '"' + (mas || '') + '></label>'; }, dec = ' inputmode="decimal" autocomplete="off"';
    var html = '<div class="guardar-fijo"><button class="btn" onclick="A.facGuardar()">' + (i ? 'Guardar y siguiente' : 'Crear y siguiente') + '</button><p class="error-txt" id="iErr" role="alert" hidden></p></div>' +
      '<div class="tarjeta fina fac-prov"><b>' + esc(p.nombre) + '</b><div class="sub">' + [telProv(p.telefono), 'Factura del ' + esc(fechaCorta(F.fecha))].filter(Boolean).join(' · ') + '</div></div>';
    html += '<div class="tarjeta">' + campo('iNom', 'Nombre', b.nombre, 'Merluza empanada congelada') + '<div id="iParec" class="sub peq"></div>' + (i ? '' :
      '<label class="campo"><span>Unidad de las recetas</span></label><div class="chips" style="margin-bottom:12px">' + UNIDADES.map(function (u) { return '<button type="button" class="chip' + (b.unidad === u ? ' activo' : '') + '" onclick="A.unidadIng(\'' + u + '\')">' + u + '</button>'; }).join('') + '</div>');
    if (i && !suyos.length) html += '<p class="sub peq">' + (s.f0 ? 'Aún no tiene proveedor: al guardar será ' + esc(p.nombre) + '.' : 'Aún no se le compra a este proveedor: al guardar se añade. El habitual sigue siendo ' + esc(nombreProv(i.proveedor) || 'el mismo') + '.') + '</p>';
    if (suyos.length > 1 || (suyos.length && !s.f0)) html += '<label class="campo"><span>Qué presentación viene en la factura</span><select class="entrada" id="facFmt">' + suyos.map(function (f) { return '<option value="' + esc(f.id) + '"' + (s.f0 && s.f0.id === f.id ? ' selected' : '') + '>' + esc([f.presentacion || 'sin presentación', f.marca, f.precio ? euros(f.precio) : ''].filter(Boolean).join(' · ')) + '</option>'; }).join('') + '<option value=""' + (s.f0 ? '' : ' selected') + '>Otra distinta (se guarda aparte)</option></select></label>';
    html += '<div class="dos">' + campo('facPres', 'Presentación', x.pres, 'caja de 5 kg') + campo('facCant', 'Cuánto trae (' + esc(b.unidad) + ')', x.cant, b.unidad === 'ud.' ? '24' : '5000', dec) + '</div>' +
      '<div class="dos">' + campo('facPrecio', 'Precio sin IVA (€)', x.precio, '0,00', dec) + campo('facMarca', 'Marca', x.marca, '(opcional)') + '</div><div id="facInfo" class="fac-info"></div>' +
      (suyos.length === 1 && s.f0 ? '<button type="button" class="enlace" id="facOtra">+ Es otra presentación (guardar las dos)</button>' : '') + '</div>';
    html += '<details class="tarjeta fina pleg" id="facDet"' + (s.detAb ? ' open' : '') + '><summary><span class="izq"><b>Detalles</b><br><span class="sub">' + (i ? esc([i.categoria, i.familia, i.alergenos.length ? 'contiene ' + nombresAl(i.alergenos) : ''].filter(Boolean).join(' · ')) : 'Categoría, familia y alérgenos') + '</span></span></summary><div style="padding-top:8px">' +
      '<label class="campo"><span>Categoría</span><select class="entrada" id="iCat">' + categoriasConUsadas([{ categoria: b.categoria }]).map(function (c) { return '<option' + (b.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
      campo('iFam', 'Familia', b.familia, '(opcional)') + campo('facRef', 'Referencia del proveedor', x.ref, '(opcional)') + '<label class="check"><input type="checkbox" id="iCong"' + (b.congelado ? ' checked' : '') + '> Congelado</label><div id="alZona">' + s.zona() + '</div>' +
      (i ? '<button type="button" class="enlace" onclick="A.ir(\'/ingrediente/' + jsq(i.id) + '\')">Abrir la ficha completa ›</button>' : '') + '</div></details>';
    if (otros.length) html += '<div class="tarjeta fina"><b>Otros proveedores</b>' + otros.map(function (f) { var pb = precioBase(f, b.unidad); return '<div class="precio-f"><span class="izq">' + esc(nombreProv(f.proveedor) || '—') + ' <span class="sub peq">' + esc([f.presentacion, f.precio ? euros(f.precio) : 'sin precio'].filter(Boolean).join(' · ')) + '</span>' + (f.habitual ? ' <span class="etiqueta ok">habitual</span>' : '') + '</span><b>' + (pb != null ? euros(pb) + '/' + uBase(b.unidad) : '') + '</b></div>'; }).join('') + '</div>';
    pintar(html);
    function info() {
      var n = { precio: numFac(x.precio), cantPres: numFac(x.cant, true) }, pb = precioBase(n, b.unidad), f = s.f0, pa = f ? precioBase(f, b.unidad) : null, h = '';
      if (pb != null) h += '<b>' + euros(pb) + '/' + uBase(b.unidad) + '</b>';
      if (f && f.precio > 0) h += (h ? ' · ' : '') + 'último: ' + euros(f.precio) + (f.precioFecha ? ' (' + esc(fechaCorta(f.precioFecha)) + ')' : '');
      if (pb != null && pa && (pb > pa * 1.5 || pb < pa / 1.5)) h += '<div class="fac-ojo">⚠︎ Cambia mucho por ' + uBase(b.unidad) + ' (antes ' + euros(pa) + '): comprueba el precio y cuánto trae.</div>';
      if (marcaNueva(s)) h += '<div class="fac-ojo">⚠︎ Marca distinta: mira los alérgenos en la etiqueta. Quedará sin confirmar.</div>';
      if (facViejo(s)) h += '<div class="fac-ojo">⚠︎ El último precio es posterior a esta factura: no se cambiarán el precio ni la presentación.<label class="check"><input type="checkbox" id="facForzar"' + (s.forzar ? ' checked' : '') + '> Usar los de esta factura</label></div>';
      $('#facInfo').innerHTML = h; $('#facInfo').hidden = !h;
      if ($('#facForzar')) $('#facForzar').onchange = function () { s.forzar = this.checked; };
    }
    function parecidos() {
      var d = $('#iParec'), l; if (!d) return;
      if (i) {   // 0.17.1: nombre nuevo de uno que ya existe
        var cambia = b.nombre.trim() && b.nombre.trim() !== i.nombre, u = usosIngrediente(i.id);
        d.innerHTML = cambia ? '<div class="fac-ojo" style="margin:0 0 12px">Antes: «' + esc(i.nombre) + '». ' + (u ? 'Se usa en ' + plural(u, 'plato', 'platos') + ': el nombre cambiará también ahí. ' : '') + 'Si es otro producto, mejor crea uno nuevo.</div>' : '';
        return;
      }
      l = ingParecidos(b.nombre, '');
      d.innerHTML = l.length ? '<div class="fac-ojo" style="margin:0 0 12px">⚠︎ Parecidos: ' + l.map(function (y) { return '<a href="#/factura/' + esc(p.id) + '/' + esc(y.id) + '">' + esc(y.nombre) + '</a>'; }).join(' · ') + '. Si es el mismo producto, tócalo en vez de crear otro.</div>' : '';
    }
    info(); parecidos();
    $('#facPres').oninput = function () { x.pres = this.value; };
    $('#facCant').oninput = function () { x.cant = this.value; info(); };
    $('#facPrecio').oninput = function () { x.precio = this.value; info(); };
    $('#facMarca').oninput = function () { x.marca = b.marca = this.value; info(); };
    $('#facRef').oninput = function () { x.ref = this.value; };
    $('#iCat').onchange = function () { b.categoria = this.value; };
    $('#iFam').oninput = function () { b.familia = this.value; }; desplegable('iFam', familiasIng);
    $('#iCong').onchange = function () { b.congelado = this.checked; alSolo(s); };
    $('#facDet').ontoggle = function () { s.detAb = this.open; };
    if ($('#facFmt')) $('#facFmt').onchange = function () { var v = this.value; ponFormatoFac(s, suyos.filter(function (f) { return f.id === v; })[0]); repintaIng(s); };
    if ($('#facOtra')) $('#facOtra').onclick = function () { ponFormatoFac(s, null); repintaIng(s); $('#facPres').focus(); };
    $('#iNom').oninput = function () { b.nombre = this.value; parecidos(); };
    if (!i) {
      $('#iNom').onchange = $('#facMarca').onchange = function () { trasToque(function () { alSolo(s); }); };
      cargarCatal().catch(function () {}); if (b.nombre) alSolo(s);
    }
  }
  /** Marca que este ingrediente no tenía en ningún formato, cuando ya había alguna. */
  function marcaNueva(s) {
    var i = s.id === 'nuevo' ? null : Datos.uno('ingredientes', s.id), m = norm(s.x.marca); if (!i || !m || noAlimento(i)) return false;
    var ya = formatosDe(i).map(function (f) { return norm(f.marca); }).filter(Boolean);
    return ya.length > 0 && ya.indexOf(m) < 0;
  }
  function guardarFactura() {
    var s = A._ing; if (!s || !s.fac || !puedoProveedores()) return;
    var F = estado.fact, x = s.x, b = s.b, mal = function (t, id) { var e = $('#iErr'); e.textContent = t; e.hidden = false; if (id && $(id)) $(id).focus(); };
    var precio = numFac(x.precio), cant = numFac(x.cant, true), i = s.id === 'nuevo' ? null : Datos.uno('ingredientes', s.id), pid = s.fac;
    if (s.id !== 'nuevo' && !i) { mal('Ese ingrediente ya no existe.'); return; }
    if (!b.nombre.trim()) { mal('Escribe el nombre.', '#iNom'); return; }
    if (isNaN(cant)) { mal('Revisa cuánto trae: solo números.', '#facCant'); return; }
    if (isNaN(precio)) { mal('Revisa el precio: solo números.', '#facPrecio'); return; }
    if (x.pres.trim() && !(cant > 0)) { mal('Pon cuánto trae la presentación.', '#facCant'); return; }
    if (!(precio > 0) && (i || x.precio.trim())) { mal('Escribe el precio.', '#facPrecio'); return; }
    precio = Math.round(precio * 100) / 100;
    if (x.precio.trim() && !(precio > 0)) { mal('El precio es menor de un céntimo: pon el de la presentación entera.', '#facPrecio'); return; }
    var lf = i ? formatosDe(i) : [], f = s.f0 ? lf.filter(function (y) { return y.id === s.f0.id; })[0] : null, antes = f ? f.precio : 0;
    var nomAnt = i ? i.nombre : '', viejo = facViejo(s) && !s.forzar, marcaMal = marcaNueva(s) && !viejo;
    if (!f) { f = { id: idFormatoNuevo(lf), precio: 0, precioFecha: '', activo: true, habitual: !lf.length }; lf.push(f); }
    f.proveedor = pid; f.ref = x.ref.trim(); f.activo = true;
    if (!viejo) {
      f.presentacion = x.pres.trim(); f.cantPres = cant; f.marca = x.marca.trim();
      f.precioFecha = precio > 0 ? F.fecha : ''; f.precio = precio;
    }
    var h = lf.filter(function (y) { return y.habitual; })[0] || lf[0];
    if (i) {   // lo que no se ha tocado, como esté ahora mismo en los datos
      if (JSON.stringify([ordenAl(s.sel), ordenAl(s.tr)]) === s.al0) { s.sel = i.alergenos.slice(); s.tr = (i.trazas || []).slice(); }
      if (b.nombre === s.nom0) b.nombre = i.nombre;
      b.unidad = i.unidad; b.seccion = i.seccion; b.hojaNec = i.hojaNec;
    }
    b.proveedor = h.proveedor; b.presentacion = h.presentacion; b.cantPres = h.cantPres; b.precio = h.precio; b.marca = h.marca;
    s.fm = lf; s.precioFecha = h.precioFecha || '';
    s.listo = function (id) {
      var g = Datos.uno('ingredientes', id);
      if (marcaMal && g) { g.revisar = true; g.revEtiqueta = ''; Datos.poner('ingredientes', g); }
      F.hechos[pid + '|' + F.fecha + '|' + id] = { antes: antes, precio: f.precio }; F.q = ''; F.nombre = '';
      toast('«' + b.nombre.trim() + '» ' + (i ? (nomAnt !== b.nombre.trim() ? '(antes «' + nomAnt + '») ' : '') + 'guardado' : 'creado') + (viejo ? ', sin cambiar el precio' : precio > 0 ? ': ' + euros(precio) + (antes && antes !== precio ? ' (antes ' + euros(antes) + ')' : '') : '') + (marcaMal ? '. Mira la etiqueta' : '') + '.');
      volver('/factura/' + pid);
    };
    guardarIng();
  }

  // ===== 0.8.6 · Familias de platos =====
  function usoFamilia(id) { return Datos.lista('platos').filter(function (p) { return p.familia === id; }).length; }
  function vFamilias() {
    titulo('Familias', '/mas');
    if (!puedoProveedores()) { pintar('<div class="vacio">Las familias las cambian administración o la supervisora.</div>'); return; }
    var lista = familias();
    pintar('<div class="btns-arriba"><button class="btn" onclick="A.famNueva()">+ Añadir familia</button></div>' +
      '<p class="sub">Agrupan los platos y sirven para ver el equilibrio de los menús. Solo se puede quitar una familia sin platos.</p>' +
      '<div class="tarjeta fina">' + lista.map(function (f, n) {
        var u = usoFamilia(f.id);
        return '<div class="fila fila-fam"><span class="izq"><b>' + esc(f.nombre) + '</b> <span class="sub peq">' + plural(u, 'plato', 'platos') + (f.postre ? ' · postre' : '') + '</span></span>' +
          '<span class="der cat-acc"><button class="btn mini borde" ' + (n ? '' : 'disabled ') + 'onclick="A.famMover(\'' + jsq(f.id) + '\',-1)" aria-label="Subir">↑</button>' +
          '<button class="btn mini borde" ' + (n < lista.length - 1 ? '' : 'disabled ') + 'onclick="A.famMover(\'' + jsq(f.id) + '\',1)" aria-label="Bajar">↓</button>' +
          '<button class="btn mini borde" onclick="A.famRenombrar(\'' + jsq(f.id) + '\')">Renombrar</button>' +
          (u || lista.length < 2 ? '' : '<button class="btn mini borde" onclick="A.famQuitar(\'' + jsq(f.id) + '\')">Quitar</button>') + '</span></div>';
      }).join('') + '</div>');
  }
  function guardarFamilias(l) {
    if (!puedoProveedores()) { toast('Las familias las cambian administración o la supervisora.'); return false; }
    Datos.ponerAjuste('meta.platos.familias', l); return true;
  }
  function famRepetida(v, salvo) { return familias().some(function (f) { return f.id !== salvo && norm(f.nombre) === norm(v); }); }
  var accionesFamilias = {
    famNueva: function (enPlato) {
      modal('Nueva familia', '<label class="campo"><span>Nombre</span><input class="entrada" id="famN" maxlength="40"></label>' +
        '<label class="check"><input type="checkbox" id="famPos"> Es de postres</label><p class="error-txt" id="famErr" hidden></p>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="famOk">Añadir</button></div>');
      $('#famOk').onclick = function () {
        var v = cap($('#famN').value.trim()), x = $('#famErr');
        if (!v || famRepetida(v)) { x.textContent = v ? 'Ya existe esa familia.' : 'Escribe el nombre.'; x.hidden = false; return; }
        var f = { id: 'f' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), nombre: v }; if ($('#famPos').checked) f.postre = true;
        if (!guardarFamilias(clonar(familias()).concat([f]))) return;
        if (enPlato === true && borradorPlato) borradorPlato.familia = f.id;
        cerrar(); renderQuieto(); toast('Familia añadida');
      };
    },
    famRenombrar: function (id) {
      var l = clonar(familias()), f = l.filter(function (x) { return x.id === id; })[0]; if (!f) return;
      pedirTexto('Renombrar familia', 'Nombre', f.nombre, function (v) {
        v = v.slice(0, 40);
        if (famRepetida(v, id)) { toast('Ya existe esa familia.'); return; }
        f.nombre = v; if (guardarFamilias(l)) renderQuieto();
      });
    },
    famMover: function (id, d) {
      var l = clonar(familias()), n = l.map(function (x) { return x.id; }).indexOf(id); if (n < 0 || n + d < 0 || n + d >= l.length) return;
      var f = l.splice(n, 1)[0]; l.splice(n + d, 0, f); if (guardarFamilias(l)) renderQuieto();
    },
    famQuitar: function (id) {
      if (usoFamilia(id)) { toast('Tiene platos: cámbialos antes de familia.'); return; }
      confirmar('Se quita la familia «' + familiaN(id) + '». No tiene platos.', 'Quitar', function () {
        if (guardarFamilias(clonar(familias()).filter(function (x) { return x.id !== id; }))) renderQuieto();
      });
    }
  };

  function vCategorias() {
    titulo('Categorías', '/mas');
    if (!esAdmin()) { pintar('<div class="vacio">Solo administración cambia las categorías.</div>'); return; }
    var lista = categorias(), ings = Datos.lista('ingredientes');
    var uso = function (c) { return ings.filter(function (i) { return (i.categoria || 'Otros') === c; }).length; };
    var html = '<div class="btns-arriba"><button class="btn" onclick="A.catNueva()">+ Añadir categoría</button></div><p class="sub">Ordenan los ingredientes y agrupan la compra mientras un ingrediente no tenga proveedor. Son también las de «Qué nos sirve» de los proveedores.</p>';
    html += '<div class="tarjeta fina">' + lista.map(function (c, n) {
      return '<div class="fila"><span class="izq"><b>' + esc(c) + '</b> <span class="sub peq">' + plural(uso(c), 'ingrediente', 'ingredientes') + '</span></span>' +
        '<span class="der cat-acc"><button class="btn mini borde" ' + (n ? '' : 'disabled ') + 'onclick="A.catMover(' + n + ',-1)" aria-label="Subir">↑</button>' +
        '<button class="btn mini borde" ' + (n < lista.length - 1 ? '' : 'disabled ') + 'onclick="A.catMover(' + n + ',1)" aria-label="Bajar">↓</button>' +
        '<button class="btn mini borde" onclick="A.catRenombrar(' + n + ')">Renombrar</button>' +
        (uso(c) ? '' : '<button class="btn mini borde" onclick="A.catQuitar(' + n + ')">Quitar</button>') + '</span></div>';
    }).join('') + '</div>';
    var pend = ings.filter(function (i) { return (i.seccion || '').trim() || lista.indexOf(i.categoria || 'Otros') < 0; });
    html += '<h3>Unificar con las secciones antiguas</h3>';
    if (!pend.length) html += '<div class="vacio">Todos los ingredientes tienen ya una categoría de la lista.</div>';
    else {
      html += '<p class="sub">Antes, cada ingrediente tenía categoría y además «proveedor o sección» en texto libre. Revisa la categoría propuesta para cada uno y pulsa «Aplicar». Las secciones antiguas se borran (el proveedor se elegirá de la lista de proveedores).</p>' +
        '<div class="tarjeta fina">' + pend.sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (i) {
          var prop = categoriaPropuesta(i);
          return '<div class="fila"><span class="izq"><b>' + esc(i.nombre) + '</b><br><span class="sub peq">Ahora: ' + esc(i.categoria || '—') + (i.seccion ? ' · sección «' + esc(i.seccion) + '»' : '') + '</span></span>' +
            '<select class="entrada cat-sel" data-id="' + esc(i.id) + '">' + lista.map(function (c) { return '<option' + (c === prop ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></div>';
        }).join('') + '</div><div class="fila-btns"><button class="btn" onclick="A.catAplicar()">Aplicar a ' + plural(pend.length, 'ingrediente', 'ingredientes') + '</button></div>';
    }
    pintar(html);
  }
  function repintaIng(s) { var y = window.scrollY; s.repintar(); window.scrollTo(0, y); }
  var accionesCategorias = {
    catMover: function (n, d) { var l = categorias(), x = l[n]; l.splice(n, 1); l.splice(n + d, 0, x); Datos.ponerAjuste('ingredientes.categorias', l); render(); },
    catNueva: function () {
      modal('Nueva categoría', '<label class="campo"><span>Nombre</span><input class="entrada" id="catN" maxlength="40"></label><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="catOk">Añadir</button></div>');
      $('#catOk').onclick = function () {
        var v = $('#catN').value.trim(), l = categorias();
        if (!v) return;
        if (l.some(function (c) { return norm(c) === norm(v); })) { toast('Ya existe.'); return; }
        var o = l.indexOf('Otros'); if (o >= 0) l.splice(o, 0, v); else l.push(v);
        Datos.ponerAjuste('ingredientes.categorias', l); cerrar(); render();
      };
    },
    /** 0.9.9: desde la ficha del ingrediente. La categoría queda en la lista de todos; la familia, al guardar el ingrediente. */
    ingCatNueva: function () {
      var s = A._ing; if (!s || !esAdmin()) return;
      pedirTexto('Nueva categoría', 'Nombre (queda en la lista para todos los ingredientes)', '', function (v) {
        v = cap(v.trim().slice(0, 40)); var l = categorias(), ya = l.filter(function (c) { return norm(c) === norm(v); })[0];
        if (!ya) { var o = l.indexOf('Otros'); if (o >= 0) l.splice(o, 0, v); else l.push(v); Datos.ponerAjuste('ingredientes.categorias', l); }
        s.b.categoria = ya || v; repintaIng(s); toast(ya ? 'Ya existía: «' + ya + '» elegida. Guarda el ingrediente.' : 'Categoría «' + v + '» añadida. Guarda el ingrediente.');
      });
    },
    ingFamNueva: function () {
      var s = A._ing; if (!s) return;
      pedirTexto('Nueva familia', 'Nombre (por ejemplo, Croquetas)', '', function (v) {
        v = cap(v.trim().slice(0, 40)); var ya = familiasIng().filter(function (f) { return norm(f) === norm(v); })[0];
        s.b.familia = ya || v; repintaIng(s); toast((ya ? 'Ya existía: «' + ya + '» elegida.' : 'Familia «' + v + '» puesta.') + ' Guarda el ingrediente.');
      });
    },
    catRenombrar: function (n) {
      var l = categorias(), viejo = l[n];
      modal('Renombrar categoría', '<label class="campo"><span>Nombre</span><input class="entrada" id="catN" maxlength="40" value="' + esc(viejo) + '"></label><p class="sub peq">Los ingredientes de «' + esc(viejo) + '» pasan al nombre nuevo.</p><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="catOk">Guardar</button></div>');
      $('#catOk').onclick = function () {
        var v = $('#catN').value.trim();
        if (!v || v === viejo) { cerrar(); return; }
        if (l.some(function (c, k) { return k !== n && norm(c) === norm(v); })) { toast('Ya existe.'); return; }
        l[n] = v; Datos.ponerAjuste('ingredientes.categorias', l);
        Datos.lista('ingredientes').forEach(function (i) { if ((i.categoria || 'Otros') === viejo) { i.categoria = v; Datos.poner('ingredientes', i); } });
        cerrar(); toast('Renombrada.'); render();
      };
    },
    catQuitar: function (n) { var l = categorias(); l.splice(n, 1); Datos.ponerAjuste('ingredientes.categorias', l); render(); },
    catAplicar: function () {
      var cambios = $$('.cat-sel').map(function (sel) { return { id: sel.dataset.id, cat: sel.value }; });
      confirmar('Se cambia la categoría de ' + plural(cambios.length, 'ingrediente', 'ingredientes') + ' y se borran sus secciones antiguas. Queda en el historial de la hoja.', 'Aplicar', function () {
        cambios.forEach(function (x) {
          var i = Datos.uno('ingredientes', x.id); if (!i) return;
          if (i.seccion === 'Congelados') i.congelado = true;
          i.categoria = x.cat; i.seccion = ''; Datos.poner('ingredientes', i);
        });
        toast('Hecho: ' + plural(cambios.length, 'ingrediente actualizado', 'ingredientes actualizados') + '.'); render();
      });
    }
  };

  /** 0.6.5: lista de formatos de compra en la ficha del ingrediente, con el precio comparable (€/kg, €/l o €/ud.). */
  function fmVisto(f, b) { return f.habitual ? Object.assign({}, f, { proveedor: b.proveedor || '', presentacion: b.presentacion || '', cantPres: b.cantPres || 0, precio: b.precio || 0, marca: b.marca || '', precioFecha: b.precioFecha || f.precioFecha }) : f; }
  function htmlFormatos(fm, b, edita) {
    var vis = fm.map(function (f) { return fmVisto(f, b); });
    var conP = vis.filter(function (f) { return f.activo !== false && precioBase(f, b.unidad) != null; });
    var min = conP.length > 1 ? Math.min.apply(null, conP.map(function (f) { return precioBase(f, b.unidad); })) : null;
    var act = vis.filter(function (f) { return f.activo !== false; }).length;
    var h = '<details class="tarjeta fina pleg"' + (A._ing && A._ing.fmAb ? ' open' : '') + ' ontoggle="A.fmPleg(this.open)"><summary><span class="izq"><b>Formatos de compra</b><br><span class="sub">' + (act ? plural(act, 'formato', 'formatos') + ' · otros proveedores y presentaciones' : 'Otros proveedores y presentaciones') + '</span></span></summary><p class="sub peq" style="margin:6px 2px">El mismo producto de distintos proveedores o presentaciones. La compra pide al <b>habitual</b>; en cada pedido se puede cambiar con «Pedir a…».</p><div>';
    h += vis.map(function (f) {
      var pb = precioBase(f, b.unidad);
      return '<div class="fila formato' + (f.activo === false ? ' inactivo' : '') + '"><span class="izq"><b>' + esc(nombreProv(f.proveedor) || 'Sin proveedor') + '</b>' +
        (f.habitual ? ' <span class="etiqueta ok">habitual</span>' : '') + (f.activo === false ? ' <span class="etiqueta">inactivo</span>' : '') +
        (min != null && pb != null && Math.abs(pb - min) < 1e-9 ? ' <span class="etiqueta modalidad">más barato</span>' : '') +
        '<br><span class="sub">' + esc([f.presentacion || 'sin presentación', f.cantPres ? cantidad(f.cantPres, b.unidad) : '', f.marca].filter(Boolean).join(' · ')) +
        (f.precio ? ' · ' + euros(f.precio) + (pb != null ? ' (' + euros(pb) + '/' + uBase(b.unidad) + ')' : '') + (f.precioFecha ? ' · ' + esc(fechaCorta(f.precioFecha)) : '') : ' · sin precio') + '</span></span>' +
        (edita ? '<span class="der acciones-mini">' + (f.habitual ? '' : '<button class="btn mini borde" onclick="A.fmHabitual(\'' + jsq(f.id) + '\')">Habitual</button>') +
          (f.habitual ? '' : '<button class="btn mini borde" onclick="A.fmEditar(\'' + jsq(f.id) + '\')">Editar</button>') + '</span>' : '') + '</div>';
    }).join('');
    if (edita) h += '<button class="enlace" onclick="A.fmEditar(\'\')">+ Añadir formato (otro proveedor o presentación)</button>';
    return h + '</div></details>';
  }
  function vIngredienteForm(id) {
    var i = id === 'nuevo' ? null : Datos.uno('ingredientes', id);
    if (id !== 'nuevo' && !i) { ir('/ingredientes'); return; }
    titulo(i ? i.nombre : 'Nuevo ingrediente', '/ingredientes'); document.body.classList.add('dedo');
    var campos = ['nombre', 'unidad', 'categoria', 'familia', 'presentacion', 'cantPres', 'precio', 'precioFecha', 'congelado', 'seccion', 'marca', 'revEtiqueta', 'hojaNec', 'proveedor'];
    var b, sel;
    if (A._ing && A._ing.id === id && !A._ing.fac) { b = A._ing.b; sel = A._ing.sel; }
    else {
      b = {}; campos.forEach(function (k) { b[k] = i ? i[k] : ''; });
      if (!i) { b.unidad = 'g'; b.categoria = categorias().indexOf('Despensa') >= 0 ? 'Despensa' : categorias()[0]; b.cantPres = 0; b.congelado = false; }
      sel = i ? i.alergenos.slice() : [];
    }
    var prevIng = A._ing && A._ing.id === id && !A._ing.fac ? A._ing : null;
    A._ing = { id: id, b: b, sel: sel, repintar: function () { vIngredienteForm(id); },
      tr: prevIng && prevIng.tr ? prevIng.tr : (i && i.trazas ? i.trazas.slice() : []),
      fuente: prevIng ? prevIng.fuente : '', off: prevIng ? prevIng.off : '', prop: prevIng ? prevIng.prop : null,
      solo: prevIng ? prevIng.solo : null, tocado: prevIng ? prevIng.tocado : null, manual: prevIng ? prevIng.manual : false,   // 0.9.9
      fmAb: !!(prevIng && prevIng.fmAb), prAb: prevIng ? prevIng.prAb : !i,   // 0.16.0: lo desplegado se recuerda mientras se edita
      fm: prevIng && prevIng.fm ? prevIng.fm : formatosDe(i || {}).map(function (f) { return f; }) };   // 0.6.5: formatos de compra (copia de trabajo)
    var fm = A._ing.fm, fh = fm.filter(function (f) { return f.habitual; })[0] || fm[0], editaF = puedoProveedores();
    var usos = i ? usosIngrediente(i.id) : 0;
    var html = guardarFijo('A.guardarIng()', 'iErr');
    // 0.9.7: aviso solo si está en algún plato; si no, una línea gris
    if (i && porComprobar(i)) {
      var uso = alProximos().filter(function (x) { return x.i.id === i.id; })[0] || { usos: [], platos: [] }, u0 = uso.usos[0];
      html += '<div class="avisos">⚠︎ <b>Mira la etiqueta:</b> ' + (u0 ? 'se sirve el ' + esc(fechaCorta(u0.s.fecha)) + ' (' + turnoN(u0.s.turno).toLowerCase() + ', ' + esc(u0.p.nombre) + ').' : 'está en ' + esc(uso.platos.join(', ')) + '.') +
        (puedoConfirmarAl() ? ' Cuando la hayas comprobado:<br><button class="btn mini ok" style="margin-top:6px;width:auto" onclick="A.etiquetaRevisada(\'' + jsq(i.id) + '\')">Etiqueta revisada</button>' : ' La confirma la supervisora o administración.') + '</div>';
    } else if (i && i.revisar && !noAlimento(i)) html += '<p class="sub peq">Alérgenos sin verificar. Mira la etiqueta cuando lo uses.' + (puedoConfirmarAl() ? ' <button class="enlace" style="padding:2px 0" onclick="A.etiquetaRevisada(\'' + jsq(i.id) + '\')">Etiqueta revisada</button>' : '') + '</p>';
    else if (i && i.revEtiqueta) html += '<p class="sub peq al-ok">✓ Alérgenos confirmados: etiqueta revisada el ' + esc(i.revEtiqueta) + '.</p>';
    else if (i && esNatural(i)) html += '<p class="sub peq al-ok">✓ Producto natural: alérgenos directos por el nombre.</p>';
    html += '<div class="tarjeta"><label class="campo"><span>Nombre</span><input class="entrada" id="iNom" value="' + esc(b.nombre) + '" placeholder="Merluza empanada congelada"></label>' +
      '<label class="campo"><span>Unidad de las recetas</span></label><div class="chips" style="margin-bottom:12px">' + UNIDADES.map(function (u) {
        return '<button class="chip' + (b.unidad === u ? ' activo' : '') + '" onclick="A.unidadIng(\'' + u + '\')">' + u + '</button>';
      }).join('') + '</div>' +
      '<label class="campo"><span>Categoría</span><select class="entrada" id="iCat">' + categoriasConUsadas([{ categoria: b.categoria }]).map(function (c) { return '<option' + (b.categoria === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select></label>' +
      (esAdmin() ? '<button type="button" class="enlace nueva-op" onclick="A.ingCatNueva()">+ Nueva categoría</button>' : '') +
      '<label class="campo"><span>Familia <span class="sub peq">(agrupa en la lista: Merluza, Tomate…)</span></span><input class="entrada" id="iFam" value="' + esc(b.familia || '') + '" placeholder="(opcional)"></label>' +
      '<button type="button" class="enlace nueva-op" onclick="A.ingFamNueva()">+ Nueva familia</button>' +
      '<div id="iParec" class="sub peq"></div></div>';
    html += '<h3>Compra · formato habitual</h3><div class="tarjeta">' +
      '<div class="dos"><label class="campo"><span>Presentación</span><input class="entrada" id="iPres" value="' + esc(b.presentacion) + '" placeholder="lata de 3 kg"></label>' +
      '<label class="campo"><span>Cantidad por presentación (' + esc(b.unidad) + ')</span><input class="entrada" type="number" min="0" step="any" inputmode="decimal" id="iCantPres" value="' + (b.cantPres || '') + '" placeholder="3000"></label></div>' +
      '<div class="dos"><label class="campo"><span>Marca habitual</span><input class="entrada" id="iMarca" value="' + esc(b.marca) + '" placeholder="(opcional)"></label>' +
      '<label class="campo"><span>Proveedor</span><select class="entrada" id="iProv"><option value="">(sin proveedor)</option>' + proveedoresLista().filter(function (p) { return p.activo !== false || p.id === b.proveedor; }).map(function (p) { return '<option value="' + esc(p.id) + '"' + (b.proveedor === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>'; }).join('') + '</select>' +
        (!b.proveedor && i && i.proveedorTxt ? '<span class="sub peq">Del Excel: «' + esc(i.proveedorTxt) + '»</span>' : '') + '</label></div>' +
      (i && i.notas ? '<p class="sub peq">Notas: ' + esc(i.notas) + '</p>' : '') +
      '<div class="dos"><label class="campo"><span>Precio por presentación (€)</span><input class="entrada" type="number" min="0" step="0.01" inputmode="decimal" id="iPrecio" value="' + (b.precio || '') + '" placeholder="(opcional)"></label>' +
      '<div class="campo"><span>&nbsp;</span><p class="sub peq" style="margin:10px 0 0">' + (b.precioFecha ? 'Precio del ' + esc(fechaCorta(b.precioFecha)) + '.' : 'Se actualiza también al recibir un pedido.') + '</p></div></div>' +
      '<label class="check"><input type="checkbox" id="iCong" ' + (b.congelado ? 'checked' : '') + '> Congelado</label>' +
      '<label class="campo"><span>En la hoja de necesidades</span><select class="entrada" id="iHojaNec"><option value="">(no sale)</option>' + HOJA_NEC.map(function (h) { return '<option value="' + h.id + '"' + (b.hojaNec === h.id ? ' selected' : '') + '>' + h.n + '</option>'; }).join('') + '</select></label>' +
      '</div>' + htmlFormatos(fm, b, editaF);
    var sIng = A._ing;
    sIng.zona = function () {
      return '<h3>Toca los alérgenos que contiene</h3>' + htmlProponerAl(sIng, i) + selectorAl(sIng.sel, 'A.togAlIng') +
        '<button class="enlace" onclick="A.nuevoPropio(\'ing\')">+ Otro que no está en la lista (miel, girasol, kiwi…)</button>' +
        (window.CONFIG.TRAZAS ? '<h3>Puede contener trazas de</h3><p class="sub peq" style="margin:0 2px 6px">Lo que la etiqueta dice como «puede contener». No sale en el cartel; sí en los avisos de alergias.</p>' + selectorAl(sIng.tr, 'A.togTrIng') : '');
    };
    html += '<div id="alZona">' + sIng.zona() + '</div>';
    if (usos) html += '<p class="sub peq">Se usa en ' + plural(usos, 'plato', 'platos') + '. Si cambias sus alérgenos, esos platos vuelven a revisión.</p>';
    if (i) html += '<div class="fila-btns">' + (i && !usos ? '<button class="btn peligro" onclick="A.borrarIng(\'' + jsq(i.id) + '\')">Eliminar</button>' : '') +
      (i && esAdmin() ? '<button class="btn borde" onclick="A.unirIng(\'' + jsq(i.id) + '\')">Unir con otro…</button>' : '') + '</div>';
    pintar(html);
    function parecidos() {
      var l = ingParecidos(b.nombre, i ? i.id : ''), d = $('#iParec'); if (!d) return;
      d.innerHTML = l.length ? '⚠︎ Parecidos: ' + l.map(function (x) { return '<a href="#/ingrediente/' + esc(x.id) + '">' + esc(x.nombre) + '</a>'; }).join(' · ') + (i ? '' : ' · si es el mismo producto de otro proveedor, añádelo como <b>formato</b> en ese ingrediente.') : '';
    }
    parecidos();
    $('#iNom').oninput = function () { b.nombre = this.value; parecidos(); };
    $('#iNom').onchange = $('#iMarca').onchange = function () { trasToque(function () { alSolo(sIng); }); };   // 0.9.9: producto nuevo, busca solo
    if (!i) { cargarCatal().catch(function () {}); if (sIng.b.nombre) alSolo(sIng); }
    $('#iFam').oninput = function () { b.familia = this.value; };
    desplegable('iFam', familiasIng);
    $('#iCat').onchange = function () { b.categoria = this.value; };
    $('#iPres').oninput = function () { b.presentacion = this.value; };
    $('#iCantPres').oninput = function () { b.cantPres = parseFloat(String(this.value).replace(',', '.')) || 0; };
    $('#iMarca').oninput = function () { b.marca = this.value; };
    $('#iPrecio').oninput = function () { b.precio = parseFloat(String(this.value).replace(',', '.')) || 0; };
    $('#iCong').onchange = function () { b.congelado = this.checked; alSolo(sIng); };
    $('#iHojaNec').onchange = function () { b.hojaNec = this.value; };
    $('#iProv').onchange = function () { b.proveedor = this.value; };
  }
  // ===== 0.5.14 · Importar ingredientes desde el Excel modelo =====
  function cargarXLSX(cb) {
    if (window.XLSX) { cb(); return; }
    var sc = document.createElement('script'); sc.src = 'xlsx.mini.min.js';
    sc.onload = cb; sc.onerror = function () { toast('No se ha podido cargar el lector de Excel. Comprueba la conexión.'); };
    document.head.appendChild(sc);
  }
  function importarIng() {
    if (!esAdmin()) return;
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xlsm,.xls';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      cargarXLSX(function () {
        var rd = new FileReader();
        rd.onload = function () {
          try { var wb = window.XLSX.read(new Uint8Array(rd.result), { type: 'array' }); if (esCatalogo(wb)) mostrarCatalogo(leerCatalogo(wb)); else mostrarImportIng(leerExcelIng(wb)); }   // 0.6.5: catálogo completo o modelo de alta rápida
          catch (err) { modal('Importar ingredientes', '<p>No se ha podido leer el archivo.</p><p class="sub peq">' + esc(err.message) + '</p>'); }
        };
        rd.readAsArrayBuffer(f);
      });
    };
    inp.click();
  }
  var COLS_ING = { 'nombre': 'nombre', 'unidad': 'unidad', 'unidad de las recetas': 'unidad', 'categoria': 'categoria', 'presentacion': 'presentacion', 'presentacion de compra': 'presentacion',
    'cantidad por presentacion': 'cantPres', 'precio': 'precio', 'precio por presentacion': 'precio', 'precio por presentacion (eur)': 'precio', 'precio por presentacion (€)': 'precio',
    'congelado': 'congelado', 'proveedor': 'proveedorTxt', 'marca': 'marca', 'marca habitual': 'marca', 'notas': 'notas', 'hoja de necesidades': 'hojaNec', 'en la hoja de necesidades': 'hojaNec' };
  function numExcel(v) { if (v === '' || v == null) return null; if (typeof v === 'number') return v; var n = parseFloat(String(v).replace(/[€\s]/g, '').replace(',', '.')); return isNaN(n) ? NaN : n; }
  function unidadExcel(v) {
    var k = norm(v).replace(/\.$/, '');
    if (!k) return '';
    if (['g', 'gr', 'gramo', 'gramos'].indexOf(k) >= 0) return 'g';
    if (['ml', 'mililitro', 'mililitros'].indexOf(k) >= 0) return 'ml';
    if (['ud', 'uds', 'unidad', 'unidades', 'u'].indexOf(k) >= 0) return 'ud.';
    return null;
  }
  function leerExcelIng(wb) {
    var nomH = wb.SheetNames.filter(function (n) { return norm(n) === 'ingredientes'; })[0] || wb.SheetNames[0];
    var filas = window.XLSX.utils.sheet_to_json(wb.Sheets[nomH], { header: 1, defval: '', raw: true });
    var hi = -1, mapa = {};
    for (var r = 0; r < Math.min(filas.length, 15); r++) { if (filas[r].some(function (c) { return norm(c) === 'nombre'; })) { hi = r; break; } }
    if (hi < 0) throw new Error('No encuentro la fila de títulos (con la columna «Nombre») en la hoja «' + nomH + '».');
    filas[hi].forEach(function (c, j) { var k = COLS_ING[norm(c).replace(/\s*\*$/, '')]; if (k && mapa[k] == null) mapa[k] = j; });
    var cats = categorias(), catsN = cats.map(norm), exist = {}, vistos = {};
    Datos.lista('ingredientes').forEach(function (i) { exist[norm(i.nombre)] = i; });
    var res = { nuevos: [], cambian: [], iguales: 0, errores: [], notas: [], hoja: nomH };
    for (var r2 = hi + 1; r2 < filas.length; r2++) {
      var f = filas[r2], v = function (k) { return mapa[k] == null ? '' : f[mapa[k]]; };
      var nombre = String(v('nombre') || '').replace(/\s+/g, ' ').trim(), nfila = r2 + 1;
      if (!nombre) continue;
      var err = [], d = {};
      if (vistos[norm(nombre)]) { res.errores.push({ fila: nfila, nombre: nombre, txt: 'repetido en el Excel (fila ' + vistos[norm(nombre)] + ')' }); continue; }
      vistos[norm(nombre)] = nfila;
      var u = unidadExcel(v('unidad')); if (u === null) err.push('unidad «' + v('unidad') + '» (usa g, ml o ud.)'); else if (u) d.unidad = u;
      var c = String(v('categoria') || '').trim();
      if (c) { var ic = catsN.indexOf(norm(c)); if (ic < 0 && norm(c) === norm('Huevos y lácteos')) ic = catsN.indexOf(norm(categoriaHL(nombre)));  // 0.5.19: categoría antigua, se reparte
        if (ic < 0) err.push('categoría «' + c + '» no está en la lista'); else d.categoria = cats[ic]; }
      var pres = String(v('presentacion') || '').trim(); if (pres) d.presentacion = pres;
      var cp = numExcel(v('cantPres')); if (cp !== null) { if (isNaN(cp) || cp < 0) err.push('cantidad por presentación'); else d.cantPres = cp; }
      var pr = numExcel(v('precio')); if (pr !== null) { if (isNaN(pr) || pr < 0) err.push('precio'); else d.precio = Math.round(pr * 100) / 100; }
      var cg = norm(v('congelado')); if (cg) { if (['si', 's', 'x'].indexOf(cg) >= 0) d.congelado = true; else if (['no', 'n'].indexOf(cg) >= 0) d.congelado = false; else err.push('congelado «' + v('congelado') + '» (Sí o No)'); }
      ['proveedorTxt', 'marca', 'notas'].forEach(function (k) { var t = String(v(k) || '').trim(); if (t) d[k] = t; });
      if (d.proveedorTxt) { var pid = provPorNombre(d.proveedorTxt); if (pid) { d.proveedor = pid; delete d.proveedorTxt; } }
      var hn = String(v('hojaNec') || '').trim();
      if (hn) { var hid = idHojaNec(hn); if (hid === null) err.push('hoja de necesidades «' + hn + '» (Desayunos, Cocina y comedor, Droguería y baños, Habitaciones y salas o No)'); else { d.hojaNec = hid; if (hid) d.ordenNec = r2; } }
      var ya = exist[norm(nombre)];
      var presF = d.presentacion != null ? d.presentacion : (ya ? ya.presentacion : ''), cantF = d.cantPres != null ? d.cantPres : (ya ? ya.cantPres : 0);
      if (!err.length && String(presF || '').trim() && !(Number(cantF) > 0)) err.push('falta la cantidad por presentación («' + presF + '»)');
      if (err.length) { res.errores.push({ fila: nfila, nombre: nombre, txt: err.join(' · ') }); continue; }
      var suma = sumaDeNota(d.notas, ya);
      if (suma && suma.raros.length) res.notas.push(nombre + ': no reconozco «' + suma.raros.join('», «') + '» en sus notas; míralo a mano');
      if (!ya) { d.nombre = nombre; if (suma) d._nota = suma; res.nuevos.push(d); continue; }
      var cambios = [], avisos = [];
      if (suma && suma.conf && (suma.masAl.length || suma.masTr.length)) res.notas.push(ya.nombre + ': ya está confirmado con la etiqueta y no se toca, pero la nota dice además: ' + txtSuma(suma));
      Object.keys(d).forEach(function (k) {
        if (k === 'unidad' && d.unidad !== ya.unidad && usosIngrediente(ya.id)) { avisos.push('la unidad sigue en ' + ya.unidad + ' (se usa en platos)'); delete d.unidad; return; }
        if (String(ya[k] == null ? '' : ya[k]) !== String(d[k])) cambios.push(k); else delete d[k];
      });
      if (cambios.length || (suma && suma.hay)) res.cambian.push({ ing: ya, d: d, campos: cambios, avisos: avisos, nota: suma }); else { res.iguales++; if (avisos.length) res.notas.push(ya.nombre + ': ' + avisos.join('; ')); }
    }
    return res;
  }
  var NOM_CAMPO_ING = { hojaNec: 'hoja de necesidades', ordenNec: 'orden en la hoja', unidad: 'unidad', categoria: 'categoría', presentacion: 'presentación', cantPres: 'cantidad', precio: 'precio', congelado: 'congelado', proveedorTxt: 'proveedor (texto)', proveedor: 'proveedor', marca: 'marca', notas: 'notas' };
  // ---------- 0.9.5 · Alérgenos escritos en «Notas» (p. ej. los sacados de la web de Makro) ----------
  var AL_ALIAS = { 'leche': 'lacteos', 'lactosa': 'lacteos', 'lacteo': 'lacteos', 'huevos': 'huevo', 'cacahuetes': 'cacahuete', 'frutos secos': 'frutos_cascara', 'trigo': 'gluten', 'crustaceo': 'crustaceos', 'molusco': 'moluscos', 'altramuz': 'altramuces', 'sulfito': 'sulfitos', 'dioxido de azufre y sulfitos': 'sulfitos' };
  /** Lee los alérgenos de una nota. null si la nota no habla de alérgenos. { al, tr, raros, sinDatos, fuente } */
  function alergenosDeNota(nota) {
    var t = norm(nota); if (!/alergeno/.test(t)) return null;
    var m = {}; todosAlergenos().forEach(function (a) { m[norm(AL.info(a).nombre)] = a; });
    var o = { al: [], tr: [], raros: [], sinDatos: false, fuente: '' }, x;
    var re = /(no contienen?|pueden? contener(?: trazas(?: de)?)?|trazas(?: de)?|todos contienen|contienen?|sin estar marcado como contenido|aparece|por el nombre|ademas)\s*:\s*([^.]*)/g;
    while ((x = re.exec(t))) {
      if (x[1].indexOf('no contiene') === 0) continue;
      var traza = /^puede|^trazas/.test(x[1]), suelto = x[1] === 'ademas';   // «Además: salmón, Pescado; …» mezcla sabores y alérgenos
      var pon = function (w) { var a = m[w] || AL_ALIAS[w]; if (!a) return false; var l = traza ? o.tr : o.al; if (l.indexOf(a) < 0) l.push(a); return true; };
      x[2].split(/[,;]/).forEach(function (w) {
        w = w.trim(); if (!w || pon(w)) return;
        var p = w.split(/ y | e /).map(function (z) { return z.trim(); }).filter(Boolean), no = p.filter(function (z) { return !pon(z); });
        if (no.length && !suelto) o.raros = o.raros.concat(no);
      });
    }
    o.tr = o.tr.filter(function (a) { return o.al.indexOf(a) < 0; });
    o.sinDatos = !o.al.length && !o.tr.length;
    var f = /\((\d{1,2}\/\d{1,2}\/\d{4})\)/.exec(nota), w = /web de ([^\s(.,]+)/i.exec(nota) || /([^\s(.,]+) no publica/i.exec(nota);
    o.fuente = (/seg[uú]n/i.test(nota) ? 'Según la web' : 'Indicios (ingredientes o nombre)') + (w ? ' de ' + w[1] : '') + (f ? ' · ' + f[1] : '');
    return o;
  }
  /** Lo que una nota añade a un ingrediente (nunca quita). ya = null si es nuevo. */
  function sumaDeNota(nota, ya) {
    var n = nota ? alergenosDeNota(nota) : null; if (!n) return null;
    var al = (ya && ya.alergenos) || [], tr = (ya && ya.trazas) || [];
    n.masAl = n.al.filter(function (a) { return al.indexOf(a) < 0; });
    n.masTr = window.CONFIG.TRAZAS ? n.tr.filter(function (a) { return al.indexOf(a) < 0 && tr.indexOf(a) < 0; }) : [];
    n.conf = !!ya && estadoAl(ya) === 'confirmado';
    n.hay = !n.conf && !!(n.masAl.length || n.masTr.length);
    return n;
  }
  // ---------- 0.9.6 · Fiabilidad de la fuente: etiqueta > web o proveedor > indicios > estimado > solo el nombre ----------
  var ESTIM = 'estimado sin etiqueta';
  function fuerzaFuente(t) { t = String(t || ''); return /^(según la web|datos del proveedor|open food facts)/i.test(t) ? 3 : /^indicios/i.test(t) ? 2 : /^estimado/i.test(t) ? 1 : 0; }
  /** Pone la fuente nueva solo si es igual o mejor; si hay algo estimado de por medio, se sigue diciendo. */
  function ponFuente(i, nueva) {
    var a = String(i.alFuente || ''), mejor = fuerzaFuente(nueva) >= fuerzaFuente(a), f = mejor ? nueva : a;
    if (/estimado sin etiqueta/i.test(a + ' ' + nueva) && !/estimado sin etiqueta/i.test(f)) f += ' + ' + ESTIM;
    i.alFuente = f;
  }
  /** Suma alérgenos y trazas a un ingrediente sin quitar nada; una traza puede subir a «contiene», nunca al revés. Devuelve { al, tr } añadidos. */
  function sumaAl(i, al, tr) {
    var a0 = i.alergenos || [], t0 = i.trazas || [];
    var ma = (al || []).filter(function (a) { return a0.indexOf(a) < 0; }), a1 = a0.concat(ma);
    var mt = window.CONFIG.TRAZAS ? (tr || []).filter(function (a) { return a1.indexOf(a) < 0 && t0.indexOf(a) < 0; }) : [];
    return { masAl: ma, masTr: mt, alergenos: ordenAl(a1), trazas: ordenAl(t0.concat(mt).filter(function (a) { return a1.indexOf(a) < 0; })) };
  }
  function aplicaNota(i, n) {
    if (!n || n.conf || n.sinDatos) return false;
    ponFuente(i, n.fuente); if (!n.hay) return false;
    i.alergenos = ordenAl((i.alergenos || []).concat(n.masAl));
    if (window.CONFIG.TRAZAS) i.trazas = ordenAl((i.trazas || []).concat(n.masTr).filter(function (a) { return i.alergenos.indexOf(a) < 0; }));
    i.revisar = true; i.revEtiqueta = ''; return n.masAl.length > 0;
  }
  function txtSuma(n) { return [n.masAl.length ? '+ ' + nombresAl(ordenAl(n.masAl)) : '', n.masTr.length ? 'trazas: ' + nombresAl(ordenAl(n.masTr)) : ''].filter(Boolean).join(' · '); }
  function mostrarImportIng(res) {
    var h = '<p class="sub peq">Hoja «' + esc(res.hoja) + '». Los alérgenos de los nuevos se proponen por el nombre y quedan con «Revisa la etiqueta» hasta confirmarlos.</p>';
    h += '<div class="imp-res"><span class="etiqueta ok">' + plural(res.nuevos.length, 'nuevo', 'nuevos') + '</span><span class="etiqueta pendiente">' + plural(res.cambian.length, 'se actualiza', 'se actualizan') + '</span>' +
      (res.iguales ? '<span class="etiqueta">' + plural(res.iguales, 'sin cambios', 'sin cambios') + '</span>' : '') +
      (res.errores.length ? '<span class="etiqueta peligro">' + plural(res.errores.length, 'fila con error', 'filas con error') + '</span>' : '') + '</div>';
    if (res.errores.length) h += '<h3>No se importan</h3><div class="imp-lista">' + res.errores.map(function (x) { return '<div><b>Fila ' + x.fila + ' · ' + esc(x.nombre) + ':</b> ' + esc(x.txt) + '</div>'; }).join('') + '</div>';
    var conAl = res.cambian.filter(function (x) { return x.nota && x.nota.hay; }), sinD = res.cambian.filter(function (x) { return x.nota && x.nota.sinDatos; }).length, hayN = res.cambian.some(function (x) { return x.nota; });
    if (hayN) h += '<div class="avisos"><b>Este archivo trae alérgenos escritos en «Notas».</b> Se añaden a lo que ya hay: nunca se quita ninguno. Quedan por confirmar hasta mirar la etiqueta.' + (sinD ? ' ' + plural(sinD, 'producto viene sin datos y no cambia', 'productos vienen sin datos y no cambian') + ': «sin datos» no es «sin alérgenos».' : '') + '</div>';
    if (conAl.length) h += '<h3>Alérgenos que se añaden · ' + conAl.length + '</h3><div class="imp-lista">' + conAl.map(function (x) { return '<div><b>' + esc(x.ing.nombre) + ':</b> ' + esc(txtSuma(x.nota)) + '</div>'; }).join('') + '</div>';
    if (res.nuevos.length) h += '<h3>Nuevos</h3><div class="imp-lista">' + res.nuevos.map(function (d) { var cw = d._nota ? null : catalSeguro(d.nombre, d.marca), al = cw ? ordenAl(cw.al.concat(alergenosPorNombre(d.nombre).filter(function (a) { return cw.al.indexOf(a) < 0; }))) : alergenosPorNombre(d.nombre); if (d._nota) al = ordenAl(al.concat(d._nota.al.filter(function (a) { return al.indexOf(a) < 0; }))); return '<div><b>' + esc(d.nombre) + '</b> · ' + esc((d.categoria || 'Despensa') + ' · ' + (d.unidad || 'g')) + (al.length ? ' · <span class="sub">propuestos: ' + esc(nombresAl(al)) + '</span>' : '') + (cw ? ' <span class="sub peq">(web de ' + esc(cw.web) + ')</span>' : '') + etqFam(d) + '</div>'; }).join('') + '</div>' + chkFam(res.nuevos);
    var otros = res.cambian.filter(function (x) { return x.campos.length; });
    if (otros.length) h += '<h3>' + (hayN ? 'Otros datos que se actualizan' : 'Se actualizan') + '</h3><div class="imp-lista">' + otros.map(function (x) { return '<div><b>' + esc(x.ing.nombre) + ':</b> ' + esc(x.campos.map(function (k) { return NOM_CAMPO_ING[k] || k; }).join(', ')) + (x.avisos.length ? ' <span class="sub">(' + esc(x.avisos.join('; ')) + ')</span>' : '') + '</div>'; }).join('') + '</div>';
    if (res.notas.length) h += '<h3>' + (hayN ? 'Para revisar' : 'Sin cambios') + '</h3><div class="imp-lista">' + res.notas.map(function (t) { return '<div>' + esc(t) + '</div>'; }).join('') + '</div>';
    var n = res.nuevos.length + res.cambian.length;
    h += '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button>' + (n ? '<button class="btn" id="impOk">Importar ' + n + '</button>' : '') + '</div>';
    modal('Importar ingredientes', h);
    if (!n) return;
    $('#impOk').onclick = function () {
      var hoy = hoyT(), cats = categorias(), camb = {}, nAl = 0; ponFam(res.nuevos);
      res.nuevos.forEach(function (d) {
        var al = alergenosPorNombre(d.nombre);
        var i = { nombre: d.nombre, unidad: d.unidad || 'g', categoria: d.categoria || (cats.indexOf('Despensa') >= 0 ? 'Despensa' : cats[0]), alergenos: ordenAl(al),
          presentacion: d.presentacion || '', cantPres: d.cantPres || 0, congelado: !!d.congelado, seccion: '', marca: d.marca || '', revEtiqueta: '', revisar: true,
          precio: d.precio || 0, precioFecha: d.precio ? hoy : '', alFuente: 'Por el nombre (importado) · ' + hoy };
        if (esNatural(i)) { i.revisar = false; i.alFuente = 'Automático · producto natural (importado) · ' + hoy; }   // 0.6.5
        if (window.CONFIG.TRAZAS) i.trazas = [];
        if (d._nota) aplicaNota(i, sumaDeNota(d.notas, i));
        else { var cw = catalSeguro(d.nombre, d.marca); if (cw) { var sw = sumaAl(i, cw.al, cw.tr); i.alergenos = sw.alergenos; if (window.CONFIG.TRAZAS) i.trazas = sw.trazas; ponFuente(i, fuenteCat(cw)); i.revisar = true; } }   // 0.9.9
        if (d.proveedor) i.proveedor = d.proveedor; else if (d.proveedorTxt) i.proveedorTxt = d.proveedorTxt;
        if (d.notas) i.notas = d.notas;
        if (d.familia) i.familia = d.familia;
        if (d.hojaNec) { i.hojaNec = d.hojaNec; i.ordenNec = d.ordenNec; }
        Datos.poner('ingredientes', i);
      });
      res.cambian.forEach(function (x) {
        var i = Datos.uno('ingredientes', x.ing.id); if (!i) return;
        Object.keys(x.d).forEach(function (k) { i[k] = x.d[k]; });
        if (i.proveedor && i.proveedorTxt) delete i.proveedorTxt;
        if (x.d.precio != null) i.precioFecha = x.d.precio > 0 ? hoy : '';
        if (x.nota) { var n2 = sumaDeNota(i.notas, i); if (n2 && n2.hay) nAl++; if (aplicaNota(i, n2)) camb[i.id] = 1; }
        Datos.poner('ingredientes', i);
      });
      var pl = 0;
      if (Object.keys(camb).length) Datos.lista('platos').forEach(function (p) { if (p.estado === 'aprobado' && p.ingredientes.some(function (y) { return camb[y.ing]; })) { p.estado = 'pendiente'; Datos.poner('platos', p); pl++; } });
      if (nAl) recomendarCopia();
      cerrar(); toast('Importados: ' + plural(res.nuevos.length, 'nuevo', 'nuevos') + ' y ' + plural(res.cambian.length, 'actualizado', 'actualizados') + (nAl ? '. Alérgenos añadidos a ' + nAl : '') + (pl ? ' · ' + plural(pl, 'plato vuelve', 'platos vuelven') + ' a revisión' : '') + '.');
      if (rutaActual() === '/ingredientes') render(); else ir('/ingredientes');
    };
  }
  // ===== 0.6.5 · Catálogo en Excel: exportar todo e importar los cambios (ingredientes, formatos, alérgenos y proveedores) =====
  var SI_NO = function (v) { var k = norm(v); return k === 'si' || k === 's' || k === 'x' ? true : k === 'no' || k === 'n' ? false : k ? null : ''; };
  var COLS_PROV = [['ID', 'id'], ['Nombre', 'nombre'], ['Qué nos sirven', 'secciones'], ['Localidad', 'localidad'], ['Contacto', 'contacto'], ['Teléfono', 'telefono'], ['Teléfono 2', 'telefono2'],
    ['Correo', 'correo'], ['Dirección', 'direccion'], ['Web', 'web'], ['Cómo pedimos', 'canal'], ['Día de pedido', 'diaPedido'], ['Plazo de entrega', 'plazoEntrega'], ['Pedido mínimo', 'pedidoMinimo'], ['Notas', 'notas'], ['Activo', 'activo']];
  function faltaIng(i) {
    var f = [], h = formatoHabitual(i) || {};
    if (!h.proveedor) f.push('proveedor');
    if (!h.presentacion || !(h.cantPres > 0)) f.push('presentación');
    if (!(h.precio > 0)) f.push('precio');
    if (i.revisar) f.push('alérgenos sin confirmar');
    if (!i.familia) f.push('familia');
    return f.join(', ');
  }
  function exportarCatalogo() {
    cargarXLSX(function () {
      var X = window.XLSX, als = todosAlergenos(), hoy = hoyT();
      var ings = Datos.lista('ingredientes').slice().sort(function (a, b) { return ordenCategoria(a.categoria || 'Otros', b.categoria || 'Otros') || a.nombre.localeCompare(b.nombre, 'es'); });
      var usos = {}; Datos.lista('platos').forEach(function (p) { (p.ingredientes || []).forEach(function (x) { (usos[x.ing] = usos[x.ing] || []).push(p.nombre); }); });
      var cabI = ['ID', 'Nombre', 'Familia', 'Categoría', 'Unidad', 'Congelado', 'Hoja de necesidades'].concat(als.map(function (a) { return AL.info(a).nombre; }))
        .concat(['Etiqueta revisada', 'Notas', 'Falta (solo informa)', 'Se usa en (solo informa)', 'Alérgenos: estado (solo informa)']);
      var filasI = ings.map(function (i) {
        var hn = HOJA_NEC.filter(function (h) { return h.id === i.hojaNec; })[0];
        return [i.id, i.nombre, i.familia || '', i.categoria || '', i.unidad || '', i.congelado ? 'Sí' : 'No', hn ? hn.n : 'No']
          .concat(als.map(function (a) { return (i.alergenos || []).indexOf(a) >= 0 ? 'Sí' : (i.trazas || []).indexOf(a) >= 0 ? 'Trazas' : ''; }))
          .concat([estadoAl(i) === 'confirmado' ? 'Sí' : '', i.notas || '', faltaIng(i), (usos[i.id] || []).join(', '),
            estadoAl(i) === 'duda' ? 'sin confirmar' : estadoAl(i) === 'confirmado' ? 'confirmado ' + (i.revEtiqueta || '') : (esNatural(i) ? 'claro (natural)' : 'claro')]);
      });
      var cabF = ['ID ingrediente', 'Ingrediente', 'ID formato', 'Proveedor', 'Presentación', 'Cantidad por presentación', 'Unidad (solo informa)', 'Precio por presentación (€)', 'Marca', 'Referencia', 'Habitual', 'Activo', 'Fecha del precio (solo informa)', 'Precio comparable (solo informa)'];
      var filasF = [];
      ings.forEach(function (i) {
        formatosDe(i).forEach(function (f) {
          var pb = precioBase(f, i.unidad);
          filasF.push([i.id, i.nombre, f.id, nombreProv(f.proveedor), f.presentacion || '', f.cantPres || '', i.unidad || '', f.precio || '', f.marca || '', f.ref || '', f.habitual ? 'Sí' : 'No', f.activo === false ? 'No' : 'Sí', f.precioFecha || '', pb != null ? Math.round(pb * 100) / 100 + ' €/' + uBase(i.unidad) : '']);
        });
      });
      var filasP = proveedoresLista().map(function (p) {
        return COLS_PROV.map(function (c) { var v = p[c[1]]; return c[1] === 'secciones' ? (v || []).join(', ') : c[1] === 'activo' ? (v === false ? 'No' : 'Sí') : (v == null ? '' : v); });
      });
      var ayuda = [['Cómo rellenar este Excel'], [''],
        ['1. Cambia lo que haga falta y guárdalo. En la app: Compras › Ingredientes › «Importar Excel». Antes de guardar enseña qué cambia.'],
        ['2. La columna ID no se toca (sirve para reconocer cada fila aunque cambies el nombre). Para añadir uno nuevo, deja el ID vacío.'],
        ['3. Las columnas «(solo informa)» no se leen al importar.'],
        ['4. Alérgenos: «Sí» si lo contiene, «Trazas» si puede contener, vacío si no. Pon «Sí» en «Etiqueta revisada» solo si lo has comprobado en la etiqueta o en la ficha técnica: quedan confirmados con tu nombre y la fecha. Si cambias alérgenos sin poner «Sí», quedan sin confirmar.'],
        ['5. Formatos: una fila por proveedor y presentación de cada ingrediente. Uno con «Habitual: Sí» (es el que pide la compra). Si quitas una fila de un ingrediente que aparece en la pestaña, ese formato se quita. Cantidad en la unidad del ingrediente (g, ml o ud.): una caja de 5 kg son 5000.'],
        ['6. Proveedores: el nombre tiene que coincidir con el de la pestaña Formatos. Uno nuevo: fila sin ID.'],
        ['7. Filtra la columna «Falta» para ver lo pendiente.'], [''],
        ['Categorías:', categorias().join(', ')], ['Unidades:', 'g, ml, ud.'], ['Hoja de necesidades:', HOJA_NEC.map(function (h) { return h.n; }).join(', ') + ', No'],
        ['Cómo pedimos:', CANALES.join(', ')], ['Día de pedido:', DIAS_PEDIDO.join(', ')], ['Alérgenos:', als.map(function (a) { return AL.info(a).nombre; }).join(', ')],
        [''], ['Sacado de la app el ' + fechaLarga(hoy) + ' por ' + ((Datos.persona() || {}).nombre || '') + '.']];
      var wb = X.utils.book_new();
      var hoja = function (nom, filas, anchos) { var ws = X.utils.aoa_to_sheet(filas); if (anchos) ws['!cols'] = anchos.map(function (w) { return { wch: w }; }); if (filas.length > 1) ws['!autofilter'] = { ref: X.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: filas.length - 1, c: filas[0].length - 1 } }) }; X.utils.book_append_sheet(wb, ws, nom); };
      hoja('Ingredientes', [cabI].concat(filasI), [10, 30, 14, 18, 7, 10, 16].concat(als.map(function () { return 8; })).concat([10, 24, 30, 30, 20]));
      hoja('Formatos', [cabF].concat(filasF), [10, 30, 9, 22, 22, 10, 8, 12, 16, 12, 9, 8, 12, 14]);
      hoja('Proveedores', [COLS_PROV.map(function (c) { return c[0]; })].concat(filasP), [10, 26, 30, 14, 18, 12, 12, 24, 26, 20, 12, 12, 10, 10, 26, 7]);
      var wsA = X.utils.aoa_to_sheet(ayuda); wsA['!cols'] = [{ wch: 22 }, { wch: 110 }]; X.utils.book_append_sheet(wb, wsA, 'Cómo rellenar');
      X.writeFile(wb, 'Catalogo_Menus_' + hoy + '.xlsx');
      toast('Excel descargado: ' + plural(ings.length, 'ingrediente', 'ingredientes') + ', ' + plural(filasF.length, 'formato', 'formatos') + ', ' + plural(filasP.length, 'proveedor', 'proveedores') + '.');
    });
  }
  function esCatalogo(wb) {
    if (wb.SheetNames.some(function (n) { return norm(n) === 'formatos' || norm(n) === 'proveedores'; })) return true;
    var n = wb.SheetNames.filter(function (x) { return norm(x) === 'ingredientes'; })[0]; if (!n) return false;
    var f = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '' })[0] || [];
    return f.some(function (c) { return norm(c) === 'id'; });
  }
  /** Lee una pestaña como lista de objetos {columna normalizada: valor} con su número de fila. */
  function filasHoja(wb, nombre) {
    var n = wb.SheetNames.filter(function (x) { return norm(x) === nombre; })[0]; if (!n) return null;
    var f = window.XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, defval: '', raw: true });
    if (!f.length) return [];
    var cab = f[0].map(function (c) { return norm(c).replace(/\s*\(solo informa\)$/, ''); });
    var out = [];
    for (var r = 1; r < f.length; r++) {
      if (!f[r].some(function (c) { return String(c).trim() !== ''; })) continue;
      var o = { _fila: r + 1, _cols: cab }; cab.forEach(function (c, j) { if (c) o[c] = f[r][j]; }); out.push(o);
    }
    return out;
  }
  function txt(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function leerCatalogo(wb) {
    var res = { provNuevos: [], provCambian: [], ingNuevos: [], ingCambian: [], errores: [], avisos: [], fmPor: {} };
    var yo = (Datos.persona() || {}).nombre || 'administración', hoy = hoyT();
    // ---- Proveedores ----
    var provs = proveedoresLista(), provPorN = {}, provPorId = {};
    provs.forEach(function (p) { provPorN[norm(p.nombre)] = p; provPorId[p.id] = p; });
    // 0.9.6: catálogo con alérgenos «estimados sin etiqueta»: de ese archivo solo se suman alérgenos, y nada queda confirmado
    var esEstim = function (x) { return /estimad[oa]s? sin etiqueta/.test(norm(x['notas']) + ' ' + norm(x['alergenos: estado'])); };
    var fi = filasHoja(wb, 'ingredientes') || [];
    res.estim = fi.some(esEstim);
    var fp = res.estim ? [] : filasHoja(wb, 'proveedores') || [];
    fp.forEach(function (x) {
      var nom = txt(x['nombre']); if (!nom) return;
      var ya = (txt(x['id']) && provPorId[txt(x['id'])]) || provPorN[norm(nom)] || null, d = {}, err = [];
      COLS_PROV.forEach(function (c) {
        var k = norm(c[0]); if (c[1] === 'id' || !(k in x)) return;
        var v = txt(x[k]);
        if (c[1] === 'secciones') d.secciones = v ? v.split(/\s*[,;]\s*/).filter(Boolean) : [];
        else if (c[1] === 'activo') { var b = SI_NO(v); if (b === null) err.push('Activo «' + v + '»'); else d.activo = b !== false; }
        else if (c[1] === 'canal' && v && CANALES.map(norm).indexOf(norm(v)) < 0) err.push('Cómo pedimos «' + v + '»');
        else if (c[1] === 'diaPedido' && v && DIAS_PEDIDO.map(norm).indexOf(norm(v)) < 0) err.push('Día de pedido «' + v + '»');
        else d[c[1]] = c[1] === 'canal' && v ? CANALES[CANALES.map(norm).indexOf(norm(v))] : c[1] === 'diaPedido' && v ? DIAS_PEDIDO[DIAS_PEDIDO.map(norm).indexOf(norm(v))] : v;
      });
      if (err.length) { res.errores.push({ hoja: 'Proveedores', fila: x._fila, nombre: nom, txt: err.join(' · ') }); return; }
      if (!ya) { d.nombre = nom; res.provNuevos.push(d); provPorN[norm(nom)] = { id: '__nuevo:' + norm(nom), nombre: nom }; return; }
      var cambia = Object.keys(d).filter(function (k) { return JSON.stringify(ya[k] == null ? (k === 'secciones' ? [] : k === 'activo' ? true : '') : ya[k]) !== JSON.stringify(d[k]); });
      if (cambia.length) res.provCambian.push({ p: ya, d: d, campos: cambia });
      if (norm(nom) !== norm(ya.nombre)) provPorN[norm(nom)] = ya;
    });
    // ---- Ingredientes ----
    var als = todosAlergenos(), alPorN = {}; als.forEach(function (a) { alPorN[norm(AL.info(a).nombre)] = a; });
    var cats = categorias(), catsN = cats.map(norm);
    var ings = Datos.lista('ingredientes'), ingPorId = {}, ingPorN = {};
    ings.forEach(function (i) { ingPorId[i.id] = i; ingPorN[norm(i.nombre)] = i; });
    var vistos = {};
    fi.forEach(function (x) {
      var nom = txt(x['nombre']); if (!nom) return;
      var deProv = 'datos completos' in x;   // 0.9.3: Excel devuelto por un proveedor: solo filas completas de productos que ya existen, y solo sus alérgenos
      if (deProv) {
        if (SI_NO(x['datos completos']) !== true) { res.sinCompletar = (res.sinCompletar || 0) + 1; return; }
        if (!ingPorId[txt(x['id'])]) { res.errores.push({ hoja: 'Ingredientes', fila: x._fila, nombre: nom, txt: 'no reconozco el ID' }); return; }
      }
      if (vistos[norm(nom)]) { res.errores.push({ hoja: 'Ingredientes', fila: x._fila, nombre: nom, txt: 'repetido (fila ' + vistos[norm(nom)] + ')' }); return; }
      vistos[norm(nom)] = x._fila;
      var ya = (txt(x['id']) && ingPorId[txt(x['id'])]) || ingPorN[norm(nom)] || null, d = {}, err = [], av = [];
      if (res.estim) {
        var ea = [], et = [], malE = [];
        x._cols.forEach(function (cn) { var a = alPorN[cn], v = norm(x[cn]); if (!a || !v || v === 'no' || v === 'n') return; if (v === 'si' || v === 's' || v === 'x') ea.push(a); else if (v === 'trazas' || v === 't') et.push(a); else malE.push(AL.info(a).nombre + ' «' + txt(x[cn]) + '»'); });
        if (malE.length) { res.errores.push({ hoja: 'Ingredientes', fila: x._fila, nombre: nom, txt: malE.join(' · ') + ' (Sí, Trazas o vacío)' }); return; }
        if (!ya) { res.avisos.push(nom + ': no está en el catálogo y no se añade'); return; }
        var sm = sumaAl(ya, ea, et); if (!sm.masAl.length && !sm.masTr.length) { if (!ea.length && !et.length) res.vacios = (res.vacios || 0) + (noAlimento(ya) || estadoAl(ya) === 'confirmado' ? 0 : 1); return; }
        if (estadoAl(ya) === 'confirmado') { res.avisos.push(ya.nombre + ': confirmado con la etiqueta, no se toca (el archivo dice además: ' + txtSuma(sm) + ')'); return; }
        res.ingCambian.push({ i: ya, estim: esEstim(x), ea: ea, et: et, suma: sm, d: {}, campos: ['alergenos'], avisos: [] }); return;
      }
      if (ya && !deProv && norm(nom) !== norm(ya.nombre)) d.nombre = nom;
      if ('familia' in x) d.familia = txt(x['familia']);
      if ('categoria' in x) { var c = txt(x['categoria']); if (c) { var ic = catsN.indexOf(norm(c)); if (ic < 0) err.push('categoría «' + c + '»'); else d.categoria = cats[ic]; } }
      if ('unidad' in x) { var u = unidadExcel(x['unidad']); if (u === null) err.push('unidad «' + txt(x['unidad']) + '»'); else if (u) d.unidad = u; }
      if ('congelado' in x) { var cg = SI_NO(x['congelado']); if (cg === null) err.push('congelado «' + txt(x['congelado']) + '»'); else if (cg !== '') d.congelado = cg; }
      if ('hoja de necesidades' in x) { var hn = txt(x['hoja de necesidades']); var hid = hn ? idHojaNec(hn) : ''; if (hid === null) err.push('hoja de necesidades «' + hn + '»'); else d.hojaNec = hid || ''; }
      if ('notas' in x) d.notas = txt(x['notas']);
      // alérgenos: columnas con el nombre de cada uno
      var hayAl = x._cols.some(function (c) { return alPorN[c]; });
      if (hayAl) {
        var al = [], tr = [];
        x._cols.forEach(function (cn) {
          var a = alPorN[cn]; if (!a) return;
          var v = norm(x[cn]);
          if (v === 'si' || v === 's' || v === 'x') al.push(a); else if (v === 'trazas' || v === 't') tr.push(a); else if (v && v !== 'no' && v !== 'n') err.push(AL.info(a).nombre + ' «' + txt(x[cn]) + '» (Sí, Trazas o vacío)');
        });
        // 0.9.6: lo que no tiene columna en el Excel no se toca; lo que el Excel quitaría, se avisa
        var sinCol = function (a) { return x._cols.indexOf(norm(AL.info(a).nombre)) < 0; };
        if (ya) { (ya.alergenos || []).filter(sinCol).forEach(function (a) { if (al.indexOf(a) < 0) al.push(a); }); (ya.trazas || []).filter(sinCol).forEach(function (a) { if (al.indexOf(a) < 0 && tr.indexOf(a) < 0) tr.push(a); }); }
        d.alergenos = ordenAl(al); if (window.CONFIG.TRAZAS) d.trazas = ordenAl(tr);
        if (ya) {
          var baja = (ya.alergenos || []).filter(function (a) { return al.indexOf(a) < 0; }), fueraT = window.CONFIG.TRAZAS ? (ya.trazas || []).filter(function (a) { return al.indexOf(a) < 0 && tr.indexOf(a) < 0; }) : [];
          var pasa = baja.filter(function (a) { return tr.indexOf(a) >= 0; }), quitaA = baja.filter(function (a) { return tr.indexOf(a) < 0; });
          var qt = [quitaA.length ? 'quita ' + nombresAl(quitaA) : '', pasa.length ? 'baja a trazas ' + nombresAl(pasa) : '', fueraT.length ? 'quita las trazas de ' + nombresAl(fueraT) : ''].filter(Boolean).join(' · ');
        }
      }
      var rev = deProv ? true : 'etiqueta revisada' in x ? SI_NO(x['etiqueta revisada']) : '';
      if (rev === null) err.push('Etiqueta revisada «' + txt(x['etiqueta revisada']) + '» (Sí o vacío)');
      if (err.length) { res.errores.push({ hoja: 'Ingredientes', fila: x._fila, nombre: nom, txt: err.join(' · ') }); return; }
      if (!ya) {
        d.nombre = nom; d._rev = rev === true;
        if (!d.unidad) d.unidad = 'g';
        res.ingNuevos.push(d); ingPorN[norm(nom)] = { id: '__nuevo:' + norm(nom), nombre: nom, unidad: d.unidad, _nuevo: d };
        return;
      }
      if (d.unidad && d.unidad !== ya.unidad && usosIngrediente(ya.id)) { av.push('la unidad sigue en ' + ya.unidad + ' (se usa en platos)'); delete d.unidad; }
      var campos = Object.keys(d).filter(function (k) { return JSON.stringify(k === 'alergenos' || k === 'trazas' ? ordenAl(ya[k] || []) : (ya[k] == null ? (k === 'congelado' ? false : '') : ya[k])) !== JSON.stringify(d[k]); });
      var alCambia = campos.indexOf('alergenos') >= 0 || campos.indexOf('trazas') >= 0;
      if (rev === true && (ya.revisar || alCambia || !ya.revEtiqueta)) { campos.push('confirmar'); }
      if (campos.length) res.ingCambian.push({ i: ya, d: d, campos: campos, alCambia: alCambia, rev: rev === true, deProv: deProv, avisos: av, quita: hayAl && qt || '' });
      else if (av.length) res.avisos.push(ya.nombre + ': ' + av.join('; '));
    });
    if (res.sinCompletar) res.avisos.push(plural(res.sinCompletar, 'fila sin', 'filas sin') + ' «Datos completos: Sí»: no se leen.');
    // ---- Formatos ----
    var ff = res.estim ? null : filasHoja(wb, 'formatos');
    if (ff) {
      var grupos = {};
      ff.forEach(function (x) {
        var iid = txt(x['id ingrediente']), inom = txt(x['ingrediente']);
        var ing = (iid && ingPorId[iid]) || (inom && ingPorN[norm(inom)]) || null;
        if (!ing) { res.errores.push({ hoja: 'Formatos', fila: x._fila, nombre: inom || iid, txt: 'el ingrediente no existe (ni en la pestaña Ingredientes)' }); return; }
        var err = [], pn = txt(x['proveedor']), prov = pn ? provPorN[norm(pn)] : null;
        if (pn && !prov) err.push('proveedor «' + pn + '» no está en la lista ni en la pestaña Proveedores');
        var pres = txt(x['presentacion']), cant = numExcel(x['cantidad por presentacion']), pr = numExcel(x['precio por presentacion (€)'] !== undefined ? x['precio por presentacion (€)'] : x['precio por presentacion']);
        if (cant !== null && (isNaN(cant) || cant < 0)) err.push('cantidad'); if (pr !== null && (isNaN(pr) || pr < 0)) err.push('precio');
        if (pres && !(cant > 0)) err.push('falta la cantidad de «' + pres + '»');
        var hab = SI_NO(x['habitual']), act = SI_NO(x['activo']);
        if (hab === null) err.push('Habitual (Sí o No)'); if (act === null) err.push('Activo (Sí o No)');
        if (err.length) { res.errores.push({ hoja: 'Formatos', fila: x._fila, nombre: ing.nombre, txt: err.join(' · ') }); return; }
        (grupos[ing.id] = grupos[ing.id] || { ing: ing, l: [] }).l.push({ id: txt(x['id formato']), proveedor: prov ? prov.id : '', presentacion: pres, cantPres: cant || 0, precio: pr ? Math.round(pr * 100) / 100 : 0,
          marca: txt(x['marca']), ref: txt(x['referencia']), habitual: hab === true, activo: act !== false });
      });
      Object.keys(grupos).forEach(function (k) {
        var g = grupos[k], antes = g.ing._nuevo ? [] : formatosDe(g.ing), porId = {};
        antes.forEach(function (f) { porId[f.id] = f; });
        var lista = [], usados = {};
        g.l.forEach(function (f) {
          var ant = f.id && porId[f.id] && !usados[f.id] ? porId[f.id] : null;
          if (!ant) f.id = idFormatoNuevo(antes.concat(lista)); usados[f.id] = 1;
          f.precioFecha = ant && ant.precio === f.precio ? (ant.precioFecha || '') : (f.precio > 0 ? hoy : '');
          lista.push(f);
        });
        var limpia = function (l) { return JSON.stringify(l.map(function (f) { return [f.id, f.proveedor || '', f.presentacion || '', Number(f.cantPres) || 0, Number(f.precio) || 0, f.marca || '', f.ref || '', !!f.habitual, f.activo !== false]; })); };
        var norml = ponerFormatos({}, lista.map(function (f) { return Object.assign({}, f); })).formatos;
        if (limpia(norml) === limpia(ponerFormatos({}, antes.map(function (f) { return Object.assign({}, f); })).formatos || [])) return;
        var marcaNueva = norml.some(function (f) { return f.marca && !antes.some(function (a) { return norm(a.marca || '') === norm(f.marca); }); });
        res.fmPor[k] = { ing: g.ing, lista: norml, marcaNueva: marcaNueva, n: norml.length, antes: antes.length };
      });
    }
    res.yo = yo;
    return res;
  }
  function mostrarCatalogo(res) {
    var nF = Object.keys(res.fmPor).length;
    var n = res.provNuevos.length + res.provCambian.length + res.ingNuevos.length + res.ingCambian.length + nF;
    var NOMC = { nombre: 'nombre', familia: 'familia', categoria: 'categoría', unidad: 'unidad', congelado: 'congelado', hojaNec: 'hoja de necesidades', notas: 'notas', alergenos: 'alérgenos', trazas: 'trazas', confirmar: 'confirma alérgenos' };
    var h = '<p class="sub peq">Excel del catálogo. Revisa lo que cambia antes de importar.</p><div class="imp-res">' +
      '<span class="etiqueta ok">' + plural(res.ingNuevos.length, 'ingrediente nuevo', 'ingredientes nuevos') + '</span>' +
      '<span class="etiqueta pendiente">' + plural(res.ingCambian.length, 'ingrediente cambia', 'ingredientes cambian') + '</span>' +
      '<span class="etiqueta pendiente">' + plural(nF, 'con formatos nuevos o cambiados', 'con formatos nuevos o cambiados') + '</span>' +
      '<span class="etiqueta">' + plural(res.provNuevos.length + res.provCambian.length, 'proveedor nuevo o cambiado', 'proveedores nuevos o cambiados') + '</span>' +
      (res.errores.length ? '<span class="etiqueta peligro">' + plural(res.errores.length, 'fila con error', 'filas con error') + '</span>' : '') + '</div>';
    var lst = function (t, a) { return a.length ? '<h3>' + t + '</h3><div class="imp-lista">' + a.join('') + '</div>' : ''; };
    var quitan = res.ingCambian.filter(function (x) { return x.quita; });
    if (res.estim) {
      h = '<div class="imp-res"><span class="etiqueta pendiente">' + plural(res.ingCambian.length, 'ingrediente cambia', 'ingredientes cambian') + '</span>' + (res.errores.length ? '<span class="etiqueta peligro">' + plural(res.errores.length, 'fila con error', 'filas con error') + '</span>' : '') + '</div>' +
        '<div class="avisos"><b>Alérgenos estimados sin etiqueta.</b> Solo se suman a lo que ya hay: no se quita ni se rebaja ninguno. Todo queda por confirmar, aunque el archivo diga «Etiqueta revisada». De este archivo no se lee nada más (ni notas, ni familias, ni precios, ni proveedores).' +
        (res.vacios ? ' ' + plural(res.vacios, 'alimento viene', 'alimentos vienen') + ' sin ningún alérgeno: no cambian ni quedan comprobados.' : '') + '</div>' +
        lst('Alérgenos que se añaden · ' + res.ingCambian.length, res.ingCambian.map(function (x) { return '<div><b>' + esc(x.i.nombre) + ':</b> ' + esc(txtSuma(x.suma)) + '</div>'; }));
    }
    if (quitan.length) h += '<div class="avisos"><b>Ojo: este Excel quitaría alérgenos a ' + plural(quitan.length, 'producto', 'productos') + '.</b> Si no marcas la casilla, se conservan y solo se suma lo nuevo.<label class="check"><input type="checkbox" id="impQuita"> Quitar también los que el Excel no trae</label></div>' +
      lst('Alérgenos que quitaría', quitan.map(function (x) { return '<div><b>' + esc(x.i.nombre) + ':</b> ' + esc(x.quita) + '</div>'; }));
    h += lst('No se importan', res.errores.map(function (x) { return '<div><b>' + esc(x.hoja) + ', fila ' + x.fila + ' · ' + esc(x.nombre) + ':</b> ' + esc(x.txt) + '</div>'; }));
    h += lst('Proveedores', res.provNuevos.map(function (d) { return '<div><b>' + esc(d.nombre) + '</b> · nuevo</div>'; }).concat(res.provCambian.map(function (x) { return '<div><b>' + esc(x.p.nombre) + ':</b> ' + esc(x.campos.join(', ')) + '</div>'; })));
    h += lst('Ingredientes nuevos', res.ingNuevos.map(function (d) { return '<div><b>' + esc(d.nombre) + '</b> · ' + esc((d.categoria || 'Despensa') + ' · ' + d.unidad) + (d.alergenos && d.alergenos.length ? ' ' + iconosDe(d.alergenos, 'p') : '') + (d._rev ? ' · alérgenos confirmados' : '') + etqFam(d) + '</div>'; }));
    h += chkFam(res.ingNuevos);
    h += lst('Ingredientes que cambian', (res.estim ? [] : res.ingCambian).map(function (x) { return '<div><b>' + esc(x.i.nombre) + ':</b> ' + esc(x.campos.map(function (k) { return NOMC[k] || k; }).join(', ')) + (x.alCambia ? (x.rev ? ' <span class="etiqueta ok">confirmados</span>' : ' <span class="etiqueta pendiente">quedan sin confirmar</span>') : '') + (x.avisos.length ? ' <span class="sub">(' + esc(x.avisos.join('; ')) + ')</span>' : '') + '</div>'; }));
    h += lst('Formatos de compra', Object.keys(res.fmPor).map(function (k) { var x = res.fmPor[k], hb = x.lista.filter(function (f) { return f.habitual; })[0] || {}; return '<div><b>' + esc(x.ing.nombre) + ':</b> ' + plural(x.n, 'formato', 'formatos') + (x.antes && x.antes !== x.n ? ' (antes ' + x.antes + ')' : '') + ' · habitual: ' + esc(nombreProv(hb.proveedor) || (String(hb.proveedor || '').indexOf('__nuevo:') === 0 ? 'proveedor nuevo' : 'sin proveedor')) + (hb.presentacion ? ', ' + esc(hb.presentacion) : '') + (hb.precio ? ', ' + euros(hb.precio) : '') + (x.marcaNueva ? ' <span class="etiqueta pendiente">marca nueva: alérgenos sin confirmar</span>' : '') + '</div>'; }));
    if (res.avisos.length) h += lst('Avisos', res.avisos.map(function (t) { return '<div>' + esc(t) + '</div>'; }));
    h += '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button>' + (n ? '<button class="btn" id="impOk">Importar</button>' : '') + '</div>';
    if (!n) h += '<p class="sub">No hay nada que cambiar.</p>';
    modal(res.estim ? 'Importar alérgenos estimados' : 'Importar catálogo', h);
    if (!n) return;
    $('#impOk').onclick = function () { ponFam(res.ingNuevos); res.quitar = !!($('#impQuita') && $('#impQuita').checked); aplicarCatalogo(res); };
  }
  function aplicarCatalogo(res) {
    var hoy = hoyT(), firma = hoy + ' por ' + res.yo + ' (Excel)', cats = categorias(), idProv = {};
    res.provNuevos.forEach(function (d) { var p = Datos.poner('proveedores', Object.assign({ activo: true, secciones: [] }, d)); idProv['__nuevo:' + norm(d.nombre)] = p.id; });
    res.provCambian.forEach(function (x) { var p = Datos.uno('proveedores', x.p.id); if (!p) return; Object.keys(x.d).forEach(function (k) { p[k] = x.d[k]; }); Datos.poner('proveedores', p); });
    // Cada ingrediente se guarda UNA sola vez (dos cambios seguidos del mismo registro en el mismo envío darían conflicto)
    var nuevos = {}, cambiados = {}, nI = 0, nC = 0, nF = 0, confirmados = {};
    res.ingNuevos.forEach(function (d) {
      var al = d.alergenos || alergenosPorNombre(d.nombre);
      var i = { nombre: d.nombre, unidad: d.unidad || 'g', categoria: d.categoria || (cats.indexOf('Despensa') >= 0 ? 'Despensa' : cats[0]), familia: d.familia || '', alergenos: ordenAl(al),
        presentacion: '', cantPres: 0, congelado: !!d.congelado, seccion: '', marca: '', revEtiqueta: '', revisar: true, precio: 0, precioFecha: '', notas: d.notas || '',
        alFuente: (d.alergenos ? 'Excel' : 'Por el nombre (importado)') + ' · ' + hoy };
      if (window.CONFIG.TRAZAS) i.trazas = d.trazas || [];
      if (d.hojaNec) i.hojaNec = d.hojaNec;
      var k = '__nuevo:' + norm(d.nombre);
      if (d._rev) { i.revisar = false; i.revEtiqueta = firma; confirmados[k] = 1; }
      else if (esNatural(i) && JSON.stringify(ordenAl(al)) === JSON.stringify(alergenosPorNombre(d.nombre))) { i.revisar = false; i.alFuente = 'Automático · producto natural (importado) · ' + hoy; }
      nuevos[k] = i; nI++;
    });
    var cambiadosAl = {};
    res.ingCambian.forEach(function (x) {
      var i = Datos.uno('ingredientes', x.i.id); if (!i) return;
      if (x.suma) {   // 0.9.6: estimados; se vuelve a sumar sobre lo que haya ahora
        if (estadoAl(i) === 'confirmado') return;
        var sm = sumaAl(i, x.ea, x.et); if (!sm.masAl.length && !sm.masTr.length) return;
        i.alergenos = sm.alergenos; if (window.CONFIG.TRAZAS) i.trazas = sm.trazas;
        ponFuente(i, (x.estim ? 'Estimado sin etiqueta' : 'Excel') + ' · ' + hoy); i.revisar = true; i.revEtiqueta = '';
        cambiados[i.id] = i; nC++; if (sm.masAl.length) cambiadosAl[i.id] = 1; return;
      }
      if (x.d.alergenos && !res.quitar && x.quita) {
        var s2 = sumaAl(i, x.d.alergenos, x.d.trazas || []); x.d.alergenos = s2.alergenos; if (x.d.trazas) x.d.trazas = s2.trazas;
        x.alCambia = !!(s2.masAl.length || s2.masTr.length);
      }
      Object.keys(x.d).forEach(function (k) { i[k] = x.d[k]; });
      if (x.rev) { i.revisar = false; i.revEtiqueta = firma; if (x.deProv) i.alFuente = 'Datos del proveedor' + (i.proveedor ? ' (' + nombreProv(i.proveedor) + ')' : '') + ' · ' + hoy; confirmados[i.id] = 1; } else if (x.alCambia) { i.revisar = true; i.revEtiqueta = ''; i.alFuente = 'Excel · ' + hoy; }
      cambiados[i.id] = i; nC++;
      if (x.alCambia) cambiadosAl[i.id] = 1;
    });
    Object.keys(res.fmPor).forEach(function (k) {
      var x = res.fmPor[k], i = nuevos[k] || cambiados[k] || Datos.uno('ingredientes', k); if (!i) return;
      var l = x.lista.map(function (f) { var g = Object.assign({}, f); if (String(g.proveedor).indexOf('__nuevo:') === 0) g.proveedor = idProv[g.proveedor] || ''; return g; });
      ponerFormatos(i, l);
      if (x.marcaNueva && !confirmados[k]) i.revisar = true;
      if (!nuevos[k]) cambiados[i.id] = i;
      nF++;
    });
    Object.keys(nuevos).forEach(function (k) { Datos.poner('ingredientes', nuevos[k]); });
    Object.keys(cambiados).forEach(function (k) { Datos.poner('ingredientes', cambiados[k]); });
    // los platos aprobados con un ingrediente que cambia de alérgenos vuelven a revisión
    var nn = 0;
    if (Object.keys(cambiadosAl).length) Datos.lista('platos').forEach(function (p) {
      if (p.estado === 'aprobado' && (p.ingredientes || []).some(function (y) { return cambiadosAl[y.ing]; })) { p.estado = 'pendiente'; Datos.poner('platos', p); nn++; }
    });
    recomendarCopia(); cerrar();
    toast('Importado: ' + plural(nI, 'ingrediente nuevo', 'ingredientes nuevos') + ', ' + plural(nC, 'cambiado', 'cambiados') + ', formatos de ' + plural(nF, 'ingrediente', 'ingredientes') + ', ' + plural(res.provNuevos.length + res.provCambian.length, 'proveedor', 'proveedores') + (nn ? ' · ' + plural(nn, 'plato vuelve', 'platos vuelven') + ' a revisión' : '') + '.');
    if (rutaActual() === '/ingredientes') render(); else ir('/ingredientes');
  }
  function guardarIng() {
    var s = A._ing, b = s.b;
    alSolo(s);   // 0.9.9: si se guarda sin salir del campo
    if (!b.nombre.trim()) { var x = $('#iErr'); x.textContent = 'Escribe el nombre.'; x.hidden = false; return; }
    var ya = Datos.lista('ingredientes').filter(function (y) { return y.id !== s.id && y.unidad === b.unidad && norm(y.nombre) === norm(b.nombre); })[0], a0 = s.id === 'nuevo' ? null : Datos.uno('ingredientes', s.id);
    if (ya && !(a0 && norm(a0.nombre) === norm(b.nombre))) { var x0 = $('#iErr'); x0.textContent = 'Ya hay un ingrediente «' + ya.nombre + '». Si es de otro proveedor o marca, añádelo allí como formato.'; x0.hidden = false; return; }
    var datos = {
      nombre: b.nombre.trim(), unidad: b.unidad, categoria: b.categoria, familia: String(b.familia || '').trim(),
      presentacion: (b.presentacion || '').trim(), cantPres: b.cantPres || 0,
      congelado: !!b.congelado, seccion: (b.seccion || '').trim(), marca: (b.marca || '').trim(),
      precio: Math.round((b.precio || 0) * 100) / 100, hojaNec: b.hojaNec || '', proveedor: b.proveedor || ''
    };
    if (s.fuente) { datos.alFuente = s.fuente; if (s.off) datos.offCodigo = s.off; }
    if (window.CONFIG.TRAZAS) datos.trazas = ordenAl(s.tr || []);
    var previo = s.id === 'nuevo' ? null : Datos.uno('ingredientes', s.id);
    datos.precioFecha = s.precioFecha != null ? (datos.precio > 0 ? s.precioFecha : '') : datos.precio > 0 ? ((previo && previo.precio === datos.precio && previo.precioFecha) || hoyT()) : '';
    // 0.6.5: el formato habitual es lo de la ficha; los demás formatos van con él
    var lfm = (s.fm || []).map(function (f) { return f.habitual ? Object.assign({}, f, { proveedor: datos.proveedor, presentacion: datos.presentacion, cantPres: datos.cantPres, precio: datos.precio, precioFecha: datos.precioFecha, marca: datos.marca }) : f; });
    // 0.6.5: producto natural propuesto por el nombre → alérgenos claros (sin revisar etiqueta); lo demás, en duda
    var porNombre = s.fuente && /^Por el nombre/.test(s.fuente), natural = esNatural(datos);
    if (porNombre && natural) datos.alFuente = 'Automático · producto natural · ' + hoyT();
    if (s.id === 'nuevo') {
      var n = { alergenos: ordenAl(s.sel), revEtiqueta: '', revisar: !!s.fuente && !(porNombre && natural) };
      for (var k in datos) n[k] = datos[k];
      n.revisar = alQuedaEnDuda(n);   // 0.8.6: también si se marcan a mano
      if (lfm.length > 1 || (lfm[0] && lfm[0].ref)) ponerFormatos(n, lfm);
      var idN = Datos.poner('ingredientes', n).id;
      toast('Ingrediente creado');
    } else {
      var i = Datos.uno('ingredientes', s.id), tr0 = i.trazas;
      if (conservarAl(i, s)) datos.trazas = ordenAl((datos.trazas || []).concat((tr0 || []).filter(function (a) { return (datos.trazas || []).indexOf(a) < 0 && s.sel.indexOf(a) < 0; })));
      var cambia = JSON.stringify(ordenAl(i.alergenos)) !== JSON.stringify(ordenAl(s.sel));
      for (var k2 in datos) i[k2] = datos[k2];
      if (i.proveedor && i.proveedorTxt) delete i.proveedorTxt;   // 0.6.1: un solo dato de proveedor
      i.alergenos = ordenAl(s.sel);
      if (s.fuente) i.revisar = !(porNombre && natural) || !puedoConfirmarAl();
      else if (cambia) { i.revisar = alQuedaEnDuda(i) || !puedoConfirmarAl(); i.revEtiqueta = ''; }   // 0.8.6: si cambian a mano, hay que volver a mirar la etiqueta
      if (lfm.length > 1 || Array.isArray(i.formatos) || (lfm[0] && lfm[0].ref)) ponerFormatos(i, lfm);
      Datos.poner('ingredientes', i);
      if (cambia) {
        var nn = 0;
        Datos.lista('platos').forEach(function (p) {
          if (p.estado === 'aprobado' && p.ingredientes.some(function (x) { return x.ing === i.id; })) {
            p.estado = 'pendiente';
            Datos.poner('platos', p);
            nn++;
          }
        });
        recomendarCopia();
        toast(nn ? 'Guardado · ' + plural(nn, 'plato vuelve', 'platos vuelven') + ' a revisión' : 'Guardado');
      } else toast('Guardado');
    }
    A._ing = null;
    if (s.listo) s.listo(idN || s.id); else volver('/ingredientes');   // 0.17.0: «Pasar factura» sigue con la siguiente
  }

  // =====================================================================
  // COMPRAS
  // =====================================================================
  function vCompras() {
    estado.arbolCompra = null;   // 0.6.9: al volver a entrar en una compra, sale plegada
    titulo('Compras');
    var hoy = hoyT();
    var margenGen = margenCompraGeneral();
    var prox = Datos.lista('eventos').filter(function (e) { return eventoConMenu(e) && !esSeguidor(e.id) && evU(e).salida >= hoy; }).map(evU).sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; });
    // 0.16.0: los próximos 30 días (o el siguiente, si no hay ninguno); el resto, con «Ver más»
    var cerca = prox.filter(function (e) { return e.entrada <= sumaDias(hoy, 30); }), todos = prox.length; if (!cerca.length) cerca = prox.slice(0, 1);
    if (!estado.comprasTodo) prox = cerca;
    var html = (puedoProveedores() ? '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/factura\')">Pasar factura</button></div>' : '') + '<h3>Pedido por evento' + (todos > cerca.length && !estado.comprasTodo ? ' · próximos 30 días' : '') + '</h3>' + (prox.length ? prox.map(function (e) {
      var d = fechaD(e.entrada), tot = calcularCompra(e.id), ids = Object.keys(tot);
      var rev = ids.filter(function (k) { return lineaCompra(e.id, k).despensa; }).length;
      var hechos = ids.filter(function (k) { return lineaCompra(e.id, k).hecho; }).length;
      return '<button class="reserva" onclick="A.ir(\'/compras/' + jsq(e.id) + '\')"><div class="fecha"><span class="d">' + d.getDate() + '</span><span class="m">' + MESES_C[d.getMonth()] + '</span></div>' +
        '<div class="info"><b>' + esc(nombreEv(e)) + '</b><div class="sub">' + rango(e) + ' · ' + e.personas + ' personas</div><div class="sub">' +
        (ids.length ? ids.length + ' ingredientes · ' + rev + ' revisados en despensa · ' + hechos + ' comprados' : 'Sin menús todavía') + '</div></div></button>';
    }).join('') : '<div class="vacio">No hay eventos próximos.</div>');
    if (todos > cerca.length) html += '<button class="btn borde ancho" onclick="A.comprasTodo()">' + (estado.comprasTodo ? 'Ver solo los próximos' : 'Ver más (' + (todos - cerca.length) + ')') + '</button>';
    html += '<h3>Suministros</h3><div class="tarjeta fina"><div class="fila toca" onclick="A.ir(\'/ingredientes\')"><span class="izq"><b>Ingredientes</b><br><span class="sub">' + Datos.lista('ingredientes').length + ' ingredientes con alérgenos, presentación y sección</span></span><span class="der">›</span></div>' +
      '<div class="fila toca" onclick="A.margenGeneral()"><span class="izq"><b>Margen de compra general</b><br><span class="sub">' + margenGen + ' % sobre las raciones (cada plato puede tener el suyo)</span></span><span class="der">›</span></div>' +
      '<div class="fila toca" onclick="A.ir(\'/precios\')"><span class="izq"><b>Precios</b><br><span class="sub">Compara proveedores en €/kg, €/l o €/ud. y mira lo pagado</span></span><span class="der">›</span></div>' +
      (puedoProveedores() ? '<div class="fila toca" onclick="A.ir(\'/proveedores\')"><span class="izq"><b>Proveedores</b><br><span class="sub">' + plural(Datos.lista('proveedores').length, 'proveedor', 'proveedores') + ' con teléfono, correo y cómo pedimos</span></span><span class="der">›</span></div>' : '') + '</div>';
    pintar(html);
  }

  var DESPENSA = [
    { id: 'hay', txt: '✔ Hay', clase: 'ok' },
    { id: 'poco', txt: '◐ Poco', clase: 'poco' },
    { id: 'comprar', txt: '✖ Comprar', clase: 'comprar' }
  ];
  function ordenCategoria(a, b) { var l = categorias(), x = l.indexOf(a), y = l.indexOf(b); if (x < 0) x = 999; if (y < 0) y = 999; return x !== y ? x - y : a.localeCompare(b, 'es'); }
  function seccionDe(i) { return (i && (i.seccion || i.categoria)) || 'Otros'; }
  /** 0.5.18: «Para:» de una línea de compra. Texto corto (impresa) y plegable con enlace a cada plato (pantalla). */
  var paraAbiertos = {};
  function paraTexto(z) { return z.nombre + (z.veces > 1 ? ' ×' + z.veces : '') + (z.esp ? ' (ración especial)' : ''); }
  function paraPlatosHtml(k, t) {
    if (!t.platos || !t.platos.length) return '';
    var res = t.platos.map(paraTexto).join(' · ');
    return '<details class="para-platos"' + (paraAbiertos[k] ? ' open' : '') + ' ontoggle="A.paraToggle(\'' + jsq(k) + '\',this.open)">' +
      '<summary>Para: <span class="pp-res">' + esc(res) + '</span><span class="pp-n">' + plural(t.platos.length, 'plato', 'platos') + '</span></summary><ul>' +
      t.platos.map(function (z) {
        var dest = z.k === 'desayuno' ? (esAdmin() ? '/desayuno' : '') : (z.id ? '/plato/' + z.id : '');
        return '<li>' + (dest ? '<button class="enlace" onclick="A.ir(\'' + jsq(dest) + '\')">' + esc(paraTexto(z)) + ' ›</button>' : esc(paraTexto(z))) + '</li>';
      }).join('') + '</ul></details>';
  }
  /** 0.6.9: bloques de la compra abiertos. Plegada al entrar; se conserva al marcar líneas y al volver de un plato. */
  var EXTRAS_SEC = '*libres*';
  function plegadoCompra(eid) {
    var c = estado.arbolCompra;
    if (!c || c.eid !== eid || !(navVuelta || estado.rutaAnt === 'compras')) c = estado.arbolCompra = { eid: eid, ab: {}, pasos: false };
    return c;
  }
  /** 0.7.0: la compra se agrupa por proveedor o por sección; se recuerda en cada aparato. */
  var SIN_PROV = '*sinprov*';
  function compraPorProv() { return Datos.meta().compraPor !== 'seccion'; }
  function grupoCompra(i) { return compraPorProv() ? (i && i.proveedor && nombreProv(i.proveedor) ? i.proveedor : SIN_PROV) : seccionDe(i); }
  function nombreGrupo(g) { return !compraPorProv() ? g : g === SIN_PROV ? 'Sin proveedor' : nombreProv(g); }
  function ordenGrupo(a, b) {
    if (!compraPorProv()) return ordenCategoria(a, b);
    if (a === SIN_PROV || b === SIN_PROV) return a === b ? 0 : a === SIN_PROV ? 1 : -1;
    return nombreProv(a).localeCompare(nombreProv(b), 'es');
  }
  /** Dentro de un proveedor, por sección y nombre; dentro de una sección, por nombre. */
  function ordenLinea(a, b) { return (compraPorProv() ? ordenCategoria(seccionDe(a), seccionDe(b)) : 0) || a.nombre.localeCompare(b.nombre, 'es'); }
  function telWhats(t) { var n = String(t || '').replace(/[^0-9+]/g, '').replace(/^(\+|00)/, ''); if (/^[67]\d{8}$/.test(n)) return '34' + n; return /^34[67]\d{8}$/.test(n) ? n : ''; }
  /** Cómo mandar el pedido a un proveedor: WhatsApp (si hay móvil), correo, llamar o copiar el texto. */
  function botonesProv(eid, pid) {
    var p = Datos.uno('proveedores', pid); if (!p) return '';
    var b = function (k, t) { return '<button class="btn mini borde" onclick="A.pedirProv(\'' + jsq(eid) + '\',\'' + jsq(pid) + '\',\'' + k + '\')">' + t + '</button>'; }, tel = p.telefono || p.telefono2;
    return '<div class="prov-envio"><span class="sub peq">' + esc(['Enviar solo lo de ' + p.nombre, p.canal ? 'pedimos por ' + p.canal : '', p.diaPedido, p.plazoEntrega ? 'entrega ' + p.plazoEntrega : ''].filter(Boolean).join(' · ')) + '</span><div>' +
      (telWhats(p.telefono) || telWhats(p.telefono2) ? b('whatsapp', 'WhatsApp') : '') + (p.correo ? b('correo', 'Correo') : '') + (tel ? '<a class="btn mini borde" href="tel:' + esc(String(tel).replace(/[^0-9+]/g, '')) + '">Llamar</a>' : '') + b('copiar', 'Copiar') + '</div></div>';
  }
  function cabCompra(eid, sec, nombre, abierto, chip, ok) {
    return '<button class="nodo n1' + (abierto ? ' abierto' : '') + '" aria-expanded="' + abierto + '" onclick="A.compraSec(\'' + jsq(sec) + '\')"><span class="flecha" aria-hidden="true">›</span>' +
      '<span class="nodo-tit"><b>' + esc(nombre) + '</b></span><span class="nodo-res">' + (chip ? '<span class="r ' + (ok ? 'ok' : 'pend') + '">' + chip + '</span>' : '') + '</span></button>';
  }
  function vCompra(eid) {
    var e = eventoU(eid);
    if (!e) { ir('/compras'); return; }
    var pl = plegadoCompra(eid);
    titulo('Compra · ' + nombreEv(e), '/compras');
    var bloq = eventoBloqueado(e);
    var margenGen = margenCompraGeneral();
    var tot = calcularCompra(eid);
    var ids = Object.keys(tot);
    var extras = Datos.lista('extras').filter(function (x) { return x.evento === eid; });
    var rev = ids.filter(function (k) { return lineaCompra(eid, k).despensa; }).length;
    var html = '<div class="tarjeta fina"><b>' + esc(nombreEv(e)) + '</b> · ' + rango(e) + ' · ' + e.personas + ' personas<div class="sub">' + serviciosDe(eid).length + ' servicios · margen ' + margenGen + ' % · ' + rev + ' de ' + ids.length + ' revisados en despensa' + (function () {
      var tot2 = 0, con = 0; ids.forEach(function (k) { var c = costeLinea(tot[k].total, ingC(eid, k)); if (c != null) { tot2 += c; con++; } });
      var des = desayunosEv(e), cd = null;
      if (des.length && desayunoEst().length) { var np = des.reduce(function (t, d) { return t + d.personas; }, 0); cd = costeDesayunoPersona().coste * np * (1 + (margenGen || 0) / 100); }
      return (con ? '<br>Coste estimado: <b>' + euros(tot2) + '</b>' + (con < ids.length ? ' (' + con + ' de ' + ids.length + ' con precio)' : '') : '') +
        (des.length ? '<br>Desayunos: ' + des.reduce(function (t, d) { return t + d.personas; }, 0) + ' en ' + plural(des.length, 'día', 'días') + (desayunoEst().length ? (cd ? ' · ≈ ' + euros(cd) : '') : ' · <b>desayuno estándar sin configurar</b>' + (esAdmin() ? ' (<a href="#/desayuno">configurar</a>)' : '')) : '');
    })() + '</div></div>';
    html += '<div class="btns-arriba">' + (bloq ? '' : '<button class="btn" onclick="A.compartir(\'' + jsq(eid) + '\')">Enviar pedido</button>') +
      '<button class="btn sec" onclick="A.imprimirCompra(\'' + jsq(eid) + '\')">Imprimir lista</button></div>';
    if (bloq) html += '<div class="avisos gris">' + SVG.candado + ' Evento cerrado: la compra solo se puede consultar.</div>';
    var vaciosC = serviciosDe(eid).filter(servicioVacio);
    if (vaciosC.length && !bloq) html += '<div class="avisos"><b>⚠︎ ' + plural(vaciosC.length, 'servicio sin menú', 'servicios sin menú') + '</b> (no cuentan en la compra). Toca para ponerlo:' +
      vaciosC.map(function (sv) { return '<button onclick="A.ir(\'/servicio/' + jsq(sv.id) + '\')">› ' + esc(cap(fechaLarga(sv.fecha))) + ' · ' + turnoN(sv.turno) + '</button>'; }).join('') + '</div>';
    if (!ids.length) html += '<div class="vacio" style="margin-bottom:12px">Aún no hay platos: la compra se calcula sola al poner los menús. Mientras, puedes apuntar líneas libres.</div>';
    if (ids.length) html += '<details class="pasos"' + (pl.pasos ? ' open' : '') + ' ontoggle="A.compraPasos(this.open)"><summary>Cómo se revisa</summary><div><b>1</b> Mira la despensa y marca cada línea: <span class="chip-m ok">✔ Hay</span> <span class="chip-m poco">◐ Poco</span> <span class="chip-m comprar">✖ Comprar</span></div>' +
      '<div><b>2</b> Ajusta la cantidad si hace falta y añade notas.</div><div><b>3</b> «Enviar pedido» manda solo lo marcado como Poco o Comprar.</div></details>';
    var porSec = {};
    ids.forEach(function (k) { var i = ingC(eid, k); if (!i) return; var gr = grupoCompra(i); porSec[gr] = (porSec[gr] || []).concat([k]); });
    var secs = Object.keys(porSec).sort(ordenGrupo), porP = compraPorProv(), todas = secs.concat([EXTRAS_SEC]);
    var peds = {}; if (porP) pedidosEvento(eid).forEach(function (x) { peds[x.g] = x; });
    var huerf = porP ? Object.keys(peds).filter(function (g) { return !peds[g].total; }) : [];
    if (huerf.length) html += '<div class="avisos"><b>⚠︎ Ya no sale nada para:</b> ' + huerf.map(function (g) { return esc(nomGrupoPed(g)) + pedidoHtml(eid, peds[g], bloq); }).join('') + '</div>';
    var nAb = todas.filter(function (x) { return pl.ab[x]; }).length;
    A._secsCompra = todas;
    if (ids.length) html += '<div class="segmento peq" style="margin-bottom:4px"><button class="' + (porP ? 'activo' : '') + '" onclick="A.compraPor(\'proveedor\')">Por proveedor</button><button class="' + (porP ? '' : 'activo') + '" onclick="A.compraPor(\'seccion\')">Por sección</button></div>';
    html += '<div class="plegar-todo">' + (nAb < todas.length ? '<button class="enlace" onclick="A.compraTodo(true)">Desplegar todo</button>' : '') +
      (nAb ? '<button class="enlace" onclick="A.compraTodo(false)">Plegar todo</button>' : '') + '</div>';
    secs.forEach(function (sec) {
      var g = porSec[sec].sort(function (a, b) { return ordenLinea(ingrediente(a), ingrediente(b)); }), secAnt = '';
      var hechas = g.filter(function (k) { return lineaCompra(eid, k).despensa; }).length, lista = hechas === g.length, abierto = !!pl.ab[sec];
      html += '<div class="tarjeta fina bloque-compra">' + cabCompra(eid, sec, nombreGrupo(sec), abierto, porP && peds[sec] && peds[sec].estado !== 'revisar' ? ETQ_PED[peds[sec].estado][0] : (lista ? '✓ ' : '') + hechas + ' de ' + g.length, porP && peds[sec] ? ETQ_PED[peds[sec].estado][1] === 'ok' : lista) + (!abierto ? '' : (porP ? pedidoHtml(eid, peds[sec], bloq) : '') + (porP && sec !== SIN_PROV && !bloq ? botonesProv(eid, sec) : '') + (porP && sec === SIN_PROV ? '<p class="sub peq">El proveedor se elige en la ficha de cada ingrediente.</p>' : '') + g.map(function (k) {
        var i = ingC(eid, k), r = lineaCompra(eid, k), t = tot[k];
        var pres = '';
        // 0.6.5: «Pedir a…» cuando hay más de un formato activo
        var iL = ingLinea(eid, k), fAct = formatosDe(iL).filter(function (f) { return f.activo !== false; });
        var pedirA = fAct.length > 1 ? '<label class="pedir-a sub peq">Pedir a <select' + (bloq ? ' disabled' : '') + ' onchange="A.compra(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',\'formato\',this.value)">' + fAct.map(function (f) {
          var pb = precioBase(f, i.unidad);
          return '<option value="' + (f.habitual ? '' : esc(f.id)) + '"' + ((i._formato || '') === (f.habitual ? '' : f.id) ? ' selected' : '') + '>' + esc((nombreProv(f.proveedor) || 'Sin proveedor') + ' · ' + (f.presentacion || '') + (pb != null ? ' · ' + euros(pb) + '/' + uBase(i.unidad) : '') + (f.habitual ? ' (habitual)' : '')) + '</option>';
        }).join('') + '</select></label>' : (i.proveedor ? '<span class="sub peq">' + esc(nombreProv(i.proveedor)) + '</span>' : '');
        var cambioMarca = r.marcaRecibida && i.marca && norm(r.marcaRecibida) !== norm(i.marca);
        var cabSec = porP && seccionDe(i) !== secAnt ? '<div class="sec-prov">' + esc(seccionDe(i)) + '</div>' : ''; secAnt = seccionDe(i);
        return cabSec + '<div class="compra2' + (r.hecho ? ' hecho' : '') + (r.despensa === 'hay' ? ' tengo' : '') + '">' +
          '<div class="c-cab"><label class="c-hecho"><input type="checkbox" aria-label="Comprado" ' + (r.hecho ? 'checked' : '') + (bloq ? ' disabled' : '') + ' onchange="A.compra(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',\'hecho\',this.checked)"></label>' +
          '<div class="c-nom"><span class="nom">' + esc(i.nombre) + '</span> ' + (i.alergenos.length ? iconosDe(i.alergenos, 'p') : '') +
          '<div class="sub peq">Necesario: <b>' + esc(cantidad(t.total, i.unidad)) + '</b>' + (i.presentacion ? ' <span class="sub">(' + esc(i.presentacion) + ')</span>' : '') + (costeLinea(t.total, i) != null ? ' · ≈ ' + euros(costeLinea(t.total, i)) : '') + (t.especial ? ' · incluye ración especial' : '') + (i.congelado ? ' · congelado' : '') + '</div>' +
          avisoPocoHtml(t.total, i) + pedirA + paraPlatosHtml(k, t) + (iL.id !== k ? '<div class="sub peq cambio-prod">En lugar de <b>' + esc((ingrediente(k) || {}).nombre || '') + '</b>, solo en esta compra</div>' : '') + (bloq ? '' : '<button type="button" class="enlace cambiar-prod" onclick="A.compraCambiar(\'' + jsq(eid) + '\',\'' + jsq(k) + '\')">Producto y proveedor ›</button>') + (ingSinConfirmar(iL) && !bloq ? (r.hecho ? '<div class="mira-etq"><b>Mira la etiqueta:</b> alérgenos sin comprobar. <button class="btn mini" onclick="A.alEtiqueta(\'' + jsq(iL.id) + '\')">' + (puedoConfirmarAl() ? 'Comprobar' : 'Ver') + '</button></div>' : '<div class="sub peq" style="color:#8A4B00">Al recibirlo, mirar la etiqueta (alérgenos)</div>') : '') + '</div></div>' +
          '<div class="c-desp">' + DESPENSA.map(function (d) {
            return '<button class="chip-m ' + d.clase + (r.despensa === d.id ? ' activo' : '') + '"' + (bloq ? ' disabled' : '') + ' onclick="A.compra(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',\'despensa\',\'' + d.id + '\')">' + d.txt + '</button>';
          }).join('') + '</div>' +
          (r.despensa && r.despensa !== 'hay' ? '<div class="dos c-det"><input class="entrada" ' + (bloq ? 'disabled ' : '') + 'value="' + esc(r.ajuste) + '" placeholder="Cantidad: ' + esc(pres || cantidad(t.total, i.unidad)) + '" onchange="A.compra(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',\'ajuste\',this.value)">' +
            '<input class="entrada" ' + (bloq ? 'disabled ' : '') + 'value="' + esc(r.nota) + '" placeholder="Nota (¿girasol para la freidora?)" onchange="A.compra(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',\'nota\',this.value)"></div>' : '') +
          (r.hecho ? '<div class="c-det"><input class="entrada" ' + (bloq ? 'disabled ' : '') + 'value="' + esc(r.marcaRecibida) + '" placeholder="Marca recibida' + (i.marca ? ' (habitual: ' + esc(i.marca) + ')' : '') + '" onchange="A.marcaRecibida(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',this.value)">' +
            '<input class="entrada" type="number" min="0" step="0.01" inputmode="decimal" ' + (bloq ? 'disabled ' : '') + 'value="' + (r.precioPagado || '') + '" placeholder="Precio por ' + esc(i.presentacion || 'unidad') + (i.precio ? ' (último: ' + euros(i.precio) + ')' : '') + '" onchange="A.precioRecibido(\'' + jsq(eid) + '\',\'' + jsq(k) + '\',this.value)">' +
            (cambioMarca ? '<p class="error-txt">Cambió la marca: revisa los alérgenos de la etiqueta.</p>' : '') + '</div>' : '') +
          '</div>';
      }).join('')) + '</div>';
    });
    var abEx = !!pl.ab[EXTRAS_SEC];
    html += '<div class="tarjeta fina bloque-compra">' + cabCompra(eid, EXTRAS_SEC, 'A elección de cocina y otros', abEx, extras.length ? plural(extras.length, 'línea', 'líneas') : '', true) + (!abEx ? '</div>' : (extras.length ? extras.map(function (x) {
      return '<div class="compra2' + (x.hecho ? ' hecho' : '') + '"><div class="c-cab"><label class="c-hecho"><input type="checkbox" ' + (x.hecho ? 'checked' : '') + (bloq ? ' disabled' : '') + ' onchange="A.extraHecho(\'' + jsq(x.id) + '\',this.checked)"></label>' +
        '<div class="c-nom' + (bloq ? '' : ' toca" onclick="A.editarExtra(\'' + jsq(eid) + '\',\'' + jsq(x.id) + '\')') + '"><span class="nom">' + esc(x.texto) + '</span> <span class="etiqueta ' + (x.origen === 'eleccion' ? 'modalidad' : 'borrador') + '">' + (x.origen === 'eleccion' ? 'a elección' : 'fuera de menú') + '</span>' +
        '<div class="sub peq">' + esc(x.cantidad || '') + (x.seccion ? ' · ' + esc(x.seccion) : '') + (x.nota ? ' · ' + esc(x.nota) : '') + '</div></div></div></div>';
    }).join('') : '<p class="sub peq">Fruta variada, cosas para ensaladas, desayunos…</p>') +
      (bloq ? '' : '<button class="enlace" onclick="A.editarExtra(\'' + jsq(eid) + '\',\'\')">+ Añadir línea libre</button>') + '</div>');
    if (!bloq) html += '<div class="fila-btns"><button class="btn borde" onclick="A.reiniciarCompra(\'' + jsq(eid) + '\')">Empezar de nuevo</button></div>';
    pintar(html);
  }
  /** Lista de la compra para imprimir y seguir a boli (0.5.6). Agrupada por sección hasta que haya proveedores. */
  function vCompraImprimir(eid) {
    var e = eventoU(eid);
    if (!e) { ir('/compras'); return; }
    titulo('Imprimir compra · ' + nombreEv(e), '/compras/' + eid);
    document.body.classList.add('modo-hoja');
    document.body.classList.add('modo-compra');
    var tot = calcularCompra(eid), porSec = {}, porP = compraPorProv();
    Object.keys(tot).forEach(function (k) {
      var i = ingC(eid, k), r = lineaCompra(eid, k); if (!i || r.despensa === 'hay') return;   // 0.6.5: con el formato elegido
      var gr = grupoCompra(i); (porSec[gr] = porSec[gr] || []).push({ i: i, r: r, t: tot[k] });
    });
    var extras = Datos.lista('extras').filter(function (x) { return x.evento === eid; });
    var html = '<div class="no-imprimir fila-btns" style="margin:0 0 12px"><button class="btn" onclick="A.imprimir()">Imprimir / Guardar PDF</button>' +
      '<button class="btn borde" onclick="A.ir(\'/compras/' + jsq(eid) + '\')">Volver a la compra</button></div>' +
      '<p class="no-imprimir sub peq">Salen las líneas que no están marcadas «Hay» en despensa, y las líneas libres. ' + (porP ? 'Una hoja por proveedor.' : 'Agrupadas por sección.') + ' Se cambia en la compra.</p>';
    var cabeza = '<div class="hc-cab"><div><div class="hc-t">Lista de la compra</div><div class="hc-g">' + esc(nombreEv(e)) + '</div>' +
      '<div class="hc-s">' + cap(fechaLarga(e.entrada)) + (e.salida !== e.entrada ? ' → ' + fechaLarga(e.salida) : '') + ' · ' + e.personas + ' personas</div></div>' +
      '<div class="hc-fecha">Impresa el ' + esc(fechaCorta(hoyT())) + '</div></div>';
    var cab = '<tr><th class="hc-c">Pedido</th><th class="hc-c">Recibido</th><th class="hc-prod">Producto</th><th class="hc-cant">Cantidad</th><th class="hc-boli hc-marca">Marca</th><th class="hc-boli hc-precio">Precio</th><th class="hc-boli hc-notasc">Notas</th></tr>';
    var firma = '<div class="hc-pie hc-firma">Pedido por: ____________________ Fecha: ___/___/______ &nbsp;&nbsp; Recibido por: ____________________ Fecha: ___/___/______</div>';
    var grupos = Object.keys(porSec).sort(ordenGrupo), hojas = [];
    grupos.forEach(function (sec) {
      var g = porSec[sec].sort(function (a, b) { return ordenLinea(a.i, b.i); }), pv = porP && sec !== SIN_PROV ? Datos.uno('proveedores', sec) : null;
      var datosP = pv ? [pv.contacto, pv.telefono, pv.telefono2, pv.correo, pv.diaPedido ? 'pedido: ' + pv.diaPedido : '', pv.plazoEntrega ? 'entrega: ' + pv.plazoEntrega : ''].filter(Boolean).join(' · ') : '';
      hojas.push('<div class="hc-dia">' + esc(nombreGrupo(sec)) + '</div>' + (datosP ? '<div class="hc-prov">' + esc(datosP) + '</div>' : '') + '<table class="hc-tabla hc-compra"><thead>' + cab + '</thead><tbody>' + g.map(function (x) {
        var cant = x.r.ajuste || cantidad(x.t.total, x.i.unidad);
        return '<tr><td class="hc-c">☐</td><td class="hc-c">☐</td><td>' + esc(x.i.nombre) + (x.t.especial ? ' <span class="hc-mod">ración especial</span>' : '') +
          (x.t.platos && x.t.platos.length ? '<div class="hc-para">Para: ' + esc(x.t.platos.map(paraTexto).join(' · ')) + '</div>' : '') +
          (porP ? (x.i.presentacion ? '<div class="hc-para">' + esc(x.i.presentacion) + '</div>' : '') : x.i.proveedor ? '<div class="hc-para">' + esc(nombreProv(x.i.proveedor)) + (x.i.presentacion ? ' · ' + esc(x.i.presentacion) : '') + '</div>' : '') +
          (ingSinConfirmar(ingrediente(x.i.id)) ? '<div class="hc-nota">⚠ Al recibir, mirar la etiqueta (alérgenos)</div>' : '') +
          (x.r.nota ? '<div class="hc-nota">' + esc(x.r.nota) + '</div>' : '') + '</td><td>' + esc(cant) + '</td><td class="hc-boli">' + esc(x.i.marca || '') + '</td><td class="hc-boli">' +
          (x.i.precio ? '<span class="hc-nota">' + euros(x.i.precio) + '</span>' : '') + '</td><td class="hc-boli"></td></tr>';
      }).join('') + '</tbody></table>');
    });
    if (extras.length) hojas.push('<div class="hc-dia">Líneas libres</div><table class="hc-tabla hc-compra"><thead>' + cab + '</thead><tbody>' + extras.map(function (x) {
      return '<tr><td class="hc-c">☐</td><td class="hc-c">☐</td><td>' + esc(x.texto) + (x.nota ? '<div class="hc-nota">' + esc(x.nota) + '</div>' : '') + '</td><td>' + esc(x.cantidad || '') + '</td><td class="hc-boli"></td><td class="hc-boli"></td><td class="hc-boli"></td></tr>';
    }).join('') + '</tbody></table>');
    if (!Object.keys(porSec).length && !extras.length) hojas.push('<div class="vacio">No hay nada que comprar en esta lista.</div>');
    // 0.7.0: por proveedor, una hoja para cada uno (con su cabecera y su firma); por sección, todo seguido
    html += porP ? hojas.map(function (h) { return '<div class="hoja-cocina hoja-prov">' + cabeza + h + firma + '</div>'; }).join('') : '<div class="hoja-cocina">' + cabeza + hojas.join('') + firma + '</div>';
    pintar(html);
  }
  function editarExtra(eid, xid) {
    var x = xid ? Datos.uno('extras', xid) : null;
    modal(x ? 'Línea libre' : 'Nueva línea libre',
      '<label class="campo"><span>Qué</span><input class="entrada" id="xTxt" value="' + esc(x ? x.texto : '') + '" placeholder="Fruta variada"></label>' +
      '<div class="dos"><label class="campo"><span>Cantidad</span><input class="entrada" id="xCant" value="' + esc(x ? x.cantidad : '') + '" placeholder="para 37 × 3 servicios"></label>' +
      '<label class="campo"><span>Sección</span><input class="entrada" id="xSec" value="' + esc(x ? x.seccion : '') + '"></label></div>' +
      '<label class="campo"><span>Tipo</span><select class="entrada" id="xOri"><option value="eleccion"' + (x && x.origen === 'eleccion' ? ' selected' : '') + '>A elección de cocina</option><option value="otros"' + (x && x.origen === 'otros' ? ' selected' : '') + '>Fuera de menú (desayunos, meriendas, despensa)</option></select></label>' +
      '<label class="campo"><span>Nota</span><input class="entrada" id="xNota" value="' + esc(x ? x.nota : '') + '"></label>' +
      '<p class="error-txt" id="xErr" hidden></p><div class="fila-btns">' + (x ? '<button class="btn peligro" id="xBorrar">Quitar</button>' : '') + '<button class="btn" id="xOk">Guardar</button></div>');
    desplegable('xSec', categorias);
    $('#xOk').onclick = function () {
      var t = $('#xTxt').value.trim();
      if (!t) { var er = $('#xErr'); er.textContent = 'Escribe qué hay que comprar.'; er.hidden = false; return; }
      var reg = x ? clonar(x) : { evento: eid, hecho: false };
      reg.texto = t; reg.cantidad = $('#xCant').value.trim(); reg.seccion = $('#xSec').value.trim(); reg.origen = $('#xOri').value; reg.nota = $('#xNota').value.trim();
      Datos.poner('extras', reg);
      cerrar(); renderQuieto();
    };
    if (x) $('#xBorrar').onclick = function () { Datos.borrar('extras', x.id); cerrar(); renderQuieto(); };
  }
  function textoCompra(eid) {
    var e = eventoU(eid), tot = calcularCompra(eid);
    var t = '🛒 PEDIDO · ' + e.grupo + '\n' + cap(fechaLarga(e.entrada)) + (e.salida !== e.entrada ? ' → ' + fechaLarga(e.salida) : '') + ' · ' + e.personas + ' personas\n';
    var porSec = {}, sinRevisar = 0;
    Object.keys(tot).forEach(function (k) {
      var i = ingC(eid, k), r = lineaCompra(eid, k); if (!i) return;
      if (!r.despensa) sinRevisar++;
      if (r.despensa !== 'poco' && r.despensa !== 'comprar') return;
      var linea = '• ' + i.nombre + ': ' + (r.ajuste || cantidad(tot[k].total, i.unidad)) + (i.presentacion ? ' (' + i.presentacion + ')' : '') + (i.proveedor ? ' · ' + nombreProv(i.proveedor) : '') + (r.despensa === 'poco' ? ' (queda poco)' : '') + (r.nota ? ' — ' + r.nota : '');
      porSec[seccionDe(i)] = (porSec[seccionDe(i)] || []).concat([linea]);
    });
    Datos.lista('extras').filter(function (x) { return x.evento === eid && !x.hecho; }).forEach(function (x) {
      var sec = x.seccion || 'Otros';
      porSec[sec] = (porSec[sec] || []).concat(['• ' + x.texto + (x.cantidad ? ': ' + x.cantidad : '') + (x.nota ? ' — ' + x.nota : '')]);
    });
    Object.keys(porSec).sort(ordenCategoria).forEach(function (sec) {
      t += '\n' + sec.toUpperCase() + '\n' + porSec[sec].join('\n') + '\n';
    });
    if (!Object.keys(porSec).length) t += '\n(Nada marcado para comprar)\n';
    return { texto: t, sinRevisar: sinRevisar };
  }
  /** 0.7.0: pedido de un solo proveedor, escrito para él (sin el nombre del grupo ni «queda poco»). */
  function textoProv(eid, pid) {
    var e = eventoU(eid), tot = calcularCompra(eid), l = [], sin = 0;
    Object.keys(tot).forEach(function (k) {
      var i = ingC(eid, k), r = lineaCompra(eid, k); if (!i || i.proveedor !== pid) return;
      if (!r.despensa) sin++;
      if (r.despensa === 'poco' || r.despensa === 'comprar') l.push({ i: i, t: '• ' + i.nombre + ': ' + (r.ajuste || cantidad(tot[k].total, i.unidad)) + (i.presentacion ? ' (' + i.presentacion + ')' : '') + (i.marca ? ' · ' + i.marca : '') + (r.nota ? ' — ' + r.nota : '') });
    });
    l.sort(function (a, b) { return ordenLinea(a.i, b.i); });
    return { n: l.length, sinRevisar: sin, asunto: 'Pedido · ' + CONFIG.NOMBRE_CASA, texto: 'Pedido de ' + CONFIG.NOMBRE_CASA + '\nPara el ' + fechaLarga(e.entrada) + '\n\n' + l.map(function (x) { return x.t; }).join('\n') + '\n\nGracias.' };
  }
  function preguntarEnviado(eid, pid) {
    var x = pedidosEvento(eid).filter(function (y) { return y.g === pid; })[0];
    if (!puedoProveedores() || !x || x.sinRev || (x.estado !== 'preparado' && x.estado !== 'reenviar') || !$('#modal').hidden) return;
    confirmar('¿Has enviado el pedido a ' + nombreProv(pid) + '? Queda anotado con tu nombre y la fecha.', 'Sí, marcar enviado', function () { A.pedEstado(eid, pid, 'enviado'); });
  }
  function pedirProv(eid, pid, via) {
    var p = Datos.uno('proveedores', pid), r = textoProv(eid, pid); if (!p) return;
    if (!r.n) { toast('Marca antes lo que hay que pedir a ' + p.nombre + ' («Poco» o «Comprar»).'); return; }
    function enviar() {
      setTimeout(function () { preguntarEnviado(eid, pid); }, via === 'copiar' ? 400 : 900);   // 0.8.0: la app no puede saber si se llegó a enviar
      if (via === 'copiar') { copiarTexto(r.texto); return; }
      var u = via === 'correo' ? 'mailto:' + encodeURIComponent(p.correo).replace('%40', '@') + '?subject=' + encodeURIComponent(r.asunto) + '&body=' + encodeURIComponent(r.texto)
        : 'https://wa.me/' + (telWhats(p.telefono) || telWhats(p.telefono2)) + '?text=' + encodeURIComponent(r.texto);
      if (via === 'correo') location.href = u; else window.open(u, '_blank', 'noopener');
    }
    if (r.sinRevisar) confirmar(plural(r.sinRevisar, 'línea de ' + p.nombre + ' está', 'líneas de ' + p.nombre + ' están') + ' sin revisar y no saldrán en el pedido. ¿Seguir?', 'Seguir', enviar); else enviar();
  }
  // =====================================================================
  // PRECIOS (0.7.0)
  // =====================================================================
  function preciosPagados(iid) {
    return Datos.lista('compras').filter(function (c) { return c.ing === iid && c.precioPagado > 0; }).sort(function (a, b) { return a.pagadoEl < b.pagadoEl ? 1 : -1; });
  }
  function vPrecios() {
    titulo('Precios', '/compras');
    var todos = Datos.lista('ingredientes'), pag = {};
    Datos.lista('compras').forEach(function (c) { if (c.precioPagado > 0) pag[c.ing] = 1; });
    var filas = todos.map(function (i) {
      var f = formatosDe(i).filter(function (x) { return x.activo !== false; }).map(function (x) { return { f: x, b: precioBase(x, i.unidad) }; }).filter(function (x) { return x.b != null; }).sort(function (a, b) { return a.b - b.b; });
      return { i: i, f: f };
    });
    var con = filas.filter(function (x) { return x.f.length || pag[x.i.id]; }), vario = con.filter(function (x) { return x.f.length > 1; });
    var mejor = vario.filter(function (x) { var h = x.f.filter(function (y) { return y.f.habitual; })[0]; return h && h.b > x.f[0].b + 1e-9; });
    var fl = estado.preciosFiltro || 'todos';
    var html = '<p class="sub">' + con.length + ' de ' + todos.length + ' ingredientes tienen precio. El precio se pone con «Pasar factura», en la ficha o al recibir el pedido.</p>' +
      '<div class="chips" style="margin-bottom:10px">' + [['todos', 'Todos', con.length], ['varios', 'Con varios precios', vario.length], ['mejor', 'Hay uno más barato', mejor.length]].map(function (x) { return '<button class="chip' + (fl === x[0] ? ' activo' : '') + '" onclick="A.preciosFiltro(\'' + x[0] + '\')">' + x[1] + ' (' + x[2] + ')</button>'; }).join('') + '</div>' +
      '<input class="entrada" id="buscaPre" placeholder="Buscar ingrediente…" style="margin-bottom:10px"><div id="listaPre"></div>';
    pintar(html);
    function lista(q) {
      q = norm(q); var base = fl === 'varios' ? vario : fl === 'mejor' ? mejor : con, h = '', ab = estado.arbolPre || (estado.arbolPre = {});
      categoriasConUsadas(todos).forEach(function (cat) {
        var g = base.filter(function (x) { return (x.i.categoria || 'Otros') === cat && (!q || norm(x.i.nombre).indexOf(q) >= 0); }).sort(function (a, b) { return a.i.nombre.localeCompare(b.i.nombre, 'es'); });
        if (!g.length) return;
        var a1 = !!q || fl !== 'todos' || ab.n1 === cat;
        h += '<button class="nodo n1' + (a1 ? ' abierto' : '') + '" aria-expanded="' + a1 + '" onclick="A.preciosCat(\'' + jsq(cat) + '\')"><span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(cat) + '</b></span><span class="nodo-res"><span class="r ok">' + g.length + '</span></span></button>';
        if (a1) h += '<div class="rama">' + g.map(function (x) {
          var pg = preciosPagados(x.i.id).slice(0, 4);
          return '<div class="precio-ing"><button class="enlace" onclick="A.ir(\'/ingrediente/' + jsq(x.i.id) + '\')">' + esc(x.i.nombre) + ' ›</button>' + x.f.map(function (y, n) {
            return '<div class="precio-f"><span class="izq">' + esc(nombreProv(y.f.proveedor) || 'Sin proveedor') + ' <span class="sub peq">' + esc([y.f.presentacion, euros(y.f.precio), y.f.precioFecha ? fechaCorta(y.f.precioFecha) : ''].filter(Boolean).join(' · ')) + '</span>' +
              (x.f.length > 1 && n === 0 ? ' <span class="etiqueta modalidad">más barato</span>' : '') + (x.f.length > 1 && y.f.habitual ? ' <span class="etiqueta ok">habitual</span>' : '') + '</span><b>' + euros(y.b) + '/' + uBase(x.i.unidad) + '</b></div>';
          }).join('') + (pg.length ? '<div class="sub peq">Pagado: ' + pg.map(function (c) { var ev = evento(c.evento); return esc(euros(c.precioPagado) + (c.pagadoPres ? ' ' + c.pagadoPres : '') + (c.pagadoA ? ' · ' + nombreProv(c.pagadoA) : '') + ' (' + fechaCorta(c.pagadoEl) + (ev ? ', ' + nombreEv(ev) : '') + ')'); }).join(' ← ') + '</div>' : '') + '</div>';
        }).join('') + '</div>';
      });
      $('#listaPre').innerHTML = h ? '<div class="arbol">' + h + '</div>' : '<div class="vacio">No hay precios que mostrar.</div>';
    }
    $('#buscaPre').value = estado.buscaPre || ''; lista(estado.buscaPre || '');
    $('#buscaPre').oninput = function () { estado.buscaPre = this.value; lista(this.value); };
    A._listaPre = lista;
  }
  function compartir(eid) {
    var r = textoCompra(eid);
    function enviar() {
      if (navigator.share) {
        navigator.share({ title: 'Pedido', text: r.texto }).catch(function (e) { if (!e || e.name !== 'AbortError') copiarTexto(r.texto); });
        return;
      }
      copiarTexto(r.texto);
    }
    if (r.sinRevisar) confirmar(plural(r.sinRevisar, 'línea está', 'líneas están') + ' sin revisar en despensa y no saldrán en el pedido. ¿Enviar de todas formas?', 'Enviar', enviar);
    else enviar();
  }
  function copiarTexto(t) {
    try {
      navigator.clipboard.writeText(t).then(function () { toast('Pedido copiado: pégalo en WhatsApp o en un correo'); },
        function () { mostrarTexto(t); });
    } catch (e) { mostrarTexto(t); }
  }
  function mostrarTexto(t) { modal('Pedido', '<textarea class="entrada" style="min-height:300px" readonly>' + esc(t) + '</textarea><p class="sub peq">Selecciona y copia el texto.</p>'); }

  // =====================================================================
  // PANEL
  // =====================================================================
  function kpi(t, v, sub) { return '<div class="kpi"><span class="kpi-t">' + esc(t) + '</span><span class="kpi-v">' + v + '</span>' + (sub ? '<span class="kpi-s">' + esc(sub) + '</span>' : '') + '</div>'; }
  function barras(datos, opc) {
    opc = opc || {};
    var max = Math.max.apply(null, datos.map(function (d) { return d.v; }).concat([1]));
    return '<div class="barras">' + datos.map(function (d) {
      return '<div class="barra-f"' + (d.acc ? ' onclick="' + d.acc + '" style="cursor:pointer"' : '') + '><span class="b-et">' + esc(d.t) + '</span><span class="b-pista"><span class="b-val" style="width:' + Math.max(2, Math.round(d.v / max * 100)) + '%' + (opc.color ? ';background:' + opc.color : '') + '"></span></span><span class="b-num">' + num(d.v) + '</span></div>';
    }).join('') + '</div>';
  }
  function columnas(datos) {
    var max = Math.max.apply(null, datos.map(function (d) { return d.v; }).concat([1]));
    return '<div class="columnas">' + datos.map(function (d) {
      return '<div class="col"><span class="c-num">' + (d.v ? num(d.v) : '') + '</span><span class="c-barra" style="height:' + Math.round(d.v / max * 100) + '%"></span><span class="c-et">' + esc(d.t) + '</span></div>';
    }).join('') + '</div>';
  }

  function periodoActual() {
    var hoy = hoyT(), a = estado.anio || +hoy.slice(0, 4), p = estado.periodo;
    if (p === 'mes') return { desde: hoy.slice(0, 8) + '01', hasta: fechaT(new Date(+hoy.slice(0, 4), +hoy.slice(5, 7), 0)), txt: cap(MESES[+hoy.slice(5, 7) - 1]) + ' ' + hoy.slice(0, 4) };
    if (p === 'trimestre') { var m = +hoy.slice(5, 7) - 1, q = Math.floor(m / 3); return { desde: hoy.slice(0, 4) + '-' + ('0' + (q * 3 + 1)).slice(-2) + '-01', hasta: fechaT(new Date(+hoy.slice(0, 4), q * 3 + 3, 0)), txt: (q + 1) + 'º trimestre ' + hoy.slice(0, 4) }; }
    if (p === 'todo') return { desde: '0000-01-01', hasta: '9999-12-31', txt: 'Todo' };
    return { desde: a + '-01-01', hasta: a + '-12-31', txt: 'Año ' + a };
  }

  // ---------- Próximos servicios (0.5.4): árbol Evento › Día › Comida/Cena con lo que falta ----------
  function faltaServicio(s, e) {
    var conT = eventoConTurnos(e);
    return { menu: servicioVacio(s), coc: conT && estadoTurno(s.id).estado === 'libre', ayuda: conT && !!ayudaDe(s.id) };
  }
  function chipsFalta(items) {
    var m = 0, c = 0, a = 0;
    items.forEach(function (x) { if (x.f.menu) m++; if (x.f.coc) c++; if (x.f.ayuda) a++; });
    var h = '';
    if (m) h += '<span class="r pend">' + m + ' sin menú</span>';
    if (c) h += '<span class="r libre">' + c + ' sin cocinera</span>';
    if (a) h += '<span class="r ayuda">✋ ' + (a > 1 ? a + ' piden' : 'pide') + ' ayuda</span>';
    return h || '<span class="r ok" aria-label="Todo preparado">✓</span>';
  }
  function htmlProximos() {
    var hoy = hoyT(), lim = sumaDias(hoy, 14), ab = estado.arbolPanel || (estado.arbolPanel = {});
    var hor = Datos.horarios() || {}, migas = [], arbol = '';
    var evs = Datos.lista('eventos').filter(function (e) { return eventoConMenu(e) && !esSeguidor(e.id) && e.salida >= hoy && e.entrada <= lim; }).map(evU)
      .sort(function (a, b) { return a.entrada !== b.entrada ? (a.entrada < b.entrada ? -1 : 1) : (norm(a.grupo) < norm(b.grupo) ? -1 : 1); });
    function nodoP(niv, k, tit, sub, chips, abierto) {
      return '<button class="nodo n' + niv + (abierto ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + abierto + '" onclick="A.arbolPanel(' + niv + ',\'' + jsq(k) + '\')">' +
        '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(tit) + '</b>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</span>' +
        '<span class="nodo-res">' + chips + '</span></button>';
    }
    function hojaP(x, e) {
      var s = x.s, abierto = ab.serv === s.id, conT = eventoConTurnos(evento(s.evento));
      if (abierto) migas.push(turnoN(s.turno));
      var tags = (x.f.menu ? '<span class="etq-mini pend">Sin menú</span>' : '') + (x.f.coc ? '<span class="etq-mini libre">Sin cocinera</span>' : '') + (x.f.ayuda ? ETQ_AYUDA : '');
      if (!tags) tags = '<span class="etq-mini ok">✓ Preparado</span>';
      var h = '<div class="hoja-serv' + (abierto ? ' abierto' : '') + '">' +
        '<button class="nodo n3 serv ' + s.turno + (abierto ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + abierto + '" onclick="A.arbolPanel(9,\'' + jsq(s.id) + '\')">' +
        '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(turnoN(s.turno) + (hor[s.turno] ? ' ' + hor[s.turno] : '')) + '</b><span class="tags">' + tags + '</span></span>' +
        '<span class="rac">' + num(racionesServicio(s)) + ' rac.</span></button>';
      if (abierto) {
        var esp = (s.especiales || []).map(function (z) { return z.comensal; });
        var com = comensalesServ(s);
        var pl = platosServicio(s).map(function (y) { return nombrePlato(y.id); });
        h += '<div class="ficha-turno">' +
          '<div class="linea"><span class="sub">Raciones</span><span>' + num(racionesServicio(s)) + (esp.length ? ' · ' + plural(esp.length, 'especial', 'especiales') + ' (' + esc(esp.join(', ')) + ')' : '') + '</span></div>' +
          '<div class="linea"><span class="sub">Alergias</span><span>' + (com.length ? com.map(function (c) { return '<b>' + esc(c.cod) + '</b>: ' + esc(textoAlComensal(c)); }).join(' · ') : 'Ninguna') + '</span></div>' +
          '<div class="linea"><span class="sub">Menú</span><span>' + (pl.length ? esc(pl.join(' · ')) : '<span class="ambar">Sin menú asignado</span>') + '</span></div>' +
          '<div class="linea"><span class="sub">Cocina</span><span>' + (conT ? esc(textoTurno(s.id).txt) : 'Evento provisional: aún sin turnos') + '</span></div>' +
          '<div class="fila-btns"><button class="btn" onclick="A.ir(\'/servicio/' + jsq(s.id) + '\')">' + (pl.length ? 'Abrir el menú' : 'Poner el menú') + '</button>' +
          (conT ? '<button class="btn borde" onclick="A.verTurno(\'' + jsq(s.id) + '\')">Ver en Turnos</button>' : '') + '</div></div>';
      }
      return h + '</div>';
    }
    evs.forEach(function (e) {
      var items = serviciosDe(e.id).filter(function (s) { return s.fecha >= hoy && (s.turno === 'comida' || s.turno === 'cena'); })
        .map(function (s) { return { s: s, f: faltaServicio(s, evento(s.evento)) }; });
      if (!items.length) return;
      var k1 = e.id, ab1 = ab.n1 === k1;
      if (ab1) migas.push(nombreEv(e));
      arbol += nodoP(1, k1, nombreEv(e), rango(e) + ' · ' + e.personas + ' pers.' + (e.estado === 'Provisional' ? ' · provisional' : ''), chipsFalta(items), ab1);
      if (!ab1) return;
      arbol += '<div class="rama" role="group">';
      var dias = [], ix = {};
      items.forEach(function (x) { if (!ix[x.s.fecha]) { ix[x.s.fecha] = { f: x.s.fecha, items: [] }; dias.push(ix[x.s.fecha]); } ix[x.s.fecha].items.push(x); });
      dias.forEach(function (d) {
        var k2 = k1 + '|' + d.f, ab2 = ab.n2 === k2;
        if (ab2) migas.push(cap(fechaCorta(d.f)));
        var sub = d.items.map(function (x) { return turnoN(x.s.turno) + ' ' + num(racionesServicio(x.s)); }).join(' · ') + ' rac.';
        arbol += nodoP(2, k2, cap(fechaLarga(d.f)), sub, chipsFalta(d.items), ab2);
        if (ab2) arbol += '<div class="rama" role="group">' + d.items.map(function (x) { return hojaP(x, e); }).join('') + '</div>';
      });
      arbol += '</div>';
    });
    var html = '<h3>Próximos servicios</h3>';
    if (!arbol) return html + '<div class="vacio">No hay comidas ni cenas en las dos próximas semanas.</div>';
    if (migas.length) html += '<div class="migas" aria-label="Dónde estás">' + migas.map(esc).join(' <span aria-hidden="true">›</span> ') + '</div>';
    return html + '<div class="arbol" role="tree">' + arbol + '</div><p class="sub peq" style="margin:6px 0 0">Eventos de las dos próximas semanas. Toca para ver días, comidas y cenas.</p>';
  }

  // ===== 0.8.3 · Panel: servicios por cocinera (comidas y cenas hechas y previstas) =====
  function periodoCoc() {
    var ant = estado.periodo, an = estado.anio;
    estado.periodo = estado.perCoc || 'mes'; estado.anio = null;
    var p = periodoActual();
    estado.periodo = ant; estado.anio = an;
    return p;
  }
  function datosCocineras() {
    var per = periodoCoc(), hoy = hoyT(), ix = {}, libres = nuevo('', 'Sin cubrir');
    function nuevo(id, nombre) { return { id: id, nombre: nombre, comida: 0, cena: 0, pend: 0, finde: 0, hechos: 0, total: 0, ultimo: '' }; }
    function suma(x, s, pendiente) {
      x.total++;
      if (pendiente) x.pend++; else x[s.turno]++;
      if ([0, 6].indexOf(fechaD(s.fecha).getDay()) >= 0) x.finde++;
      if (s.fecha < hoy) x.hechos++; else if (s.fecha > x.ultimo) x.ultimo = s.fecha;
    }
    personasEquipo().forEach(function (p) { if (p.papel === 'cocinera') ix[p.id] = nuevo(p.id, p.nombre); });
    var vistas = {};   // 0.9.0: una comida o cena cuenta una vez, aunque coman varias reservas
    serviciosVivos().forEach(function (s) {
      if ((s.turno !== 'comida' && s.turno !== 'cena') || s.fecha < per.desde || s.fecha > per.hasta || !eventoConTurnos(evento(s.evento))) return;
      if (vistas[claveFranja(s.id)]) return; vistas[claveFranja(s.id)] = 1;
      var et = estadoTurno(s.id);
      if (et.estado === 'libre') { if (s.fecha >= hoy) suma(libres, s, false); return; }
      et.turnos.forEach(function (t) { suma(ix[t.persona] = ix[t.persona] || nuevo(t.persona, t.nombre), s, et.estado !== 'confirmado'); });
    });
    var l = Object.keys(ix).map(function (k) { return ix[k]; }).sort(function (a, b) { return b.total - a.total || (norm(a.nombre) < norm(b.nombre) ? -1 : 1); });
    return { per: per, personas: l, libres: libres };
  }
  function htmlPanelCocineras() {
    var d = datosCocineras(), sel = estado.perCoc || 'mes';
    var filas = d.personas.concat(d.libres.total ? [d.libres] : []);
    var max = filas.reduce(function (m, x) { return Math.max(m, x.total); }, 1);
    function tramo(n, cl, uno, varios) { return n ? '<span class="tr ' + cl + '" style="flex-basis:' + (n / max * 100).toFixed(2) + '%">' + n + ' ' + (n === 1 ? uno : varios) + '</span>' : ''; }
    return '<h3>Servicios por cocinera</h3><div class="tarjeta fina por-coc"><div class="chips">' + [['mes', 'Este mes'], ['trimestre', 'Trimestre'], ['anio', 'Año'], ['todo', 'Todo']].map(function (x) {
      return '<button class="chip' + (sel === x[0] ? ' activo' : '') + '" aria-pressed="' + (sel === x[0]) + '" onclick="A.perCoc(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join('') + '</div><p class="sub peq per">' + esc(d.per.txt) + ' · comidas y cenas, hechas y previstas</p>' + filas.map(function (x) {
      var sub = x.total ? [x.hechos ? plural(x.hechos, 'hecho', 'hechos') : '', x.total - x.hechos ? plural(x.total - x.hechos, 'previsto', 'previstos') : '', x.finde ? x.finde + ' en fin de semana' : ''].filter(Boolean).join(' · ') : 'Sin servicios en este periodo';
      if (!x.id) sub = x.finde ? x.finde + ' en fin de semana' : '';
      return '<button class="coc" onclick="A.verCocinera(\'' + jsq(x.id) + '\',\'' + x.ultimo + '\')"><span class="coc-cab"><b>' + esc(x.nombre) + ' ›</b><b>' + x.total + '</b></span>' +
        (x.total ? '<span class="coc-barra">' + tramo(x.comida, x.id ? 'comida' : 'libre', 'comida', 'comidas') + tramo(x.cena, x.id ? 'cena' : 'libre', 'cena', 'cenas') + tramo(x.pend, 'pend', 'por confirmar', 'por confirmar') + '</span>' : '') +
        (sub ? '<span class="sub peq">' + esc(sub) + '</span>' : '') + '</button>';
    }).join('') + '</div>';
  }

  function vPanel() {
    titulo('Panel');
    var hoy = hoyT();
    var av = listaAvisos().filter(function (i) { return i.tipo !== 'sinMenu'; });   // «sin menú» va en «Próximos servicios»
    var html = '<div class="panel-cab"><b>Panel · Casa María Madre</b><span class="sub peq">Menús, alergias y compra. Se actualiza solo.</span></div>' + htmlProblemaGestor() + htmlNoche();

    var evVivos = Datos.lista('eventos');
    var svVivos = serviciosVivos();
    var prox14 = evVivos.filter(function (e) { return eventoConMenu(e) && e.salida >= hoy && e.entrada <= sumaDias(hoy, 14); });
    var rac7 = 0;
    svVivos.forEach(function (s) {
      var e = evento(s.evento);
      if (e && eventoConMenu(e) && s.fecha >= hoy && s.fecha <= sumaDias(hoy, 7)) rac7 += racionesServicio(s);
    });
    var sinEnviar = prox14.filter(function (e) {
      if (pedidoMarcado(e.id)) return false;   // 0.6.8
      var tot = calcularCompra(e.id), ids = Object.keys(tot);
      return ids.length && ids.some(function (k) { return !lineaCompra(e.id, k).despensa; });
    }).length;
    html += '<div class="kpis">' + kpi('Eventos (14 días)', prox14.length) + kpi('Raciones (7 días)', num(rac7)) + kpi('Avisos', av.length) + kpi('Compras sin revisar', sinEnviar) + '</div>';
    var venc = vencidosTodos();
    if (venc.length) html += '<div class="barra-roja">⏰ <b>Esta tarea debería estar hecha:</b>' + venc.map(function (x) {
      return '<button onclick="A.ir(\'/evento/' + jsq(x.e.id) + '\')">' + esc(nombreEv(x.e)) + ' · ' + x.h.n + ' (' + fechaCorta(x.h.f) + ')</button>';
    }).join('') + '</div>';
    var pron = prontosTodos();
    if (pron.length) html += '<div class="barra-ambar">⏳ <b>Vence pronto:</b>' + pron.map(function (x) {
      return '<button onclick="A.ir(\'/evento/' + jsq(x.e.id) + '\')">' + esc(nombreEv(x.e)) + ' · ' + x.h.n + ' (vence ' + x.h.pronto + ')</button>';
    }).join('') + '</div>';
    html += htmlAvisos(av);

    html += htmlProximos();
    html += htmlPanelCocineras();

    var semana = evVivos.filter(function (e) { return eventoConMenu(e) && !esSeguidor(e.id) && e.salida >= hoy && e.entrada <= sumaDias(hoy, 7); });
    if (semana.length) html += '<h3>Carteles para la puerta (esta semana)</h3><div class="tarjeta fina">' + semana.map(function (e) {
      return '<div class="fila toca" onclick="A.ir(\'/cartel/' + jsq(e.id) + '\')"><span class="izq"><b>' + esc(nombreEv(e)) + '</b><br><span class="sub">' + rango(e) + '</span></span><span class="der">Cartel ›</span></div>';
    }).join('') + '</div>';

    html += '<h3>Estadísticas</h3><div class="tarjeta fina"><div class="fila toca" id="verEst" onclick="A.ir(\'/estadisticas\')"><span class="izq"><b>Ver las estadísticas</b><br><span class="sub">Raciones, platos más servidos, cómo fue al servir, alergias, coste' + (veOpiniones() ? ' y valoraciones' : '') + '</span></span><span class="der">›</span></div></div>';
    pintar(html);
  }

  /** 0.16.0: las estadísticas, en su pantalla. El Panel queda para lo de hoy. */
  function vEstadisticas() {
    titulo('Estadísticas', '/panel');
    var hoy = hoyT(), svVivos = serviciosVivos(), html = '';
    var per = periodoActual();
    var anios = {};
    eventosTodos().forEach(function (e) { anios[e.entrada.slice(0, 4)] = 1; });
    anios[hoy.slice(0, 4)] = 1;
    html += '<div class="tarjeta fina"><div class="chips">' + [['mes', 'Este mes'], ['trimestre', 'Trimestre'], ['anio', 'Año'], ['todo', 'Todo']].map(function (x) {
      return '<button class="chip' + (estado.periodo === x[0] ? ' activo' : '') + '" onclick="A.periodo(\'' + x[0] + '\')">' + x[1] + '</button>';
    }).join('') + (estado.periodo === 'anio' ? '<select class="entrada" style="width:auto;min-height:36px;padding:4px 8px" onchange="A.anio(this.value)">' + Object.keys(anios).sort().map(function (a) {
      return '<option' + (String(estado.anio || hoy.slice(0, 4)) === a ? ' selected' : '') + '>' + a + '</option>';
    }).join('') + '</select>' : '') + '</div><p class="sub peq" style="margin:6px 0 0">' + esc(per.txt) + ' · cuenta los servicios con menú de eventos no cancelados.</p></div>';

    var servs = svVivos.filter(function (s) { var e = evento(s.evento); return e && eventoConMenu(e) && s.fecha >= per.desde && s.fecha <= per.hasta; });
    var evs = {}, personas = 0, raciones = 0, especiales = 0, usoPlato = {}, usoFam = {}, porMes = {};
    servs.forEach(function (s) {
      var e = evento(s.evento), v = vistaServicio(s);
      comenEn(s).forEach(function (id) { if (!evs[id]) { evs[id] = 1; personas += Number(evento(id).personas) || 0; } });
      if (!v.filas.length) return;
      raciones += v.racionesServicio;
      especiales += v.especiales.length;
      porMes[s.fecha.slice(0, 7)] = (porMes[s.fecha.slice(0, 7)] || 0) + v.racionesServicio;
      v.filas.forEach(function (x) { usoPlato[x.id] = (usoPlato[x.id] || 0) + 1; if (x.curso !== 'postre' || x.familia) usoFam[x.familia || ''] = (usoFam[x.familia || ''] || 0) + 1; });
    });
    html += '<div class="kpis">' + kpi('Eventos', Object.keys(evs).length) + kpi('Personas', num(personas, 0)) + kpi('Servicios', servs.length) + kpi('Raciones', num(raciones)) + '</div>';

    var meses = Object.keys(porMes).sort();
    if (meses.length) {
      html += '<div class="tarjeta"><h2 class="g-t">Raciones por mes</h2>' + columnas(meses.map(function (m) { return { t: MESES_C[+m.slice(5, 7) - 1] + (meses.length > 12 ? ' ' + m.slice(2, 4) : ''), v: porMes[m] }; })) + '</div>';
    }
    var top = Object.keys(usoPlato).map(function (pid) { return { t: nombrePlato(pid), v: usoPlato[pid], acc: "A.ir('/plato/" + jsq(pid) + "')" }; }).sort(function (a, b) { return b.v - a.v; }).slice(0, 8);
    if (top.length) html += '<div class="tarjeta"><h2 class="g-t">Platos más servidos</h2>' + barras(top) + '</div>';

    var fams = familias().filter(function (f) { return !f.postre; }).map(function (f) { return { t: f.nombre, v: usoFam[f.id] || 0 }; });
    if (usoFam['']) fams = fams.concat([{ t: 'Sin familia', v: usoFam[''] }]);
    if (servs.length) html += '<div class="tarjeta"><h2 class="g-t">Equilibrio por familias (primeros y segundos)</h2>' + barras(fams, { color: 'var(--malva)' }) + '</div>';

    var olvid = Datos.lista('platos').filter(function (p) { return p.estado === 'aprobado'; }).map(function (p) { return { p: p, u: ultimaVez(p.id) }; })
      .filter(function (x) { return x.u.dias === null || x.u.dias > 60; }).sort(function (a, b) { return (b.u.dias === null ? 9999 : b.u.dias) - (a.u.dias === null ? 9999 : a.u.dias); }).slice(0, 8);
    if (olvid.length) html += '<div class="tarjeta fina"><h2 class="g-t">Platos olvidados (más de 2 meses sin servir)</h2>' + olvid.map(function (x) {
      return '<div class="fila toca" onclick="A.ir(\'/plato/' + jsq(x.p.id) + '\')"><span class="izq">' + esc(x.p.nombre) + '</span><span class="sub">' + esc(x.u.txt) + '</span></div>';
    }).join('') + '</div>';

    // 0.14.0: lo que se apuntó al servir
    var sale = comoSalen(per.desde, per.hasta), nAp = servs.filter(function (s) { return hayReal(realDe(s)); }).length;
    if (nAp) {
      var dif = 0, conN = 0; servs.forEach(function (s) { var r = realDe(s); if (r && r.n != null) { conN++; dif += r.n - paxServ(s).n; } });
      var lista = Object.keys(sale).filter(function (k) { return sale[k].s || sale[k].f; }).sort(function (a, b) { return (sale[b].s + sale[b].f) - (sale[a].s + sale[a].f); }).slice(0, 8);
      html += '<div class="tarjeta fina"><h2 class="g-t">Cómo fue al servir</h2><p class="sub peq">' + plural(nAp, 'comida apuntada', 'comidas apuntadas') + ' de ' + servs.length + (conN ? ' · comieron ' + (dif ? num(Math.abs(dif)) + (dif < 0 ? ' menos' : ' más') + ' de lo previsto' : 'los previstos') : '') + '</p>' +
        (lista.length ? lista.map(function (k) { return '<div class="fila toca" onclick="A.ir(\'/plato/' + jsq(k) + '\')"><span class="izq">' + esc(nombrePlato(k)) + '<br><span class="sub">' + esc(txtSale(sale[k])) + '</span></span></div>'; }).join('') : '<p class="sub">Ningún plato sobró ni faltó.</p>') + '</div>';
    }

    var alerg = {};
    Datos.lista('comensales').forEach(function (c) { var e = evento(c.evento); if (!e || e.entrada < per.desde || e.entrada > per.hasta) return; (c.alergias || []).forEach(function (a) { alerg[a] = (alerg[a] || 0) + 1; }); });
    var al = Object.keys(alerg).map(function (a) { return { t: AL.info(a).nombre, v: alerg[a] }; }).sort(function (a, b) { return b.v - a.v; });
    html += '<div class="tarjeta"><h2 class="g-t">Alergias en los grupos</h2>' + (al.length ? barras(al, { color: 'var(--ambar)' }) : '<p class="sub">Ninguna en este periodo.</p>') +
      '<p class="sub peq">Raciones especiales preparadas: <b>' + especiales + '</b></p></div>';

    var lineas = Datos.lista('compras').filter(function (c) { var e = evento(c.evento); return e && e.entrada >= per.desde && e.entrada <= per.hasta; });
    var ajust = lineas.filter(function (c) { return c.ajuste; }), tengo = lineas.filter(function (c) { return c.despensa === 'hay'; });
    html += '<div class="tarjeta fina"><h2 class="g-t">Compra: propuesta frente a pedida</h2>' +
      '<div class="fila"><span class="izq">Líneas revisadas en despensa</span><span class="der">' + lineas.filter(function (c) { return c.despensa; }).length + '</span></div>' +
      '<div class="fila"><span class="izq">Ya había en despensa</span><span class="der">' + tengo.length + '</span></div>' +
      '<div class="fila"><span class="izq">Cantidad cambiada a mano</span><span class="der">' + ajust.length + '</span></div>' +
      (ajust.length ? '<p class="sub peq">Últimos ajustes: ' + esc(ajust.slice(-5).map(function (c) { var i = ingrediente(c.ing); return (i ? i.nombre : '¿?') + ' → ' + c.ajuste; }).join(' · ')) + '. Sirven para afinar las cantidades por persona.</p>' : '') + '</div>';

    var cr = costeRaciones(servs); estado.costeRac = cr;
    html += '<div class="kpis">' + kpiBtn('Coste por ración', cr.n ? euros(cr.coste) : '—', cr.n ? (cr.n < cr.tot ? cr.n + ' de ' + plural(cr.tot, 'servicio', 'servicios') + ' con todos los precios' : 'Todos los servicios con precio') : cr.tot ? (cr.faltan.length ? 'Faltan precios: ' + plural(cr.faltan.length, 'ingrediente', 'ingredientes') : 'Platos sin ingredientes') : 'Sin menús en este periodo', 'A.verCosteRac()') +
      (veOpiniones() ? kpiBtn('Valoraciones', '<span id="kOpiV">…</span>', '<span id="kOpiS">Leyendo</span>', "A.ir('/valoraciones')", true) : '') + '</div>';
    pintar(html);
    if (veOpiniones()) cargarOpi(function () {
      var v = $('#kOpiV'); if (!v) return;
      var r = resumenOpi(opiDe(per)); v.textContent = estado.opi ? (r.n ? Math.round(r.c[3] / r.n * 100) + ' %' : '—') : '—';
      $('#kOpiS').textContent = estado.opi ? (r.n ? 'les ha gustado · ' + plural(r.n, 'respuesta', 'respuestas') : 'Aún sin respuestas') : 'No se han podido leer';
    });
  }

  // =====================================================================
  // COSTE POR RACIÓN Y VALORACIONES (0.11.0)
  // =====================================================================
  function kpiBtn(t, v, sub, acc, subHtml) { return '<button type="button" class="kpi kpi-b" onclick="' + acc + '"><span class="kpi-t">' + esc(t) + ' ›</span><span class="kpi-v">' + v + '</span><span class="kpi-s">' + (subHtml ? sub : esc(sub)) + '</span></button>'; }
  /** Media por ración de adulto, contando solo los servicios cuyos platos tienen todos los precios (con los precios de hoy). */
  function costeRaciones(servs) {
    var suma = 0, rac = 0, n = 0, tot = 0, falta = {};
    servs.forEach(function (s) {
      var v = vistaServicio(s); if (!v.filas.length) return; tot++;
      var c = 0, bien = true;
      v.filas.forEach(function (x) {
        var p = plato(x.id), cp = p ? costePlato(p) : null;
        if (!cp || !cp.n || cp.faltan) bien = false; else c += cp.coste;
        (p && p.ingredientes || []).forEach(function (y) { if (costeProp(ingrediente(y.ing), 1) == null) falta[y.ing] = (falta[y.ing] || 0) + 1; });
      });
      var k = Number(v.raciones) || 0; if (bien && k > 0) { suma += c * k; rac += k; n++; }
    });
    return { coste: rac ? suma / rac : 0, n: n, tot: tot, faltan: Object.keys(falta).map(function (id) { return { id: id, n: falta[id] }; }).sort(function (a, b) { return b.n - a.n; }) };
  }
  var accionesOpi = {
  verCosteRac: function () {
    var cr = estado.costeRac || { faltan: [], n: 0, tot: 0 };
    var l = cr.faltan.map(function (x) { var i = ingrediente(x.id); return i ? '<div class="fila toca" onclick="A.cerrar();A.ir(\'/ingrediente/' + jsq(x.id) + '\')"><span class="izq">' + esc(i.nombre) + '</span><span class="sub">en ' + plural(x.n, 'plato servido', 'platos servidos') + '</span></div>' : ''; }).join('');
    modal('Coste por ración', '<p>' + (cr.n ? '<b>' + euros(cr.coste) + '</b> de media por adulto en cada comida o cena.' : 'Todavía no se puede calcular.') + ' Cuenta ' + cr.n + ' de ' + plural(cr.tot, 'servicio', 'servicios') + ' del periodo: solo los que tienen el precio de todos sus ingredientes.</p>' +
      '<p class="sub peq">Con los precios de hoy y las cantidades de las recetas. No incluye lo que no está en los platos (pan, bebida, café), el desayuno ni el margen de compra.</p>' +
      (l ? '<h3>Ingredientes sin precio · ' + cr.faltan.length + '</h3><p class="sub peq">Hace falta el precio y cuánto trae el envase. Primero, los que más se sirven.</p><div class="tarjeta fina">' + l + '</div>' : '') + '<button class="btn ancho" onclick="A.cerrar()">Cerrar</button>');
  },
  opiRecargar: function () { estado.opi = null; render(); },
  opiQuitar: function (id) {
    confirmar('Se quita el comentario y no se puede recuperar. La valoración sigue contando.', 'Quitar', function () {
      Datos.opinionBorrar(id).then(function () { (estado.opi ? estado.opi.l : []).forEach(function (o) { if (o.id === id) o.comentario = ''; }); render(); toast('Comentario quitado'); }, function (e) { toast(e.message || 'No se ha podido quitar'); });
    }, true);
  }
  };

  function veOpiniones() { return !!window.CONFIG.QR_OPINIONES && HOJA && esGestoraTurnos(); }
  function cargarOpi(fn, vale) {   // vale: cuánto se aprovecha lo ya leído (ms)
    if (estado.opi && Date.now() - estado.opi.t < (vale || 120000)) { fn(); return; }
    Datos.opiniones().then(function (l) { estado.opi = { t: Date.now(), l: l || [] }; fn(); }, function () { fn(true); });
  }
  function opiDe(per) { return (estado.opi ? estado.opi.l : []).filter(function (o) { return o.fecha >= per.desde && o.fecha <= per.hasta; }); }
  function resumenOpi(l) { var r = { n: l.length, c: { 1: 0, 2: 0, 3: 0 }, poca: 0, bien: 0, mucha: 0 }; l.forEach(function (o) { r.c[o.nota] = (r.c[o.nota] || 0) + 1; if (o.cantidad) r[o.cantidad]++; }); return r; }
  function carasOpi(r) { return '<span class="opi-caras"><span title="Les ha gustado">😊 ' + r.c[3] + '</span><span title="Normal">😐 ' + r.c[2] + '</span><span title="No les ha gustado">🙁 ' + r.c[1] + '</span></span>'; }
  /** Las comidas o cenas a las que se refiere una valoración (con dos grupos a la vez y sin saber cuál, todas). */
  function servsOpi(o) {
    var l = serviciosVivos().filter(function (s) { return s.fecha === o.fecha && s.turno === o.turno && (!o.evento || s.evento === o.evento); }), v = {};
    return l.map(servComun).filter(function (s) { if (v[s.id]) return false; v[s.id] = 1; return true; });
  }
  function vOpiniones() {
    titulo('Valoraciones', '/estadisticas');
    var per = periodoActual();
    pintar('<div class="vacio">Leyendo las valoraciones…</div>');
    cargarOpi(function (mal) {
      if (rutaActual() !== '/valoraciones') return;
      if (mal && !estado.opi) { pintar('<div class="vacio">No se han podido leer. Comprueba la conexión.</div><button class="btn" onclick="A.opiRecargar()">Probar otra vez</button>'); return; }
      var l = opiDe(per), r = resumenOpi(l);
      var html = '<div class="btns-arriba"><button class="btn borde" onclick="A.opiRecargar()">Actualizar</button></div><p class="sub">' + esc(per.txt) + ' (el periodo se cambia en el Panel). Son anónimas: llegan del QR del cartel.</p>';
      if (!l.length) { pintar(html + '<div class="vacio">Aún no hay valoraciones en este periodo.</div>'); return; }
      html += '<div class="kpis">' + kpi('Respuestas', r.n) + kpi('Les ha gustado', Math.round(r.c[3] / r.n * 100) + ' %', r.c[3] + ' de ' + r.n) + kpi('Cantidad', r.poca + r.bien + r.mucha ? r.bien + ' bien' : '—', 'poca: ' + r.poca + ' · mucha: ' + r.mucha) + '</div>';
      var grupos = {}, orden = [], pl = {};
      l.forEach(function (o) { var k = o.fecha + '|' + (o.turno === 'cena' ? 2 : 1) + '|' + o.evento; if (!grupos[k]) { grupos[k] = []; orden.push(k); } grupos[k].push(o); });
      orden.sort().reverse();
      var lista = orden.map(function (k) {
        var g = grupos[k], o = g[0], rg = resumenOpi(g), ss = servsOpi(o), e = evento(o.evento), nombres = [];
        ss.forEach(function (s) { vistaServicio(s).filas.forEach(function (x) { if (nombres.indexOf(x.nombre) < 0) nombres.push(x.nombre); if (ss.length === 1) { var q = pl[x.id] = pl[x.id] || { nombre: x.nombre, l: [], v: 0 }; q.v++; q.l = q.l.concat(g); } }); });
        var com = g.filter(function (x) { return x.comentario; });
        return '<details class="tarjeta fina opi-serv"><summary><span><b>' + esc(cap(fechaCorta(o.fecha)) + ' · ' + turnoN(o.turno)) + '</b><span class="sub peq">' + esc((e ? nombreEv(eventoU(o.evento)) : 'Varios grupos') + (com.length ? ' · ' + plural(com.length, 'comentario', 'comentarios') : '')) + '</span></span>' + carasOpi(rg) + '</summary>' +
          '<p class="sub peq">' + esc(nombres.join(' · ') || 'Sin menú anotado') + '</p><p class="sub peq">Cantidad: poca ' + rg.poca + ' · bien ' + rg.bien + ' · mucha ' + rg.mucha + '</p>' +
          com.map(function (x) { return '<div class="opi-com"><span>' + ({ 1: '🙁', 2: '😐', 3: '😊' })[x.nota] + ' ' + esc(x.comentario) + '</span><button class="enlace" onclick="A.opiQuitar(\'' + jsq(x.id) + '\')">Quitar</button></div>'; }).join('') + '</details>';
      }).join('');
      html += '<h3>Por comida</h3>' + lista;
      var lp = Object.keys(pl).map(function (id) { var x = pl[id]; x.id = id; x.r = resumenOpi(x.l); x.p = x.r.c[3] / x.r.n; return x; }).sort(function (a, b) { return b.p - a.p || b.r.n - a.r.n; });
      if (lp.length) html += '<h3>Por plato</h3><p class="sub peq">Se valora la comida entera: cada plato lleva la nota de las comidas en las que salió. Con pocas comidas, orienta poco.</p><div class="tarjeta fina">' + lp.map(function (x) { return '<div class="fila toca" onclick="A.ir(\'/plato/' + jsq(x.id) + '\')"><span class="izq">' + esc(x.nombre) + ' <span class="sub peq">' + plural(x.v, 'vez', 'veces') + '</span></span>' + carasOpi(x.r) + '</div>'; }).join('') + '</div>';
      pintar(html);
    }, 15000);
  }
  /** Dibujo del QR del cartel. La librería (qr.js) se carga solo al ver un cartel. */
  function conQr(k) { return !!window.CONFIG.QR_OPINIONES && HOJA && !!Datos.claveQr() && k.qr !== false; }
  function urlQr(eid) { return new URL('opina.html', location.href.split('#')[0]).href + '#' + Datos.claveQr() + '.' + eid; }
  function qrCartel(eid, k) {
    if (!conQr(k)) return '';
    if (!window.qrMatriz) {
      if (!$('#scQr')) { var sc = document.createElement('script'); sc.id = 'scQr'; sc.src = 'qr.js'; sc.onload = function () { if (/^#\/cartel/.test(location.hash)) render(); }; sc.onerror = function () { sc.remove(); }; document.head.appendChild(sc); }
      return '';
    }
    var q = window.qrMatriz(urlQr(eid)), n = q.length, d = ''; q.forEach(function (l, f) { l.forEach(function (b, c) { if (b) d += 'M' + (c + 4) + ' ' + (f + 4) + 'h1v1h-1z'; }); });
    return '<div class="k-qr"><svg viewBox="0 0 ' + (n + 8) + ' ' + (n + 8) + '" shape-rendering="crispEdges" role="img" aria-label="Código QR para valorar la comida"><path d="' + d + '"/></svg><b>¿Qué tal la comida?</b><small>Escanéalo. Es anónimo.</small></div>';
  }

  // =====================================================================
  // MÁS Y AJUSTES
  // =====================================================================
  function vMas() {
    titulo('Más');
    var pend = Datos.lista('sugerencias').filter(function (s) { return !s.hecho; }).length;
    var d = dispositivo();
    var m = Datos.meta();
    var dc = m.ultimaCopia ? momento(m.ultimaCopia) : 'nunca';
    var respaldo = Datos.hayRespaldo();
    var margenGen = margenCompraGeneral();
    var rac58 = Datos.ajuste('racion.nino58');
    var rac04 = Datos.ajuste('racion.nino04');

    var html = '';
    if (HOJA) {
      var ant = Datos.datosAnteriores();
      if (ant && !ant.paquete.subido) {
        html += '<div class="tarjeta" style="border-left:4px solid var(--prov)"><b>Este móvil tiene datos de antes de la hoja</b>' +
          '<p class="sub">' + plural(ant.resumen.ingredientes, 'ingrediente', 'ingredientes') + ', ' + plural(ant.resumen.platos, 'plato', 'platos') + ', ' + plural(ant.resumen.menus, 'menú', 'menús') +
          '. Están guardados aparte y no se pierden. ' + (esAdmin() ? 'Súbelos al catálogo compartido (no se duplica lo que ya esté).' : 'Descarga la copia y pásasela a administración para que la suba.') + '</p>' +
          '<div class="fila-btns">' + (esAdmin() ? '<button class="btn" onclick="A.subirAnteriores()">Subir al catálogo</button>' : '') +
          '<button class="btn borde" onclick="A.descargarAnteriores()">Descargar copia</button></div></div>';
      }
      var yo = Datos.persona() || {}, st = Datos.estadoConexion();
      html += '<div class="tarjeta fina"><div class="fila"><span class="izq">Has entrado como <b>' + esc(yo.nombre || '') + '</b><br><span class="sub">' + esc(papelN(yo.papel)) +
        (st.pendientes ? ' · ' + plural(st.pendientes, 'cambio pendiente de guardar', 'cambios pendientes de guardar') : ' · todo guardado en la hoja') + '</span></span>' +
        '<button class="btn borde" onclick="A.salir(false,this)">Salir</button></div></div>';
      if (vistaReducida()) {
        html += '<h3>App</h3><div class="tarjeta fina">' + (veoGuia() ? fila('/guia', 'Guía de la app paso a paso', 'Calendario, turnos, menús y hoja de cocina') : fila('/ayuda', 'Ayuda (manual breve)', 'Cómo se usa la app')) +
          fila('/sugerencias', 'Sugerencia o fallo', 'Anota lo que falla o falta') + '</div>';
        pintar(html); return;
      }
    }
    // 0.9.4: todo en grupos plegados, de uno en uno; la cabecera dice qué hay dentro y si falta algo
    var adm = HOJA && esAdmin(), prov = puedoProveedores();
    var solo = esAdmin() ? '' : '<p class="sub peq" style="margin:6px 0">Solo administración cambia los ajustes.</p>';
    var lAl = prov ? alProximos() : [], nAl = lAl.filter(function (x) { return x.usos.length; }).length;
    html += '<h3>Uso diario</h3>';   // 0.16.0
    html += grupo('al', 'Alérgenos', 'Por confirmar, en tabla y pedir a proveedores', nAl ? nAl + ' por confirmar' : '', !prov ? '' :
      fila('/alergenos', 'Alérgenos por confirmar', nAl ? nAl + ' en los próximos menús' : 'Nada en los próximos menús') +
      fila('/alergenos-tabla', 'Alérgenos en tabla', 'Todos los ingredientes a la vez: filtrar, marcar en fila y proponer en bloque') +
      fila('/alergenos-proveedores', 'Pedir alérgenos a proveedores', 'Mensaje o Excel para que cada uno los rellene'));
    html += grupo('cat', 'Catálogo', prov ? 'Ingredientes, familias, menús y proveedores' : 'Ingredientes y menús guardados', '',
      fila('/ingredientes', 'Ingredientes', Datos.lista('ingredientes').length + ' ingredientes') +
      (adm ? fila('/categorias', 'Categorías de ingredientes', categorias().length + ' categorías · añadir, renombrar, ordenar y unificar con las secciones antiguas') : '') +
      (adm ? fila('/duplicados', 'Repetidos', (function () { var n = platosRepetidos().length + ingRepetidos().length; return n ? plural(n, 'grupo de platos o ingredientes repetidos', 'grupos de platos o ingredientes repetidos') : 'Ningún plato ni ingrediente repetido'; })()) : '') +
      (prov ? fila('/familias', 'Familias de platos', familias().length + ' familias · añadir, renombrar y ordenar') : '') +
      fila('/menus', 'Menús guardados', Datos.lista('menus').length + ' menús') +
      (prov ? fila('/proveedores', 'Proveedores', plural(Datos.lista('proveedores').length, 'proveedor', 'proveedores') + ' · teléfonos, cómo y cuándo se pide, qué nos sirven') : ''));
    html += grupo('casa', 'Desayunos y casa', 'Desayuno estándar y hoja de necesidades', '', !adm ? '' :
      fila('/desayuno', 'Desayuno estándar', desayunoTexto()) +
      fila('/necesidades', 'Necesidades de la casa', 'Lo que falta esta semana: desayunos, droguería, habitaciones…') +
      fila('/necesidades-hoja', 'Imprimir hoja de necesidades', 'Para entregar en mano a las hermanas (A4, dos caras)'));
    html += grupo('ayu', 'Ayuda', 'Cómo se usa, sugerencias y fallos', pend ? plural(pend, 'pendiente', 'pendientes') : '',
      fila('/ayuda', 'Ayuda (manual breve)', 'Cómo se usa la app') +
      fila('/sugerencias', 'Sugerencia o fallo', 'Anota lo que falla o falta' + (pend ? ' · ' + pend + ' pendientes' : '')) +
      (HOJA ? '' : filaAcc('A.nombrarDispositivo()', 'Nombre de este dispositivo', (d.nombre || 'sin nombre') + ' · código ' + d.id)));
    html += '<h3>Configuración</h3>';
    html += grupo('per', adm ? 'Personas y turnos' : 'Turnos', adm ? 'Altas, quién confirma, plazos y lo que ven las cocineras' : 'Quién confirma los turnos', '',
      (adm ? fila('/personas', 'Personas', 'Altas, papeles y claves') : solo) +
      filaAcc('A.quienConfirma()', 'Quién confirma los turnos', quienConfirmaTurnos() === 'cualquiera' ? 'Cualquier otra compañera' : 'La supervisora (y administración)') +
      (adm ? fila('/plazos', 'Plazos de cada evento', 'Turnos ' + diasPlazo('turnos') + ' · Menú ' + diasPlazo('menu') + ' · Pedidos ' + diasPlazo('pedidos') + ' · Cierre ' + diasPlazo('cierre') + ' días antes') +
        filaAcc('A.cambiarVistaReducida()', 'Vista reducida para cocineras y pinches', Datos.ajuste('vista.reducida') === false ? 'Desactivada: ven toda la app' : 'Activada: solo ven Calendario y Turnos (y consultan menús y hojas de cocina)') +
        fila('/guia', 'Guía para las cocineras', 'La que ven ellas en Más (para revisarla)') : ''));
    html += grupo('rac', 'Raciones y margen', 'Margen de compra y raciones de niños', '', solo +
      filaAcc('A.margenGeneral()', 'Margen de compra general', margenGen + ' % sobre las raciones (cada plato puede tener el suyo)') +
      filaAcc("A.editarRacionNino('racion.nino58','Ración de niño 5–8')", 'Ración de niño 5–8', num(rac58, 2) + ' raciones por niño de 5 a 8 años') +
      filaAcc("A.editarRacionNino('racion.nino04','Ración de niño 0–4')", 'Ración de niño 0–4', num(rac04, 2) + ' raciones por niño de 0 a 4 años'));
    html += grupo('exc', 'Excel y copias', adm ? 'Exportar, importar y guardar copia' : 'Guardar copia y exportar', m.copiaRecomendada || !m.ultimaCopia ? 'falta hacer copia' : '',
      (m.copiaRecomendada ? '<div class="avisos" style="margin:6px 0">Hay cambios importantes desde la última copia.</div>' : '') +
      filaAcc('A.copia()', 'Guardar copia de seguridad', 'Un archivo con TODO; te pregunta dónde guardarlo. Última: ' + dc) +
      '<p class="sub peq">' + (HOJA ? 'Los datos están en la hoja de Google, que se copia sola cada noche. Esta copia es un extra para guardar en ' : 'Guarda las copias en ') + '<b>APP_MENUS\\copias</b> del ordenador (o envíatelas por WhatsApp o correo desde el móvil).</p>' +
      (HOJA ? '' : filaAcc('A.elegirArchivo(\'restaurar\')', 'Restaurar desde copia', 'Deja la app como estaba en la copia (antes guarda lo actual)')) +
      (respaldo && !HOJA ? filaAcc('A.recuperarRespaldo()', 'Deshacer la última restauración', 'Vuelve a como estaba justo antes') : '') +
      (adm ? filaAcc('A.exportarCatalogo()', 'Exportar catálogo (Excel)', 'Ingredientes, formatos de compra, alérgenos y proveedores, con lo que falta en cada uno') +
        filaAcc('A.importarIng()', 'Importar ingredientes (Excel)', 'El catálogo exportado (con los cambios) o el modelo de alta rápida: enseña lo que cambia antes de guardar') +
        filaAcc('A.subirCatalogo()', 'Subir catálogo desde una copia JSON', 'Ingredientes, platos y menús de una copia de seguridad') : '') +
      filaAcc('A.csv(\'platos\')', 'Platos e ingredientes (CSV)', 'Solo para leer: con alérgenos y familias') +
      filaAcc('A.csv(\'menus\')', 'Menús por evento (CSV)', 'Solo para leer: día, servicio, platos y raciones'));
    if (!CONFIG.API_URL) html += grupo('demo', 'Modo demostración', 'Eventos de prueba y datos de ejemplo', '',
      fila('/gestor-demo', 'Eventos de prueba (simula la app de gestión)', 'Para probar cambios de fechas, raciones por servicio, alergias u hora') +
      '<div class="fila toca" onclick="A.restablecer()"><span class="izq"><b style="color:var(--error)">Restablecer datos de ejemplo</b><br><span class="sub">Borra lo que hayas cambiado en este dispositivo</span></span><span class="der">›</span></div>');
    html += '<p class="sub peq" style="text-align:center">' + esc(CONFIG.NOMBRE_CASA) + ' · Menús ' + esc(CONFIG.VERSION) + '<br>' +
      (HOJA ? 'Datos en la hoja de Google' + (Datos.estadoConexion().entorno === 'pruebas' ? ' de PRUEBAS' : '') + ', a través del puente.' : 'Modo demostración: los datos se guardan solo en este dispositivo.') + '</p>';
    html += '<input type="file" id="archivo" accept=".json,application/json" hidden>';
    pintar(html);
    $$('.mas-g').forEach(function (g) {
      g.querySelector('summary').onclick = function (ev) {
        ev.preventDefault(); var abre = !g.open;
        $$('.mas-g').forEach(function (o) { o.open = false; });
        g.open = abre; estado.masAb = abre ? g.dataset.g : '';
        if (abre) { var y = g.getBoundingClientRect().top, b = (document.querySelector('.barra') || {}).offsetHeight || 0; if (y < b) window.scrollBy(0, y - b - 8); }
      };
    });
    /** Grupo plegado. Sin contenido, no sale. Con aviso, se ve en la cabecera. */
    function grupo(id, t, que, aviso, cuerpo) {
      if (!cuerpo) return '';
      return '<details class="tarjeta fina mas-g" data-g="' + id + '"' + (estado.masAb === id ? ' open' : '') + '><summary><span class="izq"><b>' + t + '</b><br><span class="sub">' + que + '</span></span>' +
        (aviso ? '<span class="etiqueta pendiente">' + esc(aviso) + '</span>' : '<span class="sub">' + (cuerpo.match(/class="fila toca"/g) || []).length + '</span>') + '</summary>' + cuerpo + '</details>';
    }
    function fila(r, t, s) { return '<div class="fila toca" onclick="A.ir(\'' + r + '\')"><span class="izq"><b>' + t + '</b><br><span class="sub">' + esc(s) + '</span></span><span class="der">›</span></div>'; }
    function filaAcc(acc, t, s) { return '<div class="fila toca" onclick="' + acc + '"><span class="izq"><b>' + t + '</b><br><span class="sub">' + esc(s) + '</span></span><span class="der">›</span></div>'; }
  }


  // =====================================================================
  // TURNOS DE COCINA (0.5.0)
  // Un registro por servicio y persona en la colección «turnos»:
  // { id: 't-<servicio>-<persona>', servicio, persona, nombre, papel: 'titular', estado: 'pendiente'|'confirmado',
  //   confirmadoPor, confirmadoEn, motivo }. Soltar = borrado. Dos titulares vivos en un servicio = «dos apuntadas».
  // Quién confirma: ajuste 'turnos.confirman' = 'supervisora' (supervisora y administración) | 'cualquiera' (otra persona).
  // =====================================================================
  function yoTurnos() {
    var p = Datos.persona();
    return p ? { id: p.id, nombre: p.nombre || '¿?', papel: p.papel } : { id: 'demo', nombre: 'Yo', papel: 'administracion' };
  }
  function idTurno(sid, pid) { return 't-' + sid + '-' + pid; }
  var cacheTurnos = null, cacheAyuda = null, cacheAyudaHecha = null, cacheSol = null;   // se vacían en cada render(): evita copiar la colección por cada servicio
  /** 0.9.0: una comida o una cena de un día es UNA franja, coman las reservas que coman; la lleva una sola cocinera. */
  function franjas() {
    return memo('franjas', function () {
      var m = {}; Datos.listaTodo('servicios').forEach(function (s) { m[s.id] = { k: s.turno === 'comida' || s.turno === 'cena' ? s.fecha + '|' + s.turno : 's:' + s.id, vivo: !s.borrado }; });
      return m;
    });
  }
  function claveFranja(sid) { var x = franjas()[sid]; return x ? x.k : 's:' + sid; }
  /** Un servicio por franja (el primero), para contar y listar sin repetir. */
  function unaPorFranja(l, de) { var v = {}; return l.filter(function (x) { var k = claveFranja((de ? de(x) : x).id); if (v[k]) return false; v[k] = 1; return true; }); }
  function serviciosFranja(s) { var k = claveFranja(s.id); return serviciosTurnos().filter(function (x) { return claveFranja(x.id) === k; }); }
  function nombreFranja(s) { var l = serviciosFranja(s); return (l.length ? l : [s]).map(nombreServ).join(' + '); }
  function racionesFranja(s) { var l = serviciosFranja(s); return (l.length ? l : [s]).reduce(function (t, x) { return t + racionesServicio(x); }, 0); }
  function turnosDe(sid) {
    if (!cacheTurnos) {
      cacheTurnos = {}; cacheAyuda = {}; cacheAyudaHecha = {}; cacheSol = {};
      var tit = {};
      Datos.lista('turnos').forEach(function (t) {
        var k = claveFranja(t.servicio);
        if (t.papel === 'solicitud') { var l = cacheSol[k] = cacheSol[k] || []; if (!l.some(function (x) { return x.persona === t.persona; })) l.push(t); return; }   // 0.6.6: «Yo también lo quiero»
        if (t.papel === 'peticion') { if (t.estado === 'abierta') cacheAyuda[k] = t; else if (t.estado === 'atendida') cacheAyudaHecha[k] = t; return; }
        if ((t.papel || 'titular') !== 'titular') return;
        (tit[k] = tit[k] || []).push(t);
      });
      Object.keys(tit).forEach(function (k) {
        // si la reserva con la que se apuntó ya no está, sigue valiendo para las demás, salvo que otra lo tenga en una que sí está
        var f = franjas(), vivos = tit[k].filter(function (t) { return (f[t.servicio] || {}).vivo; }), porP = {}, l = [];
        (vivos.length ? vivos : tit[k]).sort(function (a, b) { return (a.mod || '') < (b.mod || '') ? -1 : 1; }).forEach(function (t) {
          if (porP[t.persona] == null) { porP[t.persona] = l.length; l.push(t); }
          else if (t.estado === 'confirmado' && l[porP[t.persona]].estado !== 'confirmado') l[porP[t.persona]] = t;
        });
        cacheTurnos[k] = l;
      });
    }
    return (cacheTurnos[claveFranja(sid)] || []).slice();
  }
  /** Todos los registros de titular de una franja (también los repetidos de una misma persona). */
  function titularesFranja(sid, persona) {
    var k = claveFranja(sid);
    return Datos.lista('turnos').filter(function (t) { return (t.papel || 'titular') === 'titular' && claveFranja(t.servicio) === k && (!persona || t.persona === persona); });
  }
  /** Quita a una persona de la franja entera; el paso se anota una vez. */
  function quitarTitular(t, datos, paso, mot) {
    titularesFranja(t.servicio, t.persona).sort(function (x) { return x.id === t.id ? -1 : 1; }).forEach(function (x, n) {
      Datos.borrar('turnos', x.id, Object.assign({}, datos, n ? {} : { pasos: conPaso(x, paso, mot) }));
    });
  }
  // «Solicitar ayuda» (0.5.3): un registro por servicio en «turnos», id 'ay-<servicio>', papel 'peticion',
  // estado 'abierta' | 'atendida' (atendidaPor). Retirar = borrado. Pedirla otra vez reutiliza el registro.
  function idAyuda(sid) { return 'ay-' + sid; }
  function ayudaDe(sid) { turnosDe(sid); return cacheAyuda[claveFranja(sid)] || null; }
  function ayudaHecha(sid) { turnosDe(sid); return cacheAyudaHecha[claveFranja(sid)] || null; }
  function ayudasProximas(dias) {
    var lim = sumaDias(hoyT(), dias || 14);
    return unaPorFranja(serviciosTurnos()).filter(function (s) { return s.fecha <= lim && ayudaDe(s.id); }).length;
  }
  function puedoPedirAyuda(sid) {
    if (estadoTurno(sid).estado === 'libre') return false;
    var yo = yoTurnos();
    return esGestoraTurnos() || estadoTurno(sid).turnos.some(function (t) { return t.persona === yo.id; });
  }
  function puedoAyudar(sid) {
    var a = ayudaDe(sid), yo = yoTurnos();
    if (!a) return false;
    if (!HOJA) return true;
    return a.persona !== yo.id && !estadoTurno(sid).turnos.some(function (t) { return t.persona === yo.id; });
  }
  function puedoRetirarAyuda(sid) {
    var a = ayudaDe(sid), yo = yoTurnos();
    if (!a) return false;
    return a.persona === yo.id || esGestoraTurnos() || estadoTurno(sid).turnos.some(function (t) { return t.persona === yo.id; });
  }
  var ETQ_AYUDA = '<span class="etq-ayuda"><span aria-hidden="true">✋</span> Pide ayuda</span>';
  var cacheServTurnos = null;
  function eventoConTurnos(e) { return !!e && eventoConMenu(e) && e.estado !== 'Provisional'; }
  function serviciosTurnos() {
    if (cacheServTurnos) return cacheServTurnos.slice();
    var hoy = hoyT();
    cacheServTurnos = serviciosVivos().filter(function (s) {
      return (s.turno === 'comida' || s.turno === 'cena') && s.fecha >= hoy && eventoConTurnos(evento(s.evento));
    }).sort(function (a, b) {
      if (a.fecha !== b.fecha) return a.fecha < b.fecha ? -1 : 1;
      if (a.turno !== b.turno) return a.turno === 'comida' ? -1 : 1;
      var ea = evento(a.evento), eb = evento(b.evento);
      return (ea.grupo || '') < (eb.grupo || '') ? -1 : 1;
    });
    return cacheServTurnos.slice();
  }
  function limpiarCacheTurnos() { cacheTurnos = null; cacheAyuda = null; cacheAyudaHecha = null; cacheSol = null; cacheServTurnos = null; }
  // ===== 0.6.6 · «Yo también lo quiero»: solicitar un turno que ya tiene otra compañera =====
  // Registro en «turnos»: id 'so-<servicio>-<persona>', papel 'solicitud', persona = quien lo pide, para = quien lo tiene,
  // estado 'abierta' | 'cedida' | 'rechazada'. La que lo tiene responde (Cedérselo / Me lo quedo yo); administración o la supervisora pueden dárselo.
  function idSolicitud(sid, pid) { return 'so-' + sid + '-' + pid; }
  function solicitudesDe(sid) { turnosDe(sid); return (cacheSol[claveFranja(sid)] || []).slice(); }
  function miSolicitud(sid) { var yo = yoTurnos(); return solicitudesDe(sid).filter(function (x) { return x.persona === yo.id; })[0] || null; }
  function puedoSolicitar(sid) {
    var yo = yoTurnos(), et = estadoTurno(sid);
    if (!HOJA || et.estado === 'libre') return false;
    if (et.turnos.some(function (t) { return t.persona === yo.id; })) return false;
    return !miSolicitud(sid);
  }
  /** Avisos de solicitudes para mí: me piden un turno mío (abiertas) o me han respondido. */
  function solicitudesParaMi() {
    var yo = yoTurnos(), out = [];
    unaPorFranja(serviciosTurnos()).forEach(function (s) {
      solicitudesDe(s.id).forEach(function (x) {
        var tengo = estadoTurno(s.id).turnos.some(function (t) { return t.persona === yo.id; });
        if (x.estado === 'abierta' && tengo && x.persona !== yo.id) out.push({ s: s, x: x, tipo: 'me-piden' });
        else if (x.persona === yo.id && x.estado !== 'abierta') out.push({ s: s, x: x, tipo: x.estado });
      });
    });
    return out;
  }
  /** libre · pendiente · confirmado · conflicto */
  function estadoTurno(sid) {
    var ts = turnosDe(sid);
    if (!ts.length) return { estado: 'libre', turnos: ts };
    if (ts.length > 1) return { estado: 'conflicto', turnos: ts };
    return { estado: ts[0].estado === 'confirmado' ? 'confirmado' : 'pendiente', turnos: ts };
  }
  function quienConfirmaTurnos() { return Datos.ajuste('turnos.confirman') || 'supervisora'; }
  function puedoConfirmarTurno(t) {
    if (!HOJA) return true;
    var yo = yoTurnos();
    if (t.persona === yo.id) return false;                       // nadie se confirma a sí misma
    // 0.6.3: entre compañeras solo se confirma si hay una sola apuntada (si hay dos, decide administración o la supervisora)
    if (quienConfirmaTurnos() === 'cualquiera') return yo.papel !== 'pinche' && turnosDe(t.servicio).length <= 1;
    return yo.papel === 'supervisora' || yo.papel === 'administracion';
  }
  function libresProximos(dias) {
    var lim = sumaDias(hoyT(), dias || 14);
    return unaPorFranja(serviciosTurnos()).filter(function (s) { return s.fecha <= lim && estadoTurno(s.id).estado === 'libre'; }).length;
  }
  function marcaTurnosDia(t) {
    var ss = unaPorFranja(serviciosTurnos()).filter(function (s) { return s.fecha === t; });
    if (!ss.length) return '';
    var lib = 0, pend = 0;
    ss.forEach(function (s) { var e = estadoTurno(s.id).estado; if (e === 'libre') lib++; else if (e !== 'confirmado') pend++; });
    var ay = ss.filter(function (s) { return ayudaDe(s.id); }).length;
    var h = ay ? '<span class="marca-ayuda" title="' + plural(ay, 'servicio pide ayuda', 'servicios piden ayuda') + '" aria-label="Pide ayuda"></span>' : '';
    if (lib) return h + '<span class="marca-turno libre" title="' + plural(lib, 'servicio sin cocinera', 'servicios sin cocinera') + '">' + lib + '</span>';
    if (pend) return h + '<span class="marca-turno pend" title="' + plural(pend, 'turno por confirmar', 'turnos por confirmar') + '">' + pend + '</span>';
    return h;
  }
  function textoTurno(sid) {
    var et = estadoTurno(sid), yo = yoTurnos();
    function n(t) { return t.persona === yo.id ? 'tú' : t.nombre; }
    if (et.estado === 'libre') return { clase: 'libre', txt: 'Sin cocinera' };
    if (et.estado === 'conflicto') return { clase: 'conflicto', txt: 'Dos cocineras: ' + et.turnos.map(n).join(' y ') + ' · hay que elegir' };
    if (et.estado === 'pendiente') return { clase: 'pend', txt: cap(n(et.turnos[0])) + ' · pendiente de confirmar' };
    return { clase: 'ok', txt: cap(n(et.turnos[0])) + ' · confirmado' };
  }
  function pintarBadgeTurnos() {
    var b = $('#menu button[data-ir="turnos"]');
    if (!b) return;
    var n = 0;
    try { n = (!HOJA || Datos.haySesion()) ? libresProximos(14) + ayudasProximas(14) + solicitudesParaMi().length : 0; } catch (e) { n = 0; }
    var s = $('.badge', b);
    if (!s) { s = document.createElement('span'); s.className = 'badge'; b.appendChild(s); }
    s.textContent = n > 99 ? '99+' : String(n);
    s.hidden = !n;
  }

  function pasoNuevo(tipo, motivo) { return { tipo: tipo, por: yoTurnos().nombre, en: ahora(), motivo: motivo || '' }; }
  function conPaso(t, tipo, motivo) { return (t && Array.isArray(t.pasos) ? t.pasos : []).concat([pasoNuevo(tipo, motivo)]); }
  /** Todos los pasos de un servicio (también de turnos ya soltados o quitados), del más antiguo al más reciente. */
  function historialTurno(sid) {
    var pasos = [];
    Datos.listaTodo('turnos').forEach(function (t) {
      if (claveFranja(t.servicio) !== claveFranja(sid)) return;
      (t.pasos || []).forEach(function (p) { pasos.push({ tipo: p.tipo, por: p.por, en: p.en, motivo: p.motivo, de: t.nombre }); });
    });
    return pasos.sort(function (a, b) { return (a.en || '') < (b.en || '') ? -1 : 1; });
  }
  function textoPaso(p) {
    var yo = yoTurnos().nombre;
    function n(x) { return x === yo ? 'ti' : x; }
    var t = { asigna: 'Asignado a ' + p.de + ' por ' + n(p.por), apunta: 'Se apuntó ' + p.de, confirma: 'Confirmado a ' + p.de + ' por ' + n(p.por), suelta: 'Soltado por ' + p.de, quita: p.de + ' quitada por ' + n(p.por),
      pide: 'Ayuda pedida por ' + n(p.por), atiende: 'Ayuda atendida por ' + n(p.por), retira: 'Petición de ayuda retirada por ' + n(p.por),
      solicita: n(p.por) + ' también lo quiere', cede: 'Cedido a ' + p.de + ' por ' + n(p.por), rechaza: n(p.por) + ' prefiere quedárselo', retiraSol: 'Solicitud retirada por ' + n(p.por) }[p.tipo] || p.tipo;
    if (p.tipo === 'apunta' && p.de === yo) t = 'Te apuntaste';
    if (p.tipo === 'suelta' && p.de === yo) t = 'Lo soltaste';
    return t + ' · ' + momento(p.en) + (p.motivo ? ' · «' + p.motivo + '»' : '');
  }

  function esGestoraTurnos() {
    if (!HOJA) return true;
    var p = yoTurnos().papel;
    return p === 'administracion' || p === 'supervisora';
  }
  function personasEquipo() {
    var l = (Datos.personasEquipo && Datos.personasEquipo()) || [];
    if (!l.length) {                                   // demostración o aún sin leer: lo que se conoce
      var vistos = {}; vistos[yoTurnos().id] = { id: yoTurnos().id, nombre: yoTurnos().nombre, papel: yoTurnos().papel };
      Datos.listaTodo('turnos').forEach(function (t) { if (t.persona && !vistos[t.persona]) vistos[t.persona] = { id: t.persona, nombre: t.nombre, papel: '' }; });
      l = Object.keys(vistos).map(function (k) { return vistos[k]; });
    }
    return l.filter(function (p) { return p.activa !== false; }).sort(function (a, b) { return norm(a.nombre) < norm(b.nombre) ? -1 : 1; });
  }

  function chipsTurnos(items) {
    var c = { libre: 0, pend: 0, ok: 0 };
    var ay = 0;
    items.forEach(function (x) { var e = x.et.estado; if (e === 'libre') c.libre++; else if (e === 'confirmado') c.ok++; else c.pend++; if (x.ay) ay++; });
    var h = ay ? '<span class="r ayuda">✋ ' + (ay > 1 ? ay + ' piden' : 'pide') + ' ayuda</span>' : '';
    if (c.libre) h += '<span class="r libre" title="' + plural(c.libre, 'libre', 'libres') + '">' + c.libre + ' libre' + (c.libre > 1 ? 's' : '') + '</span>';
    if (c.pend) h += '<span class="r pend">' + c.pend + ' por confirmar</span>';
    if (!c.libre && !c.pend && !ay) h += '<span class="r ok" aria-label="Todo confirmado">✓</span>';
    return h;
  }

  // ===== 0.8.4 · Pasos dentro de Turnos: «/turnos/<pestaña>/<vista>», para poder volver a donde se estaba =====
  var TABS_TURNOS = ['cuadrante', 'todos', 'libres', 'mios', 'confirmar'];
  function vistaTurnos(tab) { return tab === 'cuadrante' ? estado.agrCuad || 'evento' : estado.agrTurnos || 'evento'; }
  function fotoTurnos() {
    return JSON.stringify({ tabTurnos: estado.tabTurnos || 'cuadrante', agrTurnos: estado.agrTurnos || 'evento', agrCuad: estado.agrCuad || 'evento',
      arbolTurnos: estado.arbolTurnos || {}, arbolCuad: estado.arbolCuad || {}, semCuad: semCuad() });
  }
  function entrarTurnos(tab, vista) {
    if (regreso && fotoVuelta) Object.assign(estado, JSON.parse(fotoVuelta));
    else {
      if (estado.rutaAnt !== 'turnos') { estado.arbolTurnos = {}; estado.arbolCuad = {}; estado.semCuad = 2; }
      estado.tabTurnos = TABS_TURNOS.indexOf(tab) >= 0 ? tab : 'cuadrante';   // desde la barra, siempre el cuadrante
      if (tab === 'cuadrante' && ['evento', 'semana', 'cocinera'].indexOf(vista) >= 0) estado.agrCuad = vista;
      if (tab && tab !== 'cuadrante' && ['evento', 'dia'].indexOf(vista) >= 0) estado.agrTurnos = vista;
    }
    if (estado.abrirTurno) { abarcarEv(estado.abrirTurno.n1.slice(2)); estado.arbolTurnos = estado.abrirTurno; estado.abrirTurno = null; }
    if (estado.abrirCuad) { estado.arbolCuad = { n1: estado.abrirCuad.n1 }; estado.semCuad = estado.abrirCuad.sem; estado.abrirCuad = null; }
    if (!tab) {                                                        // la dirección dice siempre qué se está viendo (recargar, volver)
      var p = '/turnos/' + estado.tabTurnos + '/' + vistaTurnos(estado.tabTurnos);
      try { history.replaceState(history.state, '', '#' + p); histRutas[histN] = p; pilaNav[pilaNav.length - 1] = p; } catch (e) { /* se queda «/turnos» */ }
    }
  }
  /** Cambia de pestaña o de vista como un paso más. Si es justo de donde se venía, vuelve. «antes» prepara el estado. */
  function irTurnos(tab, vista, antes) {
    var t0 = estado.tabTurnos || 'cuadrante', v0 = vistaTurnos(t0);
    tab = tab || t0; vista = vista || vistaTurnos(tab);
    if (tab === t0 && vista === v0) { var y = window.scrollY; render(); window.scrollTo(0, y); return; }
    var f = pilaFoto[pilaNav.length - 2]; f = f && /^\/turnos/.test(anterior() || '') ? JSON.parse(f) : null;
    if (f && f.tabTurnos === tab && (tab === 'cuadrante' ? f.agrCuad : f.agrTurnos) === vista) { volver('/turnos'); return; }
    if (antes) antes();
    forzarPaso = true; ir('/turnos/' + tab + '/' + vista);
  }
  /** Ficha del servicio elegido dentro del cuadrante, con su título. */
  function fichaCuad(x) {
    return '<div class="ficha-cuad"><div class="ficha-cab"><b>' + esc(turnoN(x.s.turno) + ' del ' + fechaCorta(x.s.fecha) + ' · ' + nombreFranja(x.s)) + '</b>' +
      '<button class="btn borde mini" onclick="A.cuadTurno(\'' + jsq(x.s.id) + '\',\'' + (estado.arbolCuad.donde || '') + '\')">Cerrar</button></div>' + fichaTurno(x, yoTurnos()) + '</div>';
  }
  function fichaAbierta(items, donde) {
    var ab = estado.arbolCuad || {};
    var x = ab.serv && (ab.donde || '') === donde ? items.filter(function (y) { return y.s.id === ab.serv; })[0] : null;
    return x ? fichaCuad(x) : '';
  }

  function vTurnos() {
    titulo('Turnos de cocina');
    var pest = estado.tabTurnos || 'cuadrante', agr = estado.agrTurnos || 'evento', yo = yoTurnos();
    var ab = estado.arbolTurnos || (estado.arbolTurnos = {});
    var todos = serviciosCuad().map(function (s) { return { s: s, et: estadoTurno(s.id), ay: ayudaDe(s.id) }; });   // 0.15.2: todo depende del periodo elegido arriba
    var filtros = {
      todos: function () { return true; },
      libres: function (x) { return x.et.estado === 'libre' || !!x.ay; },
      mios: function (x) { return x.et.turnos.some(function (t) { return t.persona === yo.id; }); },
      confirmar: function (x) { return x.et.estado === 'pendiente' || x.et.estado === 'conflicto'; }
    };
    var nombres = { todos: 'Todos', libres: 'Libres', mios: 'Míos', confirmar: 'Por confirmar' };
    var sols = solicitudesParaMi();
    var avSol = sols.length ? '<div class="aviso-sol">' + sols.map(function (z) {
      var q = cap(turnoN(z.s.turno)) + ' del ' + fechaCorta(z.s.fecha) + ' · ' + nombreFranja(z.s);
      var t = z.tipo === 'me-piden' ? '<b>' + esc(z.x.nombre) + '</b> también quiere tu ' + esc(q) : z.tipo === 'cedida' ? '<b>' + esc(z.x.paraNombre || '') + '</b> te ha cedido ' + esc(q) : '<b>' + esc(z.x.paraNombre || '') + '</b> prefiere quedarse ' + esc(q);
      return '<button onclick="A.verTurno(\'' + jsq(z.s.id) + '\')"><span aria-hidden="true">🙋</span> ' + t + ' ›</button>';
    }).join('') + '</div>' : '';
    var html = avSol + '<div class="tabs-turnos cuatro">' + cabCuadrante(pest === 'cuadrante') + ['todos', 'libres', 'mios', 'confirmar'].map(function (k) {
      var n = unaPorFranja(todos.filter(filtros[k]), function (x) { return x.s; }).length;
      return '<button class="' + (pest === k ? 'activo' : '') + '" onclick="A.tabTurnos(\'' + k + '\')"><span>' + nombres[k] + '</span><span class="n">' + n + '</span></button>';
    }).join('') + '</div>';
    if (pest === 'cuadrante') {
      pintar(html + '<div class="no-imprimir">' + htmlCuadranteArbol() + htmlDespues(pest) + '</div><div class="solo-imprimir"><p><b>' + esc(txtPeriodo()) + '</b></p>' + (estado.agrCuad === 'cocinera' ? htmlCocineraImprimir() : htmlCuadrante()) + '</div>');
      return;
    }
    html += '<div class="barra-arbol"><div class="segmento peq"><button class="' + (agr === 'evento' ? 'activo' : '') + '" onclick="A.agrTurnos(\'evento\')">Por evento</button>' +
      '<button class="' + (agr === 'dia' ? 'activo' : '') + '" onclick="A.agrTurnos(\'dia\')">Por día</button></div></div>';
    var enPer = unaPorFranja(todos, function (x) { return x.s; }), lib14 = enPer.filter(function (x) { return x.et.estado === 'libre'; }).length, ay14 = enPer.filter(function (x) { return x.ay; }).length;
    if ((pest === 'todos' || pest === 'libres') && (lib14 || ay14)) html += '<div class="aviso-turnos"><b>' + (semCuad() === TODO_PER ? 'Todas las fechas' : 'Hasta el ' + esc(finTxt())) + ':</b> ' +
      [lib14 ? plural(lib14, 'servicio sin cocinera', 'servicios sin cocinera') : '', ay14 ? plural(ay14, 'servicio pide ayuda', 'servicios piden ayuda') : ''].filter(Boolean).join(' · ') + '.</div>';
    if (pest === 'confirmar') html += '<p class="sub peq">' + (quienConfirmaTurnos() === 'cualquiera' ? 'Confirma cualquier compañera (nadie se confirma a sí misma).' : 'Confirman la supervisora y administración (nadie se confirma a sí misma).') + '</p>';
    var lista = todos.filter(filtros[pest]);
    if (agr === 'dia') lista = unaPorFranja(lista, function (x) { return x.s; });
    if (!lista.length) {
      pintar(html + '<div class="vacio">' + ({ todos: 'No hay comidas ni cenas de eventos confirmados', libres: 'No queda ningún servicio libre ni nadie pide ayuda', mios: 'No tienes turnos', confirmar: 'Nada pendiente de confirmar' })[pest] + (semCuad() === TODO_PER ? '' : ' en este periodo') + '.' + (pest === 'mios' ? ' Elige en «Libres».' : '') + '</div>' + htmlDespues(pest));
      return;
    }
    // Árbol: nivel 1 (evento o día) › nivel 2 (día, solo por evento) › servicio
    function agrupar(items, clave) {
      var gs = [], ix = {};
      items.forEach(function (x) { var k = clave(x); if (!ix[k]) { ix[k] = { k: k, items: [] }; gs.push(ix[k]); } ix[k].items.push(x); });
      return gs;
    }
    var hor = Datos.horarios() || {};
    var migas = [];
    var arbol = '<div class="arbol" role="tree">';
    agrupar(lista, function (x) { return agr === 'evento' ? 'e:' + principalDe(x.s.evento) : 'd:' + x.s.fecha; }).forEach(function (g1) {
      var abierto1 = ab.n1 === g1.k, tit1, sub1 = '';
      if (agr === 'evento') {
        var e = evento(g1.k.slice(2)), f1 = g1.items[0].s.fecha, f2 = g1.items[g1.items.length - 1].s.fecha;
        tit1 = nombreEv(e); sub1 = fechaCorta(f1) + (f2 !== f1 ? ' – ' + fechaCorta(f2) : '');
      } else tit1 = cap(fechaLarga(g1.items[0].s.fecha));
      if (abierto1) migas.push(agr === 'evento' ? tit1 : cap(fechaCorta(g1.items[0].s.fecha)));
      arbol += nodo(1, g1.k, tit1, sub1, chipsTurnos(g1.items), abierto1);
      if (!abierto1) return;
      arbol += '<div class="rama" role="group">';
      if (agr === 'evento') {
        agrupar(g1.items, function (x) { return x.s.fecha; }).forEach(function (g2) {
          var k2 = g1.k + '|' + g2.k, abierto2 = ab.n2 === k2;
          if (abierto2) migas.push(cap(fechaCorta(g2.k)));
          arbol += nodo(2, k2, cap(fechaLarga(g2.k)), '', chipsTurnos(g2.items), abierto2);
          if (!abierto2) return;
          arbol += '<div class="rama" role="group">' + g2.items.map(function (x) { return hojaServ(x, 3); }).join('') + '</div>';
        });
      } else {
        arbol += g1.items.map(function (x) { return hojaServ(x, 2); }).join('');
      }
      arbol += '</div>';
    });
    arbol += '</div>';
    function nodo(niv, k, tit, sub, chips, abierto) {
      return '<button class="nodo n' + niv + (abierto ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + abierto + '" onclick="A.arbolTurnos(' + niv + ',\'' + jsq(k) + '\')">' +
        '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(tit) + '</b>' + (sub ? '<span class="sub">' + esc(sub) + '</span>' : '') + '</span>' +
        '<span class="nodo-res">' + chips + '</span></button>';
    }
    function hojaServ(x, niv) {
      var s = x.s, e = evento(s.evento), tt = textoTurno(s.id), abierto = ab.serv === s.id;
      if (abierto) migas.push(turnoN(s.turno) + (agr === 'dia' ? ' · ' + nombreFranja(s) : ''));
      var tit = turnoN(s.turno) + (hor[s.turno] ? ' ' + hor[s.turno] : '') + (agr === 'dia' ? ' · ' + nombreFranja(s) : '');
      return '<div class="hoja-serv' + (abierto ? ' abierto' : '') + '">' +
        '<button class="nodo n' + niv + ' serv ' + s.turno + (abierto ? ' abierto' : '') + '" role="treeitem" aria-expanded="' + abierto + '" onclick="A.arbolTurnos(9,\'' + jsq(s.id) + '\')">' +
        '<span class="flecha" aria-hidden="true">›</span><span class="nodo-tit"><b>' + esc(tit) + '</b>' + (x.ay ? ETQ_AYUDA : '') + '</span>' +
        '<span class="etq-turno ' + tt.clase + '">' + esc(tt.txt) + '</span></button>' +
        (abierto ? fichaTurno(x, yo) : '') + '</div>';
    }
    if (migas.length) html += '<div class="migas" aria-label="Dónde estás">' + migas.map(esc).join(' <span aria-hidden="true">›</span> ') + '</div>';
    pintar(html + arbol + htmlDespues(pest));
  }

  function fichaTurno(x, yo) {
    var s = x.s, e = evento(s.evento);
    var mio = x.et.turnos.filter(function (t) { return t.persona === yo.id; })[0];
    var fr = serviciosFranja(s); if (!fr.length) fr = [s];
    var nCom = fr.reduce(function (t, x) { return t + comensalesServ(x).length; }, 0);
    var det = (fr.length > 1 ? 'A esa hora comen: ' + nombreFranja(s) + ' · ' : '') + num(racionesFranja(s)) + ' raciones' + (nCom ? ' · ' + nCom + ' con alergias' : '') + (e.horaConfirmada === false ? ' · hora por confirmar' : '');
    var hist = historialTurno(s.id);
    var html = '<div class="ficha-turno"><span class="sub">' + esc(det) + '</span>' +
      (hist.length ? '<span class="ultimo-paso">' + esc(textoPaso(hist[hist.length - 1])) + '</span>' : '');
    var acc = '';
    if (x.et.estado === 'libre') acc += '<button class="btn ancho" onclick="A.meLoQuedo(\'' + jsq(s.id) + '\')">Me lo quedo</button>';
    x.et.turnos.forEach(function (t) {
      var quien = x.et.turnos.length > 1 ? ' a ' + t.nombre : '';
      var btns = '';
      if (t.estado !== 'confirmado' && puedoConfirmarTurno(t)) btns += '<button class="btn ok" onclick="A.confirmarTurno(\'' + jsq(t.id) + '\')">Confirmar' + esc(quien) + '</button>';
      if (t.persona !== yo.id && esGestoraTurnos()) {   // 0.6.3: solo administración y supervisora quitan a otra persona
        btns += '<button class="btn borde" onclick="A.devolverTurno(\'' + jsq(t.id) + '\')">Quitar a ' + esc(t.nombre) + '</button>';
      }
      if (btns) html += '<div class="fila-btns">' + btns + '</div>';
    });
    // 0.6.6: solicitudes «Yo también lo quiero»
    solicitudesDe(s.id).forEach(function (so) {
      var tengo = !!mio, esMia = so.persona === yo.id;
      var txtE = so.estado === 'abierta' ? (esMia ? 'Lo has pedido: espera la respuesta de ' + (so.paraNombre || 'tu compañera') : so.nombre + ' también lo quiere')
        : so.estado === 'cedida' ? (esMia ? (so.paraNombre || 'Tu compañera') + ' te lo ha cedido' : 'Cedido a ' + so.nombre) : (esMia ? (so.paraNombre || 'Tu compañera') + ' prefiere quedárselo' : so.nombre + ' lo pidió; ' + (so.paraNombre || '') + ' se lo queda');
      html += '<div class="caja-sol"><b><span aria-hidden="true">🙋</span> ' + esc(txtE) + '</b>' + (so.motivo ? '<span>«' + esc(so.motivo) + '»</span>' : '') + (so.respuesta ? '<span>Respuesta: «' + esc(so.respuesta) + '»</span>' : '') + '<span class="sub">' + esc(momento(so.pedidaEn)) + '</span>';
      var bS = '';
      if (so.estado === 'abierta' && tengo) bS += '<button class="btn ok" onclick="A.cederTurno(\'' + jsq(so.id) + '\')">Cedérselo</button><button class="btn borde" onclick="A.rechazarSol(\'' + jsq(so.id) + '\')">Me lo quedo yo</button>';
      if (so.estado === 'abierta' && esGestoraTurnos() && !tengo) bS += '<button class="btn sec" onclick="A.darleTurno(\'' + jsq(so.id) + '\')">Dárselo a ' + esc(so.nombre) + '</button>';
      if (esMia && so.estado === 'cedida' && x.et.estado === 'libre') bS += '<button class="btn ok" onclick="A.meLoQuedo(\'' + jsq(s.id) + '\')">Me lo quedo</button>';
      if (esMia) bS += '<button class="btn borde" onclick="A.retirarSol(\'' + jsq(so.id) + '\')">' + (so.estado === 'abierta' ? 'Retirar mi solicitud' : 'Entendido') + '</button>';
      if (bS) html += '<div class="fila-btns">' + bS + '</div>';
      html += '</div>';
    });
    var ay = x.ay, hecha = ayudaHecha(s.id);
    if (ay) {
      html += '<div class="caja-ayuda"><b><span aria-hidden="true">✋</span> Pide ayuda ' + esc(ay.persona === yo.id ? '(tú)' : ay.nombre) + '</b>' +
        (ay.motivo ? '<span>«' + esc(ay.motivo) + '»</span>' : '') + '<span class="sub">' + esc(momento(ay.pedidaEn)) + '</span>';
      var bA = '';
      if (puedoAyudar(s.id)) bA += '<button class="btn ayuda" onclick="A.yoAyudo(\'' + jsq(s.id) + '\')">Yo ayudo</button>';
      if (puedoRetirarAyuda(s.id)) bA += '<button class="btn borde" onclick="A.retirarAyuda(\'' + jsq(s.id) + '\')">Retirar la petición</button>';
      if (bA) html += '<div class="fila-btns">' + bA + '</div>';
      html += '</div>';
    } else {
      if (hecha) html += '<span class="ayuda-hecha"><span aria-hidden="true">✋</span> Ayuda: ' + esc(hecha.atendidaPor || '¿?') + ' (atendida)</span>';
      if (puedoPedirAyuda(s.id)) acc += '<button class="btn borde ancho" onclick="A.pedirAyuda(\'' + jsq(s.id) + '\')">Solicitar ayuda</button>';
    }
    if (puedoSolicitar(s.id)) acc += '<button class="btn sec ancho" onclick="A.solicitarTurno(\'' + jsq(s.id) + '\')">Yo también lo quiero</button>';
    if (mio) acc += '<button class="btn borde ancho" onclick="A.soltarTurno(\'' + jsq(mio.id) + '\')">' + (x.et.turnos.length > 1 ? 'Retirarme' : 'Soltar este turno') + '</button>';
    if (esGestoraTurnos()) acc += '<button class="btn sec ancho" onclick="A.asignarTurno(\'' + jsq(s.id) + '\')">' + (x.et.estado === 'libre' ? 'Asignar a…' : 'Cambiar persona…') + '</button>';
    acc += fr.map(function (x) { return '<button class="btn sec ancho" onclick="A.ir(\'/hoja/' + jsq(principalDe(x.evento)) + '\')">Ver menú y hoja de cocina' + (fr.length > 1 ? ' · ' + esc(nombreServ(x)) : '') + '</button>'; }).join('');   // 0.6.3: menú, raciones y alergias (solo consulta)
    if (acc) html += '<div class="acciones">' + acc + '</div>';
    if (hist.length > 1) {
      html += '<details class="hist-turno"><summary>Historial (' + hist.length + ')</summary><ul>' +
        hist.slice().reverse().map(function (p) { return '<li>' + esc(textoPaso(p)) + '</li>'; }).join('') + '</ul></details>';
    }
    return html + '</div>';
  }

  /** Quita de la franja a todas menos a una (para asignar, dar o confirmar). */
  function quitarDemas(sid, persona, yo, mot) {
    var v = {};
    titularesFranja(sid).forEach(function (t) { if (t.persona === persona || v[t.persona]) return; v[t.persona] = 1; quitarTitular(t, { quitadoPor: yo, quitadoEn: ahora(), motivo: mot || '' }, 'quita', mot); });
  }
  var accionesTurnos = {
    tabTurnos: function (k) { irTurnos(k); },
    agrTurnos: function (k) { irTurnos(null, k); },
    agrCuad: function (k) { irTurnos('cuadrante', k, function () { estado.arbolCuad = {}; }); },
    perCoc: function (p) { estado.perCoc = p; var y = window.scrollY; render(); window.scrollTo(0, y); },
    /** Del Panel a Turnos › Cuadrante › «Por cocinera», con esa persona abierta y semanas bastantes para ver lo suyo. */
    verCocinera: function (id, ultimo) {
      var dias = ultimo ? Math.round((fechaD(ultimo) - fechaD(hoyT())) / 864e5) : 0;
      estado.abrirCuad = { n1: id ? 'p:' + id : 'libres', sem: dias > 7 * MAX_SEM ? TODO_PER : Math.max(2, Math.ceil(dias / 7)) };
      forzarPaso = true; ir('/turnos/cuadrante/cocinera');
    },
    semCuadSel: function (el) {
      if (el.value !== 'otro') { A.semCuad(el.value); return; }
      el.value = String(semCuad());                                   // si se cancela, queda lo que había
      A.semCuadOtro();
    },
    semCuad: function (n) {
      n = Number(n) === TODO_PER ? TODO_PER : Math.max(1, Math.min(MAX_SEM, Math.round(Number(n)) || 2)); cerrar();
      estado.semCuad = n;
      var y = window.scrollY; render(); window.scrollTo(0, y);   // 0.15.2: sin cambiar de pestaña
    },
    semCuadOtro: function () {
      modal('Semanas a la vista', '<label class="campo"><span>¿Cuántas semanas? (de 1 a ' + MAX_SEM + ')</span><input class="entrada" id="scNum" type="number" inputmode="numeric" min="1" max="' + MAX_SEM + '" value="' + (semCuad() === TODO_PER ? '' : semCuad()) + '"></label>' +
        '<p class="sub peq">' + MAX_SEM + ' semanas son seis meses.</p><p class="error-txt" id="scErr" hidden></p>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="scOk">Ver</button></div>');
      $('#scNum').select();
      $('#scOk').onclick = function () {
        var n = Number($('#scNum').value);
        if (!(n >= 1 && n <= MAX_SEM) || n !== Math.round(n)) { var x = $('#scErr'); x.textContent = 'Pon un número entero de 1 a ' + MAX_SEM + '.'; x.hidden = false; return; }
        A.semCuad(n);
      };
      $('#scNum').onkeydown = function (ev) { if (ev.key === 'Enter') $('#scOk').click(); };
    },
    arbolCuad: function (niv, k) {
      var ab = estado.arbolCuad || (estado.arbolCuad = {});
      if (niv === 1) { ab.n1 = ab.n1 === k ? null : k; ab.n2 = null; } else { ab.n2 = ab.n2 === k ? null : k; }
      ab.serv = null;
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    volver: function (def) { volver(def); },
    recImpVer: function (sid, pid) { location.replace('#/imprimir-receta/' + encodeURIComponent(sid) + (pid ? '/' + encodeURIComponent(pid) : '')); },
    recImpDe0: function () { if (estado.recImp) { estado.recImp.rac = {}; estado.recImp.cant = {}; } renderQuieto(); },
    nombreCorto: function (eid) {
      var e = evento(eid); if (!e || !esAdmin()) return;
      var a = Datos.ajuste('evento.alias.' + eid), auto = nombreEvAuto(e.grupo) || e.grupo;
      modal('Nombre en Menús', '<p class="sub peq">En gestión: «' + esc(e.grupo) + '». Aquí puedes ponerle otro, que solo cambia en Menús (listas, turnos, calendario, hoja de cocina).</p>' +
        '<label class="campo"><span>Nombre en Menús (vacío = el de gestión)</span><input class="entrada" id="ncNom" maxlength="90" value="' + esc(typeof a === 'string' ? a : '') + '" placeholder="' + esc(auto) + '"></label>' +
        '<p class="sub peq">Vacío = automático («' + esc(auto) + '»).</p><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="ncOk">Guardar</button></div>');
      $('#ncOk').onclick = function () { Datos.ponerAjuste('evento.alias.' + eid, $('#ncNom').value.trim()); cerrar(); toast('Nombre guardado'); render(); };
    },
    importarIng: function () { importarIng(); },
    exportarCatalogo: function () { if (esAdmin()) exportarCatalogo(); },
    desCant: function (k, v) { var l = desayunoEst(); if (!l[k]) return; l[k].cant = parseFloat(String(v).replace(',', '.')) || 0; desPoner(l); },
    desQuitar: function (k) { var l = desayunoEst(); l.splice(k, 1); desPoner(l); },
    entregaNec: function () {
      var v = entregaNec();
      modal('Entrega del papel', '<p class="sub peq">Sale al pie de la hoja para las hermanas: «Entregar el lunes en … antes de las … h». Vacío = línea para escribir a mano.</p>' +
        '<label class="campo"><span>¿Dónde se entrega?</span><input class="entrada" id="enLugar" value="' + esc(v.lugar || '') + '" placeholder="p. ej. la cocina"></label>' +
        '<label class="campo"><span>Antes de las (hora)</span><input class="entrada" id="enHora" value="' + esc(v.hora || '') + '" placeholder="p. ej. 12"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="enOk">Guardar</button></div>');
      $('#enOk').onclick = function () { Datos.ponerAjuste('necesidades.entrega', { lugar: $('#enLugar').value.trim(), hora: $('#enHora').value.trim() }); cerrar(); toast('Guardado'); };
    },
    _nombreCorto: function (g) { return nombreEvAuto(g); },
    arbolTurnos: function (niv, k) {
      var ab = estado.arbolTurnos || (estado.arbolTurnos = {});
      if (niv === 1) { if (ab.n1 === k) ab.n1 = null; else { ab.n1 = k; } ab.n2 = null; ab.serv = null; }
      else if (niv === 2) { ab.n2 = ab.n2 === k ? null : k; ab.serv = null; }
      else { ab.serv = ab.serv === k ? null : k; }
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    arbolPlatos: function (niv, k) {
      var ab = estado.arbolPlatos || (estado.arbolPlatos = {});
      if (niv === 1) { ab.n1 = ab.n1 === k ? null : k; ab.n2 = null; } else { ab.n2 = ab.n2 === k ? null : k; }
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    arbolPanel: function (niv, k) {
      var ab = estado.arbolPanel || (estado.arbolPanel = {});
      if (niv === 1) { ab.n1 = ab.n1 === k ? null : k; ab.n2 = null; ab.serv = null; }
      else if (niv === 2) { ab.n2 = ab.n2 === k ? null : k; ab.serv = null; }
      else { ab.serv = ab.serv === k ? null : k; }
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    hito: function (eid, h) {
      var ya = estado.hitoAbierto && estado.hitoAbierto.ev === eid && estado.hitoAbierto.h === h;
      estado.hitoAbierto = ya ? null : { ev: eid, h: h }; estado.hitoServ = null;
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    // 0.6.8: «Pedidos» a mano. Va en un ajuste común «meta.pedidos.<evento>»: lo ven todas y no cambia la hoja ni el puente.
    pedidoMarcar: function (eid, est) {
      if (!puedoProveedores()) { toast('Lo marcan la supervisora o administración.'); return; }
      var n = $('#phNota');
      Datos.ponerAjuste('meta.pedidos.' + eid, { estado: est, nota: n ? n.value.trim() : '', por: yoTurnos().nombre, fecha: hoyT() });
      toast(est === 'no' ? 'Aviso de pedido quitado' : 'Pedido marcado como hecho');
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    pedidoDeshacer: function (eid) {
      if (!puedoProveedores()) { toast('Lo marcan la supervisora o administración.'); return; }
      Datos.ponerAjuste('meta.pedidos.' + eid, { estado: '', nota: '', por: yoTurnos().nombre, fecha: hoyT() });
      toast('Pedidos vuelve a estar pendiente');
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    hitoServ: function (sid) {
      estado.hitoServ = estado.hitoServ === sid ? null : sid;
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    /** 0.8.4: en el cuadrante, la ficha del servicio se abre y se cierra ahí mismo. */
    cuadTurno: function (sid, donde) {
      var ab = estado.arbolCuad || (estado.arbolCuad = {}), ya = ab.serv === sid && ab.donde === (donde || '');
      ab.serv = ya ? null : sid; ab.donde = ya ? null : (donde || '');
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    guardarPlazos: function () {
      var v = {}, mal = false;
      ['turnos', 'menu', 'pedidos', 'cierre'].forEach(function (k) { var n = Number($('#pz-' + k).value); if (!(n >= 0 && n <= 60) || $('#pz-' + k).value === '') mal = true; v[k] = Math.round(n); });
      if (mal) { toast('Pon un número de días entre 0 y 60'); return; }
      Object.keys(v).forEach(function (k) { Datos.ponerAjuste('plazo.dias.' + k, v[k]); });
      toast('Plazos guardados'); render();
    },
    plazosDefecto: function () { Object.keys(PLAZOS_DEF).forEach(function (k) { Datos.ponerAjuste('plazo.dias.' + k, PLAZOS_DEF[k]); }); toast('Plazos de siempre'); render(); },
    necHecho: function (id, v) { var c = Datos.uno('compras', id); if (!c) return; c.hecho = v; Datos.poner('compras', c); render(); },
    necEditar: function (id) { var c = Datos.uno('compras', id); if (c) necPedir(c.evento.slice(5), c.ing, id); },
    cambiarVistaReducida: function () {
      var act = Datos.ajuste('vista.reducida') !== false;
      confirmar(act ? 'Las cocineras y pinches volverán a ver toda la app (podrán seguir solo lo que su papel permite).' : 'Las cocineras y pinches solo verán Calendario y Turnos, y podrán consultar menús y hojas de cocina.',
        act ? 'Desactivar' : 'Activar', function () { Datos.ponerAjuste('vista.reducida', !act); render(); });
    },
    verTurno: function (sid) {
      var s = servicio(sid); if (!s) return;
      estado.abrirTurno = { n1: 'e:' + principalDe(s.evento), n2: 'e:' + principalDe(s.evento) + '|' + s.fecha, serv: servComun(s).id };
      estado.tabTurnos = 'todos'; estado.agrTurnos = 'evento'; ir('/turnos');
    },
    pedirAyuda: function (sid) {
      if (!puedoPedirAyuda(sid)) { toast('Piden ayuda la supervisora o quien tiene el turno.'); return; }
      var s = servicio(sid), e = s ? evento(s.evento) : null;
      var motivos = ['Muchas raciones', 'Alergias complicadas', 'Coincide con otro servicio', 'Motivo personal'];
      modal('Solicitar ayuda', '<p><b>' + esc(s ? cap(turnoN(s.turno) + ' del ' + fechaLarga(s.fecha)) + (e ? ' · ' + nombreFranja(s) : '') : '') + '</b></p>' +
        '<p class="sub">Lo verá todo el equipo y cualquier compañera podrá decir «Yo ayudo».</p>' +
        '<div class="lista-personas">' + motivos.map(function (m) { return '<label class="opcion"><input type="radio" name="ayM" value="' + esc(m) + '"> ' + esc(m) + '</label>'; }).join('') +
        '<label class="opcion"><input type="radio" name="ayM" value=""> Otro</label></div>' +
        '<label class="campo"><span>Detalle (opcional)</span><input class="entrada" id="ayDet" placeholder="Por ejemplo: llego más tarde"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="ayOk">Pedir ayuda</button></div>');
      $('#ayOk').onclick = function () {
        var r = $('input[name=ayM]:checked'), det = $('#ayDet').value.trim();
        var mot = [r ? r.value : '', det].filter(Boolean).join(': ');
        if (!mot) { toast('Elige o escribe un motivo.'); return; }
        var yo = yoTurnos(), id = idAyuda(sid), antes = Datos.unoTodo('turnos', id);
        Datos.poner('turnos', { id: id, servicio: sid, persona: yo.id, nombre: yo.nombre, papel: 'peticion', estado: 'abierta', motivo: mot,
          pedidaEn: ahora(), atendidaPor: '', atendidaPorId: '', atendidaEn: '', pasos: conPaso(antes, 'pide', mot) });
        cerrar(); toast('Petición enviada. La ve todo el equipo.'); render();
      };
    },
    yoAyudo: function (sid) {
      if (!puedoAyudar(sid)) { toast('No puedes atender esta petición.'); return; }
      var t = Datos.uno('turnos', (ayudaDe(sid) || {}).id), s = servicio(sid);
      if (!t) return;
      confirmar('¿Ayudas en ' + (s ? turnoN(s.turno).toLowerCase() + ' del ' + fechaLarga(s.fecha) : 'este servicio') + '? Quedará anotado con tu nombre.', 'Sí, yo ayudo', function () {
        var yo = yoTurnos();
        t.estado = 'atendida'; t.atendidaPor = yo.nombre; t.atendidaPorId = yo.id; t.atendidaEn = ahora(); t.pasos = conPaso(t, 'atiende');
        Datos.poner('turnos', t); toast('Gracias. Queda anotado que ayudas.'); render();
      });
    },
    retirarAyuda: function (sid) {
      if (!puedoRetirarAyuda(sid)) { toast('No puedes retirar esta petición.'); return; }
      var t = Datos.uno('turnos', (ayudaDe(sid) || {}).id);
      if (!t) return;
      confirmar('¿Retirar la petición de ayuda? Queda anotado con tu nombre.', 'Retirar', function () {
        var yo = yoTurnos().nombre;
        Datos.borrar('turnos', t.id, { retiradaPor: yo, retiradaEn: ahora(), pasos: conPaso(t, 'retira') });
        toast('Petición retirada.'); render();
      });
    },
    asignarTurno: function (sid) {
      if (!esGestoraTurnos()) { toast('Solo administración y la supervisora asignan turnos.'); return; }
      var s = servicio(sid), e = s ? evento(s.evento) : null, et = estadoTurno(sid);
      var gente = personasEquipo();
      var actual = et.turnos.map(function (t) { return t.persona; });
      modal('Asignar el turno', '<p><b>' + esc(s ? cap(turnoN(s.turno) + ' del ' + fechaLarga(s.fecha)) + (e ? ' · ' + nombreFranja(s) : '') : '') + '</b></p>' +
        (et.turnos.length ? '<p class="sub">Ahora: ' + esc(et.turnos.map(function (t) { return t.nombre; }).join(' y ')) + '. Se sustituye por la persona que elijas.</p>' : '') +
        '<div class="lista-personas">' + gente.map(function (p) {
          return '<label class="opcion"><input type="radio" name="asP" value="' + esc(p.id) + '"' + (actual.length === 1 && actual[0] === p.id ? ' checked' : '') + '> ' + esc(p.nombre) +
            (p.papel ? ' <span class="sub">· ' + esc(papelN(p.papel)) + '</span>' : '') + '</label>';
        }).join('') + '</div>' +
        '<label class="campo"><span>Motivo (opcional)</span><input class="entrada" id="asMot" placeholder="Por ejemplo: reparto de la semana"></label>' +
        '<p class="sub peq">Queda confirmado directamente y anotado con tu nombre.</p>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="asOk">Asignar</button></div>');
      $('#asOk').onclick = function () {
        var r = $('input[name=asP]:checked');
        if (!r) { toast('Elige una persona.'); return; }
        var p = gente.filter(function (x) { return x.id === r.value; })[0], mot = $('#asMot').value.trim(), yo = yoTurnos().nombre;
        if (et.turnos.length === 1 && et.turnos[0].persona === p.id && et.turnos[0].estado === 'confirmado') { cerrar(); toast('Ya lo tenía ' + p.nombre + '.'); return; }
        quitarDemas(sid, p.id, yo, mot);
        var ya = titularesFranja(sid, p.id)[0], id = ya ? ya.id : idTurno(sid, p.id), antes = Datos.unoTodo('turnos', id);
        Datos.poner('turnos', { id: id, servicio: ya ? ya.servicio : sid, persona: p.id, nombre: p.nombre, papel: 'titular', estado: 'confirmado',
          confirmadoPor: yo, confirmadoEn: ahora(), asignadoPor: yo, motivo: mot, apuntadoEn: ahora(), pasos: conPaso(antes, 'asigna', mot) });
        cerrar(); toast('Asignado a ' + p.nombre + '.'); render();
      };
    },
    // ---- 0.6.6: «Yo también lo quiero» ----
    solicitarTurno: function (sid) {
      if (!puedoSolicitar(sid)) { toast('No puedes pedir este turno.'); return; }
      var s = servicio(sid), e = s ? evento(s.evento) : null, et = estadoTurno(sid), tit = et.turnos[0];
      modal('Yo también lo quiero', '<p><b>' + esc(s ? cap(turnoN(s.turno) + ' del ' + fechaLarga(s.fecha)) + (e ? ' · ' + nombreFranja(s) : '') : '') + '</b></p>' +
        '<p class="sub">Lo tiene ' + esc(et.turnos.map(function (t) { return t.nombre + (t.estado === 'confirmado' ? ' (confirmado)' : ''); }).join(' y ')) + '. Le llega el aviso y puede cedértelo o quedárselo; también lo puede decidir la supervisora o administración.</p>' +
        '<label class="campo"><span>Motivo (opcional)</span><input class="entrada" id="soMot" placeholder="Por ejemplo: me cuadra mejor ese día"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="soOk">Pedirlo</button></div>');
      $('#soOk').onclick = function () {
        var yo = yoTurnos(), mot = $('#soMot').value.trim(), id = idSolicitud(sid, yo.id), antes = Datos.unoTodo('turnos', id);
        Datos.poner('turnos', { id: id, servicio: sid, persona: yo.id, nombre: yo.nombre, papel: 'solicitud', estado: 'abierta', para: tit.persona, paraNombre: tit.nombre,
          motivo: mot, pedidaEn: ahora(), respuesta: '', respondidaEn: '', respondidaPor: '', pasos: conPaso(antes, 'solicita', mot) });
        cerrar(); toast('Pedido. ' + tit.nombre + ' lo verá en Turnos.'); render();
      };
    },
    cederTurno: function (soid) {
      var so = Datos.uno('turnos', soid), yo = yoTurnos(); if (!so) return;
      var mio = turnosDe(so.servicio).filter(function (t) { return t.persona === yo.id; })[0];
      if (!mio) { toast('Ya no tienes este turno.'); return; }
      confirmar('Le cedes el turno a ' + so.nombre + ': tu turno se suelta y ' + so.nombre + ' podrá quedárselo. Queda anotado.', 'Cedérselo', function () {
        quitarTitular(mio, { motivo: 'Cedido a ' + so.nombre, soltadoEn: ahora() }, 'suelta', 'Cedido a ' + so.nombre);
        so.estado = 'cedida'; so.respondidaPor = yo.nombre; so.respondidaEn = ahora(); so.pasos = conPaso(so, 'cede');
        Datos.poner('turnos', so); toast('Cedido. ' + so.nombre + ' lo verá en Turnos.'); render();
      });
    },
    rechazarSol: function (soid) {
      var so = Datos.uno('turnos', soid); if (!so) return;
      modal('Te lo quedas', '<p>' + esc(so.nombre) + ' verá que prefieres quedártelo.</p><label class="campo"><span>Respuesta (opcional)</span><input class="entrada" id="reMot" placeholder="Por ejemplo: ya lo tengo organizado"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="reOk">Me lo quedo yo</button></div>');
      $('#reOk').onclick = function () {
        var yo = yoTurnos(), mot = $('#reMot').value.trim();
        so.estado = 'rechazada'; so.respuesta = mot; so.respondidaPor = yo.nombre; so.respondidaEn = ahora(); so.pasos = conPaso(so, 'rechaza', mot);
        Datos.poner('turnos', so); cerrar(); toast('Respondido.'); render();
      };
    },
    darleTurno: function (soid) {
      if (!esGestoraTurnos()) return;
      var so = Datos.uno('turnos', soid); if (!so) return;
      var et = estadoTurno(so.servicio);
      confirmar('Se le da el turno a ' + so.nombre + ' (confirmado) y se quita a ' + et.turnos.map(function (t) { return t.nombre; }).join(' y ') + '. Queda anotado con tu nombre.', 'Dárselo', function () {
        var yo = yoTurnos().nombre, mot = 'Lo pidió ' + so.nombre;
        quitarDemas(so.servicio, so.persona, yo, mot);
        var id = idTurno(so.servicio, so.persona), antes = Datos.unoTodo('turnos', id);
        Datos.poner('turnos', { id: id, servicio: so.servicio, persona: so.persona, nombre: so.nombre, papel: 'titular', estado: 'confirmado',
          confirmadoPor: yo, confirmadoEn: ahora(), asignadoPor: yo, motivo: mot, apuntadoEn: ahora(), pasos: conPaso(antes, 'asigna', mot) });
        Datos.borrar('turnos', so.id, { cerradaPor: yo, pasos: conPaso(so, 'cede') });
        toast('Turno dado a ' + so.nombre + '.'); render();
      });
    },
    retirarSol: function (soid) {
      var so = Datos.uno('turnos', soid); if (!so) return;
      Datos.borrar('turnos', so.id, { pasos: so.estado === 'abierta' ? conPaso(so, 'retiraSol') : so.pasos });
      render();
    },
    verTurno: function (sid) {
      var s = servicio(sid); if (!s) return;
      var ab = { n1: 'e:' + principalDe(s.evento), n2: 'e:' + principalDe(s.evento) + '|' + s.fecha, serv: servComun(s).id };
      if (estado.rutaAct === 'turnos' && estado.tabTurnos === 'todos' && (estado.agrTurnos || 'evento') === 'evento') { abarcarEv(s.evento); estado.arbolTurnos = ab; render(); return; }
      estado.abrirTurno = ab; forzarPaso = true; ir('/turnos/todos/evento');
    },
    meLoQuedo: function (sid) {
      var yo = yoTurnos(), et = estadoTurno(sid), id = idTurno(sid, yo.id);
      if (et.turnos.some(function (t) { return t.persona === yo.id; })) { toast('Ya estás apuntada.'); return; }
      if (et.turnos.length) { toast('Ya la tiene ' + et.turnos.map(function (t) { return t.nombre; }).join(' y ') + '. Puedes pulsar «Yo también lo quiero».'); render(); return; }   // 0.9.0
      var miSo = miSolicitud(sid); if (miSo) Datos.borrar('turnos', miSo.id, { pasos: miSo.pasos });   // 0.6.6: la solicitud se cierra al quedárselo
      var antes = Datos.unoTodo('turnos', id);
      Datos.poner('turnos', { id: id, servicio: sid, persona: yo.id, nombre: yo.nombre, papel: 'titular', estado: 'pendiente', motivo: '', apuntadoEn: ahora(), pasos: conPaso(antes, 'apunta') });
      toast('Apuntada. Falta que lo confirmen.');
      render();
    },
    soltarTurno: function (tid) {
      var t = Datos.uno('turnos', tid);
      if (!t) return;
      var s = servicio(t.servicio), e = s ? evento(s.evento) : null;
      var que = s ? turnoN(s.turno) + ' del ' + fechaLarga(s.fecha) + (e ? ' · ' + nombreFranja(s) : '') : 'este turno';
      var conf = t.estado === 'confirmado';
      modal('¿Soltar este turno?', '<p><b>' + esc(cap(que)) + '</b></p><p>' +
        (conf ? 'Ya estaba <b>confirmado</b>. Si lo sueltas, vuelve a quedar libre, lo ve todo el equipo y quien lo coja tendrá que confirmarlo otra vez.' : 'Quedará libre para otra persona.') +
        ' Queda anotado en el historial con tu nombre.</p>' +
        '<label class="campo"><span>Motivo (opcional)</span><input class="entrada" id="stMot" placeholder="Por ejemplo: cambio con una compañera"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn peligro" id="stOk">Sí, soltarlo</button></div>');
      $('#stOk').onclick = function () {
        var mot = $('#stMot').value.trim();
        quitarTitular(t, { motivo: mot, soltadoEn: ahora() }, 'suelta', mot);
        cerrar(); toast('Turno soltado. Vuelve a estar libre.'); render();
      };
    },
    confirmarTurno: function (tid) {
      var t = Datos.uno('turnos', tid);
      if (!t || !puedoConfirmarTurno(t)) { toast('No puedes confirmar este turno.'); return; }
      var otros = turnosDe(t.servicio).filter(function (x) { return x.id !== t.id; });
      function hacer() {
        var yo = yoTurnos().nombre;
        if (otros.length) quitarDemas(t.servicio, t.persona, yo, '');
        t.estado = 'confirmado'; t.confirmadoPor = yo; t.confirmadoEn = ahora(); t.pasos = conPaso(t, 'confirma');
        Datos.poner('turnos', t); toast('Turno confirmado: ' + t.nombre + '.'); render();
      }
      if (otros.length) confirmar('Se confirma a ' + t.nombre + ' y se quita a ' + otros.map(function (x) { return x.nombre; }).join(' y ') + '. Quedará anotado con tu nombre.', 'Confirmar', hacer);
      else hacer();
    },
    devolverTurno: function (tid) {
      var t = Datos.uno('turnos', tid);
      if (!t || !(esGestoraTurnos() && t.persona !== yoTurnos().id)) { toast('Solo puedes cambiar tus turnos (o confirmar el de una compañera).'); return; }
      modal('¿Quitar a ' + t.nombre + '?', '<p>Se quita a <b>' + esc(t.nombre) + '</b> de este servicio' + (turnosDe(t.servicio).length > 1 ? '.' : ' y vuelve a quedar libre.') +
        ' Queda anotado con tu nombre para que lo podáis hablar.</p>' +
        '<label class="campo"><span>Motivo (opcional)</span><input class="entrada" id="dvMot" placeholder="Por ejemplo: ya lo tiene otra compañera"></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn peligro" id="dvOk">Sí, quitar</button></div>');
      $('#dvOk').onclick = function () {
        var mot = $('#dvMot').value.trim();
        quitarTitular(t, { quitadoPor: yoTurnos().nombre, quitadoEn: ahora(), motivo: mot }, 'quita', mot);
        cerrar(); toast('Hecho.'); render();
      };
    },
    quienConfirma: function () {
      if (!esAdmin()) { toast('Solo administración cambia los ajustes.'); return; }
      var v = quienConfirmaTurnos();
      modal('Quién confirma los turnos', '<p class="sub">Cuando alguien se apunta a un servicio, queda pendiente hasta que otra persona lo confirma. Nadie se confirma a sí misma.</p>' +
        '<label class="opcion"><input type="radio" name="qc" value="supervisora"' + (v !== 'cualquiera' ? ' checked' : '') + '> La supervisora (y administración)</label>' +
        '<label class="opcion"><input type="radio" name="qc" value="cualquiera"' + (v === 'cualquiera' ? ' checked' : '') + '> Cualquier otra compañera</label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="qcOk">Guardar</button></div>');
      $('#qcOk').onclick = function () {
        var r = $('input[name=qc]:checked'); cerrar();
        if (r) { Datos.ponerAjuste('turnos.confirman', r.value); toast('Guardado.'); render(); }
      };
    }
  };

  // ---------- Copia de seguridad y CSV ----------
  function descargarArchivo(nombre, contenido, tipo, compartirMovil) {
    var blob = new Blob([contenido], { type: tipo });
    try {
      if (compartirMovil && navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
        var f = new File([blob], nombre, { type: tipo });
        if (navigator.canShare({ files: [f] })) { navigator.share({ files: [f], title: nombre }).catch(function () {}); return true; }
      }
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
      return true;
    } catch (e) { toast('No se ha podido guardar el archivo en este dispositivo'); return false; }
  }
  function nombreCopia(pref) {
    var d = dispositivo(), n = norm(d.nombre || d.id).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    var t = new Date();
    return (pref || 'menus-copia') + '-' + hoyT() + '-' + ('0' + t.getHours()).slice(-2) + ('0' + t.getMinutes()).slice(-2) + (n ? '-' + n : '') + '.json';
  }
  // 0.5.13: pregunta dónde guardar (ordenador: «Guardar como»; móvil: «Guardar en…» del sistema)
  function guardarComo(nombre, contenido, tipo, desc, ext, ok) {
    var blob = new Blob([contenido], { type: tipo });
    var descargar = function () { if (descargarArchivo(nombre, contenido, tipo, false)) ok('Guardada en la carpeta de descargas: ' + nombre); };
    if (window.showSaveFilePicker) {
      var acc = {}; acc[tipo.split(';')[0]] = [ext];
      window.showSaveFilePicker({ suggestedName: nombre, types: [{ description: desc, accept: acc }] }).then(function (h) {
        return h.createWritable().then(function (w) { return w.write(blob).then(function () { return w.close(); }); }).then(function () { ok('Guardada: ' + h.name); });
      }).catch(function (e) { if (e && e.name === 'AbortError') toast('No se ha guardado'); else descargar(); });
      return;
    }
    if (navigator.canShare && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
      try {
        var f = new File([blob], nombre, { type: tipo });
        if (navigator.canShare({ files: [f] })) {
          navigator.share({ files: [f], title: nombre }).then(function () { ok('Copia enviada a donde has elegido'); })
            .catch(function (e) { if (e && e.name === 'AbortError') toast('No se ha guardado'); else descargar(); });
          return;
        }
      } catch (e) { /* sigue con la descarga */ }
    }
    descargar();
  }
  function copia() {
    guardarComo(nombreCopia(), JSON.stringify(Datos.exportar(), null, 1), 'application/json', 'Copia de Menús', '.json', function (msg) {
      Datos.guardarMeta({ ultimaCopia: ahora(), copiaRecomendada: false });
      toast(msg);
      if (/^#\/(panel|mas)/.test(location.hash)) render();
    });
  }
  function leerArchivo(fn) {
    var inp = $('#archivo');
    if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json'; inp.hidden = true; inp.id = 'archivo'; document.body.appendChild(inp); }
    inp.value = '';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        var datos;
        try {
          var j = JSON.parse(r.result);
          datos = { paquete: j, datos: Datos.previsualizarCopia(j), nombre: f.name };
        } catch (e) {
          modal('No se puede leer', '<p>' + esc(f.name) + ' no es una copia válida de la app de menús.</p><p class="sub peq">' + esc(e.message) + '</p><button class="btn ancho" onclick="A.cerrar()">Entendido</button>');
          return;
        }
        fn(datos);
      };
      r.readAsText(f);
    };
    inp.click();
  }
  function servicioVacioDe(s) { return !CURSOS.some(function (c) { return (s.platos[c.id] || []).length; }); }
  function resumenDatos(d) {
    return vivos(d.eventos).length + ' eventos · ' + vivos(d.platos).length + ' platos · ' + vivos(d.ingredientes).length + ' ingredientes · ' + vivos(d.servicios).filter(function (s) { return !servicioVacioDe(s); }).length + ' menús';
  }
  function restaurar(x) {
    var p = x.paquete || {}, disp = p.dispositivo || (x.datos.meta && x.datos.meta.dispositivo) || {};
    modal('Restaurar copia', '<p><b>' + esc(x.nombre) + '</b></p><div class="tarjeta fina">' +
      '<div class="fila"><span class="izq">Fecha de la copia</span><span class="der">' + esc(p.creado ? momento(p.creado) : '¿?') + '</span></div>' +
      '<div class="fila"><span class="izq">Dispositivo</span><span class="der">' + esc(disp.nombre || disp.id || '¿?') + '</span></div>' +
      '<div class="fila"><span class="izq">Contiene</span><span class="der" style="white-space:normal">' + esc(resumenDatos(x.datos)) + '</span></div></div>' +
      '<p>Lo que hay ahora en este dispositivo se <b>sustituirá</b> por la copia. Antes se guarda lo actual para poder deshacerlo (Más → Deshacer).</p>' +
      '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn peligro" id="resOk">Restaurar</button></div>');
    $('#resOk').onclick = function () {
      Datos.guardarRespaldo();
      descargarArchivo(nombreCopia('menus-antes-de-restaurar'), JSON.stringify(Datos.exportar(), null, 1), 'application/json', false);
      Datos.importar(x.paquete || x.datos);
      revisarEventos(); cerrar(); toast('Copia restaurada'); ir('/panel');
    };
  }
  function recuperarRespaldo() {
    var p = Datos.infoRespaldo();
    if (!p) { toast('No hay nada que deshacer'); return; }
    confirmar('Se volverá al estado guardado el ' + momento(p.creado) + ' (justo antes de la última restauración). Lo hecho después se perderá.', 'Deshacer', function () {
      Datos.recuperarRespaldo();
      revisarEventos();
      toast('Hecho: vuelta al estado anterior');
      ir('/panel');
    }, true);
  }

  function csv(tipo) {
    function c(v) { v = String(v == null ? '' : v); return /[;"\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var filas = [];
    if (tipo === 'platos') {
      filas = filas.concat([['Plato', 'Tipo', 'Familia', 'Estado', 'Alérgenos', 'Ingrediente', 'Cantidad por persona', 'Unidad', 'Alérgenos del ingrediente']]);
      Datos.lista('platos').sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).forEach(function (p) {
        var al = nombresAl(alergenosPlato(p));
        if (!p.ingredientes.length) filas = filas.concat([[p.nombre, tipoN(p.tipo), familiaN(p.familia), (ESTADOS[p.estado] || {}).nombre, al, '', '', '', '']]);
        p.ingredientes.forEach(function (x) {
          var i = ingrediente(x.ing);
          filas = filas.concat([[p.nombre, tipoN(p.tipo), familiaN(p.familia), (ESTADOS[p.estado] || {}).nombre, al, i ? i.nombre : '¿?', String(x.cant).replace('.', ','), i ? i.unidad : '', i ? nombresAl(i.alergenos) : '']]);
        });
      });
    } else {
      filas = filas.concat([['Evento', 'Fecha', 'Servicio', 'Modalidad', 'Curso', 'Plato', 'Alérgenos', 'Raciones', 'Raciones especiales']]);
      Datos.lista('eventos').sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; }).forEach(function (e) {
        serviciosDe(e.id).forEach(function (s) {
          var v = vistaServicio(s);
          v.filas.forEach(function (x) { filas = filas.concat([[hayUnion(e.id) ? nombreServ(s) : e.grupo, s.fecha, turnoN(s.turno), s.modalidad, x.curso, x.nombre, nombresAl(x.alergenos), num(v.raciones), v.especiales.length]]); });
        });
      });
    }
    var txt = '\uFEFF' + filas.map(function (f) { return f.map(c).join(';'); }).join('\r\n');
    descargarArchivo('menus-' + tipo + '-' + hoyT() + '.csv', txt, 'text/csv;charset=utf-8', true);
  }

  // =====================================================================
  // EVENTOS DE PRUEBA (simulador de la app de gestión en modo demostración)
  // =====================================================================
  var borradorGestor = null;

  function serviciosPorDefectoGestor(entrada, salida, adultos) {
    var lista = [];
    if (!entrada || !salida || salida < entrada) return lista;
    var dias = difDias(entrada, salida);
    var ad = adultos > 0 ? adultos : 30;
    for (var i = 0; i <= dias; i++) {
      var f = sumaDias(entrada, i);
      if (dias === 0) {
        lista = lista.concat([{ fecha: f, servicio: 'comida', adultos: ad, ninos58: 0, ninos04: 0 }]);
        continue;
      }
      if (i > 0) lista = lista.concat([{ fecha: f, servicio: 'comida', adultos: ad, ninos58: 0, ninos04: 0 }]);
      if (i < dias) lista = lista.concat([{ fecha: f, servicio: 'cena', adultos: ad, ninos58: 0, ninos04: 0 }]);
    }
    return lista;
  }

  function vGestorDemo(id) {
    titulo('Eventos de prueba', id ? '/gestor-demo' : '/mas');
    if (id) { formGestor(id); return; }
    var html = '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/gestor-demo/nuevo\')">+ Nuevo evento de prueba</button></div><div class="avisos gris">Solo en modo demostración. Aquí se imita lo que llegará de la app de gestión, para probar cómo reacciona la app de menús. En la versión real, estos datos no se pueden tocar desde aquí.</div>';
    html += '<div class="tarjeta fina">' + Datos.lista('eventos').sort(function (a, b) { return a.entrada < b.entrada ? -1 : 1; }).map(function (e) {
      return '<div class="fila toca" onclick="A.ir(\'/gestor-demo/' + jsq(e.id) + '\')"><span class="izq"><b>' + esc(e.grupo) + '</b> ' + etiquetasEvento(e) +
        (e.horaConfirmada === false ? '<span class="etiqueta pendiente">Hora por confirmar</span> ' : '') +
        '<br><span class="sub">' + rango(e) + ' · ' + e.personas + ' pers.</span></span><span class="der">›</span></div>';
    }).join('') + '</div>';
    pintar(html);
  }

  function formGestor(id) {
    var e = id === 'nuevo' ? null : evento(id);
    if (id !== 'nuevo' && !e) { ir('/gestor-demo'); return; }
    var hoy = hoyT();
    if (!borradorGestor || borradorGestor._clave !== id) {
      if (e) {
        borradorGestor = {
          _clave: id,
          grupo: e.grupo || '',
          tipo: e.tipo || 'Alojamiento',
          entrada: e.entrada,
          salida: e.salida,
          horaEntrada: e.horaEntrada || '',
          horaSalida: e.horaSalida || '',
          personas: e.personas != null ? e.personas : 30,
          estado: e.estado || 'Confirmada',
          horaConfirmada: e.horaConfirmada !== false,
          observaciones: e.observaciones || '',
          servicios: clonar(Array.isArray(e.servicios) ? e.servicios : serviciosPorDefectoGestor(e.entrada, e.salida, e.personas)),
          alergias: clonar(Array.isArray(e.alergias) ? e.alergias : [])
        };
      } else {
        var ent = sumaDias(hoy, 7), sal = sumaDias(hoy, 9);
        borradorGestor = {
          _clave: 'nuevo',
          grupo: '',
          tipo: 'Alojamiento',
          entrada: ent,
          salida: sal,
          horaEntrada: '19:00',
          horaSalida: '16:00',
          personas: 30,
          estado: 'Confirmada',
          horaConfirmada: true,
          observaciones: '',
          servicios: serviciosPorDefectoGestor(ent, sal, 30),
          alergias: []
        };
      }
    }
    var b = borradorGestor;
    var html = '<div class="avisos gris">Simulación de la app de gestión (pestañas Reservas, Servicios y Alergias).</div><div class="tarjeta">' +
      '<label class="campo"><span>Grupo</span><input class="entrada" id="gGrupo" value="' + esc(b.grupo) + '"></label>' +
      '<div class="dos"><label class="campo"><span>Entrada</span><input class="entrada" type="date" id="gEnt" value="' + esc(b.entrada) + '"></label>' +
      '<label class="campo"><span>Salida</span><input class="entrada" type="date" id="gSal" value="' + esc(b.salida) + '"></label></div>' +
      '<div class="dos"><label class="campo"><span>Hora de entrada</span><input class="entrada" type="time" id="gHEnt" value="' + esc(b.horaEntrada) + '"></label>' +
      '<label class="campo"><span>Hora de salida</span><input class="entrada" type="time" id="gHSal" value="' + esc(b.horaSalida) + '"></label></div>' +
      '<label class="check"><input type="checkbox" id="gHoraConf" ' + (b.horaConfirmada ? 'checked' : '') + '> Hora confirmada</label>' +
      '<div class="dos"><label class="campo"><span>Personas (total reserva)</span><input class="entrada" type="number" min="0" id="gPer" value="' + b.personas + '"></label>' +
      '<label class="campo"><span>Estado</span><select class="entrada" id="gEst">' + ['Provisional', 'Confirmada', 'Cancelada'].map(function (x) { return '<option' + (b.estado === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label></div>' +
      '<label class="campo"><span>Tipo</span><select class="entrada" id="gTipo">' + ['Alojamiento', 'Día / sala', 'Bloqueo'].map(function (x) { return '<option' + (b.tipo === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo" style="margin-bottom:0"><span>Observaciones</span><textarea class="entrada" id="gObs">' + esc(b.observaciones) + '</textarea></label></div>';

    html += '<h3>Servicios (pestaña Servicios del gestor)</h3><div class="tarjeta fina">';
    if (b.servicios.length) {
      html += '<div style="overflow-x:auto"><table class="tabla"><thead><tr><th>Fecha</th><th>Servicio</th><th class="n">Adultos</th><th class="n">5–8</th><th class="n">0–4</th><th></th></tr></thead><tbody>' +
        b.servicios.map(function (s, idx) {
          return '<tr>' +
            '<td><input class="entrada" type="date" style="min-height:36px;padding:4px 6px;width:132px" value="' + esc(s.fecha) + '" onchange="A.gesServ(' + idx + ',\'fecha\',this.value)"></td>' +
            '<td><select class="entrada" style="min-height:36px;padding:4px 6px;width:104px" onchange="A.gesServ(' + idx + ',\'servicio\',this.value)">' +
              ['desayuno', 'comida', 'cena'].map(function (t) { return '<option value="' + t + '"' + (s.servicio === t ? ' selected' : '') + '>' + turnoN(t) + '</option>'; }).join('') +
            '</select></td>' +
            '<td class="n"><input class="entrada" type="number" min="0" style="min-height:36px;padding:4px 6px;width:64px;text-align:right" value="' + (s.adultos || 0) + '" onchange="A.gesServ(' + idx + ',\'adultos\',this.value)"></td>' +
            '<td class="n"><input class="entrada" type="number" min="0" style="min-height:36px;padding:4px 6px;width:56px;text-align:right" value="' + (s.ninos58 || 0) + '" onchange="A.gesServ(' + idx + ',\'ninos58\',this.value)"></td>' +
            '<td class="n"><input class="entrada" type="number" min="0" style="min-height:36px;padding:4px 6px;width:56px;text-align:right" value="' + (s.ninos04 || 0) + '" onchange="A.gesServ(' + idx + ',\'ninos04\',this.value)"></td>' +
            '<td><button class="quitar" type="button" aria-label="Quitar servicio" onclick="A.gesQuitarServ(' + idx + ')">' + SVG.x + '</button></td>' +
          '</tr>';
        }).join('') + '</tbody></table></div>';
    } else {
      html += '<p class="sub peq">Sin servicios cargados.</p>';
    }
    html += '<div class="fila-btns"><button class="enlace" type="button" onclick="A.gesAnadirServ()">+ Añadir servicio</button>' +
      '<button class="enlace" type="button" onclick="A.gesRellenarServ()">Rellenar según fechas</button></div></div>';

    html += '<h3>Alergias anónimas (pestaña Alergias del gestor)</h3><div class="tarjeta fina">';
    if (b.alergias.length) {
      html += b.alergias.map(function (al, idx) {
        var cod = String.fromCharCode(65 + idx);
        var txtAl = nombresAl(al.alergenos || []);
        return '<div class="fila">' +
          '<span class="izq"><b>' + cod + '</b> · ' + (txtAl ? esc(txtAl) : '<i>sin alérgenos de lista</i>') + ' ' + ((al.alergenos || []).length ? iconosDe(al.alergenos, 'p') : '') +
          '<br><div style="display:flex;gap:8px;align-items:center;margin-top:6px;flex-wrap:wrap">' +
          '<button class="btn mini sec" type="button" onclick="A.gesEditarAl(' + idx + ')">Elegir alérgenos</button>' +
          '<input class="entrada" style="min-height:36px;padding:4px 8px;flex:1;min-width:150px" placeholder="Otras (opcional)" value="' + esc(al.otras || '') + '" onchange="A.gesOtrasAl(' + idx + ',this.value)">' +
          '</div></span>' +
          '<button class="quitar" type="button" aria-label="Quitar persona" onclick="A.gesQuitarAl(' + idx + ')">' + SVG.x + '</button></div>';
      }).join('');
    } else {
      html += '<p class="sub peq" style="margin:4px 0">Sin alergias comunicadas por gestión.</p>';
    }
    html += '<button class="enlace" type="button" onclick="A.gesAnadirAl()">+ Añadir persona con alergias</button></div>';

    html += '<p class="error-txt" id="gErr" hidden></p><button class="btn ancho" id="gOk">Guardar (como si viniera de gestión)</button>';
    pintar(html);

    $('#gGrupo').oninput = function () { b.grupo = this.value; };
    $('#gEnt').onchange = function () { b.entrada = this.value; };
    $('#gSal').onchange = function () { b.salida = this.value; };
    $('#gHEnt').onchange = function () { b.horaEntrada = this.value; };
    $('#gHSal').onchange = function () { b.horaSalida = this.value; };
    $('#gHoraConf').onchange = function () { b.horaConfirmada = this.checked; };
    $('#gPer').oninput = function () { b.personas = parseInt(this.value, 10) || 0; };
    $('#gEst').onchange = function () { b.estado = this.value; };
    $('#gTipo').onchange = function () { b.tipo = this.value; };
    $('#gObs').oninput = function () { b.observaciones = this.value; };
    $('#gOk').onclick = function () {
      var g = b.grupo.trim(), en = b.entrada, sa = b.salida, pe = parseInt(b.personas, 10) || 0;
      var err = !g ? 'Escribe el grupo.' : (!en || !sa || sa < en) ? 'Revisa las fechas.' : (b.tipo !== 'Bloqueo' && !(pe > 0)) ? 'Indica las personas.' : '';
      if (err) { var x = $('#gErr'); x.textContent = err; x.hidden = false; return; }
      var servLimpios = b.servicios.filter(function (s) { return s.fecha && s.servicio; }).map(function (s) {
        return {
          fecha: s.fecha,
          servicio: s.servicio,
          adultos: Math.max(0, parseInt(s.adultos, 10) || 0),
          ninos58: Math.max(0, parseInt(s.ninos58, 10) || 0),
          ninos04: Math.max(0, parseInt(s.ninos04, 10) || 0)
        };
      });
      var alLimpias = b.alergias.map(function (al) {
        return { alergenos: ordenAl(al.alergenos || []), otras: String(al.otras || '').trim() };
      }).filter(function (al) { return al.alergenos.length || al.otras; });

      var reg = e ? clonar(e) : {
        gestorId: 'R-' + Math.floor(1000 + Math.random() * 9000),
        origen: 'gestor'
      };
      var esNuevo = !reg.visto;
      reg.grupo = g;
      reg.entrada = en;
      reg.salida = sa;
      reg.horaEntrada = b.horaEntrada || '';
      reg.horaSalida = b.horaSalida || '';
      reg.personas = b.tipo === 'Bloqueo' ? 0 : pe;
      reg.estado = b.estado;
      reg.tipo = b.tipo;
      reg.horaConfirmada = !!b.horaConfirmada;
      reg.observaciones = b.observaciones.trim();
      reg.servicios = b.tipo === 'Bloqueo' ? [] : servLimpios;
      reg.alergias = b.tipo === 'Bloqueo' ? [] : alLimpias;
      if (esNuevo) {
        reg.visto = {
          entrada: en, salida: sa, horaEntrada: reg.horaEntrada, horaSalida: reg.horaSalida,
          personas: reg.personas, estado: reg.estado,
          horaConfirmada: reg.horaConfirmada, servicios: clonar(reg.servicios)
        };
      }
      var guardado = Datos.poner('eventos', reg);
      borradorGestor = null;
      revisarEventos();
      toast('Evento actualizado (simulación)');
      ir(guardado.tipo === 'Bloqueo' ? '/eventos' : '/evento/' + guardado.id);
    };
  }

  // ---------- Menús guardados (0.5.8): en Platos, en árbol, con crear, editar, duplicar y eliminar ----------
  function platosDeMenu(m) {
    var r = []; CURSOS.forEach(function (c) { ((m.platos || {})[c.id] || []).forEach(function (pid) { r.push({ curso: c, p: plato(pid), id: pid }); }); }); return r;
  }
  function vMenus() {
    titulo('Platos');
    var ms = Datos.lista('menus').sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
    var ab = estado.arbolMenus || (estado.arbolMenus = {});
    var html = segmentoPlatos('menus') + '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/menu-editar/nuevo\')">+ Nuevo menú</button><button class="btn borde" onclick="A.modalidades()">Modalidades</button></div>';
    if (!ms.length) { pintar(html + '<div class="vacio">Aún no hay menús guardados. Crea uno o, desde una comida, «Guardar como menú».</div>'); return; }
    var grupos = [], ix = {};
    ms.forEach(function (m) { var k = m.modalidad || ''; if (!ix[k]) { ix[k] = { k: k, l: [] }; grupos.push(ix[k]); } ix[k].l.push(m); });
    grupos.sort(function (a, b) { return a.k === '' ? 1 : b.k === '' ? -1 : a.k.localeCompare(b.k, 'es'); });
    var arbol = '';
    grupos.forEach(function (g) {
      var a1 = ab.n1 === g.k;
      arbol += '<button class="nodo n1' + (a1 ? ' abierto' : '') + '" aria-expanded="' + a1 + '" onclick="A.arbolMenus(1,\'' + jsq(g.k) + '\')"><span class="flecha" aria-hidden="true">›</span>' +
        '<span class="nodo-tit"><b>' + esc(g.k || 'Sin modalidad') + '</b></span><span class="nodo-res"><span class="r ok">' + g.l.length + '</span></span></button>';
      if (!a1) return;
      arbol += '<div class="rama">' + g.l.map(function (m) {
        var a2 = ab.serv === m.id, pl = platosDeMenu(m);
        var al = []; pl.forEach(function (x) { if (x.p) alergenosPlato(x.p).forEach(function (a) { if (al.indexOf(a) < 0) al.push(a); }); });
        var h = '<div class="hoja-serv' + (a2 ? ' abierto' : '') + '"><button class="nodo n2 serv' + (a2 ? ' abierto' : '') + '" aria-expanded="' + a2 + '" onclick="A.arbolMenus(9,\'' + jsq(m.id) + '\')"><span class="flecha" aria-hidden="true">›</span>' +
          '<span class="nodo-tit"><b>' + esc(m.nombre) + '</b><span class="sub peq">' + plural(pl.length, 'plato', 'platos') + '</span></span>' + iconosDe(ordenAl(al), 'p') + '</button>';
        if (a2) {
          h += '<div class="ficha-turno">' + (pl.length ? CURSOS.map(function (c) {
            var xs = pl.filter(function (x) { return x.curso.id === c.id; });
            return xs.length ? '<div class="linea"><span class="sub">' + c.nombre + '</span><span>' + xs.map(function (x) { return esc(x.p ? x.p.nombre : '¿?') + ' ' + (x.p ? iconosPlato(x.p, 'p') : ''); }).join('<br>') + '</span></div>' : '';
          }).join('') : '<span class="sub">Sin platos.</span>') +
            '<div class="acciones"><button class="btn" onclick="A.ir(\'/menu-editar/' + jsq(m.id) + '\')">Editar</button><button class="btn borde" onclick="A.duplicarMenu(\'' + jsq(m.id) + '\')">Duplicar</button>' +
            '<button class="btn borde" onclick="A.borrarMenu(\'' + jsq(m.id) + '\')">Eliminar</button></div></div>';
        }
        return h + '</div>';
      }).join('') + '</div>';
    });
    html += '<div class="arbol" role="tree">' + arbol + '</div><p class="sub peq" style="margin:6px 2px">Para usar un menú: abre una comida o cena de un evento → «Usar un menú guardado».</p>';
    pintar(html);
  }
  function vMenuForm(id) {
    var m0 = id === 'nuevo' ? null : Datos.uno('menus', id);
    if (id !== 'nuevo' && !m0) { ir('/menus'); return; }
    titulo(m0 ? 'Editar menú' : 'Nuevo menú', '/menus');
    if (!borradorMenu || borradorMenu.id !== id) borradorMenu = { id: id, nombre: m0 ? m0.nombre : '', modalidad: m0 ? (m0.modalidad || '') : '', platos: m0 ? clonar(m0.platos || {}) : { primero: [], segundo: [], postre: [] } };
    var b = borradorMenu, mods = (Datos.meta().modalidades || []).slice();
    if (b.modalidad && mods.indexOf(b.modalidad) < 0) mods.push(b.modalidad);
    var aprob = Datos.lista('platos').filter(function (p) { return p.estado !== 'corregir'; }).sort(function (x, y) { return x.nombre.localeCompare(y.nombre, 'es'); });
    var html = guardarFijo('A.guardarMenuForm()', 'mErr') + '<div class="tarjeta"><label class="campo"><span>Nombre</span><input class="entrada" id="mNom" value="' + esc(b.nombre) + '" placeholder="Menú de invierno 1"></label>' +
      '<label class="campo"><span>Modalidad</span><select class="entrada" id="mMod"><option value="">(sin modalidad)</option>' + mods.map(function (x) { return '<option' + (x === b.modalidad ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select></label><button type="button" class="enlace nueva-op" onclick="A.menuModNueva()">+ Nueva modalidad</button></div>';
    CURSOS.forEach(function (c) {
      var lista = b.platos[c.id] || (b.platos[c.id] = []);
      html += '<h3>' + c.nombre + '</h3><div class="tarjeta fina">' + lista.map(function (pid, n) {
        var p = plato(pid);
        return '<div class="fila"><span class="izq">' + esc(p ? p.nombre : '¿?') + ' ' + (p ? iconosPlato(p, 'p') : '') + '</span><button class="btn mini borde" onclick="A.menuQuitar(\'' + c.id + '\',' + n + ')">Quitar</button></div>';
      }).join('') +
        '<input class="entrada" id="mBus-' + c.id + '" placeholder="Buscar ' + c.nombre.toLowerCase() + ' para añadir…" autocomplete="off" style="margin-top:6px"><div id="mRes-' + c.id + '" class="lista-bus"></div></div>';
    });
    html += '<div class="fila-btns"><button class="btn borde" onclick="A.cancelarMenu()">Cancelar</button></div>';
    pintar(html);
    $('#mNom').oninput = function () { b.nombre = this.value; };
    $('#mMod').onchange = function () { b.modalidad = this.value; };
    CURSOS.forEach(function (c) {
      buscador('mBus-' + c.id, 'mRes-' + c.id, function () {
        var lista = b.platos[c.id] || [];
        return aprob.filter(function (p) { return lista.indexOf(p.id) < 0; }).map(function (p) {
          var mismo = (p.tipo || 'otro') === c.id;
          return { id: p.id, nombre: p.nombre, orden: mismo ? 0 : 1, sub: mismo ? '' : tipoN(p.tipo || 'otro'), iconos: iconosPlato(p, 'p') };
        });
      }, function (pid) { A.menuAnadir(c.id, pid); });
    });
  }
  var borradorMenu = null;
  /** 0.9.9: modalidades de la lista y las que se usan sin estar en ella. */
  function modalidadesTodas() {
    var l = (Datos.meta().modalidades || []).slice(), pon = function (x) { if (x.modalidad && l.indexOf(x.modalidad) < 0) l.push(x.modalidad); };
    Datos.lista('menus').forEach(pon); serviciosVivos().forEach(pon); return l;
  }
  var accionesMenus = {
    modalidades: function () {
      var l = modalidadesTodas(), ms = Datos.lista('menus'), ss = serviciosVivos(), puede = puedoProveedores();
      modal('Modalidades', '<p class="sub">Agrupan los menús y salen al poner el menú de una comida («Con carne», «Domingo»…).</p><div class="tarjeta fina">' + (l.length ? l.map(function (m, n) {
        var a = ms.filter(function (x) { return x.modalidad === m; }).length, c = ss.filter(function (x) { return x.modalidad === m; }).length;
        return '<div class="fila"><span class="izq"><b>' + esc(m) + '</b><br><span class="sub peq">' + plural(a, 'menú', 'menús') + ' · ' + plural(c, 'comida o cena', 'comidas y cenas') + '</span></span>' + (puede ? '<span class="der cat-acc"><button class="btn mini borde" onclick="A.modRenombrar(' + n + ')">Renombrar</button>' + (a + c ? '' : '<button class="btn mini borde" onclick="A.modQuitar(' + n + ')">Quitar</button>') + '</span>' : '') + '</div>';
      }).join('') : '<p class="sub">Aún no hay.</p>') + '</div>' + (puede ? '<button class="btn" onclick="A.modNueva()">+ Nueva modalidad</button>' : '<p class="sub peq">Las cambia la supervisora o administración.</p>'));
    },
    modNueva: function (tras) {
      pedirTexto('Nueva modalidad', 'Nombre (por ejemplo, Vegetariano)', '', function (v) {
        v = cap(v.trim().slice(0, 40)); var l = modalidadesTodas(), ya = l.filter(function (x) { return norm(x) === norm(v); })[0];
        if (!ya) Datos.guardarMeta({ modalidades: l.concat([v]) });
        if (tras) tras(ya || v); else { A.modalidades(); if (ya) toast('Ya existe.'); }
      }, tras ? null : function () { A.modalidades(); });
    },
    menuModNueva: function () { var b = borradorMenu; if (b) accionesMenus.modNueva(function (m) { b.modalidad = m; vMenuForm(b.id); }); },
    modRenombrar: function (n) {
      var l = modalidadesTodas(), viejo = l[n]; if (!viejo || !puedoProveedores()) return;
      pedirTexto('Renombrar «' + viejo + '»', 'Nombre nuevo', viejo, function (v) {
        v = cap(v.trim().slice(0, 40)); if (v === viejo) { A.modalidades(); return; }
        if (l.some(function (x, k) { return k !== n && norm(x) === norm(v); })) { toast('Ya existe «' + v + '».'); A.modalidades(); return; }
        l[n] = v; Datos.guardarMeta({ modalidades: l });
        Datos.lista('menus').forEach(function (m) { if (m.modalidad === viejo) { m.modalidad = v; Datos.poner('menus', m); } });
        porServicioUnico(function (s) { if (s.modalidad !== viejo) return false; s.modalidad = v; return true; });
        if (estado.arbolMenus && estado.arbolMenus.n1 === viejo) estado.arbolMenus.n1 = v;
        render(); A.modalidades(); toast('Cambiado en los menús y en las comidas.');
      }, function () { A.modalidades(); });
    },
    modQuitar: function (n) { var l = modalidadesTodas(); l.splice(n, 1); Datos.guardarMeta({ modalidades: l }); A.modalidades(); },
    arbolIngFam: function (kf) {
      var ab = estado.arbolIng || (estado.arbolIng = {}); ab.n2 = ab.n2 === kf ? null : kf;
      if (A._listaIng) { var y = window.scrollY; A._listaIng(estado.buscaIng || ''); window.scrollTo(0, y); }
    },
    arbolIng: function (cat) {
      var ab = estado.arbolIng || (estado.arbolIng = {}); ab.n1 = ab.n1 === cat ? null : cat;
      if (A._listaIng) { var y = window.scrollY; A._listaIng(estado.buscaIng || ''); window.scrollTo(0, y); }
    },
    arbolMenus: function (niv, k) {
      var ab = estado.arbolMenus || (estado.arbolMenus = {});
      if (niv === 1) { ab.n1 = ab.n1 === k ? null : k; ab.serv = null; } else { ab.serv = ab.serv === k ? null : k; }
      var y = window.scrollY; render(); window.scrollTo(0, y);
    },
    menuAnadir: function (curso, pid) { if (!pid || !borradorMenu) return; (borradorMenu.platos[curso] = borradorMenu.platos[curso] || []).push(pid); vMenuForm(borradorMenu.id); },
    menuQuitar: function (curso, n) { if (!borradorMenu) return; borradorMenu.platos[curso].splice(n, 1); vMenuForm(borradorMenu.id); },
    cancelarMenu: function () { borradorMenu = null; volver('/menus'); },
    guardarMenuForm: function () {
      var b = borradorMenu; if (!b) return;
      if (!b.nombre.trim()) { var x = $('#mErr'); x.textContent = 'Escribe el nombre del menú.'; x.hidden = false; return; }
      var n = platosDeMenu(b).length;
      if (!n) { var x2 = $('#mErr'); x2.textContent = 'Añade al menos un plato.'; x2.hidden = false; return; }
      var reg = b.id === 'nuevo' ? {} : Datos.uno('menus', b.id);
      reg.nombre = b.nombre.trim(); reg.modalidad = b.modalidad; reg.platos = clonar(b.platos);
      var g = Datos.poner('menus', reg);
      estado.arbolMenus = { n1: reg.modalidad || '', serv: g.id };
      borradorMenu = null; toast('Menú guardado'); volver('/menus');
    },
    duplicarMenu: function (mid) {
      var m = Datos.uno('menus', mid); if (!m) return;
      var g = Datos.poner('menus', { nombre: m.nombre + ' (copia)', modalidad: m.modalidad || '', platos: clonar(m.platos) });
      estado.arbolMenus = { n1: m.modalidad || '', serv: g.id }; toast('Duplicado: edítalo para cambiarlo'); render();
    }
  };

  function vSugerencias() {
    titulo('Sugerencia o fallo', '/mas');
    var html = '<div class="tarjeta"><label class="campo"><span>¿Qué falla o qué falta?</span><textarea class="entrada" id="sugTxt" placeholder="No encuentro dónde cambiar el número de personas"></textarea></label>' +
      '<p class="error-txt" id="sugErr" hidden></p><button class="btn ancho" onclick="A.enviarSug()">Anotar</button></div>';
    var ord = Datos.lista('sugerencias').slice().reverse();
    html += '<h3>Anotadas</h3>' + (ord.length ? '<div class="tarjeta fina">' + ord.map(function (s) {
      return '<div class="fila"><label class="izq" style="display:flex;gap:10px;align-items:flex-start"><input type="checkbox" style="width:20px;height:20px;margin-top:2px" ' + (s.hecho ? 'checked' : '') + ' onchange="A.sugHecha(\'' + jsq(s.id) + '\',this.checked)">' +
        '<span' + (s.hecho ? ' style="text-decoration:line-through;color:var(--texto-2)"' : '') + '>' + esc(s.texto) + '<br><span class="sub peq">' + fechaCorta(s.fecha) + ' · ' + esc(nombreDisp(s.por)) + '</span></span></label></div>';
    }).join('') + '</div>' : '<div class="vacio">Nada anotado.</div>');
    pintar(html);
  }

  // ---------- Guía paso a paso para las cocineras (0.6.3) ----------
  function veoGuia() { var p = (Datos.persona() || {}).papel; return !HOJA || p === 'cocinera' || p === 'administracion'; }
  var GUIA = [
    { img: 'guia-01.webp', t: 'El calendario', p: ['Cambia de mes con las flechas; «Hoy» vuelve al mes actual.', 'Cada franja de color es un grupo. Tócala para ver su hoja de cocina (menús, raciones y alergias).', 'El número de un día: en rojo, comidas o cenas sin cocinera; en ámbar, por confirmar.', 'Toca un día para ver qué hay ese día.', '↻ trae lo último que hayan cambiado las demás.'] },
    { img: 'guia-02.webp', t: 'Lo que hay un día', p: ['Los grupos de ese día. Tócalos para ver su hoja de cocina.', 'La comida y la cena: quién cocina, el menú y las raciones. Los colores al lado de cada plato son sus alérgenos.'] },
    { img: 'guia-03.webp', t: 'La barra de abajo', p: ['Eventos: el calendario.', 'Turnos: el número son las comidas o cenas que necesitan a alguien.', 'Más: esta guía, avisar de un fallo y salir.'] },
    { img: 'guia-04.webp', t: 'Turnos: el cuadrante', p: ['Míralo por grupos, por semanas o por cocinera, y elige cuántas semanas quieres ver.', 'Cada comida o cena dice quién la hace. Tócala para ir a ese turno.', 'Verde: confirmado · ámbar: falta confirmar · rojo: sin cubrir · morado: pide ayuda.'] },
    { img: 'guia-05.webp', t: 'Turnos: buscar uno', p: ['Todos, los libres, los tuyos o los que faltan por confirmar.', 'Abre el grupo, después el día y después la comida o la cena.', 'Las etiquetas de cada día dicen qué falta.'] },
    { img: 'guia-06.webp', t: 'Apuntarte', p: ['En una comida o cena libre, pulsa «Me lo quedo».', '«Sin cocinera» quiere decir que está libre. Al apuntarte queda en ámbar hasta que una compañera te confirme.'] },
    { img: 'guia-07.webp', t: 'Confirmar a una compañera', p: ['Si una compañera se ha apuntado, puedes confirmarla. El tuyo lo confirma otra.', 'Aquí se ve el último paso: quién se apuntó, quién confirmó y cuándo.'] },
    { img: 'guia-08.webp', t: 'Tus turnos', p: ['En «Míos» están tus comidas y cenas. Si alguien te cambia un turno, al abrir la app verás «Cambios en tus turnos»: pulsa «Enterada».', 'Si no puedes ir: «Soltar este turno». Vuelve a quedar libre y lo ve todo el equipo.', 'Si necesitas una mano: «Solicitar ayuda» y elige el motivo.', '«Ver menú y hoja de cocina» abre lo que hay que preparar.'] },
    { img: 'guia-09.webp', t: 'Echar una mano', p: ['Cuando una compañera pide ayuda sale en morado, con el motivo.', 'Pulsa «Yo ayudo» y queda anotado con tu nombre.'] },
    { img: 'guia-10.webp', t: 'La hoja de cocina', p: ['Cada comida y cena: quién cocina, el menú, las raciones y las alergias (A, B, C… sin nombres).', 'Imprímela o guárdala en PDF.', 'Vuelve atrás con «‹».'] }
  ];
  function vGuia(n) {
    if (!veoGuia()) { ir('/mas'); return; }
    var i = Math.max(0, Math.min(GUIA.length - 1, (parseInt(n, 10) || 1) - 1)), g = GUIA[i];
    titulo('Guía · ' + (i + 1) + ' de ' + GUIA.length, '/mas');
    var html = '<div class="guia"><h2>' + esc(g.t) + '</h2>' +
      '<div class="guia-img"><img src="ayuda/' + g.img + '" alt="' + esc(g.t) + '" loading="lazy"></div>' +
      '<ol class="guia-pasos">' + g.p.map(function (x, k) { return '<li><span class="guia-n">' + (k + 1) + '</span><span>' + esc(x) + '</span></li>'; }).join('') + '</ol>' +
      '<div class="guia-puntos">' + GUIA.map(function (_, k) { return '<button class="' + (k === i ? 'activo' : '') + '" aria-label="Paso ' + (k + 1) + '" onclick="A.ir(\'/guia/' + (k + 1) + '\')"></button>'; }).join('') + '</div>' +
      '<div class="fila-btns guia-nav">' + (i > 0 ? '<button class="btn borde" onclick="A.ir(\'/guia/' + i + '\')">‹ Anterior</button>' : '<span></span>') +
      (i < GUIA.length - 1 ? '<button class="btn" onclick="A.ir(\'/guia/' + (i + 2) + '\')">Siguiente ›</button>' : '<button class="btn" onclick="A.ir(\'/turnos\')">Ir a Turnos</button>') + '</div></div>';
    pintar(html); window.scrollTo(0, 0);
  }
  function vAyuda() {
    titulo('Ayuda', '/mas');
    var pasos = [
      ['Entrar', 'Abre la app en el móvil. La primera vez, «Añadir a pantalla de inicio». Ponle nombre al dispositivo en Más.'],
      ['Panel', 'Es el inicio: lo pendiente (avisos, próximos días, carteles de la semana) y las estadísticas.'],
      ['Eventos', 'Llegan de la app de gestión (con las personas de cada servicio y si la hora está por confirmar) y no se cambian aquí. Si un dato está mal, avisa por teléfono. Los pasados quedan archivados (Ver eventos pasados).'],
      ['Alergias', 'Llegan de la app de gestión siempre anónimas (A, B, C…), sin nombres. Si hace falta añadir alguna en cocina, puedes apuntarla a mano en la ficha del evento.'],
      ['Ingredientes', 'Compras → Ingredientes: nombre, unidad, presentación de compra (lata de 3 kg…), sección y alérgenos. Un producto comercial (merluza empanada congelada) es un solo ingrediente con los alérgenos de su etiqueta.'],
      ['Pasar factura', 'Compras → Pasar factura (supervisora o administración): elige el proveedor o crea uno, pon la fecha y toca cada artículo para poner al día presentación, precio sin IVA y marca. Si no existe, créalo ahí mismo. No toca la compra de ningún evento.'],
      ['Platos', 'Platos → + Nuevo plato: nombre, tipo, familia y sus ingredientes con la cantidad para una persona. Los alérgenos salen solos. Queda pendiente de aprobar.'],
      ['Aprobar', 'La supervisora o administración abre el plato (aviso en el Panel) → Aprobar o Pedir corrección (las cocineras no pueden). Solo los aprobados se pueden poner en un menú.'],
      ['Asignar el menú', 'Evento → Por días → toca la comida o cena → modalidad → + Elegir primero, segundo y postre. En «Lista» se cambia todo rápido; en «Por familias» se revisa el equilibrio.'],
      ['Raciones especiales', 'En el servicio mira las alergias de A, B, C. Si alguien no puede comer algo → + Ración especial → elige su plato. Si cambias un plato, la app te pedirá revisarlas.'],
      ['Cartel de la puerta', 'Evento → Cartel para la puerta → Personalizar (textos, notas, color, tamaño) → Imprimir / Guardar PDF.'],
      ['Compra', 'Compras → el evento → marca cada línea: Hay, Poco o Comprar → ajusta cantidades y notas → Enviar pedido (solo sale lo de Poco y Comprar). Al recibir, marca lo comprado y la marca si cambió.'],
      ['Ajustes y copias', 'En Más puedes ajustar el margen de compra y la ración equivalente de niños (5–8 y 0–4), y guardar o restaurar copias de seguridad.'],
      ['¿Falla algo?', 'Más → Sugerencia o fallo → escríbelo en una línea.']
    ];
    var html = '<div class="tarjeta">' + pasos.map(function (p) { return '<div class="fila" style="display:block"><b>' + p[0] + '</b><div class="sub">' + esc(p[1]) + '</div></div>'; }).join('') + '</div>';
    html += '<h3>Alérgenos</h3><div class="tarjeta"><div class="leyenda" style="font-size:13px;color:var(--texto)">' +
      todosAlergenos().map(function (a) { return '<span>' + AL.icono(a) + esc(AL.info(a).nombre) + '</span>'; }).join('') +
      '<span><span class="sin-al">✓</span>Sin alérgenos</span></div></div>';
    pintar(html);
  }

  // =====================================================================
  // MODO HOJA (A2): entrar, estado de la conexión, personas y carga del catálogo
  // =====================================================================
  var refrescoPendiente = false;

  /** Pantallas o momentos en los que no se redibuja solo (para no perder lo que se está escribiendo). */
  function editandoAhora(salvoAvisos) {
    if (!$('#modal').hidden && !(salvoAvisos && $('#modal #agOk, #modal #atOk'))) return true;   // 0.16.0: los avisos por leer no impiden actualizar: vuelven a salir
    var a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true;
    if (a && a.isContentEditable) return true;
    if (cartelEdicion) return true;
    var h = (location.hash || '').slice(2).split('/');
    return ['plato-editar', 'receta', 'ingrediente', 'gestor-demo', 'proveedor'].indexOf(h[0]) >= 0 || (h[0] === 'factura' && !!h[2]) || (h[0] === 'personas' && !!h[1]);
  }
  function refrescar() {
    if (editandoAhora()) { refrescoPendiente = true; return; }
    var y = window.scrollY;
    render();
    window.scrollTo(0, y);
  }

  function pintarEstado() {
    if (!HOJA) return;
    var st = Datos.estadoConexion(), dentro = Datos.haySesion();
    var g = $('#estadoGuardado'), b = $('#btnRecargar');
    if (b) b.hidden = !dentro;
    if (g) {
      if (dentro && st.pendientes) {
        g.hidden = false;
        g.textContent = st.sinConexion ? 'Pendiente de guardar (' + st.pendientes + ')' : 'Guardando…';
      } else g.hidden = true;
    }
    var lineas = [];
    if (dentro && st.sinConexion) lineas = lineas.concat(['Sin conexión: trabajando con lo último guardado']);
    if (dentro && st.avisoGestor) lineas = lineas.concat(['No se ha podido leer la app de gestión: ' + st.avisoGestor]);
    if (dentro && !st.cargado && !st.sinConexion) lineas = lineas.concat(['Cargando los datos de la hoja…']);
    var av = $('#aviso');
    av.className = 'aviso ambar';
    av.textContent = lineas.join(' · ');
    av.hidden = !lineas.length;
  }

  var avisosPend = [];
  function avisoPersona(d) {
    if (!d || !d.texto) return;
    if (d.auto) {                                   // 0.6.4: un guardado automático rechazado no saca ventana; solo un aviso breve a administración
      if (esAdmin()) toast('Guardado automático no aceptado: ' + d.texto);
      return;
    }
    if (avisosPend.indexOf(d.texto) < 0) avisosPend = avisosPend.concat([d.texto]);
    clearTimeout(avisoPersona._t);
    avisoPersona._t = setTimeout(function () {
      var textos = avisosPend; avisosPend = [];
      if (!textos.length) return;
      if ($('#modal').hidden) {
        modal('Aviso', textos.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
          '<button class="btn ancho" onclick="A.cerrar()">Entendido</button>');
      } else {
        var t = $('#toast'); t.textContent = textos.join(' · '); t.hidden = false;
        clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 7000);
      }
    }, 250);
  }

  function vEntrar(msg) {
    document.body.setAttribute('data-vista', 'entrar');
    $('#menu').hidden = true;
    titulo('Entrar');
    pintar('<div class="entrar">' +
      '<div class="entrar-cab"><img class="entrar-logo" src="icons/logo-casa-maria-madre.png" alt="Casa de Espiritualidad María Madre">' +
      '<div class="entrar-tit"><b>Menús</b><span class="sub">Cocina · compras · turnos</span></div></div>' +
      '<form class="tarjeta" id="fEntrar" novalidate>' +
      '<label class="campo"><span>Nombre</span><input class="entrada" id="eNombre" name="username" autocomplete="username" autocapitalize="words"></label>' +
      '<label class="campo"><span>Clave</span><input class="entrada" id="eClave" name="password" type="password" autocomplete="current-password"></label>' +
      '<p class="error-txt" id="eError"' + (msg ? '' : ' hidden') + '>' + esc(msg || '') + '</p>' +
      '<button class="btn ancho" id="eOk" type="submit">Entrar</button>' +
      '<p class="sub peq" style="text-align:center;margin:12px 0 0">¿Has olvidado la clave? Pídele una nueva a administración.</p></form>' +
      '<p class="sub peq entrar-pie">Cada app de la casa tiene sus propias claves.<br>Los datos de los eventos vienen de Gestión y aquí solo se consultan.</p></div>');
    $('#fEntrar').onsubmit = function (ev) {
      ev.preventDefault();
      var n = $('#eNombre').value.trim(), c = $('#eClave').value, err = $('#eError'), btn = $('#eOk');
      if (!n || !c) { err.textContent = 'Escribe tu nombre y tu clave.'; err.hidden = false; return; }
      err.hidden = true; btn.disabled = true; btn.textContent = 'Entrando…';
      Datos.entrar(n, c).then(function () {
        if ($('#eClave')) $('#eClave').value = '';
        estado.mesCal = null;
        if (location.hash && location.hash !== '#/panel') location.hash = '/panel'; else render();
      }, function (e) {
        if ($('#eClave')) $('#eClave').value = '';
        btn.disabled = false; btn.textContent = 'Entrar';
        err.textContent = (e && e.message) || 'No se ha podido entrar.'; err.hidden = false;
      });
    };
  }

  var cachePersonas = [];
  function vPersonas(id) {
    if (!HOJA || !esAdmin()) { ir('/mas'); return; }
    if (id) { formPersona(id); return; }
    titulo('Personas', '/mas');
    pintar('<div class="vacio">Cargando personas…</div>');
    Datos.personas().then(function (lista) {
      cachePersonas = lista || [];
      if (location.hash !== '#/personas') return;
      var html = '<div class="btns-arriba"><button class="btn" onclick="A.ir(\'/personas/nueva\')">+ Nueva persona</button></div><div class="tarjeta fina">' + (cachePersonas.length ? cachePersonas.slice().sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); }).map(function (p) {
        return '<div class="fila toca" onclick="A.ir(\'/personas/' + jsq(p.id) + '\')"><span class="izq"><b' + (p.activa ? '' : ' style="color:var(--texto-2);text-decoration:line-through"') + '>' + esc(p.nombre) + '</b><br>' +
          '<span class="sub">' + esc(papelN(p.papel)) + (p.activa ? '' : ' · no activa') + '</span></span><span class="der">›</span></div>';
      }).join('') : '<p class="sub">Todavía no hay personas.</p>') + '</div>' +
        '<p class="sub peq">Solo puede haber una supervisora: si eliges a otra, la anterior pasa a cocinera. Las claves no se ven nunca; si alguien la olvida, ponle una nueva.</p>';
      pintar(html);
    }, function (e) {
      if (location.hash !== '#/personas') return;
      pintar('<div class="avisos">' + esc(e.red ? 'Sin conexión: la lista de personas solo se puede ver con conexión.' : (e.message || 'No se ha podido leer la lista.')) + '</div>' +
        '<button class="btn borde ancho" onclick="A.ir(\'/mas\')">Volver</button>');
    });
  }

  function formPersona(id) {
    var nueva = id === 'nueva';
    var p = nueva ? null : cachePersonas.filter(function (x) { return x.id === id; })[0];
    if (!nueva && !p) { ir('/personas'); return; }
    titulo(nueva ? 'Nueva persona' : p.nombre, '/personas');
    var html = '<form class="tarjeta" id="fPersona" autocomplete="off" novalidate>' +
      '<label class="campo"><span>Nombre</span><input class="entrada" id="pnNombre" autocomplete="off" value="' + esc(p ? p.nombre : '') + '"></label>' +
      '<label class="campo"><span>Papel</span><select class="entrada" id="pnPapel">' + PAPELES.map(function (x) {
        return '<option value="' + x.id + '"' + ((p ? p.papel : 'cocinera') === x.id ? ' selected' : '') + '>' + x.nombre + '</option>';
      }).join('') + '</select></label>' +
      '<label class="campo"><span>' + (nueva ? 'Clave' : 'Clave nueva (en blanco = no se cambia)') + '</span><input class="entrada" id="pnClave" type="password" autocomplete="new-password"></label>' +
      '<label class="check"><input type="checkbox" id="pnActiva" ' + (!p || p.activa ? 'checked' : '') + '> Activa (puede entrar)</label>' +
      '<p class="sub peq">Solo puede haber una supervisora: si eliges «Supervisora», la que lo era pasa a cocinera.</p>' +
      '<p class="error-txt" id="pnErr" hidden></p><button class="btn ancho" id="pnOk" type="submit">Guardar</button></form>';
    pintar(html);
    $('#fPersona').onsubmit = function (ev) {
      ev.preventDefault();
      var n = $('#pnNombre').value.trim(), c = $('#pnClave').value, x = $('#pnErr'), btn = $('#pnOk');
      if (!n) { x.textContent = 'Escribe el nombre.'; x.hidden = false; return; }
      if (nueva && !c) { x.textContent = 'Una persona nueva necesita clave.'; x.hidden = false; return; }
      var d = { nombre: n, papel: $('#pnPapel').value, activa: $('#pnActiva').checked };
      if (!nueva) d.id = p.id;
      if (c) d.clave = c;
      $('#pnClave').value = '';
      btn.disabled = true; x.hidden = true;
      Datos.guardarPersona(d).then(function () {
        toast('Persona guardada');
        volver('/personas');
      }, function (e) {
        btn.disabled = false;
        x.textContent = e.red ? 'Sin conexión: no se ha guardado. Inténtalo con conexión.' : (e.message || 'No se ha podido guardar.');
        x.hidden = false;
      });
    };
  }

  /** Carga inicial del catálogo (solo administración): ingredientes, platos y menús de una copia JSON. */
  function subirCatalogo(desdeAnterior) {
    if (!HOJA || !esAdmin()) return;
    var conDatos = function (x) {
      var d = x.datos, cols = ['ingredientes', 'platos', 'menus'], nuevos = {}, saltados = 0;
      cols.forEach(function (k) {
        var ya = {};
        Datos.listaTodo(k).forEach(function (r) { ya[r.id] = 1; });
        var vivosCopia = vivos(d[k]);
        nuevos[k] = vivosCopia.filter(function (r) { return !ya[r.id]; });
        saltados += vivosCopia.length - nuevos[k].length;
      });
      var total = nuevos.ingredientes.length + nuevos.platos.length + nuevos.menus.length;
      var resumen = 'Se van a subir ' + plural(nuevos.ingredientes.length, 'ingrediente', 'ingredientes') + ', ' +
        plural(nuevos.platos.length, 'plato', 'platos') + ', ' + plural(nuevos.menus.length, 'menú', 'menús') + '.';
      if (!total) {
        modal('Subir catálogo', '<p>No hay nada nuevo que subir: ' + (saltados ? plural(saltados, 'registro ya estaba', 'registros ya estaban') + ' en la hoja.' : 'la copia no trae ingredientes, platos ni menús.') + '</p>' +
          '<button class="btn ancho" onclick="A.cerrar()">Entendido</button>');
        return;
      }
      modal('Subir catálogo', '<p><b>' + esc(x.nombre) + '</b></p><p>' + esc(resumen) + '</p>' +
        (saltados ? '<p class="sub peq">Se saltan ' + plural(saltados, 'registro que ya existe', 'registros que ya existen') + ' con el mismo código.</p>' : '') +
        '<p class="sub peq">No se suben eventos, servicios ni compras.</p>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn" id="scOk">Subir</button></div>');
      $('#scOk').onclick = function () {
        cols.forEach(function (k) { nuevos[k].forEach(function (r) { Datos.poner(k, r); }); });
        if (x.anterior) Datos.marcarAnterioresSubidos();
        cerrar();
        toast('Catálogo en camino: se está guardando en la hoja');
        render();
      };
    };
    if (desdeAnterior) {
      var ant = Datos.datosAnteriores();
      if (!ant) { toast('Este móvil no tiene datos de antes de la hoja'); return; }
      var dd;
      try { dd = Datos.previsualizarCopia(ant.paquete); } catch (e) { toast('No se han podido leer los datos de este móvil'); return; }
      conDatos({ paquete: ant.paquete, datos: dd, nombre: 'Datos de este móvil (antes de la hoja)', anterior: true });
      return;
    }
    leerArchivo(conDatos);
  }
  function descargarAnteriores() {
    var ant = Datos.datosAnteriores();
    if (!ant) { toast('Este móvil no tiene datos de antes de la hoja'); return; }
    if (descargarArchivo('menus-datos-antes-de-la-hoja.json', JSON.stringify(ant.paquete, null, 1), 'application/json', true)) toast('Copia descargada');
  }

  // =====================================================================
  // ACCIONES (window.A)
  // =====================================================================
  function quitarDe(sid, curso, pid) {
    var s = servicio(sid), l = (s.platos[curso] || []).slice(), k = l.indexOf(pid);
    if (k >= 0) l.splice(k, 1);
    s.platos[curso] = l;
    marcarRevisionEsp(s);
    Datos.poner('servicios', s);
  }

  window.A = {
    ir: ir, cerrar: cerrar,
    volverEleg: function (r) { estado.volverEleg = r; },
    vistaEv: function (v) { estado.vistaEv = v; render(); },
    vistaPlatosEv: function (v) { estado.vistaPlatosEv = v; render(); },
    modoDias: function (v) { estado.modoDias = v; render(); },
    hojaDia: hojaDia,
    filtrarPlatos: function (f) { estado.filtroPlatos = f; if (location.hash !== '#/platos') location.hash = '/platos'; else render(); },
    periodo: function (p) { estado.periodo = p; render(); },
    fmPleg: function (ab) { if (A._ing) A._ing.fmAb = ab; },
    comprasTodo: function () { var y = window.scrollY; estado.comprasTodo = !estado.comprasTodo; vCompras(); window.scrollTo(0, y); },
    anio: function (a) { estado.anio = +a; render(); },
    vistoEvento: function (eid) {
      var e = evento(eid);
      if (!e) return;
      e.visto = {
        entrada: e.entrada, salida: e.salida,
        horaEntrada: e.horaEntrada || '', horaSalida: e.horaSalida || '',
        personas: e.personas, estado: e.estado,
        horaConfirmada: e.horaConfirmada !== false,
        servicios: clonar(e.servicios || [])
      };
      Datos.poner('eventos', e);
      render();
    },
    nuevoServicio: nuevoServicio, editarComensal: editarComensal, tocarPlato: tocarPlato,
    togAlCom: function (a, btn) { togSel(A._com.sel, a, btn); },
    togAlIng: function (a, btn) { var s = A._ing; (s.tocado || (s.tocado = {}))[a] = 1; if (s.solo) s.solo.al = quitaLista(s.solo.al, [a]); togSel(s.sel, a, btn); },
    togTrIng: function (a, btn) { var s = A._ing; (s.tocado || (s.tocado = {}))['t:' + a] = 1; if (s.solo) s.solo.tr = quitaLista(s.solo.tr, [a]); togSel(s.tr, a, btn); },
    alNatural: function () {
      var s = A._ing, n = (s.b.nombre || '').trim();
      if (!n) { toast('Escribe primero el nombre'); return; }
      var al = alergenosPorNombre(n); if (!s.solo) s.manual = true;
      s.prop = { origen: 'nombre', titulo: n, al: al, tr: [] };
      var y = window.scrollY; s.repintar(); window.scrollTo(0, y);
    },
    alOFF: function () {
      var s = A._ing;
      modal('Buscar alérgenos', '<p class="sub peq">En las webs de Makro y Unilever (Knorr, Hellmann’s, Maizena, Carte d’Or) y en Open Food Facts. Sirve de ayuda: manda siempre la etiqueta del envase.</p>' +
        '<label class="campo"><span>Nombre del producto o referencia de Makro</span><input class="entrada" id="offNom" value="' + esc(s.b.nombre || '') + '"></label>' +
        '<label class="campo"><span>Marca</span><input class="entrada" id="offMarca" value="' + esc(s.b.marca || '') + '" placeholder="(recomendable)"></label>' +
        '<button class="btn ancho" id="offOk">Buscar</button><div id="offRes" style="margin-top:10px"></div>');
      vuelveAlIng(s);
      $('#offOk').onclick = function () {
        var t = ($('#offNom').value + ' ' + $('#offMarca').value).trim();
        if (!t) return;
        var r = $('#offRes'), cat = [], off = null; r.innerHTML = '<p class="sub">Buscando…</p>';
        var nom = $('#offNom').value, mar = $('#offMarca').value;
        var pinta = function () {
          if (!document.contains(r)) return;
          var l = A._offLista = cat.concat(off || []);
          r.innerHTML = l.map(function (p, k) {
            return (k === 0 && cat.length ? '<h3>Webs de Makro y Unilever</h3>' : '') + (k === cat.length ? '<h3>Open Food Facts</h3>' : '') +
              '<button type="button" class="res-bus off" onclick="A.alOFFElegir(' + k + ')">' + (p.img ? '<img src="' + esc(p.img) + '" alt="" loading="lazy">' : '') +
              '<span class="izq"><b>' + esc(p.nombre || '(sin nombre)') + '</b>' + (p.marca ? ' <span class="sub peq">' + esc(p.marca) + '</span>' : '') +
              '<br><span class="sub peq">' + (p.al.length ? esc(nombresAl(p.al)) : p.origen === 'cat' ? (p.publica ? 'no declara alérgenos' : 'ninguno a la vista en sus ingredientes') : (p.sinDato ? 'sin datos de alérgenos' : 'sin alérgenos')) +
              (p.origen === 'cat' && p.tr.length ? ' · trazas: ' + esc(nombresAl(p.tr)) : '') + '</span></span></button>';
          }).join('') + (off === null ? '<p class="sub peq">Buscando en Open Food Facts…</p>' : off === false ? '<p class="sub">No se ha podido consultar Open Food Facts (sin conexión o no responde).</p>' : '') +
            (!l.length && off !== null ? '<p class="sub">No aparece. Prueba con menos palabras o márcalos a mano con la etiqueta.</p>' : '');
        };
        cargarCatal().then(function () { cat = buscarCatal(nom, mar).slice(0, 12); pinta(); }).catch(function () {});
        buscarOFF(t).then(function (l) { off = l; pinta(); }).catch(function () { off = false; pinta(); });
      };
    },
    alOFFElegir: function (k) {
      var p = (A._offLista || [])[k], s = A._ing; if (!p || !s) return;
      s.prop = p.origen === 'cat' ? { origen: 'cat', titulo: tituloCat(p), al: p.al, tr: p.tr, marca: p.marca, web: p.web, publica: p.publica, fuente: fuenteCat(p) }
        : { origen: 'off', titulo: p.nombre + (p.marca ? ' · ' + p.marca : ''), al: p.al, tr: p.tr, codigo: p.codigo, marca: p.marca, sinDato: p.sinDato };
      cerrar(); var y = window.scrollY; s.repintar(); window.scrollTo(0, y);
    },
    alAplicar: function () {
      var s = A._ing, p = s && s.prop; if (!p) return;
      if (s.solo) { s.sel = quitaLista(s.sel, s.solo.al); s.tr = quitaLista(s.tr, s.solo.tr); s.solo = null; }   // 0.9.9: lo elegido sustituye a lo automático
      s.manual = true;
      p.al.forEach(function (a) { if (s.sel.indexOf(a) < 0) s.sel.push(a); });
      if (window.CONFIG.TRAZAS) p.tr.forEach(function (a) { if (s.tr.indexOf(a) < 0 && s.sel.indexOf(a) < 0) s.tr.push(a); });
      if ((p.origen === 'off' || p.origen === 'cat') && p.marca && !(s.b.marca || '').trim()) s.b.marca = p.marca.split(',')[0].trim();
      s.fuente = p.origen === 'cat' ? p.fuente : (p.origen === 'off' ? 'Open Food Facts: ' + p.titulo : 'Por el nombre') + ' · ' + hoyT();
      s.off = p.codigo || '';
      s.prop = null;
      var y = window.scrollY; s.repintar(); window.scrollTo(0, y);
      toast('Marcados. Revisa la etiqueta y guarda.');
    },
    alDescartar: function () { var s = A._ing; if (!s) return; s.prop = null; var y = window.scrollY; s.repintar(); window.scrollTo(0, y); },
    togAlGes: function (a, btn) { togSel(A._gesAl.sel, a, btn); },
    nuevoPropio: nuevoPropio,
    modalidad: function (sid, m) { var s = servicio(sid); s.modalidad = s.modalidad === m ? '' : m; Datos.poner('servicios', s); render(); },
    otraModalidad: function (sid) {
      pedirTexto('Nueva modalidad', 'Nombre (por ejemplo, Vegetariano)', '', function (m) {
        m = cap(m);
        var mods = (Datos.meta().modalidades || []).slice();
        if (mods.indexOf(m) < 0) Datos.guardarMeta({ modalidades: mods.concat([m]) });
        var s = servicio(sid); s.modalidad = m; Datos.poner('servicios', s); render();
      });
    },
    aplicarMenu: function (sid, mid) {
      var s = servicio(sid), m = Datos.uno('menus', mid);
      var fn = function () { s.platos = clonar(m.platos); if (m.modalidad) s.modalidad = m.modalidad; marcarRevisionEsp(s); Datos.poner('servicios', s); render(); toast('Menú aplicado'); };
      if (servicioVacio(s)) fn(); else confirmar('Se sustituirán los platos de este servicio por los del menú «' + m.nombre + '».', 'Sustituir', fn);
    },
    guardarMenu: function (sid) {
      var s = servicio(sid);
      if (servicioVacio(s)) { toast('Primero elige los platos'); return; }
      pedirTexto('Guardar como menú', 'Nombre del menú', (s.modalidad ? s.modalidad + ' ' : 'Menú ') + (Datos.lista('menus').length + 1), function (n) {
        Datos.poner('menus', { nombre: n, modalidad: s.modalidad, platos: clonar(s.platos) });
        render(); toast('Menú guardado');
      });
    },
    borrarMenu: function (mid) {
      confirmar('Se eliminará este menú guardado (no afecta a los eventos).', 'Eliminar', function () {
        Datos.borrar('menus', mid); render();
      }, true);
    },
    quitarPlatoId: function (sid, curso, pid) { quitarDe(sid, curso, pid); render(); },
    listoServicio: function (sid) { var s = servicio(sid); if (!servicioVacio(s)) recomendarCopia(); ir('/evento/' + principalDe(s.evento)); },
    espRevisadas: function (sid) { var s = servicio(sid); s.revisarEsp = false; Datos.poner('servicios', s); render(); },
    nuevaEsp: nuevaEsp, crearEsp: crearEsp,
    quitarEsp: function (sid, i) { var s = servicio(sid); s.especiales.splice(i, 1); Datos.poner('servicios', s); render(); toast('Ración especial quitada'); },
    vaciarEsp: function (sid, i) { var s = servicio(sid); s.especiales[i].platos = []; Datos.poner('servicios', s); render(); },
    borrarServicio: function (sid) {
      var s = servicio(sid);
      confirmar('Se eliminará la ' + s.turno + ' del ' + fechaCorta(s.fecha) + '.', 'Eliminar', function () {
        Datos.borrar('servicios', sid); ir('/evento/' + principalDe(s.evento));
      }, true);
    },
    tipoEleg: function (t) { filtroElegir.tipo = t; render(); },
    elegido: elegido,
    aprobar: function (id) {
      if (!esGestoraTurnos()) { toast('Solo la supervisora y administración aprueban platos.'); return; }  // 0.5.17
      var p = Datos.uno('platos', id);
      p.estado = 'aprobado'; p.comentario = '';
      Datos.poner('platos', p);
      recomendarCopia(); render(); toast('Plato aprobado');
    },
    pedirCorreccion: function (id) { if (!esGestoraTurnos()) { toast('Solo la supervisora y administración piden correcciones.'); return; } pedirCorreccion(id); },
    editarPlato: function (id) { borradorPlato = null; ir('/plato-editar/' + id); },
    duplicar: function (id) {
      var p = Datos.uno('platos', id), n = clonar(p);
      delete n.id;
      n.nombre = p.nombre + ' (variante)'; n.estado = 'pendiente'; n.comentario = '';
      var creado = Datos.poner('platos', n);
      borradorPlato = null; ir('/plato-editar/' + creado.id); toast('Copia creada: cambia el nombre y los ingredientes');
    },
    borrarPlato: function (id) {
      var p = Datos.uno('platos', id); if (!p) { ir('/platos'); return; }
      var u = dondePlato(id);
      if (u.menus.length || u.futuros.length || u.variantes.length) {   // 0.12.1: dice dónde está, con enlace; lo mismo que comprueba el puente
        var fila = function (ruta, t, s) { return '<button type="button" class="res-bus" onclick="A.cerrar();A.ir(\'' + ruta + '\')"><span class="izq">' + esc(t) + (s ? '<br><span class="sub peq">' + esc(s) + '</span>' : '') + '</span><span class="der">›</span></button>'; };
        modal('Antes, cámbialo aquí', '<p>«' + esc(p.nombre) + '» todavía se usa. Toca cada sitio para poner otro plato o quitarlo; después podrás eliminarlo.</p><div class="lista-bus" id="dondeP">' +
          u.futuros.map(function (s) { var e = evento(s.evento); return fila('/servicio/' + jsq(s.id), cap(fechaLarga(s.fecha)) + ' · ' + turnoN(s.turno), e ? nombreEv(e) : ''); }).join('') +
          u.menus.map(function (m) { return fila('/menu-editar/' + jsq(m.id), 'Menú guardado «' + m.nombre + '»'); }).join('') +
          u.variantes.map(function (v) { return fila('/plato/' + jsq(v.id), 'Es el original de «' + v.nombre + '»'); }).join('') +
          '</div><button class="btn ancho" style="margin-top:12px" onclick="A.cerrar()">Cerrar</button>');
        return;
      }
      confirmar('Se eliminará la receta «' + p.nombre + '». Sus ingredientes se quedan en el catálogo, sin cambios.' + (u.pasados.length ? ' Ya se sirvió en ' + plural(u.pasados.length, 'comida', 'comidas') + ': el historial conserva su nombre y sus alérgenos.' : ''), 'Eliminar', function () { Datos.borrar('platos', id); toast('Receta eliminada'); volver('/platos'); }, true);
    },
    cantIng: function (k, v) { borradorPlato.ingredientes[k].cant = parseFloat(String(v).replace(',', '.')) || 0; },
    quitarIng: function (k) { borradorPlato.ingredientes.splice(k, 1); render(); },
    alIngPlato: function (id) { var i = Datos.uno('ingredientes', id); if (i) ventanaIng(i); },
    ingRapido: ingRapido, guardarPlato: guardarPlato,
    unidadIng: function (u) { A._ing.b.unidad = u; repintaIng(A._ing); },
    guardarIng: guardarIng, facGuardar: guardarFactura,
    provSec: function (c) {
      var s = A._prov; if (!s) return;
      // guarda lo escrito antes de repintar
      (s.campos || []).concat(['notas']).forEach(function (k) { var e = $('#pv_' + k); if (e) s['v_' + k] = e.value; });
      var n = s.sec.indexOf(c); if (n >= 0) s.sec.splice(n, 1); else s.sec.push(c);
      var bot = Array.prototype.filter.call(document.querySelectorAll('.chips .chip'), function (b) { return b.textContent === c; })[0];
      if (bot) bot.classList.toggle('activo');
    },
    guardarProv: function () {
      if (!puedoProveedores()) return;
      var s = A._prov, p = s.id === 'nuevo' ? {} : clonar(Datos.uno('proveedores', s.id));
      s.campos.concat(['notas']).forEach(function (k) { p[k] = ($('#pv_' + k).value || '').trim(); });
      p.canal = $('#pv_canal').value; p.diaPedido = $('#pv_diaPedido').value; p.activo = $('#pv_activo').checked; p.secciones = s.sec.slice();
      if (!p.nombre) { var x = $('#pvErr'); x.textContent = 'Escribe el nombre de la empresa.'; x.hidden = false; return; }
      var otro = proveedoresLista().filter(function (o) { return o.id !== p.id && norm(o.nombre) === norm(p.nombre); })[0];
      if (otro) { var y = $('#pvErr'); y.textContent = 'Ya hay un proveedor con ese nombre.'; y.hidden = false; return; }
      var deFac = /^\/factura/.test(anterior() || ''), nuevoP = s.id === 'nuevo';
      p = Datos.poner('proveedores', p); A._prov = null; toast('Proveedor guardado');
      if (deFac && nuevoP) { pilaNav.pop(); ir('/factura/' + p.id); } else if (deFac) volver('/factura/' + p.id); else ir('/proveedores');   // 0.17.0
    },
    borrarProv: function (id) {
      var n = ingsDeProv(id).length;
      if (n) { toast('Tiene ' + plural(n, 'ingrediente', 'ingredientes') + ': cámbialos de proveedor antes, o márcalo como inactivo.'); return; }
      confirmar('Se elimina el proveedor (queda en el historial).', 'Eliminar', function () { Datos.borrar('proveedores', id); A._prov = null; ir('/proveedores'); }, true);
    },
    etiquetaRevisada: function (id) {
      if (!puedoConfirmarAl()) { toast('Los alérgenos los confirman la supervisora o administración.'); return; }
      var i = Datos.uno('ingredientes', id);
      i.revisar = false; i.revEtiqueta = hoyT() + ' por ' + ((Datos.persona() || {}).nombre || 'administración');
      Datos.poner('ingredientes', i);
      A._ing = null; render(); toast('Etiqueta revisada');
    },
    // ---- 0.6.5: formatos de compra en la ficha (se guardan con «Guardar») ----
    fmHabitual: function (fid) {
      var s = A._ing; if (!s) return;
      var b = s.b, act = s.fm.filter(function (f) { return f.habitual; })[0], nuevo = s.fm.filter(function (f) { return f.id === fid; })[0];
      if (!nuevo) return;
      if (act) Object.assign(act, { proveedor: b.proveedor || '', presentacion: b.presentacion || '', cantPres: b.cantPres || 0, precio: b.precio || 0, marca: b.marca || '', precioFecha: b.precioFecha || act.precioFecha || '' });
      s.fm.forEach(function (f) { f.habitual = f === nuevo; });
      nuevo.activo = true;
      Object.assign(b, { proveedor: nuevo.proveedor || '', presentacion: nuevo.presentacion || '', cantPres: nuevo.cantPres || 0, precio: nuevo.precio || 0, marca: nuevo.marca || '', precioFecha: nuevo.precioFecha || '' });
      var y = window.scrollY; s.repintar(); window.scrollTo(0, y); toast('Habitual cambiado. Guarda para conservarlo.');
    },
    fmEditar: function (fid) {
      var s = A._ing; if (!s) return;
      var f = fid ? s.fm.filter(function (x) { return x.id === fid; })[0] : { id: '', proveedor: '', presentacion: '', cantPres: 0, precio: 0, precioFecha: '', marca: '', ref: '', activo: true, habitual: false };
      if (!f) return;
      modal(fid ? 'Formato de compra' : 'Nuevo formato de compra',
        '<label class="campo"><span>Proveedor</span><select class="entrada" id="fmProv"><option value="">(sin proveedor)</option>' + proveedoresLista().filter(function (p) { return p.activo !== false || p.id === f.proveedor; }).map(function (p) { return '<option value="' + esc(p.id) + '"' + (f.proveedor === p.id ? ' selected' : '') + '>' + esc(p.nombre) + '</option>'; }).join('') + '</select></label>' +
        '<div class="dos"><label class="campo"><span>Presentación</span><input class="entrada" id="fmPres" value="' + esc(f.presentacion) + '" placeholder="caja de 5 kg"></label>' +
        '<label class="campo"><span>Cantidad (' + esc(s.b.unidad) + ')</span><input class="entrada" id="fmCant" type="number" min="0" step="any" inputmode="decimal" value="' + (f.cantPres || '') + '" placeholder="5000"></label></div>' +
        '<div class="dos"><label class="campo"><span>Precio por presentación (€)</span><input class="entrada" id="fmPrecio" type="number" min="0" step="0.01" inputmode="decimal" value="' + (f.precio || '') + '"></label>' +
        '<label class="campo"><span>Marca</span><input class="entrada" id="fmMarca" value="' + esc(f.marca) + '" placeholder="(opcional)"></label></div>' +
        '<label class="campo"><span>Referencia del proveedor</span><input class="entrada" id="fmRef" value="' + esc(f.ref || '') + '" placeholder="(opcional)"></label>' +
        '<label class="check"><input type="checkbox" id="fmAct"' + (f.activo !== false ? ' checked' : '') + '> Activo (se puede pedir)</label>' +
        '<p class="sub peq">Si la marca es otra, sus alérgenos pueden cambiar: el ingrediente quedará «sin confirmar».</p><p class="error-txt" id="fmErr" hidden></p>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button>' + (fid ? '<button class="btn peligro" id="fmQuitar">Quitar</button>' : '') + '<button class="btn" id="fmOk">Aceptar</button></div>');
      $('#fmOk').onclick = function () {
        var pres = $('#fmPres').value.trim(), cant = parseFloat(String($('#fmCant').value).replace(',', '.')) || 0, pr = Math.round((parseFloat(String($('#fmPrecio').value).replace(',', '.')) || 0) * 100) / 100;
        if (pres && !(cant > 0)) { var e = $('#fmErr'); e.textContent = 'Pon cuánto trae la presentación.'; e.hidden = false; return; }
        var marcaAnt = f.marca;
        if (f.precio !== pr) f.precioFecha = pr > 0 ? hoyT() : '';
        Object.assign(f, { proveedor: $('#fmProv').value, presentacion: pres, cantPres: cant, precio: pr, marca: $('#fmMarca').value.trim(), ref: $('#fmRef').value.trim(), activo: $('#fmAct').checked });
        if (!fid) { f.id = idFormatoNuevo(s.fm); s.fm.push(f); }
        if (f.marca && norm(f.marca) !== norm(marcaAnt || '')) s.fuente = s.fuente || ('Marca nueva en un formato · ' + hoyT());
        cerrar(); var y = window.scrollY; s.repintar(); window.scrollTo(0, y); toast('Guarda la ficha para conservarlo.');
      };
      if (fid) $('#fmQuitar').onclick = function () { s.fm = s.fm.filter(function (x) { return x !== f; }); cerrar(); var y = window.scrollY; s.repintar(); window.scrollTo(0, y); };
    },
    // ---- 0.6.5: unir ingredientes repetidos (administración) ----
    unirIng: function (id) {
      if (!esAdmin()) return;
      var i = Datos.uno('ingredientes', id); if (!i) return;
      var otros = Datos.lista('ingredientes').filter(function (x) { return x.id !== id && x.unidad === i.unidad; }).sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
      var par = ingParecidos(i.nombre, id).filter(function (x) { return x.unidad === i.unidad; }).map(function (x) { return x.id; });
      modal('Unir «' + i.nombre + '» con otro', '<p class="sub">Elige el ingrediente que <b>se queda</b>. Sus platos, compras, desayuno y formatos pasan a él, se suman los alérgenos y «' + esc(i.nombre) + '» se elimina. Solo con la misma unidad (' + esc(i.unidad) + ').</p>' +
        '<label class="campo"><span>Se queda</span><select class="entrada" id="unQ">' + otros.map(function (x) { return '<option value="' + esc(x.id) + '"' + (par[0] === x.id ? ' selected' : '') + '>' + esc(x.nombre) + (par.indexOf(x.id) >= 0 ? ' (parecido)' : '') + '</option>'; }).join('') + '</select></label>' +
        '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn peligro" id="unOk"' + (otros.length ? '' : ' disabled') + '>Unir</button></div>');
      if (!otros.length) return;
      $('#unOk').onclick = function () {
        var q = $('#unQ').value, d = Datos.uno('ingredientes', q);
        cerrar();
        confirmar('«' + i.nombre + '» pasa a «' + d.nombre + '» y se elimina. ¿Seguir?', 'Unir', function () {
          var r = unirIngredientes(id, q);
          A._ing = null; recomendarCopia();
          toast(r ? 'Unidos: ' + plural(r.platos, 'plato', 'platos') + ' y ' + plural(r.compras, 'línea de compra', 'líneas de compra') + ' pasan a «' + d.nombre + '».' : 'No se ha podido unir.');
          ir('/ingrediente/' + q);
        }, true);
      };
    },
    repMarca: function (k, si) { estado.rep[k].no = !si; },
    repQueda: function (k, id) { estado.rep[k].q = id; },
    repUnir: function () {
      if (!esAdmin()) return;
      var l = []; ['p', 'i'].forEach(function (t) { A._rep[t].forEach(function (g) { var o = estado.rep[t + g[0].id]; if (o && !o.no) l.push({ t: t, q: o.q, g: g }); }); });
      if (!l.length) { toast('No hay nada marcado.'); return; }
      var quita = l.reduce(function (n, x) { return n + x.g.length - 1; }, 0);
      modal('Unir repetidos', '<p>Se eliminan <b>' + quita + '</b> y quedan:</p><div class="imp-lista">' + l.map(function (x) { var q = x.g.filter(function (y) { return y.id === x.q; })[0]; return '<div><b>' + esc(q.nombre) + '</b> <span class="sub">(' + (x.t === 'p' ? 'plato' : 'ingrediente') + ')</span></div>'; }).join('') + '</div><p class="sub">No se puede deshacer. Antes, haz una copia en Más → Excel y copias.</p><div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button><button class="btn peligro" id="repOk">Unir ' + l.length + '</button></div>');
      $('#repOk').onclick = function () {
        cerrar(); var n = 0;
        l.filter(function (x) { return x.t === 'i'; }).concat(l.filter(function (x) { return x.t === 'p'; })).forEach(function (x) { x.g.forEach(function (y) { if (y.id !== x.q && (x.t === 'p' ? unirPlatos : unirIngredientes)(y.id, x.q)) n++; }); });
        estado.rep = {}; recomendarCopia(); render(); toast(plural(n, 'repetido eliminado', 'repetidos eliminados') + ' y sustituido donde estaba.');
      };
    },
    darClaros: function () {
      if (!puedoConfirmarAl()) return;
      var l = Datos.lista('ingredientes').filter(function (i) { return i.revisar && esNatural(i); });
      l.forEach(function (i) { i.revisar = false; i.alFuente = 'Automático · producto natural · ' + hoyT(); Datos.poner('ingredientes', i); });
      toast(plural(l.length, 'ingrediente queda claro', 'ingredientes quedan claros') + '.'); render();
    },
    borrarIng: function (id) {
      confirmar('Se eliminará el ingrediente.', 'Eliminar', function () {
        Datos.borrar('ingredientes', id); A._ing = null; volver('/ingredientes');
      }, true);
    },
    // 0.7.0: compra por proveedor, precios
    compraPor: function (m) { if (estado.arbolCompra) estado.arbolCompra.ab = {}; Datos.guardarMeta({ compraPor: m }); renderQuieto(); },
    pedirProv: pedirProv,
    // 0.8.0: estado de los pedidos y lista de cierre
    pedEstado: function (eid, g, est) {
      if (!puedoProveedores()) { toast('Los pedidos los marcan la supervisora o administración.'); return; }
      var id = idPedido(eid, g), x = pedidosEvento(eid).filter(function (y) { return y.g === g; })[0] || { pide: {} }, yo = yoTurnos().nombre;
      var p = Datos.uno('pedidos', id) || { id: id, evento: eid, proveedor: g === SIN_PROV ? '' : g, entrega: '', confirmadoPor: '' };
      if (est === 'enviado') Object.assign(p, { estado: 'enviado', enviadoEl: hoyT(), enviadoPor: yo, foto: x.pide, recibidoEl: '', recibidoPor: '' });
      else if (est === 'recibido') Object.assign(p, { estado: 'recibido', recibidoEl: hoyT(), recibidoPor: yo });
      else if (p.estado === 'recibido') Object.assign(p, { estado: 'enviado', recibidoEl: '', recibidoPor: '' });
      else Object.assign(p, { estado: '', enviadoEl: '', enviadoPor: '', foto: null });
      Datos.poner('pedidos', p);
      toast(est === 'enviado' ? 'Pedido enviado: anotado' : est === 'recibido' ? 'Pedido recibido: marca lo que falte o el precio en cada línea' : 'Deshecho');
      renderQuieto();
      if (est === 'recibido') {   // 0.9.3: con el producto en la mano es el momento de mirar la etiqueta
        var mira = Object.keys(x.pide).map(ingrediente).filter(function (i) { return i && ingSinConfirmar(i); });
        if (mira.length) modal('Mira estas etiquetas', '<p class="sub">Alérgenos sin comprobar en lo que acaba de llegar:</p><div class="tarjeta fina">' + mira.map(function (i) { return '<div class="fila"><span class="izq">' + esc(i.nombre) + '</span><button class="btn mini sec" onclick="A.alEtiqueta(\'' + jsq(i.id) + '\')">Comprobar</button></div>'; }).join('') + '</div><p class="sub peq">Si lo dejas para luego, siguen en la compra y en «Alérgenos por confirmar».</p><button class="btn ancho borde" onclick="A.cerrar()">Luego</button>');
      }
    },
    cierreMarca: function (eid, k, v) { cierrePoner(eid, function (c) { if (v) c[k] = { por: yoTurnos().nombre, fecha: hoyT() }; else delete c[k]; }); },
    cierreOtros: function (eid, v) { cierrePoner(eid, function (c) { c.otros = String(v || '').trim(); }); },
    cierreCerrar: function (eid, v) {
      var cerrarYa = function () { cierrePoner(eid, function (c) { if (v) c.cerrado = { por: yoTurnos().nombre, fecha: hoyT() }; else delete c.cerrado; }); };
      if (!v) { cerrarYa(); return; }
      var c = cierreEv(eid), l = hitosEvento(evento(eid)).slice(0, 3).filter(function (h) { return !h.ok; }).map(function (h) { return h.n; });
      if (l.length) { toast('Antes de cerrar faltan: ' + l.join(', ') + '.'); return; }
      var m = CIERRE.filter(function (x) { return !c[x[0]]; }).map(function (x) { return x[1].toLowerCase(); });
      if (m.length) confirmar('Sin marcar: ' + m.join(' y ') + '. ¿Cerrar de todas formas?', 'Cerrar', cerrarYa); else cerrarYa();
    },
    preciosFiltro: function (f) { estado.preciosFiltro = f; renderQuieto(); },
    preciosCat: function (c) { var a = estado.arbolPre || (estado.arbolPre = {}); a.n1 = a.n1 === c ? null : c; if (A._listaPre) A._listaPre(estado.buscaPre || ''); },
    // 0.6.9: plegar y desplegar la compra
    compraSec: function (sec) { var c = estado.arbolCompra; if (!c) return; c.ab[sec] = !c.ab[sec]; renderQuieto(); },
    compraTodo: function (abrir) { var c = estado.arbolCompra; if (!c) return; c.ab = {}; if (abrir) (A._secsCompra || []).forEach(function (x) { c.ab[x] = true; }); renderQuieto(); },
    compraPasos: function (ab) { if (estado.arbolCompra) estado.arbolCompra.pasos = ab; },
    /** 0.9.9: consultar y cambiar el producto o el proveedor de una línea de la compra. */
    compraCambiar: function (eid, k) {
      var i = ingLinea(eid, k), ic = ingC(eid, k), base = ingrediente(k), puede = puedoProveedores(); if (!i || !base) return;
      var fs = formatosDe(i).filter(function (f) { return f.activo !== false; }), fAhora = ic._formato || (formatoHabitual(i) || {}).id, hay = {};
      fs.forEach(function (f) { if (f.proveedor) hay[f.proveedor] = 1; });
      var t = calcularCompra(eid)[k] || { platos: [] }, pids = (t.platos || []).filter(function (z) { return z.id && plato(z.id); }).map(function (z) { return z.id; });
      var dato = function (n, v) { return v ? '<div class="linea"><span class="sub">' + n + '</span><span>' + v + '</span></div>' : ''; };
      modal(ic.nombre, '<div class="ficha-linea">' + dato('Marca', esc(ic.marca || '')) + dato('Proveedor', esc(nombreProv(ic.proveedor) || 'sin proveedor')) + dato('Presentación', esc(ic.presentacion || '')) + dato('Precio', ic.precio ? euros(ic.precio) + (ic.precioFecha ? ' <span class="sub peq">(' + esc(fechaCorta(ic.precioFecha)) + ')</span>' : '') : '') +
        dato('Alérgenos', i.alergenos.length ? iconosDe(i.alergenos, 'p') + ' ' + esc(nombresAl(i.alergenos)) : 'ninguno marcado') + dato('Para', esc((t.platos || []).map(paraTexto).join(' · '))) + '</div>' +
        '<button class="enlace" onclick="A.cerrar();A.ir(\'/ingrediente/' + jsq(i.id) + '\')">Abrir la ficha completa ›</button>' +
        '<h3>Proveedor</h3><label class="campo"><select class="entrada" id="ccF" aria-label="Proveedor">' + fs.map(function (f) { return '<option value="' + esc(f.id) + '"' + (f.id === fAhora ? ' selected' : '') + '>' + esc((nombreProv(f.proveedor) || 'Sin proveedor') + (f.presentacion ? ' · ' + f.presentacion : '') + (f.precio ? ' · ' + euros(f.precio) : '') + (f.habitual ? ' (habitual)' : '')) + '</option>'; }).join('') +
        (puede ? '<optgroup label="Otro proveedor">' + proveedoresLista().filter(function (p) { return p.activo !== false && !hay[p.id]; }).map(function (p) { return '<option value="+' + esc(p.id) + '">' + esc(p.nombre) + '</option>'; }).join('') + '</optgroup>' : '') + '</select></label>' +
        (puede ? '<label class="check"><input type="checkbox" id="ccSiempre"> A partir de ahora, siempre a este</label>' : '') + '<button class="btn" id="ccProv">Guardar proveedor</button>' +
        '<h3>Cambiar el producto</h3><p class="sub peq">Busca el que vas a comprar en lugar de «' + esc(base.nombre) + '» (misma unidad: ' + esc(base.unidad) + ').</p><input class="entrada" id="ccBus" placeholder="Buscar producto…" autocomplete="off"><div id="ccRes" class="lista-bus"></div><div id="ccSel"></div>' +
        (i.id !== k ? '<button class="enlace" id="ccVuelve">Volver a «' + esc(base.nombre) + '»</button>' : ''));
      $('#ccProv').onclick = function () {
        var v = $('#ccF').value, siem = !!($('#ccSiempre') && $('#ccSiempre').checked), l = formatosDe(i), c = lineaCompra(eid, k, false), nuevo = v.charAt(0) === '+';
        if (nuevo) { if (!puede) return; var h = formatoHabitual(i) || {}; var nf = { id: idFormatoNuevo(l), proveedor: v.slice(1), presentacion: h.presentacion || '', cantPres: h.cantPres || 0, precio: 0, precioFecha: '', marca: '', ref: '', activo: true, habitual: false };
          var vacio = l.length === 1 && !l[0].proveedor; if (vacio) { l[0].proveedor = nf.proveedor; v = l[0].id; } else { l.push(nf); v = nf.id; } }
        if (siem && puede) l.forEach(function (f) { f.habitual = f.id === v; });
        if (nuevo || siem && puede) { ponerFormatos(i, l); if (nuevo) i.revisar = alQuedaEnDuda(i) ? true : i.revisar; Datos.poner('ingredientes', i); }
        var hab = (formatoHabitual(i) || {}).id; c.formato = v === hab ? '' : v; Datos.poner('compras', c);
        cerrar(); renderQuieto(); toast('Se pide a ' + (nombreProv((l.filter(function (f) { return f.id === v; })[0] || {}).proveedor) || 'sin proveedor') + (siem ? ' a partir de ahora.' : ', solo en esta compra.'));
      };
      if ($('#ccVuelve')) $('#ccVuelve').onclick = function () { var c = lineaCompra(eid, k, false); c.cambio = ''; c.formato = ''; Datos.poner('compras', c); cerrar(); renderQuieto(); };
      buscador('ccBus', 'ccRes', function () { return Datos.lista('ingredientes').filter(function (x) { return x.id !== k && x.id !== i.id && x.unidad === base.unidad; }).map(function (x) { return { id: x.id, nombre: x.nombre, sub: [x.marca, nombreProv(x.proveedor)].filter(Boolean).join(' · '), iconos: x.alergenos.length ? iconosDe(x.alergenos, 'p') : '' }; }); }, function (id) {
        var x = Datos.uno('ingredientes', id); if (!x) return;
        $('#ccBus').value = x.nombre; $('#ccRes').innerHTML = '';
        var masA = x.alergenos.filter(function (a) { return base.alergenos.indexOf(a) < 0; }), masT = (x.trazas || []).filter(function (a) { return base.alergenos.indexOf(a) < 0 && (base.trazas || []).indexOf(a) < 0; }), seg = !masA.length && !masT.length && !(ingSinConfirmar(x) && !ingSinConfirmar(base));
        var nom = pids.map(function (q) { return plato(q).nombre; });
        $('#ccSel').innerHTML = (seg ? '' : '<div class="avisos"><b>⚠︎ ' + (masA.length ? 'Lleva además ' + esc(nombresAl(masA)) + '.' : masT.length ? 'Puede tener trazas de ' + esc(nombresAl(masT)) + '.' : 'Sus alérgenos están sin comprobar.') + '</b> Por eso hay que cambiarlo en los platos: así sale en el cartel y en los avisos de alergias.</div>') +
          (seg ? '<button class="btn" id="ccUna">Solo en esta compra</button> ' : '') + (puede && pids.length ? '<button class="btn ' + (seg ? 'borde' : '') + '" id="ccPlatos">Cambiarlo en ' + (nom.length === 1 ? '«' + esc(nom[0]) + '»' : plural(nom.length, 'plato', 'platos')) + '</button><p class="sub peq">En ' + esc(nom.join(', ')) + ', también para otros eventos.' + (masA.length ? ' Los platos aprobados vuelven a revisión.' : '') + '</p>' : seg ? '' : '<p class="sub">Pídeselo a la supervisora o a administración.</p>');
        if ($('#ccUna')) $('#ccUna').onclick = function () { var c = lineaCompra(eid, k, false); c.cambio = x.id; c.formato = ''; c.marcaRecibida = ''; Datos.poner('compras', c); cerrar(); renderQuieto(); toast('En esta compra, «' + x.nombre + '».'); };
        if ($('#ccPlatos')) $('#ccPlatos').onclick = function () {
          var cam = {}; pids.forEach(function (q) {
            var p = Datos.uno('platos', q); if (!p || !(p.ingredientes || []).some(function (y) { return y.ing === k; })) return;
            var antes = alergenosPlato(p).slice().sort().join(), l = [];
            p.ingredientes.forEach(function (y) { var id2 = y.ing === k ? x.id : y.ing, ya = l.filter(function (z) { return z.ing === id2; })[0]; if (ya) ya.cant = (Number(ya.cant) || 0) + (Number(y.cant) || 0); else l.push(Object.assign({}, y, { ing: id2 })); });
            p.ingredientes = l; if (alergenosPlato(p).slice().sort().join() !== antes) { cam[q] = 1; if (p.estado === 'aprobado') p.estado = 'pendiente'; }
            Datos.poner('platos', p);
          });
          var c = Datos.uno('compras', idCompra(eid, k)); if (c && c.cambio) { c.cambio = ''; Datos.poner('compras', c); }
          if (Object.keys(cam).length) porServicioUnico(function (s) { if (!(s.especiales || []).length || s.revisarEsp || s.fecha < hoyT()) return false; if (!platosServicio(s).some(function (z) { return cam[z.id]; }) && !(s.especiales || []).some(function (es) { return (es.platos || []).some(function (z) { return cam[z]; }); })) return false; s.revisarEsp = true; return true; });
          cerrar(); renderQuieto(); toast('Cambiado en ' + plural(pids.length, 'plato', 'platos') + (Object.keys(cam).length ? '. Con otros alérgenos: hay que aprobarlos de nuevo.' : '.'));
        };
      });
    },
    compra: function (eid, k, campo, v) {
      var c = lineaCompra(eid, k, false);
      if (campo === 'despensa') v = c.despensa === v ? '' : v;
      c[campo] = typeof v === 'string' ? v.trim() : v;
      Datos.poner('compras', c);
      if (campo === 'despensa' || campo === 'hecho' || campo === 'formato') renderQuieto();   // 0.6.9: sin saltar arriba
    },
    precioRecibido: function (eid, k, v) {
      // 0.6.5: el precio va al formato que se pidió en esa compra (el habitual o el de «Pedir a…»)
      var i = ingLinea(eid, k), n = Math.round((parseFloat(String(v).replace(',', '.')) || 0) * 100) / 100;
      if (!i || !(n > 0)) return;
      var lf = formatosDe(i), fu = formatoDeLinea(eid, k), f = fu ? lf.filter(function (x) { return x.id === fu.id; })[0] : null;
      if (!f) f = lf.filter(function (x) { return x.habitual; })[0] || lf[0];
      // 0.7.0: lo pagado queda en la línea del evento (con su proveedor, presentación y fecha), para ver cómo cambia
      var lc = lineaCompra(eid, k, false);
      Object.assign(lc, { precioPagado: n, pagadoEl: hoyT(), pagadoA: f.proveedor || '', pagadoPres: f.presentacion || '', pagadoCant: Number(f.cantPres) || 0 });
      Datos.poner('compras', lc);
      if (f.precio === n) { f.precioFecha = hoyT(); ponerFormatos(i, lf); Datos.poner('ingredientes', i); toast('Mismo precio que el anterior.'); return; }
      var ant = f.precio; f.precio = n; f.precioFecha = hoyT();
      ponerFormatos(i, lf); Datos.poner('ingredientes', i);
      toast('Precio de «' + i.nombre + '»' + (f.proveedor ? ' (' + nombreProv(f.proveedor) + ')' : '') + ' actualizado' + (ant ? ' (antes ' + euros(ant) + ')' : '') + '.');
    },
    imprimirCompra: function (eid) { ir('/compra-imprimir/' + eid); },
    categoriaHL: function (n) { return categoriaHL(n); },
    paraToggle: function (k, o) { if (o) paraAbiertos[k] = 1; else delete paraAbiertos[k]; },
    marcaRecibida: function (eid, k, v) {
      var c = lineaCompra(eid, k, false), i = ingLinea(eid, k), ic = ingC(eid, k);
      c.marcaRecibida = v.trim();
      Datos.poner('compras', c);
      if (c.marcaRecibida && i && ic && ic.marca && norm(c.marcaRecibida) !== norm(ic.marca)) {
        i.revisar = true;
        Datos.poner('ingredientes', i);
        toast('Cambió la marca: «' + i.nombre + '» queda para revisar la etiqueta');
      }
      render();
    },
    editarExtra: editarExtra,
    extraHecho: function (id, v) { var x = Datos.uno('extras', id); x.hecho = v; Datos.poner('extras', x); renderQuieto(); },
    compartir: compartir,
    reiniciarCompra: function (eid) {
      confirmar('Se borrarán las marcas de despensa, ajustes, notas y comprados de este pedido.', 'Empezar de nuevo', function () {
        Datos.lista('compras').forEach(function (c) {
          if (c.evento === eid) Datos.borrar('compras', c.id);
        });
        render();
      });
    },
    margenGeneral: function () {
      if (!esAdmin()) { toast('Solo administración cambia los ajustes'); return; }
      pedirTexto('Margen de compra general', 'Porcentaje que se añade a las raciones (por ejemplo, 10)', String(margenCompraGeneral()), function (v) {
        var n = parseFloat(String(v).replace(',', '.'));
        if (isNaN(n) || n < 0 || n > 100) { toast('Pon un número entre 0 y 100'); return; }
        Datos.ponerAjuste('compra.margen', Math.round(n * 100) / 100);
        render();
      });
    },
    editarRacionNino: function (clave, etiqueta) {
      if (!esAdmin()) { toast('Solo administración cambia los ajustes'); return; }
      var actual = Datos.ajuste(clave);
      pedirTexto(etiqueta, 'Ración equivalente respecto a un adulto (admite decimales con coma, por ejemplo 0,5 o 0)', num(actual, 2), function (v) {
        var n = parseFloat(String(v).replace(',', '.'));
        if (isNaN(n) || n < 0 || n > 5) { toast('Pon un número válido (entre 0 y 5)'); return; }
        Datos.ponerAjuste(clave, Math.round(n * 100) / 100);
        render();
      });
    },
    enviarSug: function () {
      var t = $('#sugTxt').value.trim();
      if (!t) { var x = $('#sugErr'); x.textContent = 'Escribe algo.'; x.hidden = false; return; }
      Datos.poner('sugerencias', { fecha: hoyT(), texto: t, hecho: false });
      render(); toast('Anotado. ¡Gracias!');
    },
    sugHecha: function (id, v) { var s = Datos.uno('sugerencias', id); s.hecho = v; Datos.poner('sugerencias', s); render(); },
    copia: copia, csv: csv, recuperarRespaldo: recuperarRespaldo,
    elegirArchivo: function () {
      leerArchivo(function (x) { restaurar(x); });
    },
    nombrarDispositivo: function () {
      var d = dispositivo();
      pedirTexto('Nombre de este dispositivo', 'Por ejemplo: Cocina – móvil 1, Ordenador despacho', d.nombre, function (n) {
        d.nombre = n.slice(0, 40); d.preguntado = true;
        Datos.guardarMeta({ dispositivo: d });
        render(); toast('Nombre guardado');
      });
    },
    restablecer: function () {
      confirmar('Se borrarán todos los cambios hechos en este dispositivo y se cargarán de nuevo los datos de ejemplo. Guarda antes una copia si quieres conservarlos.', 'Restablecer', function () {
        Datos.restablecer(); revisarEventos(); estado.mesCal = null; ir('/panel'); toast('Datos de ejemplo cargados');
      }, true);
    },
    personalizar: function () { cartelEdicion = !cartelEdicion; render(); },
    restaurarCartel: function (eid) {
      confirmar('Todos los textos del cartel vuelven al original (también color y tamaño).', 'Volver al original', function () {
        var k = cartelDe(eid, true), d = Datos.meta().cartelDefecto;
        k.textos = {}; k.color = d.color; k.escala = d.escala; k.mostrarModalidad = d.mostrarModalidad; k.leyenda = d.leyenda;
        Datos.poner('carteles', k); render();
      });
    },
    cartelPorDefecto: function (eid) {
      var k = cartelDe(eid, true), d = clonar(Datos.meta().cartelDefecto);
      d.color = k.color; d.escala = k.escala; d.mostrarModalidad = k.mostrarModalidad; d.leyenda = k.leyenda;
      if (k.textos.aviso) d.aviso = k.textos.aviso;
      if (k.textos.pie) d.pie = k.textos.pie;
      Datos.guardarMeta({ cartelDefecto: d });
      toast('Guardado: los carteles nuevos saldrán con este aviso, pie, color y tamaño');
    },
    imprimir: function () {
      if (cartelEdicion) { cartelEdicion = false; render(); }
      setTimeout(function () { try { window.print(); } catch (e) { toast('Este visor no permite imprimir: abre la app en el navegador'); } }, 150);
    },
    comoFue: function (sid, k, m) { var s = servicio(sid), r = realDe(s) || {}; r.p = r.p || {}; if (!k) r.esp = r.esp === m ? '' : m; else if (r.p[k] === m) delete r.p[k]; else r.p[k] = m; ponerReal(sid, r); renderQuieto(); },
    todoJusto: function (sid) { var s = servicio(sid), r = realDe(s) || {}, v = vistaServicio(s); r.p = {}; v.filas.forEach(function (x) { r.p[x.id] = 'j'; }); r.esp = v.especiales.length ? 'j' : ''; ponerReal(sid, r); renderQuieto(); },
    comieron: function (sid, v) { var r = realDe(servicio(sid)) || {}, n = Math.round(Number(v)); if (String(v).trim() === '' || isNaN(n) || n < 0) delete r.n; else r.n = Math.min(999, n); ponerReal(sid, r); renderQuieto(); },
    notaFue: function (sid, v) { var r = realDe(servicio(sid)) || {}; r.nota = String(v).trim().slice(0, 300); ponerReal(sid, r); renderQuieto(); },
    gestorEsCorrecto: function () {
      if (!esAdmin()) { toast('Lo aplica administración.'); return; }
      var p = problemaGestor(), al = alergiasPerdidas();
      if (p && p.tipo !== 'masivo') { toast('Primero hay que arreglar la hoja del gestor.'); return; }
      confirmar((p ? p.txt + ' Se quitarán esas comidas, con sus menús (se pueden recuperar si vuelven al gestor).' : 'Se quitarán las alergias que ya no están en la app de gestión.') + ' ¿Es correcto?', 'Aplicar', function () {
        if (Datos.sincroPuente && Datos.sincroPuente()) { Datos.aceptarGestor().then(function () { render(); toast('Aplicado'); }, function (e) { toast(e.message); }); return; }
        if (p) sincronizarGestor(true);
        if (al) Datos.lista('eventos').forEach(function (e) { if (e.salida >= hoyT() && !eventoBloqueado(e)) sincronizarComensales(e); });
        render(); toast('Aplicado');
      }, true);
    },
    nuevoPlato: function () { borradorPlato = null; ir('/plato-editar/nuevo'); },

    // Modo hoja
    salir: function (forzar, btn) {
      cerrar();
      // 0.6.5: se ve que está saliendo (el puente tarda 1–2 s) y la pantalla se funde hasta «Entrar»
      if (btn && btn.tagName) { btn.disabled = true; btn.innerHTML = '<span class="giro-peq" aria-hidden="true"></span>Saliendo…'; }
      document.body.classList.add('saliendo');
      Datos.salir(!!forzar).then(function () {
        estado.mesCal = null;
        if (!$('#fEntrar')) { if (location.hash && location.hash !== '#/panel') location.hash = '/panel'; else render(); }   // si ya está en Entrar (sesión caducada mientras), no se repinta
        setTimeout(function () { document.body.classList.remove('saliendo'); }, 30);
      }, function (e) {
        document.body.classList.remove('saliendo');
        if (btn && btn.tagName) { btn.disabled = false; btn.textContent = 'Salir'; }
        if (!e || !e.pendientes) { toast((e && e.message) || 'No se ha podido salir'); return; }
        modal('Cambios sin guardar', '<p>Hay ' + plural(e.pendientes, 'cambio que aún no se ha guardado', 'cambios que aún no se han guardado') + ' en la hoja. Si sales ahora, se perderán.</p>' +
          '<button class="btn ancho" onclick="A.cerrar();A.enviarAhora()">Intentar guardarlos ahora</button>' +
          '<div class="fila-btns"><button class="btn borde" onclick="A.cerrar()">Cancelar</button>' +
          '<button class="btn peligro" onclick="A.salir(true)">Salir y perderlos</button></div>');
      });
    },
    enviarAhora: function () {
      Datos.enviarAhora().then(function () {
        var st = Datos.estadoConexion();
        toast(st.pendientes ? (st.sinConexion ? 'Sin conexión: siguen pendientes (' + st.pendientes + ')' : 'Guardando…') : 'Cambios guardados en la hoja');
      });
    },
    subirCatalogo: function () { subirCatalogo(false); },
    subirAnteriores: function () { subirCatalogo(true); },
    descargarAnteriores: descargarAnteriores,

    // Acciones del simulador de eventos (Eventos de prueba)
    gesServ: function (idx, campo, val) {
      if (!borradorGestor || !borradorGestor.servicios[idx]) return;
      if (campo === 'fecha' || campo === 'servicio') borradorGestor.servicios[idx][campo] = val;
      else borradorGestor.servicios[idx][campo] = Math.max(0, parseInt(val, 10) || 0);
    },
    gesAnadirServ: function () {
      if (!borradorGestor) return;
      var ult = borradorGestor.servicios[borradorGestor.servicios.length - 1];
      borradorGestor.servicios = borradorGestor.servicios.concat([{
        fecha: ult ? ult.fecha : borradorGestor.entrada,
        servicio: ult && ult.servicio === 'comida' ? 'cena' : 'comida',
        adultos: borradorGestor.personas || 30,
        ninos58: 0,
        ninos04: 0
      }]);
      formGestor(borradorGestor._clave);
    },
    gesQuitarServ: function (idx) {
      if (!borradorGestor) return;
      borradorGestor.servicios.splice(idx, 1);
      formGestor(borradorGestor._clave);
    },
    gesRellenarServ: function () {
      if (!borradorGestor) return;
      borradorGestor.servicios = serviciosPorDefectoGestor(borradorGestor.entrada, borradorGestor.salida, borradorGestor.personas);
      formGestor(borradorGestor._clave);
    },
    gesAnadirAl: function () {
      if (!borradorGestor) return;
      borradorGestor.alergias = borradorGestor.alergias.concat([{ alergenos: [], otras: '' }]);
      A.gesEditarAl(borradorGestor.alergias.length - 1);
    },
    gesQuitarAl: function (idx) {
      if (!borradorGestor) return;
      borradorGestor.alergias.splice(idx, 1);
      formGestor(borradorGestor._clave);
    },
    gesOtrasAl: function (idx, val) {
      if (!borradorGestor || !borradorGestor.alergias[idx]) return;
      borradorGestor.alergias[idx].otras = val;
    },
    gesEditarAl: function (idx) {
      if (!borradorGestor || !borradorGestor.alergias[idx]) return;
      var sel = (borradorGestor.alergias[idx].alergenos || []).slice();
      var cod = String.fromCharCode(65 + idx);
      function pintarModal() {
        modal('Alérgenos de ' + cod, selectorAl(sel, 'A.togAlGes') +
          '<button class="enlace" type="button" onclick="A.nuevoPropio(\'gestor\')">+ Otra alergia que no está en la lista</button>' +
          '<div class="fila-btns"><button class="btn borde" type="button" onclick="A.cerrar()">Cancelar</button>' +
          '<button class="btn" type="button" id="gesAlOk">Aplicar</button></div>');
        $('#gesAlOk').onclick = function () {
          borradorGestor.alergias[idx].alergenos = ordenAl(sel);
          cerrar();
          formGestor(borradorGestor._clave);
        };
      }
      A._gesAl = { sel: sel, repintar: pintarModal };
      pintarModal();
    }
  };
  Object.keys(accionesTurnos).forEach(function (k) { window.A[k] = accionesTurnos[k]; });
  Object.keys(accionesAlTabla).forEach(function (k) { window.A[k] = accionesAlTabla[k]; });
  Object.keys(accionesOpi).forEach(function (k) { window.A[k] = accionesOpi[k]; });
  Object.keys(accionesAlLatente).forEach(function (k) { window.A[k] = accionesAlLatente[k]; });
  Object.keys(accionesFamIng).forEach(function (k) { window.A[k] = accionesFamIng[k]; });
  Object.keys(accionesUnion).forEach(function (k) { window.A[k] = accionesUnion[k]; });
  Object.keys(accionesFamilias).forEach(function (k) { window.A[k] = accionesFamilias[k]; });
  Object.keys(accionesCategorias).forEach(function (k) { window.A[k] = accionesCategorias[k]; });
  Object.keys(accionesMenus).forEach(function (k) { window.A[k] = accionesMenus[k]; });

  // =====================================================================
  // VERSIÓN NUEVA (0.9.8): mira si se ha publicado otra y avisa; nunca recarga sola
  // =====================================================================
  var verMirada = 0, verNueva = '';
  function esMayor(a, b) {
    var x = a.split('.').map(Number), y = b.split('.').map(Number);
    for (var i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  function versionDe(t) { return (/VERSION:\s*'([\d.]+)'/.exec(t) || [])[1] || ''; }
  function bajar(f, modo) { return fetch(f, { cache: modo }).then(function (x) { if (!x.ok) throw new Error(f); return x.text(); }); }
  /** Pregunta por la versión publicada, como mucho una vez por minuto (con ↻, siempre). */
  function mirarVersion(ya) {
    if (location.protocol.indexOf('http') !== 0 || document.hidden || (!ya && Date.now() - verMirada < 60000)) return Promise.resolve();
    verMirada = Date.now();
    return bajar('config.js', 'no-store').then(function (t) {
      var v = versionDe(t);
      if (v && esMayor(v, CONFIG.VERSION)) { verNueva = v; pintarVersion(); }
    }).catch(function () {});
  }
  function pintarVersion() {
    var c = $('#versionNueva');
    if (!c) { c = document.createElement('div'); c.id = 'versionNueva'; c.className = 'version-nueva no-imprimir'; $('.barra').insertAdjacentElement('afterend', c); }
    c.innerHTML = '<span>Hay una versión nueva</span><button class="btn mini" onclick="A.ponerVersion(this)">Actualizar</button>';
    c.style.top = $('.barra').offsetHeight + 'px';
  }
  window.A.ponerVersion = function (b) {
    var a = document.activeElement; if (a && a.type === 'search') a.blur();
    if (editandoAhora(true)) { toast('Guarda o cierra antes lo que estás escribiendo'); return; }
    var e = Datos.estadoConexion();
    if (HOJA && (e.pendientes || e.enviando)) { toast('Aún se están guardando cambios. Prueba en unos segundos.'); return; }
    b.disabled = true; b.textContent = 'Actualizando…';
    // «reload» baja cada archivo de la red aunque el móvil tenga guardada una copia reciente
    Promise.all(['./', 'index.html', 'comun.css', 'styles.css', 'alergenos.js', 'datos-demo.js', 'datos.js', 'app.js', 'recetas.js', 'config.js'].map(function (f) { return bajar(f, 'reload'); })).then(function (l) {
      if (versionDe(l[l.length - 1]) !== verNueva) throw new Error('version');
      if (editandoAhora(true)) { b.disabled = false; b.textContent = 'Actualizar'; return; }
      Datos.guardarAhora(); location.reload();
    }).catch(function (x) { b.disabled = false; b.textContent = 'Actualizar'; toast(x && x.message === 'version' ? 'La versión nueva aún se está publicando. Prueba dentro de unos minutos.' : 'No se ha podido actualizar. Revisa la conexión y prueba otra vez.'); });
  };

  // =====================================================================
  // ARRANQUE
  // =====================================================================
  function iniciar() {
    Datos.iniciar(function () {
      var d = dispositivo();
      if (!HOJA || Datos.estadoConexion().cargado) revisarEventos();
      $('#tituloCasa').textContent = CONFIG.NOMBRE_CASA + ' · ' + CONFIG.NOMBRE_APP;
      $('#aviso').hidden = !!CONFIG.API_URL;
      $('#aviso').textContent = 'Versión de prueba ' + CONFIG.VERSION + ' · los datos se guardan solo en este dispositivo. Guarda copias en Más.';
      if (HOJA) {
        Datos.suscribir(function (tipo, x) {
          if (tipo === 'estado') { pintarEstado(); return; }
          if (tipo === 'aviso') { avisoPersona(x); return; }
          if (tipo === 'sesion') { cerrar(); estado.mesCal = null; if (!$('#fEntrar')) render(); if (x && x.mensaje && $('#eError')) { $('#eError').textContent = x.mensaje; $('#eError').hidden = false; } return; }
          if (tipo === 'datos') {
            revisarEventos();
            if (x && (x.cambio || x.completa)) refrescar(); else pintarEstado();
          }
        });
        $('#btnRecargar').onclick = function () {
          var b = this; if (b.disabled) return;
          b.disabled = true; b.classList.add('girando');
          var ini = Date.now();
          mirarVersion(true);
          function fin(ok) {
            setTimeout(function () {                        // que el giro se vea al menos un momento
              b.disabled = false; b.classList.remove('girando');
              var t = new Date();
              toast(ok === false ? 'No se ha podido leer: revisa la conexión' : 'Datos al día · ' + ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2));
            }, Math.max(0, 700 - (Date.now() - ini)));
          }
          Datos.recargar().then(function () { fin(!Datos.estadoConexion().sinConexion); }, function () { fin(false); });
        };
      }
      $$('#menu button').forEach(function (b) {
        b.onclick = function () {
          if (b.dataset.ir === 'platos') borradorPlato = null;
          estado.pilaReset = true;
          ir('/' + b.dataset.ir);
        };
      });
      window.addEventListener('hashchange', render);
      render();
      if (!HOJA && !d.nombre && !d.preguntado) {
        d.preguntado = true;
        Datos.guardarMeta({ dispositivo: d });
        setTimeout(function () {
          if (!$('#modal').hidden) return;
          pedirTexto('¿Cómo llamamos a este dispositivo?', 'Sirve para identificar desde dónde se hacen los cambios (por ejemplo: Cocina – móvil 1)', '', function (n) {
            var disp = dispositivo();
            disp.nombre = n.slice(0, 40);
            Datos.guardarMeta({ dispositivo: disp });
            render();
          });
        }, 400);
      }
      if ('serviceWorker' in navigator && location.protocol === 'https:') {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      }
      mirarVersion();
      document.addEventListener('visibilitychange', function () { mirarVersion(); });
      window.addEventListener('pageshow', function () { mirarVersion(); });
      setInterval(function () { mirarVersion(); }, 15 * 60000);
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar); else iniciar();
})();
