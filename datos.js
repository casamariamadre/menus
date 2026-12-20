/*
 * Casa María Madre – App de Menús · Capa de datos (A2 · versión 0.4.0)
 * Único módulo que conoce dónde se guardan los datos y el ÚNICO que habla con el puente.
 * - Sin API_URL: modo demostración (AlmacenLocal, datos solo en este dispositivo).
 * - Con API_URL: modo hoja (AlmacenRemoto): copia local + cola de cambios que se envía al puente.
 */
(function () {
  'use strict';

  var FORMATO = 'mm-menus';
  var VERSION_DATOS = 3;
  var COLECCIONES = [
    'ajustes', 'ingredientes', 'platos', 'menus', 'eventos',
    'servicios', 'comensales', 'compras', 'extras', 'carteles', 'sugerencias', 'turnos', 'proveedores', 'pedidos'   // 0.8.0: pedidos por proveedor (la pestaña ya existía) · 0.6.0: proveedores en la hoja
  ];
  var PREFIJOS_ID = {
    ajustes: 'aj', ingredientes: 'i', platos: 'p', menus: 'm', eventos: 'e',
    servicios: 's', comensales: 'k', compras: 'c', extras: 'x', carteles: 'cartel', sugerencias: 'g', turnos: 't', proveedores: 'pv', pedidos: 'pe'
  };

  var AJUSTES_DEFECTO = {
    'compra.margen': 10,
    'racion.adulto': 1,
    'racion.nino58': 0.5,
    'racion.nino04': 0,
    'eventos.margenBloqueo': 2,
    'turnos.confirman': 'supervisora'   // 0.6.0: fuera los plazos por día de la semana (la app usa plazo.dias.*)
  };

  function prefijo() {
    return (window.CONFIG && window.CONFIG.PREFIJO) || 'menuspru-';
  }
  function claveDatos() { return prefijo() + 'v2'; }
  function claveV1() { return prefijo() + 'demo-v1'; }
  function claveRespaldo() { return prefijo() + 'respaldo'; }
  function claveCola() { return prefijo() + 'cola'; }

  var D = null;
  var memoria = null;
  var cola = [];
  var historialColaSesion = [];

  function clonar(v) {
    return v === undefined ? undefined : JSON.parse(JSON.stringify(v));
  }
  function ahora() { return new Date().toISOString(); }

  function asegurarDispositivo(d) {
    d = d || D;
    d.meta = d.meta || {};
    if (!d.meta.dispositivo) {
      d.meta.dispositivo = { id: Math.random().toString(36).slice(2, 7), nombre: '' };
    }
    return d.meta.dispositivo;
  }

  function autorActual() {
    if (modoHoja() && sesion && sesion.persona && sesion.persona.nombre) return sesion.persona.nombre;
    var disp = asegurarDispositivo();
    return (disp.nombre && disp.nombre.trim()) ? disp.nombre.trim() : disp.id;
  }

  function nuevoId(pref) {
    var disp = D ? asegurarDispositivo() : { id: Math.random().toString(36).slice(2, 7) };
    return (pref || 'r') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6) + disp.id;
  }

  function tocar(o, porQuien) {
    o.mod = ahora();
    o.por = porQuien || autorActual();
    if (o.borrado == null) o.borrado = false;
    return o;
  }

  function idServicio(eid, fecha, turno) { return 's-' + eid + '-' + fecha + '-' + turno; }
  function idCompra(eid, iid) { return 'c-' + eid + '-' + iid; }

  // =====================================================================
  // MIGRACIONES (formato 1 → 2 → 3; nunca se borra nada)
  // =====================================================================
  function migrar(entrada) {
    if (!entrada) return null;
    var d = clonar(entrada);
    if (d.formato === 'mm-menus-copia' && d.datos) d = d.datos;
    if (d.estancias) d = desdeV1(d);
    if (d.formato !== FORMATO) {
      throw new Error('El archivo no es una copia de la app de menús.');
    }
    if (!d.version || d.version < 3) {
      d = migrar2a3(d);
    }
    return completar(d);
  }

  function desdeV1(v) {
    var T = ahora(), POR = 'migrado';
    var mapa = {};
    function nid(viejo) {
      if (mapa[viejo]) return mapa[viejo];
      mapa[viejo] = /^[a-z]\d+$/.test(viejo) ? 'd-' + viejo : viejo;
      return mapa[viejo];
    }
    function r(o) { o.mod = T; o.por = POR; o.borrado = false; return o; }
    function mapPlatos(ps) {
      var o = {};
      ['primero', 'segundo', 'postre'].forEach(function (c) { o[c] = ((ps || {})[c] || []).map(nid); });
      return o;
    }
    var n = {
      formato: FORMATO, version: 2,
      meta: { dispositivo: null, ultimaCopia: '', copiaRecomendada: true, registro: [] },
      modalidades: v.modalidades || [], propios: v.propios || [],
      ingredientes: (v.ingredientes || []).map(function (i) {
        return r({ id: nid(i.id), nombre: i.nombre, unidad: i.unidad, categoria: i.categoria, alergenos: i.alergenos || [] });
      }),
      platos: (v.platos || []).map(function (p) {
        return r({
          id: nid(p.id), nombre: p.nombre, tipo: p.tipo, familia: '', estado: p.estado,
          comentario: p.comentario || '', notas: p.notas || '',
          ingredientes: (p.ingredientes || []).map(function (x) { return { ing: nid(x.ing), cant: x.cant }; })
        });
      }),
      menus: (v.menus || []).map(function (m) {
        return r({ id: nid(m.id), nombre: m.nombre, modalidad: m.modalidad, platos: mapPlatos(m.platos) });
      }),
      eventos: [], comensales: [], servicios: [], compras: [], extras: [], carteles: [],
      sugerencias: (v.sugerencias || []).map(function (s) {
        return r({ id: nid(s.id), fecha: s.fecha, texto: s.texto, hecho: !!s.hecho });
      })
    };
    (v.estancias || []).forEach(function (e) {
      var eid = nid(e.id);
      n.eventos.push(r({
        id: eid, gestorId: '', grupo: e.grupo, tipo: 'Alojamiento', entrada: e.entrada, salida: e.salida,
        personas: e.personas, estado: 'Confirmada', observaciones: e.obs || '', origen: 'migrado',
        visto: { entrada: e.entrada, salida: e.salida, personas: e.personas, estado: 'Confirmada' }
      }));
      (e.comensales || []).forEach(function (c) {
        n.comensales.push(r({ id: 'k-' + eid + '-' + c.cod, evento: eid, cod: c.cod, alergias: c.alergias || [], origen: 'mano' }));
      });
    });
    (v.servicios || []).forEach(function (s) {
      var eid = nid(s.estancia);
      n.servicios.push(r({
        id: idServicio(eid, s.fecha, s.turno), evento: eid, fecha: s.fecha, turno: s.turno, modalidad: s.modalidad || '',
        platos: mapPlatos(s.platos),
        especiales: (s.especiales || []).map(function (x) { return { comensal: x.comensal, platos: (x.platos || []).map(nid) }; }),
        revisarEsp: false, foto: null
      }));
    });
    Object.keys(v.compras || {}).forEach(function (eid) {
      var c = v.compras[eid];
      Object.keys(c).forEach(function (iid) {
        n.compras.push(r({
          id: idCompra(nid(eid), nid(iid)), evento: nid(eid), ing: nid(iid),
          despensa: '', ajuste: c[iid].ajuste || '', hecho: !!c[iid].hecho, nota: '', marcaRecibida: ''
        }));
      });
    });
    return n;
  }

  /** Migración 2 → 3: pasa margen a Ajustes, normaliza comensales y horaConfirmada sin borrar ningún dato. */
  function migrar2a3(d) {
    var T = ahora();
    d.ajustes = d.ajustes || [];
    var tieneMargen = d.ajustes.some(function (a) { return a && a.id === 'compra.margen' && !a.borrado; });
    if (!tieneMargen && d.meta && d.meta.margen != null) {
      d.ajustes.push({
        id: 'compra.margen',
        valor: Number(d.meta.margen),
        mod: T,
        por: 'migrado',
        borrado: false
      });
    }
    (d.eventos || []).forEach(function (e) {
      if (e.horaConfirmada == null) e.horaConfirmada = true;
      if (e.horaEntrada == null) e.horaEntrada = '';
      if (e.horaSalida == null) e.horaSalida = '';
      if (e.visto) {
        if (e.visto.horaConfirmada == null) e.visto.horaConfirmada = e.horaConfirmada;
        if (e.visto.horaEntrada == null) e.visto.horaEntrada = e.horaEntrada;
        if (e.visto.horaSalida == null) e.visto.horaSalida = e.horaSalida;
      }
    });
    (d.comensales || []).forEach(function (c) {
      if (c.origen === 'manual') c.origen = 'mano';
      else if (c.origen === 'obs') c.origen = 'gestor';
      if (c.otras == null) c.otras = '';
    });
    d.version = VERSION_DATOS;
    return d;
  }

  function completar(d) {
    d.formato = FORMATO;
    d.version = VERSION_DATOS;
    d.meta = d.meta || {};
    var m = d.meta;
    m.registro = m.registro || [];
    m.dispositivosConocidos = m.dispositivosConocidos || {};
    m.cartelDefecto = m.cartelDefecto || {};
    var cd = m.cartelDefecto;
    if (cd.aviso == null) cd.aviso = 'Si tiene alguna alergia o intolerancia, avise al personal de cocina.';
    if (cd.pie == null) cd.pie = '';
    if (!cd.color) cd.color = '#85200C';
    if (!cd.escala) cd.escala = 100;
    if (cd.mostrarModalidad == null) cd.mostrarModalidad = true;
    if (!cd.leyenda) cd.leyenda = 'todos';
    d.modalidades = d.modalidades || [];
    d.propios = d.propios || [];
    COLECCIONES.forEach(function (c) {
      d[c] = d[c] || [];
      d[c].forEach(function (o) { if (o.borrado == null) o.borrado = false; });
    });
    d.ingredientes.forEach(function (i) {
      ['presentacion', 'seccion', 'marca', 'revEtiqueta'].forEach(function (k) { if (i[k] == null) i[k] = ''; });
      if (i.cantPres == null) i.cantPres = 0;
      if (i.congelado == null) i.congelado = false;
      if (i.revisar == null) i.revisar = false;
      i.alergenos = i.alergenos || [];
    });
    d.platos.forEach(function (p) {
      if (p.familia == null) p.familia = '';
      if (p.margen === undefined) p.margen = null;
      p.ingredientes = p.ingredientes || [];
    });
    d.eventos.forEach(function (e) {
      if (e.horaConfirmada == null) e.horaConfirmada = true;
      if (e.horaEntrada == null) e.horaEntrada = '';
      if (e.horaSalida == null) e.horaSalida = '';
    });
    d.comensales.forEach(function (c) {
      c.alergias = c.alergias || [];
      if (c.otras == null) c.otras = '';
      if (c.origen === 'manual') c.origen = 'mano';
    });
    d.servicios.forEach(function (s) {
      s.platos = s.platos || {};
      ['primero', 'segundo', 'postre'].forEach(function (c) { s.platos[c] = s.platos[c] || []; });
      s.especiales = s.especiales || [];
      if (s.revisarEsp == null) s.revisarEsp = false;
      if (s.foto === undefined) s.foto = null;
    });
    return d;
  }

  // =====================================================================
  // COLA DE CAMBIOS Y ALMACENES (Local hoy · Remoto en A2)
  // =====================================================================
  function leerColaLocal() {
    try {
      var t = localStorage.getItem(claveCola());
      return t ? JSON.parse(t) : [];
    } catch (e) {
      return [];
    }
  }
  // 0.14.0: con dos pestañas abiertas, cada una conserva en la cola guardada los cambios de la otra (los que no ha visto nunca)
  var vistosCola = {};
  function verCola(lista) { lista.forEach(function (c) { vistosCola[c.idCambio] = 1; }); return lista; }
  var tRepaso = null;
  function colaConAjenos(lista) { return modoHoja() ? leerColaLocal().filter(function (c) { return c && !vistosCola[c.idCambio]; }).concat(lista) : lista; }
  function idsCola(l) { return l.map(function (c) { return c.idCambio; }).sort().join(); }
  function escribirColaLocal(lista) {
    verCola(lista);
    try { localStorage.setItem(claveCola(), JSON.stringify(colaConAjenos(lista))); }
    catch (e) { if (typeof avisoEspacio === 'function') avisoEspacio(); }   // 0.6.0: antes fallaba en silencio
  }
  // Si escriben a la vez, una puede pisar a la otra: cuando otra pestaña toca la cola, se repasa y solo se escribe si falta algo mío o sobra algo ya enviado.
  function repasarCola() {
    if (!sesion || !modoHoja()) return;
    var l = leerColaLocal(), quiero = colaConAjenos(cola);
    if (idsCola(l) !== idsCola(quiero)) escribirColaLocal(cola);
  }
  if (typeof window !== 'undefined' && window.addEventListener) window.addEventListener('storage', function (e) {
    if (e.key !== claveCola()) return;
    clearTimeout(tRepaso); tRepaso = setTimeout(repasarCola, 150 + Math.random() * 700);
  });

  /**
   * Añade un cambio a la cola persistente (PREFIJO + 'cola').
   * Cada entrada lleva idCambio único y modAnterior (fecha mod previa del registro)
   * para que en A2 el puente detecte conflictos simultáneos y evite duplicados.
   */
  function encolar(cambio) {
    cola.push(cambio);
    historialColaSesion.push(clonar(cambio));
    if (historialColaSesion.length > 200) historialColaSesion.shift();
    escribirColaLocal(cola);
  }

  var AlmacenLocal = {
    iniciar: function (cb) {
      var d = null, t = null;
      try { t = localStorage.getItem(claveDatos()); } catch (e) { /* sin almacenamiento */ }
      if (t) { try { d = migrar(JSON.parse(t)); } catch (e) { d = null; } }
      if (!d) {
        var v1 = null;
        try { v1 = localStorage.getItem(claveV1()); } catch (e) { /* nada */ }
        if (v1) { try { d = migrar(JSON.parse(v1)); } catch (e) { d = null; } }
      }
      if (!d) d = memoria || migrar(window.DATOS_DEMO());
      cola = leerColaLocal();
      D = d;
      asegurarDispositivo(D);
      this.guardar(D);
      // En modo local no hay puente pendiente: al guardar queda vaciada la cola.
      if (cola.length) {
        cola = [];
        escribirColaLocal(cola);
      }
      if (cb) cb();
    },
    guardar: function (datos) {
      memoria = datos; VER++;
      try { localStorage.setItem(claveDatos(), JSON.stringify(datos)); } catch (e) { /* sigue en memoria */ }
    },
    /**
     * En local: guarda el estado completo en localStorage y vacía la cola.
     * En A2 (AlmacenRemoto): enviará `cola` a la acción `cambios` del puente y
     * solo retirará los `idCambio` confirmados como 'ok' o 'repetido'.
     */
    procesarCola: function (datos) {
      this.guardar(datos);
      cola = [];
      escribirColaLocal(cola);
    }
  };

  // =====================================================================
  // MODO HOJA (A2): puente de Apps Script
  // =====================================================================
  function modoHoja() { return !!(window.CONFIG && window.CONFIG.API_URL); }
  function claveSesion() { return prefijo() + 'sesion'; }
  /** Copia de los datos que este móvil tenía ANTES de trabajar con la hoja (0.2/0.3 en modo local). Nunca se borra sola. */
  function claveAnterior() { return prefijo() + 'local-anterior'; }
  /** Si la copia local no viene de la hoja (no tiene «remoto»), se guarda aparte antes de que nada la pise. */
  function guardarAnteriorSiHace(t) {
    if (!t) return;
    try {
      if (localStorage.getItem(claveAnterior())) return;          // ya se guardó una vez: no se pisa
      var d = JSON.parse(t);
      if (!d || d.remoto) return;                                  // ya es de la hoja
      var n = ['ingredientes', 'platos', 'menus'].reduce(function (a, k) { return a + ((d[k] || []).filter(function (x) { return !x.borrado; }).length); }, 0);
      if (!n) return;
      localStorage.setItem(claveAnterior(), JSON.stringify({ formato: 'mm-menus-copia', version: d.version || 2, creado: ahora(), app: 'antes de la hoja', datos: d }));
    } catch (e) { /* sin almacenamiento: no se puede proteger */ }
  }
  /** Colecciones que devuelve el puente (las que la web aún no usa se guardan igualmente en la copia local). */
  var COL_PUENTE = ['ajustes', 'proveedores', 'ingredientes', 'platos', 'menus', 'servicios', 'comensales',
    'turnos', 'pedidos', 'compras', 'extras', 'carteles', 'estados', 'sugerencias'];
  /** Partes de «meta» que son de toda la casa: se guardan como ajustes «meta.<clave>». El resto es del dispositivo. */
  var META_COMPARTIDA = ['propios', 'cartelDefecto', 'modalidades'];
  var LOTE = 50;

  var sesion = null;          // { token, persona: { id, nombre, papel } } · nunca la clave
  var oyentes = [];
  var R = {
    leyendo: null, otraLectura: false, desdeForzado: '', enviando: false, sinConexion: false,
    avisoGestor: '', cargado: false, ultimaLectura: 0, tEnvio: null, tOcupado: null, relojes: [], soySincro: true
  };

  function avisar(tipo, datos) {
    oyentes.forEach(function (fn) { try { fn(tipo, datos || {}); } catch (e) { /* la pantalla no debe parar los datos */ } });
  }
  function leerSesion() {
    try { var t = localStorage.getItem(claveSesion()); return t ? JSON.parse(t) : null; } catch (e) { return null; }
  }
  function guardarSesion() {
    try { localStorage.setItem(claveSesion(), JSON.stringify(sesion)); } catch (e) { /* sin almacenamiento */ }
  }
  function quitarClave(k) { try { localStorage.removeItem(k); } catch (e) { /* nada */ } }
  /** 0.6.0: versión de los datos (sube con cada cambio) para que la pantalla sepa cuándo recalcular. */
  var VER = 0;
  /** 0.6.0: la copia local se guarda agrupada (como mucho cada 2 s) y al salir de la app; antes, entera en cada cambio. */
  var tGuardar = null, avisadoEspacio = false;
  function guardarCopiaLocal() {
    memoria = D; VER++;
    if (tGuardar) return;
    tGuardar = setTimeout(guardarCopiaLocalYa, 2000);
  }
  function guardarCopiaLocalYa() {
    clearTimeout(tGuardar); tGuardar = null;
    if (!D) return;
    var t = JSON.stringify(D);
    guardarEnBase(t).then(function () { avisadoEspacio = false; quitarClave(claveDatos()); }, function () { guardarEnSimple(t); });
  }
  /** 0.14.0: al cerrar, la base puede no llegar a guardar lo último. Los cambios están en la cola; lo propio de este aparato (pequeño) se deja aquí. */
  function clavePref() { return prefijo() + 'aparato'; }
  function guardarPreferencias() { if (!modoHoja() || !sesion || !D) return; try { localStorage.setItem(clavePref(), JSON.stringify(D.meta)); } catch (e) { /* nada */ } }
  function guardarEnSimple(t) {
    if (!sesion) return;
    try { localStorage.setItem(claveDatos(), t); avisadoEspacio = false; }
    catch (e) { avisoEspacio(); }
  }
  // ----- 0.14.0 · La copia de los datos va en la base del navegador (IndexedDB), con mucho más sitio -----
  // Antes iba en localStorage (unos 2,5 millones de letras en iPhone, compartidos con las demás apps de la casa). Solo se usa una base propia, «<prefijo>datos».
  // Si el navegador no la deja usar, se sigue guardando como antes. La sesión y la cola de cambios siguen en localStorage.
  var base = null;
  function abrirBase() {
    if (base) return base;
    base = new Promise(function (bien, mal) {
      var t = setTimeout(function () { mal(new Error('sin respuesta')); }, 2500);
      try {
        var q = indexedDB.open(prefijo() + 'datos', 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('copia'); };
        q.onsuccess = function () { clearTimeout(t); q.result.onversionchange = function () { q.result.close(); base = null; }; bien(q.result); };
        q.onerror = q.onblocked = function () { clearTimeout(t); mal(q.error || new Error('no disponible')); };
      } catch (e) { clearTimeout(t); mal(e); }
    });
    return base;
  }
  function enBase(modo, fn) {
    return abrirBase().then(function (b) {
      return new Promise(function (bien, mal) {
        var tx = b.transaction('copia', modo), r = fn(tx.objectStore('copia'));
        tx.oncomplete = function () { bien(r && r.result); };
        tx.onerror = tx.onabort = function () { mal(tx.error || new Error('no se ha guardado')); };
      });
    });
  }
  function guardarEnBase(t) { return enBase('readwrite', function (a) { return a.put(t, 'datos'); }); }
  function leerDeBase() { return enBase('readonly', function (a) { return a.get('datos'); }).then(function (t) { return typeof t === 'string' ? t : null; }, function () { return null; }); }
  function vaciarBase() { return enBase('readwrite', function (a) { return a.delete('datos'); }).then(null, function () { /* sin base */ }); }
  function avisoEspacio() {
    if (avisadoEspacio) return;
    avisadoEspacio = true;
    avisar('aviso', { texto: 'La memoria de este navegador está llena: la copia de Menús en este aparato no se ha podido guardar. Lo ya enviado está a salvo en la hoja; no cierres la app con cambios pendientes y avisa a administración.', error: true });
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('pagehide', function () { if (tGuardar) { guardarPreferencias(); guardarCopiaLocalYa(); } });
    document.addEventListener('visibilitychange', function () { if (document.hidden && tGuardar) { guardarPreferencias(); guardarCopiaLocalYa(); } });
  }
  function asegurarColPuente(d) {
    COL_PUENTE.forEach(function (k) { d[k] = d[k] || []; });
    d.remoto = d.remoto || { servidor: '', horarios: {}, entorno: '', personaId: '' };
    return d;
  }
  function datosVacios(dispositivo) {
    var d = completar({ formato: FORMATO, version: VERSION_DATOS, meta: {}, modalidades: [], propios: [] });
    asegurarColPuente(d);
    if (dispositivo) d.meta.dispositivo = dispositivo;
    return d;
  }

  function marcarConexion(ok) {
    var antes = R.sinConexion;
    R.sinConexion = !ok;
    if (antes !== R.sinConexion) avisar('estado');
  }

  /** Petición al puente, igual que el gestor. Responde con los datos o lanza un error con .codigo (o .red si no hay conexión). */
  function pedir(accion, datos) {
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var reloj = setTimeout(function () { if (ctrl) ctrl.abort(); }, 30000);
    var cuerpo = JSON.stringify({ accion: accion, token: sesion ? sesion.token : '', datos: datos || {} });
    return fetch(window.CONFIG.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: cuerpo, redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (r) { return r.text(); }).then(function (txt) {
      clearTimeout(reloj);
      marcarConexion(true);
      var j;
      try { j = JSON.parse(txt); } catch (e) { throw new Error('El puente no ha respondido bien. Prueba de nuevo en un momento.'); }
      if (j && j.ok) return j.datos;
      var err = new Error((j && j.error) || 'Error en el puente.');
      err.codigo = j && j.codigo;
      throw err;
    }, function () {
      clearTimeout(reloj);
      marcarConexion(false);
      var x = new Error('Sin conexión');
      x.red = true;
      throw x;
    });
  }

  function sesionCaducada(mensaje) {
    if (!sesion) return;                         // 0.6.5: ya se había salido; una respuesta tardía no repinta «Entrar»
    sesion = null;
    quitarClave(claveSesion());
    pararRelojes();
    avisar('sesion', { mensaje: mensaje || 'La sesión ha caducado. Vuelve a entrar.' });
  }
  function tratarError(e) {
    if (!e) return;
    if (e.codigo === 'SESION') { sesionCaducada(e.message); return; }
    if (e.red) { avisar('estado'); return; }
    if (e.codigo === 'PERMISO') { avisar('aviso', { texto: 'No tienes permiso para esto.', error: true }); return; }
    avisar('aviso', { texto: e.message, error: true });
  }

  function nombreRegistro(r) {
    r = r || {};
    return r.nombre || r.texto || r.grupo || r.cod || r.id || 'un registro';
  }
  function hayPendiente(col, id) { return cola.some(function (c) { return c.coleccion === col && c.id === id; }); }
  function quitarDeCola(idCambio) { cola = cola.filter(function (c) { return c.idCambio !== idCambio; }); }
  function ponerRegistroLocal(col, r) {
    var l = D[col] = D[col] || [];
    var i = indicePorId(l, r.id);
    if (i >= 0) l[i] = r; else l.push(r);
  }
  function quitarRegistroLocal(col, id) {
    D[col] = (D[col] || []).filter(function (x) { return x.id !== id; });
  }

  /** Lo compartido de «meta» (alérgenos propios, cartel por defecto, modalidades) sale de los ajustes meta.*. */
  function aplicarMetaCompartida() {
    META_COMPARTIDA.forEach(function (k) {
      var a = (D.ajustes || []).filter(function (x) { return x.id === 'meta.' + k && !x.borrado; })[0];
      if (!a || a.valor == null) return;
      if (k === 'cartelDefecto') D.meta.cartelDefecto = clonar(a.valor);
      else if (Array.isArray(a.valor)) D[k] = clonar(a.valor);
    });
  }

  /** Mete en la copia local lo que devuelve «leer». completa = la primera lectura (sustituye todo). */
  /** 0.6.3: lo que el puente ya pasó a las pestañas de archivo (borrado hace más de 30 días; comidas y cenas, solo si ya
   *  pasaron) deja de ocupar memoria en el móvil. Sigue guardado en la hoja. */
  function olvidarArchivados() {
    var hace = new Date(Date.now() - 30 * 864e5).toISOString(), hoy = ahora().slice(0, 10);
    COL_PUENTE.forEach(function (k) {
      if (!Array.isArray(D[k])) return;
      D[k] = D[k].filter(function (r) {
        if (!r || !r.borrado || !(String(r.mod || '') < hace) || hayPendiente(k, r.id)) return true;
        return k === 'servicios' && String(r.fecha || '') >= hoy;
      });
    });
  }
  function aplicarLectura(res, completa) {
    var antesEventos = JSON.stringify(D.eventos || []);
    var n = 0;
    var pendientes = {};
    cola.forEach(function (c) { pendientes[c.coleccion + '|' + c.id] = c; });
    var cols = res.colecciones || {};
    COL_PUENTE.forEach(function (k) {
      var lista = cols[k];
      if (!Array.isArray(lista)) return;
      if (completa) { D[k] = clonar(lista); n += lista.length; return; }
      lista.forEach(function (r) {
        if (pendientes[k + '|' + r.id]) return;          // no se pisa un cambio mío aún sin enviar
        ponerRegistroLocal(k, clonar(r));
        n++;
      });
    });
    if (completa) {                                      // los cambios pendientes se vuelven a aplicar encima
      cola.forEach(function (c) { if (c.coleccion !== 'eventos') ponerRegistroLocal(c.coleccion, clonar(c.registro)); });
    }
    R.avisoGestor = res.avisoGestor || '';
    R.sincroPuente = !!res.sincroPuente;         // 0.15.0: con el puente A2.11, del gestor se encarga el puente
    if (!completa && !!D.remoto.reducido !== !!res.reducido) { D.remoto.servidor = ''; R.otraLectura = true; return false; }   // 0.15.0: ahora ve más o menos cosas: se lee todo
    R.soySincro = res.sincro !== false;          // 0.6.0: el puente da el turno de sincronizar a un solo aparato (puente antiguo: todos)
    if (!R.avisoGestor && Array.isArray(res.eventos)) {  // el gestor manda: la lista sustituye a la local
      var estados = {};
      (D.estados || []).forEach(function (s) { estados[s.id] = s; });
      D.eventos = res.eventos.map(function (e) {
        var ev = clonar(e);
        var p = pendientes['eventos|' + ev.id];
        var visto = p && p.registro ? p.registro.visto : (estados[ev.id] ? estados[ev.id].visto : null);
        if (visto) ev.visto = clonar(visto); else delete ev.visto;
        return ev;
      });
    }
    D.remoto.reducido = !!res.reducido;
    D.remoto.servidor = res.servidor || D.remoto.servidor;
    D.remoto.horarios = res.horarios || D.remoto.horarios || {};
    D.remoto.qr = res.qr || '';                  // 0.11.0: clave del QR del comedor (puente A2.9)
    if (Array.isArray(res.personas)) D.remoto.personas = res.personas.map(function (p) { return { id: p.id, nombre: p.nombre, papel: p.papel, activa: p.activa !== false }; });
    D.remoto.entorno = res.entorno || D.remoto.entorno || '';
    if (res.persona && sesion) {
      sesion.persona = { id: res.persona.id, nombre: res.persona.nombre, papel: res.persona.papel };
      D.remoto.personaId = sesion.persona.id;
      guardarSesion();
    }
    olvidarArchivados();
    aplicarMetaCompartida();
    completar(D);
    asegurarColPuente(D);
    guardarCopiaLocal();
    return n > 0 || antesEventos !== JSON.stringify(D.eventos);
  }

  function leer(desde) {
    if (!modoHoja() || !sesion) return Promise.resolve(false);
    if (desde && (!R.desdeForzado || desde < R.desdeForzado)) R.desdeForzado = desde;
    if (R.leyendo) { R.otraLectura = true; return R.leyendo; }
    var completa = !D.remoto || !D.remoto.servidor;
    var datos = {};
    // 0.6.0: se pide con 5 min de margen; un cambio guardado a la vez que la última lectura no se pierde (repetirlo no hace daño).
    if (!completa) datos.desde = R.desdeForzado && R.desdeForzado < D.remoto.servidor ? R.desdeForzado : new Date(new Date(D.remoto.servidor).getTime() - 300000).toISOString();
    R.desdeForzado = '';
    R.ultimaLectura = Date.now();
    R.leyendo = pedir('leer', datos).then(function (res) {
      if (!sesion) return false;
      var cambio = aplicarLectura(res || {}, completa);
      R.cargado = true;
      avisar('datos', { cambio: cambio, completa: completa });
      avisar('estado');
      return cambio;
    }).catch(function (e) {
      tratarError(e);
      return false;
    }).then(function (v) {
      R.leyendo = null;
      if (R.otraLectura) { R.otraLectura = false; leer(); }
      return v;
    });
    return R.leyendo;
  }

  var autoFallidos = {};
  /**
   * 0.6.10: lo que sale en un envío. Nunca dos cambios del mismo registro a la vez: el segundo necesita la fecha que la hoja
   * da al primero (si no, el puente lo toma por un cambio de otra persona). Se corta ahí, sin alterar el orden, y sigue en el envío siguiente.
   */
  function siguienteLote() {
    var vistos = {}, lote = [];
    for (var i = 0; i < cola.length && lote.length < LOTE; i++) {
      var k = cola[i].coleccion + '|' + cola[i].id;
      if (vistos[k]) break;
      vistos[k] = true; lote.push(cola[i]);
    }
    return lote;
  }
  /** 0.6.10: ¿es el mismo contenido? Sin mirar fecha ni autor, y sin distinguir vacío de ausente. */
  function mismoContenido(a, b) {
    function limpio(v) {
      if (v === undefined || v === null || v === '' || v === false) return null;
      if (Array.isArray(v)) return v.length ? v.map(limpio) : null;
      if (typeof v === 'object') {
        var o = {}, n = 0;
        Object.keys(v).sort().forEach(function (k) { var x = limpio(v[k]); if (x !== null) { o[k] = x; n++; } });
        return n ? o : null;
      }
      return v;
    }
    function base(x) { var o = {}; Object.keys(x || {}).forEach(function (k) { if (k !== 'mod' && k !== 'por') o[k] = x[k]; }); return JSON.stringify(limpio(o)); }
    return base(a) === base(b);
  }
  function siguienteMio(col, id) { return cola.filter(function (o) { return o.coleccion === col && o.id === id; })[0] || null; }
  function procesarResultados(lote, res) {
    var ponerseAlDia = false;
    var porId = {};
    (res || []).forEach(function (r) { if (r && r.idCambio) porId[r.idCambio] = r; });
    var cambio = false, releer = '';
    var nombre = sesion && sesion.persona ? sesion.persona.nombre : '';
    lote.forEach(function (c) {
      var r = porId[c.idCambio];
      if (!r) return;                                    // sin respuesta: se queda para el siguiente envío
      quitarDeCola(c.idCambio);
      var col = c.coleccion;
      if (r.estado === 'ok') {
        var l = D[col] || [], i = indicePorId(l, c.id);
        if (i >= 0 && (l[i].mod === c.mod || l[i].mod === c.modAnterior)) { /* 0.8.5: dos guardados en el mismo milisegundo */ l[i].mod = r.mod; if (nombre) l[i].por = nombre; }
        cola.forEach(function (o) { if (o.coleccion === col && o.id === c.id) o.modAnterior = r.mod; });
      } else if (r.estado === 'conflicto' && c.previo && r.actual && mismoContenido(c.previo, r.actual)) {
        // 0.6.10: lo que hay en la hoja es mi propio cambio anterior (su respuesta se perdió): se repite con la fecha buena
        delete c.previo; c.modAnterior = r.actual.mod;
        cola.unshift(c);
      } else if (r.estado === 'conflicto') {
        if (col !== 'eventos' && r.actual) ponerRegistroLocal(col, clonar(r.actual));
        if (!c.auto) avisar('aviso', { texto: 'Otra persona había cambiado «' + nombreRegistro(r.actual || c.registro) + '» antes que tú. Se ha dejado su versión; revisa y vuelve a hacer tu cambio si hace falta.' });
        cambio = true;
      } else if (r.estado === 'error') {
        var sig = siguienteMio(col, c.id); if (sig) sig.modAnterior = c.modAnterior;   // 0.6.10: el rechazado no llegó a la hoja
        if (c.auto) autoFallidos[col + '|' + c.id] = true;     // 0.6.4: no se vuelve a intentar en esta sesión (evita el bucle)
        avisar('aviso', { texto: r.error || 'No se ha podido guardar un cambio.', error: true, auto: !!c.auto });
        if (col !== 'eventos' && !hayPendiente(col, c.id)) {
          if (!c.modAnterior) quitarRegistroLocal(col, c.id);   // era nuevo: no existe en la hoja
          else {                                               // se vuelve a leer tal como está en la hoja
            var d = new Date(new Date(c.modAnterior).getTime() - 1).toISOString();
            if (!releer || d < releer) releer = d;
          }
        }
        cambio = true;
      }
      else if (r.estado === 'repetido') {                  // ya estaba aplicado (se perdió la respuesta); 0.6.10: falta saber su fecha en la hoja
        var s2 = siguienteMio(col, c.id);
        if (s2) s2.previo = clonar(c.registro); else ponerseAlDia = true;
      }
    });
    escribirColaLocal(cola);
    guardarCopiaLocal();
    if (cambio) avisar('datos', { cambio: true });
    if (releer) leer(releer);
    else if (ponerseAlDia) leer();
  }

  function enviar() {
    clearTimeout(R.tEnvio);
    if (!modoHoja() || !sesion || R.enviando || !cola.length) return Promise.resolve();
    var lote = siguienteLote();
    R.enviando = true;
    avisar('estado');
    return pedir('cambios', {
      lista: lote.map(function (c) {
        return { idCambio: c.idCambio, coleccion: c.coleccion, id: c.id, registro: c.registro, modAnterior: c.modAnterior };
      })
    }).then(function (res) {
      R.enviando = false;
      procesarResultados(lote, res);
      avisar('estado');
      if (cola.length) return enviar();
    }, function (e) {
      R.enviando = false;
      if (e && e.codigo === 'OCUPADO') { clearTimeout(R.tOcupado); R.tOcupado = setTimeout(enviar, 5000); }
      else tratarError(e);
      avisar('estado');
    });
  }
  function programarEnvio() {
    clearTimeout(R.tEnvio);
    R.tEnvio = setTimeout(enviar, 1500);
  }

  function alVolver() {
    if (!sesion || document.hidden) return;
    if (Date.now() - R.ultimaLectura < 5000) return;
    enviar();
    leer();
  }
  function alConectar() { if (sesion) { enviar(); leer(); } }
  var escuchando = false;
  function arrancarRelojes() {
    pararRelojes();
    R.relojes.push(setInterval(function () { if (sesion && !document.hidden) leer(); }, 120000));
    R.relojes.push(setInterval(function () { if (sesion && cola.length) enviar(); }, 60000));
    if (!escuchando) {
      escuchando = true;
      document.addEventListener('visibilitychange', alVolver);
      window.addEventListener('focus', alVolver);
      window.addEventListener('online', alConectar);
    }
  }
  function pararRelojes() {
    R.relojes.forEach(function (t) { clearInterval(t); });
    R.relojes = [];
    clearTimeout(R.tEnvio);
    clearTimeout(R.tOcupado);
  }

  var AlmacenRemoto = {
    iniciar: function (cb) {
      sesion = leerSesion();
      if (sesion && !sesion.token) sesion = null;
      var t = null;
      try { t = localStorage.getItem(claveDatos()); } catch (e) { /* sin almacenamiento */ }
      guardarAnteriorSiHace(t);
      // 0.14.0: la copia está en la base; si hay una en localStorage es de una versión anterior (o la base falló) y es la más reciente
      if (t) this.arrancar(t, cb); else leerDeBase().then(function (x) { AlmacenRemoto.arrancar(x, cb); });
    },
    arrancar: function (t, cb) {
      var d = null;
      if (t) { try { d = JSON.parse(t); } catch (e) { d = null; } }
      // Solo vale una copia que venga de la hoja (no la de los datos de ejemplo).
      if (d && d.remoto && sesion) {
        try { d = completar(migrar(d)); d.remoto = JSON.parse(t).remoto; } catch (e) { d = null; }
      } else {
        d = null;
      }
      var disp = null;
      try { var viejo = t ? JSON.parse(t) : null; disp = viejo && viejo.meta ? viejo.meta.dispositivo : null; } catch (e) { disp = null; }
      D = d ? asegurarColPuente(d) : datosVacios(disp);
      try { var pref = d && localStorage.getItem(clavePref()); if (pref) D.meta = Object.assign({}, D.meta, JSON.parse(pref)); } catch (e) { /* nada */ }
      quitarClave(clavePref());
      asegurarDispositivo(D);
      cola = verCola(leerColaLocal());
      cola.forEach(function (c) { if (c.coleccion !== 'eventos' && c.registro) ponerRegistroLocal(c.coleccion, clonar(c.registro)); });   // 0.14.0: lo último hecho sin enviar, encima de la copia
      R.cargado = !!(d && d.remoto && d.remoto.servidor);
      VER++;
      if (cb) cb();
      if (sesion) {
        arrancarRelojes();
        enviar();
        leer();
      }
    },
    guardar: function () { guardarCopiaLocal(); },
    /** Guarda la copia local y envía la cola al puente 1,5 s después del último cambio. */
    procesarCola: function () {
      guardarCopiaLocal();
      escribirColaLocal(cola);
      programarEnvio();
      avisar('estado');
    }
  };

  function almacen() {
    return modoHoja() ? AlmacenRemoto : AlmacenLocal;
  }

  // =====================================================================
  // INTERFAZ PÚBLICA: window.Datos
  // =====================================================================
  /** 0.6.0: índice id → posición por lista (se rehace solo si la lista cambia). Antes recorría la lista entera en cada búsqueda. */
  var IDX = typeof WeakMap !== 'undefined' ? new WeakMap() : null;
  function indicePorId(lista, id) {
    if (!IDX) { for (var j = 0; j < lista.length; j++) if (lista[j] && lista[j].id === id) return j; return -1; }
    var c = IDX.get(lista);
    if (c) {
      var p = c.map[id];
      if (p !== undefined && lista[p] && lista[p].id === id) return p;
      if (p === undefined && c.n === lista.length) return -1;
    }
    var map = Object.create(null);
    for (var i = lista.length - 1; i >= 0; i--) if (lista[i]) map[lista[i].id] = i;   // el primero gana, como antes
    IDX.set(lista, { map: map, n: lista.length });
    return map[id] !== undefined ? map[id] : -1;
  }

  function validarColeccion(coleccion) {
    if (COLECCIONES.indexOf(coleccion) < 0) {
      throw new Error('Colección desconocida: ' + coleccion);
    }
  }

  var Datos = {
    iniciar: function (alListo) {
      almacen().iniciar(alListo);
    },

    lista: function (coleccion) {
      validarColeccion(coleccion);
      return clonar((D[coleccion] || []).filter(function (x) { return !x.borrado; }));
    },

    listaTodo: function (coleccion) {
      validarColeccion(coleccion);
      return clonar(D[coleccion] || []);
    },

    /** 0.6.0: un registro aunque esté borrado (copia solo de ese registro, no de toda la colección). */
    unoTodo: function (coleccion, id) {
      validarColeccion(coleccion);
      if (!id) return null;
      var idx = indicePorId(D[coleccion] || [], id);
      return idx < 0 ? null : clonar(D[coleccion][idx]);
    },

    uno: function (coleccion, id) {
      validarColeccion(coleccion);
      if (!id) return null;
      var idx = indicePorId(D[coleccion] || [], id);
      if (idx < 0) return null;
      var r = D[coleccion][idx];
      return r && !r.borrado ? clonar(r) : null;
    },

    /** opciones.auto: guardado que hace la app sola (foto fija, «visto»): si el puente lo rechaza no se repite en esta sesión ni saca ventana. */
    autoFallido: function (coleccion, id) { return !!autoFallidos[coleccion + '|' + id]; },

    poner: function (coleccion, registro, opciones) {
      validarColeccion(coleccion);
      if (!registro || typeof registro !== 'object') throw new Error('Registro inválido');
      var reg = clonar(registro);
      var lista = D[coleccion];
      var idx = reg.id ? indicePorId(lista, reg.id) : -1;
      var existente = idx >= 0 ? lista[idx] : null;
      var modAnterior = existente ? (existente.mod || null) : null;
      if (!reg.id) reg.id = nuevoId(PREFIJOS_ID[coleccion] || coleccion.charAt(0));
      reg.borrado = false;
      tocar(reg);
      if (idx >= 0) lista[idx] = reg;
      else lista.push(reg);

      var cambio = {
        idCambio: nuevoId('chg'),
        coleccion: coleccion,
        id: reg.id,
        registro: clonar(reg),
        modAnterior: modAnterior,
        mod: reg.mod,
        por: reg.por
      };
      if (opciones && opciones.auto) cambio.auto = true;
      encolar(cambio);
      almacen().procesarCola(D);
      return clonar(reg);
    },

    /** extra (opcional): campos que se guardan junto con el borrado, en el mismo cambio (p. ej. el motivo). */
    borrar: function (coleccion, id, extra) {
      validarColeccion(coleccion);
      var lista = D[coleccion];
      var idx = indicePorId(lista, id);
      if (idx < 0) return null;
      var existente = lista[idx];
      var modAnterior = existente.mod || null;
      if (extra && typeof extra === 'object') Object.keys(extra).forEach(function (k) { existente[k] = clonar(extra[k]); });
      existente.borrado = true;
      tocar(existente);

      var cambio = {
        idCambio: nuevoId('chg'),
        coleccion: coleccion,
        id: existente.id,
        registro: clonar(existente),
        modAnterior: modAnterior,
        mod: existente.mod,
        por: existente.por
      };
      encolar(cambio);
      almacen().procesarCola(D);
      return clonar(existente);
    },

    ajuste: function (clave) {
      var lista = (D && D.ajustes) || [];
      for (var i = 0; i < lista.length; i++) {
        if (lista[i].id === clave && !lista[i].borrado) return clonar(lista[i].valor);
      }
      return AJUSTES_DEFECTO.hasOwnProperty(clave) ? clonar(AJUSTES_DEFECTO[clave]) : undefined;
    },

    ponerAjuste: function (clave, valor) {
      return Datos.poner('ajustes', { id: clave, valor: valor });
    },

    meta: function () {
      var m = clonar(D.meta || {});
      m.modalidades = clonar(D.modalidades || []);
      m.propios = clonar(D.propios || []);
      return m;
    },

    guardarMeta: function (cambios) {
      if (!cambios || typeof cambios !== 'object') return Datos.meta();
      var c = clonar(cambios);
      if (modoHoja() && sesion) {
        // Lo de toda la casa se guarda como ajuste «meta.<clave>»; lo del dispositivo se queda solo aquí.
        META_COMPARTIDA.forEach(function (k) {
          if (c[k] === undefined) return;
          Datos.poner('ajustes', { id: 'meta.' + k, valor: c[k] });
        });
      }
      if (Array.isArray(c.modalidades)) {
        D.modalidades = c.modalidades;
        delete c.modalidades;
      }
      if (Array.isArray(c.propios)) {
        D.propios = c.propios;
        delete c.propios;
      }
      Object.keys(c).forEach(function (k) {
        D.meta[k] = c[k];
      });
      almacen().guardar(D);
      return Datos.meta();
    },

    exportar: function () {
      return {
        formato: 'mm-menus-copia',
        version: VERSION_DATOS,
        creado: ahora(),
        app: (window.CONFIG && window.CONFIG.VERSION) || '0.3.0',
        dispositivo: clonar(asegurarDispositivo()),
        datos: clonar(D)
      };
    },

    importar: function (objeto) {
      var paquete = objeto && objeto.formato === 'mm-menus-copia' ? objeto : null;
      var migrado = migrar(objeto);
      var yo = clonar(asegurarDispositivo());
      var dispOrigen = (paquete && paquete.dispositivo) || (migrado.meta && migrado.meta.dispositivo) || {};
      D = migrado;
      D.meta.dispositivo = yo;
      if (dispOrigen.id && dispOrigen.id !== yo.id) {
        D.meta.dispositivosConocidos = D.meta.dispositivosConocidos || {};
        D.meta.dispositivosConocidos[dispOrigen.id] = dispOrigen.nombre || dispOrigen.id;
      }
      cola = [];
      escribirColaLocal(cola);
      almacen().guardar(D);
      return clonar(D);
    },

    // ----- Utilidades adicionales para copias, respaldo, demo e inspección -----
    nuevoId: nuevoId,

    previsualizarCopia: function (objeto) {
      return migrar(objeto);
    },

    restablecer: function () {
      var yo = D ? clonar(asegurarDispositivo()) : null;
      D = migrar(window.DATOS_DEMO());
      if (yo) D.meta.dispositivo = yo;
      else asegurarDispositivo(D);
      cola = [];
      escribirColaLocal(cola);
      almacen().guardar(D);
    },

    guardarRespaldo: function () {
      try {
        localStorage.setItem(claveRespaldo(), JSON.stringify(Datos.exportar()));
        return true;
      } catch (e) {
        return false;
      }
    },

    hayRespaldo: function () {
      try { return !!localStorage.getItem(claveRespaldo()); } catch (e) { return false; }
    },

    infoRespaldo: function () {
      try {
        var t = localStorage.getItem(claveRespaldo());
        return t ? JSON.parse(t) : null;
      } catch (e) {
        return null;
      }
    },

    recuperarRespaldo: function () {
      var p = Datos.infoRespaldo();
      if (!p) return false;
      var yo = clonar(asegurarDispositivo());
      D = migrar(p);
      D.meta.dispositivo = yo;
      try { localStorage.removeItem(claveRespaldo()); } catch (e) { /* nada */ }
      cola = [];
      escribirColaLocal(cola);
      almacen().guardar(D);
      return true;
    },

    cola: function () {
      return clonar(cola);
    },

    ultimoCambioCola: function () {
      return historialColaSesion.length ? clonar(historialColaSesion[historialColaSesion.length - 1]) : null;
    },

    historialCola: function () {
      return clonar(historialColaSesion);
    },

    version: function () { return VER; },
    /** 0.6.0: este aparato tiene el turno de sincronizar con el gestor (solo uno a la vez). */
    soySincro: function () { return !modoHoja() || R.soySincro; },
    sincroPuente: function () { return modoHoja() && !!R.sincroPuente; },
    /** 0.15.0: administración confirma un cambio masivo del gestor; lo hace el puente. */
    aceptarGestor: function () { return pedir('sincronizar', {}).then(function (r) { return leer().then(function () { return r; }); }); },
    guardarAhora: function () { if (tGuardar) guardarCopiaLocalYa(); },
    /** 0.14.0: texto de la copia guardada en este aparato (para comprobar). */
    copiaGuardada: function () { var t = null; try { t = localStorage.getItem(claveDatos()); } catch (e) { /* nada */ } return t ? Promise.resolve(t) : leerDeBase(); },

    // ----- Modo hoja (A2) -----
    modoHoja: modoHoja,
    haySesion: function () { return !modoHoja() || !!sesion; },
    persona: function () { return sesion && sesion.persona ? clonar(sesion.persona) : null; },
    horarios: function () { return clonar((D && D.remoto && D.remoto.horarios) || {}); },
    /** Personas activas del equipo (id, nombre, papel), tal como llegan en la última lectura. Sin claves. */
    personasEquipo: function () { return clonar((D && D.remoto && D.remoto.personas) || []); },
    suscribir: function (fn) { if (typeof fn === 'function') oyentes.push(fn); },
    estadoConexion: function () {
      return {
        sinConexion: R.sinConexion, enviando: R.enviando, pendientes: cola.length,
        avisoGestor: R.avisoGestor, cargado: R.cargado, leyendo: !!R.leyendo,
        entorno: (D && D.remoto && D.remoto.entorno) || ''
      };
    },
    /** Entrar con nombre y clave. La clave solo viaja en esta petición: no se guarda en ningún sitio. */
    entrar: function (nombre, clave) {
      if (!modoHoja()) return Promise.resolve(null);
      return pedir('entrar', { nombre: nombre, clave: clave, aparato: ((D && D.meta && D.meta.dispositivo) || {}).id || '' }).then(function (r) {
        sesion = { token: r.token, persona: { id: r.persona.id, nombre: r.persona.nombre, papel: r.persona.papel } };
        guardarSesion();
        var disp = D && D.meta ? D.meta.dispositivo : null;
        if (!D || !D.remoto || D.remoto.personaId !== sesion.persona.id || !cola.length) {
          D = datosVacios(disp);                         // tras entrar: primera lectura completa
        } else {
          D.remoto.servidor = '';
        }
        D.remoto.personaId = sesion.persona.id;
        asegurarDispositivo(D);
        R.cargado = false;
        guardarCopiaLocal(); guardarCopiaLocalYa();
        arrancarRelojes();
        return leer().then(function () { enviar(); return clonar(sesion.persona); });
      }, function (e) {
        if (e && e.red) throw new Error('No se ha podido conectar con la hoja. Revisa la conexión e inténtalo de nuevo.');
        throw e;
      });
    },
    /** Salir: si quedan cambios sin enviar no sale (salvo forzar = confirmación explícita de perderlos). */
    salir: function (forzar) {
      if (!modoHoja()) return Promise.resolve();
      if (cola.length && !forzar) {
        var e = new Error('Hay cambios sin guardar.');
        e.pendientes = cola.length;
        return Promise.reject(e);
      }
      var fin = function () {
        pararRelojes();
        var disp = D && D.meta ? D.meta.dispositivo : null;
        sesion = null;
        cola = [];
        quitarClave(claveSesion());               // solo las claves de esta app
        quitarClave(claveDatos());
        quitarClave(claveCola());
        quitarClave(clavePref());
        vaciarBase();
        D = datosVacios(disp);
        memoria = null; VER++; clearTimeout(tGuardar); tGuardar = null;
        R.cargado = false;
        R.avisoGestor = '';
        avisar('estado');
      };
      return pedir('salir', {}).then(fin, fin);
    },
    /** Botón ↻: envía lo pendiente y vuelve a leer. */
    recargar: function () {
      if (!modoHoja() || !sesion) return Promise.resolve(false);
      return enviar().then(function () { return leer(); });
    },
    enviarAhora: function () { return enviar(); },
    /** 0.10.0: el puente lee los ingredientes de una página ({ url }) o el texto de una foto ({ foto }). No guarda nada. */
    leerReceta: function (datos) { return pedir('receta', datos).catch(function (e) { if (e && e.codigo === 'SESION') tratarError(e); throw e; }); },
    /** 0.11.0: valoraciones del comedor. No se guardan en el aparato. */
    claveQr: function () { return (D && D.remoto && D.remoto.qr) || ''; },
    opiniones: function () { return pedir('opiniones', {}).catch(function (e) { if (e && e.codigo === 'SESION') tratarError(e); throw e; }); },
    opinionBorrar: function (id) { return pedir('opinionBorrar', { id: id }).catch(function (e) { if (e && e.codigo === 'SESION') tratarError(e); throw e; }); },
    /** Datos que este móvil tenía antes de la hoja (o null): { paquete, resumen: { ingredientes, platos, menus, creado } }. */
    datosAnteriores: function () {
      try {
        var t = localStorage.getItem(claveAnterior()); if (!t) return null;
        var p = JSON.parse(t), d = p.datos || {};
        var c = function (k) { return (d[k] || []).filter(function (x) { return !x.borrado; }).length; };
        return { paquete: p, resumen: { ingredientes: c('ingredientes'), platos: c('platos'), menus: c('menus'), creado: p.creado } };
      } catch (e) { return null; }
    },
    marcarAnterioresSubidos: function () {
      try {
        var t = localStorage.getItem(claveAnterior()); if (!t) return;
        var p = JSON.parse(t); p.subido = ahora(); localStorage.setItem(claveAnterior(), JSON.stringify(p));
      } catch (e) { /* nada */ }
    },
    personas: function () { return pedir('personas', {}).catch(function (e) { if (e.codigo === 'SESION') sesionCaducada(e.message); throw e; }); },
    guardarPersona: function (p) {
      return pedir('personaGuardar', p).catch(function (e) { if (e.codigo === 'SESION') sesionCaducada(e.message); throw e; });
    }
  };

  window.Datos = Datos;
})();
