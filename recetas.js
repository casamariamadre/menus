/*
 * 0.10.0 · AÑADIR RECETA. Se carga solo al abrir esa pantalla.
 * De un texto, un Excel, un enlace o una foto saca los ingredientes, calcula la cantidad por adulto
 * y los busca entre los ingredientes de la casa. 0.12.0: pasos y condimentos, escritos a mano o en el Excel.
 */
(function () {
  'use strict';
  var X, R = null;                       // X: funciones de la app · R: lo que se está preparando
  function norm(t) { return String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim(); }
  function $(s) { return document.querySelector(s); }

  // ---------- Cantidades ----------
  var FR = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '⅕': '1/5' };
  var PAL = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, doce: 12, quince: 15, veinte: 20, medio: 0.5, media: 0.5 };
  function aNum(t) {
    t = String(t).trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t)) t = t.replace(/\./g, '');
    return parseFloat(t.replace(',', '.'));
  }
  /** Número al principio del texto: 2 · 1,5 · 1/2 · 1 1/2 · 200-250 (la media) · dos · medio. Devuelve { v, resto } o null. */
  function leerNum(s) {
    var m;
    s = s.replace(/^(unos|unas|aprox(\.|imadamente)?|alrededor de|sobre|mas o menos)\s+(?=\d)/i, '');
    if ((m = /^(\d+)\s+(\d+)\s*\/\s*(\d+)/.exec(s))) return { v: +m[1] + m[2] / m[3], resto: s.slice(m[0].length) };
    if ((m = /^(\d+)\s*\/\s*(\d+)/.exec(s)) && +m[2]) return { v: m[1] / m[2], resto: s.slice(m[0].length) };
    if ((m = /^(\d+(?:[.,]\d+)?)\s*(?:-|–|a|o|ó)\s*(\d+(?:[.,]\d+)?)(?![\d\/])/i.exec(s))) return { v: (aNum(m[1]) + aNum(m[2])) / 2, resto: s.slice(m[0].length), media: true };
    if ((m = /^(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/.exec(s))) return { v: aNum(m[1]), resto: s.slice(m[0].length) };
    if ((m = /^(un par|una docena|media docena)\s+(de\s+)?/i.exec(s))) return { v: /par/i.test(m[1]) ? 2 : /media/i.test(m[1]) ? 6 : 12, resto: ' ' + s.slice(m[0].length) };
    if ((m = /^(un cuarto|tres cuartos)\s+(de\s+)?(?=(kilo|kg|litro|l)\b)/i.exec(s))) return { v: /tres/i.test(m[1]) ? 0.75 : 0.25, resto: ' ' + s.slice(m[0].length) };
    if ((m = /^([a-záéíóú]+)(?=\s)/i.exec(s)) && PAL[norm(m[1])]) return { v: PAL[norm(m[1])], resto: s.slice(m[0].length) };
    return null;
  }
  // [expresión, tipo, factor]. Tipos: g, ml, ud, env (lata, bote: hay que saber cuánto pesa), nada (pizca, chorrito)
  var UNI = [
    [/^(kilogramos?|kilos?|kgs?)\b\.?/i, 'g', 1000], [/^(miligramos?|mg)\b\.?/i, 'g', 0.001], [/^(gramos?|grs?|g)\b\.?/i, 'g', 1],
    [/^(mililitros?|ml|cc)\b\.?/i, 'ml', 1], [/^(centilitros?|cl)\b\.?/i, 'ml', 10], [/^(decilitros?|dl)\b\.?/i, 'ml', 100], [/^(litros?|lts?|l)\b\.?/i, 'ml', 1000],
    [/^(cucharaditas?|cucharillas?|cdtas?|cditas?)\b\.?(\s+(de postre|de cafe|de café|rasas?|colmadas?))?/i, 'ml', 5], [/^(cucharadas?|cdas?|cucharas?)\b\.?(\s+(soperas?|rasas?|colmadas?|grandes?))?/i, 'ml', 10],
    [/^(tazas?|tazon(es)?)\b/i, 'ml', 250], [/^(vasos?)\b/i, 'ml', 200], [/^(copas?|copitas?|vasitos?)\b/i, 'ml', 100],
    [/^(pizcas?|puntas?|chorros?|chorritos?|chorreones|chorreon|toques?|ramilletes?|ramitas?|ramas?|hojas?|hojitas?)\b/i, 'nada', 0],
    [/^(puñados?|punados?)\b/i, 'g', 30], [/^(rebanadas?)\b/i, 'g', 30], [/^(lonchas?|lonchitas?)\b/i, 'g', 20], [/^(rodajas?|filetes?|escalopes?|lomos?)\b(?=\s+(de|del)\b)/i, 'g', 130],
    [/^(dientes?)\b/i, 'g', 5], [/^(pastillas?|cubitos?)\b(?=\s+(de|del)\b)/i, 'g', 10], [/^(cabezas?)\b(?=\s+(de|del)\s+ajo)/i, 'g', 50],
    [/^(latas?|botes?|tarros?|paquetes?|bolsas?|sobres?|bricks?|briks?|cajas?|botellas?|bandejas?|envases?|manojos?|mazos?|cartones|cartón|carton)\b/i, 'env', 1],
    [/^(docenas?)\b/i, 'ud', 12], [/^(unidades?|uds?|u|piezas?)\b\.?/i, 'ud', 1]
  ];
  var SUP = /^(cuch|cdta|cdita|cda|taz|vas|cop|puñ|pun|reb|lon|rod|fil|esc|lom|die|past|cub|cab)/i;   // medidas de casa: se traducen con un peso supuesto
  function leerUnidad(s) {
    s = s.replace(/^\s+/, '');
    for (var i = 0; i < UNI.length; i++) {
      var m = UNI[i][0].exec(s);
      if (m) return { t: UNI[i][1], f: UNI[i][2], txt: m[0], resto: s.slice(m[0].length), sup: SUP.test(m[0]) };
    }
    return { t: 'ud', f: 1, txt: '', resto: s };
  }
  // Lo que pesa una pieza, en gramos. Es orientativo: en la pantalla se puede cambiar y se recuerda.
  var PIEZAS = [[/^cebolleta/, 60], [/^ceboll/, 150], [/^zanahoria/, 80], [/^patata/, 170], [/^tomate cherry/, 15], [/^tomate/, 130], [/^pimiento (italiano|verde)/, 100], [/^pimiento del piquillo/, 20], [/^pimiento/, 200], [/^calabacin/, 300],
    [/^berenjena/, 300], [/^puerro/, 150], [/^ajos?$/, 50], [/^huevo/, 60], [/^limon/, 120], [/^naranja/, 200], [/^mandarina/, 90], [/^manzana/, 180], [/^platano|^banana/, 150], [/^pera/, 170], [/^melocoton/, 180], [/^lechuga/, 400], [/^repollo|^coliflor|^col\b/, 1000],
    [/^brocoli/, 500], [/^pepino/, 200], [/^muslo/, 200], [/^contramuslo/, 150], [/^pechuga/, 200], [/^jamoncito/, 120], [/^pollo/, 1500], [/^chuleta/, 130], [/^filete/, 130], [/^salchicha/, 50], [/^chorizo/, 80], [/^morcilla/, 150], [/^champinon/, 20], [/^gamba/, 10], [/^langostino/, 20], [/^barra de pan|^pan /, 250], [/^alcachofa/, 120], [/^nabo/, 150], [/^apio/, 60], [/^aguacate/, 200], [/^calabaza/, 1000], [/^yogur/, 125]];
  function pesoPieza(n) { n = norm(n); for (var i = 0; i < PIEZAS.length; i++) if (PIEZAS[i][0].test(n)) return PIEZAS[i][1]; return null; }

  /** Una línea: { orig, nombre, v, t, env, sup, media }. v = cantidad total de la receta (null = sin cantidad). */
  function leerLinea(orig) {
    var s = orig.replace(/[½¼¾⅓⅔⅛⅕]/g, function (c) { return ' ' + FR[c]; }).replace(/\u00a0/g, ' ').replace(/^[\s\-–•·*▢□☐✓✔►▪◦●]+/, '').replace(/^\d+[.)]\s+(?=\d|[a-z]+\s)/i, function (m) { return /^\d+[.)]\s+$/.test(m) ? '' : m; }).replace(/\s+/g, ' ').trim();
    var L = { orig: orig.replace(/^[\s\-–•·*▢□☐✓✔►▪◦●]+/, '').trim(), nombre: '', v: null, t: null, env: false, sup: false, media: false, duda: '' };
    var n = leerNum(s), u = null;
    if (!n) {                                      // «arroz 320 g», «Pollo: 600 g»
      var m = /^(.*?[a-záéíóúñ)])\s*[:\-–]?\s*(\d+(?:[.,]\d+)?(?:\s*\/\s*\d+)?)\s*([a-zñ.]*)\s*(\(.*\))?$/i.exec(s);
      if (m && !/\b(n|nº|tipo)$/i.test(m[1])) { var u0 = m[3] ? leerUnidad(m[3]) : null; if (!m[3] || u0.txt) { n = leerNum(m[2]); u = u0 || { t: 'ud', f: 1, txt: '', resto: '' }; s = m[1]; n.resto = ''; } }
      else if (/^(kilo|litro)\s+(y medio\s+)?de\b/i.test(s)) n = { v: 1, resto: ' ' + s };
    }
    if (!n) { L.nombre = limpiaNombre(s); return L; }
    if (!u) { u = leerUnidad(n.resto); s = u.resto; }
    var ym = /^\s+y\s+(medio|media|cuarto)\b/i.exec(s); if (ym) { n.v += /cuarto/i.test(ym[1]) ? 0.25 : 0.5; s = s.slice(ym[0].length); }
    if (u.t === 'nada') { L.nombre = limpiaNombre(s); return L; }
    L.v = n.v * u.f; L.t = u.t === 'env' ? 'ud' : u.t; L.env = u.t === 'env'; L.sup = !!u.sup; L.media = !!n.media;
    // Peso escrito dentro: «2 latas de 400 g de garbanzos», «4 filetes (600 g)», «4 muslos (200 g cada uno)»
    var ses = null;
    if (L.t === 'ud' || u.sup && L.t === 'g') {
      ses = /\(?\s*(?:de\s+|unos\s+|aprox\.?\s+)*(\d+(?:[.,]\d+)?)\s*(kg|kilos?|g|grs?|gramos|ml|cl|l|litros?)\b\.?\s*(?:aprox\.?\s*)?(cada un[oa]|c\/u|por unidad|la unidad)?[^),]*?\)?(?=$|\s|,)/i.exec(s);
      if (ses) {
        var iu = leerUnidad(ses[2]), peso = aNum(ses[1]) * iu.f, porUno = !!ses[3] || L.env;
        L.v = porUno ? n.v * peso : peso; L.t = iu.t; L.env = false; L.sup = false;
        if (!porUno && n.v > 1) L.duda = 'He entendido ' + ses[1] + ' ' + ses[2] + ' en total';
        s = s.replace(ses[0], /\(/.test(ses[0]) ? ' ' : ses[0].replace(/\(?\s*(?:de\s+|unos\s+|aprox\.?\s+)*\d+(?:[.,]\d+)?\s*(kg|kilos?|g|grs?|gramos|ml|cl|l|litros?)\b\.?\s*(?:aprox\.?\s*)?(cada un[oa]|c\/u|por unidad|la unidad)?/i, ' '));
      }
    }
    L.nombre = limpiaNombre(s);
    return L;
  }
  function limpiaNombre(s) {
    return s.replace(/\([^)]*\)/g, ' ').replace(/\s*[,;:].*$/, '').replace(/^\s*(de|del|d')\s+/i, '').replace(/\b(al gusto|a gusto|c\/s|cs|opcional(es)?|cantidad suficiente|para (freir|freír|decorar|espolvorear|servir|acompañar|untar|rebozar|el sofrito|la salsa).*)$/i, '').replace(/[.\s]+$/, '').replace(/\s+/g, ' ').trim();
  }

  // ---------- Texto completo ----------
  var FIN = /^(elaboracion|preparacion|pasos|instrucciones|modo de|como (se )?(hace|hacer|prepara|cocina)|procedimiento|informacion nutricional|valor(es)? nutricional|consejos|notas|trucos|utensilios|comentarios)\b/;
  function leerTexto(txt) {
    var r = { nombre: '', adultos: null, lineas: [], saltadas: [] };
    var ls = String(txt || '').replace(/\r/g, '').split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
    var m = /(?:para|raciones|comensales|personas|porciones|adultos|rinde)\s*:?\s*(?:unas?\s+|unos\s+)?(\d{1,3})\b(?!\s*(min|g\b|gr|kg|ml|h\b|hora|º|°))/i.exec(txt) || /(\d{1,3})\s*(?:-\s*\d+\s*)?(?:raciones|personas|comensales|porciones|adultos)\b/i.exec(txt);
    if (m && +m[1] > 0) r.adultos = +m[1];
    var ti = ls.length && /^([^:\d]{3,70}?)\s*(?:\(?\s*(?:para|de)?\s*\d{1,3}\s*(?:personas|raciones|comensales|adultos)?\)?)?\s*:\s*(?=\S)/i.exec(ls[0]);   // «Arroz con pollo para 40: 3 kg de arroz, …»
    if (ti && /\d/.test(ti[0]) && !/^ingredientes\b/i.test(ls[0])) { r.nombre = ti[1].replace(/\s+para$/i, '').trim(); ls[0] = ls[0].slice(ti[0].length); ls.unshift('Ingredientes'); }
    var ini = -1;
    ls.some(function (l, k) { if (/^ingredientes\b/.test(norm(l))) { ini = k; return true; } return false; });
    if (!r.nombre && (ini > 0 || ls.length > 1 && ini < 0)) { var t0 = ls[0]; if (t0.length < 80 && !/\d/.test(t0) && !FIN.test(norm(t0)) && (ini > 0 || !/^(sal|aceite|pimienta)\b/.test(norm(t0)))) r.nombre = t0.replace(/^(receta (de|del)|receta:)\s*/i, '').replace(/[:.]$/, ''); }
    var cuerpo = ini >= 0 ? ls.slice(ini) : ls.slice(r.nombre ? 1 : 0);
    if (ini >= 0) { var resto = cuerpo[0].replace(/^ingredientes\b[^:]*:?\s*/i, ''); cuerpo = (resto && !/^\(?\s*(para|\d+\s*(personas|raciones|comensales|porciones))/i.test(resto) ? [resto] : []).concat(cuerpo.slice(1)); }
    var corte = -1; cuerpo.some(function (l, k) { if (FIN.test(norm(l))) { corte = k; return true; } return false; });
    if (corte >= 0) cuerpo = cuerpo.slice(0, corte);
    var piezas = [];
    cuerpo.forEach(function (l) {
      var cants = (l.match(/(^|[\s(,])(\d+([.,/]\d+)?|½|¼|¾|un|una|medio|media|dos|tres)\s/gi) || []).length;
      if (cants > 1 && /[,;]\s/.test(l) && (cuerpo.length <= 2 || l.length > 60)) l.split(/[,;]\s+(?![^(]*\))|\s+y\s+(?=\d|un |una |medio |media )/i).forEach(function (x) { piezas.push(x); });
      else if (!/\d/.test(l) && !leerNum(l) && (/,/.test(l) || /\sy\s/.test(l)) && l.length < 120) l.split(/,\s*|\s+y\s+/).forEach(function (x) { piezas.push(x); });
      else piezas.push(l);
    });
    piezas.forEach(function (l) {
      l = l.trim(); if (!l) return;
      if (/:$/.test(l) && !/\d/.test(l)) return;                                                        // «Para la salsa:»
      if (/^(para|raciones|personas|comensales|porciones|tiempo|dificultad|calorias|categoria|coste)\b[^a-z]*(\d|:)/.test(norm(l)) || /^\(?\s*\d+\s*(personas|raciones|comensales|porciones|min|minutos|h|horas)\b\)?\.?$/.test(norm(l)) || /^para (la|el|los|las)\b/.test(norm(l)) && !/\d/.test(l)) return;
      if (/^https?:\/\//i.test(l)) return;
      if (!leerNum(l.replace(/^[\s\-–•·*▢□☐]+/, '')) && l.split(' ').length > 9) { r.saltadas.push(l); return; }
      var x = leerLinea(l); if (x.nombre) r.lineas.push(x); else r.saltadas.push(l);
    });
    return r;
  }

  // ---------- Búsqueda entre nuestros ingredientes ----------
  var VACIAS = /^(de|del|la|el|los|las|al|con|en|sin|a|para|por|y|e|o|u|un|una|unos|unas|tipo|muy|bien|mas|su|sus|cm|g|gr|kg|ml|l|ud|uds|aprox|calidad|buen|buena|gusto|cada|nuestro)$/;
  var DESC = /^(fresc|grand|median|pequen|madur|pelad|trocead|cortad|limpi|lavad|laminad|entr|enter|tiern|natural|virgen|extr|congelad|troz|dad|tir|rodaj|juliand|julian|fin|finament|picadit|trocit|cub|casero|caser|normal|bot|filet|taquit|fileted|granel|ecologic|escurrid|suav|redond|bolsill|temperatur|ambient|hermos|gord|guis|recien|molid)$/;
  function raiz(w) {
    if (w === 'pimienta' || w === 'cola') return w + '_';
    w = w.replace(/z$/, 'c').replace(/s$/, '').replace(/ces$/, 'c');
    return w.length > 3 ? w.replace(/[aeo]$/, '') : w;
  }
  var SIN = { papa: 'patata', papas: 'patata', jitomate: 'tomate', aove: 'aceite oliva', choclo: 'maiz', frijoles: 'alubias', frijol: 'alubias', calabacitas: 'calabacin', puerco: 'cerdo', chicharos: 'guisantes', camarones: 'gambas', crema: 'crema', banana: 'platano' };
  function palabras(t, deReceta) {
    t = norm(t); if (deReceta) t = t.split(' ').map(function (w) { return SIN[w] || w; }).join(' ');
    var l = t.split(/[^a-z0-9ñ]+/).filter(function (w) { return w.length > 1 && !VACIAS.test(w) && !/^\d/.test(w); });
    var carne = l.some(function (w) { return /^(carne|ternera|cerdo|pollo|vacuno|pavo)$/.test(w); });
    return l.map(raiz).map(function (w) { return { w: w, d: DESC.test(w) || (/^picad/.test(w) && !carne) }; });
  }
  var INDICE = null, indVer = '';
  function indice() {
    var lista = X.Datos.lista('ingredientes').filter(function (i) { return !X.noAlimento(i); }), us = X.usados();
    var ver = lista.length + '|' + Object.keys(us).length + '|' + lista.reduce(function (m, i) { return i.mod > m ? i.mod : m; }, '');
    if (INDICE && ver === indVer) return INDICE;
    indVer = ver;
    INDICE = lista.map(function (i) {
      var p = palabras(i.nombre), ini = {};
      if (p[0]) ini[p[0].w] = 1;
      (i.nombre.match(/\(([^)]*)\)/g) || []).forEach(function (t) { var q = palabras(t)[0]; if (q) ini[q.w] = 1; });   // «Pasta (macarrón)»
      return { i: i, p: p, ini: ini, us: !!us[i.id], fam: i.familia ? palabras(i.familia).map(function (x) { return x.w; }).join(' ') : '' };
    });
    return INDICE;
  }
  function clave(nombre) { return palabras(nombre, true).filter(function (x) { return !x.d; }).map(function (x) { return x.w; }).sort().join(' ').slice(0, 80); }
  function pares() { var v = X.Datos.ajuste('meta.recetas.pares'); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; }
  /** { mejor, seguro, lista } de nuestros ingredientes para un nombre de receta. */
  function buscar(nombre, soloSi) {
    var par = pares()[clave(nombre)];
    if (par && par.i) { var yo = X.Datos.uno('ingredientes', par.i); if (yo) return soloSi ? true : { mejor: yo, seguro: true, lista: [yo], pieza: par.p || null, recordado: true }; }
    var todas = palabras(nombre, true), q = todas.filter(function (x) { return !x.d; }); if (!q.length) q = todas;
    if (!q.length) return soloSi ? false : { mejor: null, seguro: false, lista: [] };
    var cab = q[0].w, qs = q.map(function (x) { return x.w; }), todasW = todas.map(function (x) { return x.w; });
    var r = [];
    indice().forEach(function (c) {
      var tiene = c.p.map(function (x) { return x.w; }), com = qs.filter(function (w) { return tiene.indexOf(w) >= 0; });
      if (!com.length) return;
      var ca = c.ini[cab] ? 1 : tiene.indexOf(cab) >= 0 ? 0.3 : c.p[0] && qs.indexOf(c.p[0].w) >= 0 ? 0.4 : 0;
      var sobra = c.p.filter(function (x) { return !x.d && todasW.indexOf(x.w) < 0; }).length;
      var cub = com.length / qs.length;
      r.push({ i: c.i, cub: cub, ca: ca, sobra: sobra, us: c.us, n: cub + ca - sobra * 0.15 + (c.us ? 0.45 : 0) + (c.fam && c.fam === qs.join(' ') ? 0.2 : 0) - (c.i.marca ? 0.05 : 0) + (norm(c.i.nombre) === norm(nombre) ? 0.3 : 0) });
    });
    r.sort(function (a, b) { return b.n - a.n || a.i.nombre.length - b.i.nombre.length; });
    var a = r[0], b = r[1];
    if (soloSi) return !!(a && a.cub === 1 && a.ca === 1);
    if (!a || a.n < 1) return { mejor: null, seguro: false, lista: r.slice(0, 6).map(function (x) { return x.i; }) };
    return { mejor: a.i, seguro: a.cub === 1 && a.ca === 1 && (a.us || a.sobra === 0) && (!b || a.n - b.n >= 0.1), lista: r.slice(0, 6).map(function (x) { return x.i; }) };
  }

  // ---------- Complementos: fuera, salvo que condicionen ----------
  var COMPL = /^(sal|pimienta|agua|laurel|perejil|pimenton|oregano|comino|tomillo|romero|nuez moscada|azafran|canela|colorante|especias?|hierbas?|hierbabuena|menta|clavos?|guindilla|cayena|cilantro|albahaca|curcuma|jengibre|eneldo|estragon|salvia|aceite|aove|hielo|edulcorante)s?\b/;
  var FREIR = /fre[ií]r|abundante|fritura/i;
  /** '' = se incluye; si no, por qué se queda fuera. */
  function fuera(l, adultos) {
    var n = norm(l.nombre);
    if (!COMPL.test(n)) return '';
    if (/girasol/.test(n)) { l.motivo = 'Se incluye, por si alguien tiene alergia al girasol'; return ''; }
    if (/^(aceite|aove)/.test(n)) {
      if (FREIR.test(l.orig) && l.v == null) { l.motivo = 'Para freír: he puesto 25 ml por persona; cámbialo si no es así'; l.supuesto = 25; return ''; }
      if (l.v != null && adultos && l.v / adultos >= 25) { l.motivo = 'Se incluye por la cantidad'; return ''; }
    }
    if (/^(sal) de\b/.test(n) || /^agua de (coco|azahar)/.test(n)) return '';
    var b = buscar(l.nombre); if (b.seguro && b.mejor && (b.mejor.alergenos || []).length) { l.motivo = 'Se incluye porque lleva alérgenos'; return ''; }
    return 'complemento';
  }

  // ---------- Receta en preparación ----------
  function nueva(d) {
    var r = { nombre: d.nombre || '', tipo: d.tipo || 'segundo', familia: d.familia || '', adultos: d.adultos || null, origen: d.origen || '', pasos: X.limpiaPasos(d.pasos), condimentos: d.condimentos || null, lineas: [], saltadas: d.saltadas || [], hecha: '' };
    (d.lineas || []).forEach(function (l) {
      var b = buscar(l.nombre), x = Object.assign({}, l, { ing: b.mejor ? b.mejor.id : '', seguro: b.seguro, lista: b.lista.map(function (i) { return i.id; }), pieza: b.pieza || pesoPieza(l.nombre), piezaMia: !!b.pieza, manual: null, dentro: null });
      r.lineas.push(x);
    });
    return r;
  }
  function dentro(l, r) { if (l.dentro != null) return l.dentro; l.motivo = ''; l.supuesto = null; return !fuera(l, r.adultos); }
  /** Cantidad por adulto en la unidad del ingrediente: { v, falta }. */
  function porAdulto(l, r) {
    if (l.manual != null) return { v: l.manual };
    if (l.supuesto && l.v == null) return { v: l.supuesto };
    if (l.v == null) return { v: null, falta: 'Falta la cantidad' };
    if (!r.adultos) return { v: null, falta: 'Di para cuántos adultos es' };
    var i = X.ingrediente(l.ing); if (!i) return { v: null, falta: '' };
    var t = l.v / r.adultos, v;
    if (i.unidad === 'ud.') v = l.t === 'ud' ? t : l.pieza ? t / l.pieza : null;
    else v = l.t !== 'ud' ? t : l.pieza && (!l.env || l.piezaMia) ? t * l.pieza : null;
    if (v == null) return { v: null, falta: l.env ? 'Di cuánto pesa cada envase' : 'Di cuánto pesa cada pieza' };
    return { v: v >= 10 ? Math.round(v) : v >= 1 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100 };
  }
  function pidePieza(l) { var i = X.ingrediente(l.ing); return !!i && l.v != null && l.manual == null && (i.unidad === 'ud.' ? l.t !== 'ud' : l.t === 'ud'); }
  function rara(v, i) { return i.unidad === 'ud.' ? v > 6 : v > 400 || v < 1; }
  function estadoLinea(l, r) {
    var i = X.ingrediente(l.ing), c = porAdulto(l, r), av = [];
    if (!i) av.push('Elige el ingrediente'); else if (!l.seguro) av.push('¿Es este?');
    if (i && c.falta) av.push(c.falta);
    return { i: i, c: c, faltan: av };
  }

  // ---------- Pantallas ----------
  function vista(api, sub) {
    X = api;
    if (!R) R = { lista: [], k: 0, texto: '', adultos: '' };
    if (sub === 'revisar' && R.lista.length) return vRevisar();
    if (sub === 'varias' && R.lista.length) return vVarias();
    if (sub) { location.replace('#/receta'); return; }
    vEntrada();
  }
  function vEntrada() {
    X.titulo('Añadir receta', '/platos');
    var pu = !!window.CONFIG.RECETAS_PUENTE;
    X.pintar('<div class="tarjeta"><p style="margin:0 0 10px">Pega la receta' + (pu ? ', su <b>enlace</b>' : '') + ' o solo la lista de ingredientes. La app calcula la cantidad <b>por adulto</b> y los busca entre los vuestros.</p>' +
      '<label class="campo"><span>' + (pu ? 'Texto o enlace' : 'Texto de la receta') + '</span><textarea class="entrada" id="rTxt" rows="9" placeholder="Arroz con pollo&#10;Para 4 personas&#10;320 g de arroz&#10;600 g de pollo troceado&#10;1 cebolla">' + X.esc(R.texto) + '</textarea></label>' +
      '<label class="campo"><span>¿Para cuántos adultos es?</span><input class="entrada" id="rAd" type="number" min="1" max="500" inputmode="numeric" style="max-width:140px" value="' + X.esc(R.adultos) + '" placeholder="4"></label>' +
      '<p class="error-txt" id="rErr" role="alert" hidden></p><button class="btn ancho" id="rOk">Preparar cantidades</button></div>' +
      '<div class="tarjeta fina"><b>Otras formas</b><div class="btns-arriba" style="margin:10px 0 6px">' + (pu ? '<button class="btn sec" id="rFoto">Foto</button>' : '') + '<button class="btn sec" id="rXls">Excel con varias recetas</button><button class="btn borde" id="rPlan">Descargar la plantilla</button></div>' +
      '<p class="sub peq" style="margin:6px 0 0"><b>De una foto:</b> en el iPhone, abre la foto, mantén pulsado el texto y «Copiar»; en Android, con Google Lens. Después, pégalo arriba.<br><b>De un plato vuestro:</b> abre el plato y pulsa «Duplicar».</p></div>' +
      (R.lista.length ? '<button class="enlace" id="rSeguir">Seguir con lo que estaba preparando ›</button>' : ''));
    var t = $('#rTxt'), a = $('#rAd');
    t.oninput = function () { R.texto = t.value; if (!a.dataset.mio) { var n = leerTexto(t.value).adultos; a.value = R.adultos = n || ''; } };
    a.oninput = function () { a.dataset.mio = '1'; R.adultos = a.value; };
    if (R.adultos) a.dataset.mio = '1';
    $('#rOk').onclick = function () {
      var txt = t.value.trim();
      if (!txt) return error('Pega antes el texto de la receta.');
      var url = /^https?:\/\/\S+$/i.exec(txt);
      if (url) { if (!pu) return error('Los enlaces todavía no se pueden leer: copia el texto de la página y pégalo aquí.'); return desdePuente({ url: txt }, 'Leyendo la página…'); }
      preparar(txt, '');
    };
    if ($('#rFoto')) $('#rFoto').onclick = foto;
    $('#rXls').onclick = excel; $('#rPlan').onclick = plantilla;
    if ($('#rSeguir')) $('#rSeguir').onclick = function () { X.ir(R.lista.length > 1 ? '/receta/varias' : '/receta/revisar'); };
  }
  function error(t) { var e = $('#rErr'); if (e) { e.textContent = t; e.hidden = false; } else X.toast(t); }
  function preparar(txt, origen) {
    var d = leerTexto(txt), n = parseInt(R.adultos, 10);
    d.adultos = n > 0 ? n : d.adultos; d.origen = origen;
    if (!d.lineas.length) return error('No encuentro ingredientes en ese texto. Pon uno por línea, con su cantidad.');
    R.lista = [nueva(d)]; R.k = 0; X.ir('/receta/revisar');
  }
  function desdePuente(datos, aviso) {
    var b = $('#rOk'); b.disabled = true; b.textContent = aviso;
    var fin = function () { var x = $('#rOk'); if (x) { x.disabled = false; x.textContent = 'Preparar cantidades'; } };
    X.Datos.leerReceta(datos).then(function (r) {
      fin(); if (!$('#rTxt')) return;
      if (r.foto) { R.texto = r.texto; $('#rTxt').value = r.texto; var n = leerTexto(r.texto).adultos; if (n && !$('#rAd').value) $('#rAd').value = R.adultos = n; error('Repasa el texto leído de la foto, corrige lo que esté mal y pulsa «Preparar cantidades».'); return; }
      if (r.adultos && !$('#rAd').value) R.adultos = r.adultos;
      var txt = [r.nombre || ''].concat('Ingredientes', r.ingredientes || []).filter(Boolean).join('\n');
      preparar(txt, datos.url);
    }, function (e) { fin(); error(e.red ? 'Sin conexión. Prueba otra vez o pega el texto.' : e.message || 'No se ha podido leer. Copia el texto y pégalo aquí.'); });
  }
  function foto() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*';
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; if (!f) return;
      var im = new Image(), u = URL.createObjectURL(f);
      im.onload = function () {                                   // se reduce antes de enviarla
        var e = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * e); c.height = Math.round(im.height * e); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
        desdePuente({ foto: c.toDataURL('image/jpeg', 0.85).split(',')[1] }, 'Leyendo la foto…');
      };
      im.onerror = function () { error('No se puede abrir esa imagen.'); };
      im.src = u;
    };
    inp.click();
  }

  function vRevisar() {
    var r = R.lista[R.k], varias = R.lista.length > 1;
    X.titulo('Revisar receta', varias ? '/receta/varias' : '/receta');
    var si = [], no = [];
    r.lineas.forEach(function (l, k) { (dentro(l, r) ? si : no).push(k); });
    var coste = 0, sinP = 0;
    var filas = si.map(function (k) {
      var l = r.lineas[k], e = estadoLinea(l, r), i = e.i, av = e.faltan.length;
      if (i && e.c.v != null) { var z = X.coste(i, e.c.v); if (z == null) sinP++; else coste += z; }
      return '<div class="rec-l' + (av ? ' falta' : '') + '" data-k="' + k + '"><div class="rec-orig">' + X.esc(l.orig) + '</div><div class="rec-f">' +
        '<button type="button" class="rec-ing" data-a="cambia">' + (i ? X.esc(i.nombre) + ' ' + (i.alergenos.length ? X.iconosDe(i.alergenos, 'p') : '') : 'Elige ingrediente…') + ' <span class="rec-cam">' + (i ? 'Cambiar' : '') + '</span></button>' +
        '<input class="entrada rec-c" type="number" step="any" min="0" inputmode="decimal" aria-label="Cantidad por adulto" value="' + (e.c.v != null ? e.c.v : '') + '"' + (i ? '' : ' disabled') + '><span class="rec-u">' + (i ? i.unidad : '') + '</span>' +
        '<button type="button" class="quitar" data-a="fuera" aria-label="No incluir">' + X.SVG.x + '</button></div>' +
        (i && !l.seguro ? '<div class="rec-av">¿Es este? <button type="button" class="btn sec rec-b" data-a="si">Sí, es este</button>' + '<button type="button" class="btn borde rec-b" data-a="cambia">Elegir otro</button></div>' : '') +
        (pidePieza(l) ? '<label class="rec-nota">' + (l.env ? 'Cada envase' : 'Cada pieza') + ' pesa <input class="entrada rec-p" type="number" min="1" inputmode="numeric" value="' + (l.pieza && (!l.env || l.piezaMia) ? l.pieza : '') + '"> g' + (l.pieza && !l.piezaMia && !l.env ? ' (supuesto)' : '') + '</label>' : '') +
        (i && e.c.falta ? '<div class="rec-nota rojo">' + X.esc(e.c.falta) + '</div>' : '') +
        (l.motivo ? '<div class="rec-nota">' + X.esc(l.motivo) + '</div>' : '') + (l.duda ? '<div class="rec-nota">' + X.esc(l.duda) + '</div>' : '') +
        (l.media && l.manual == null ? '<div class="rec-nota">He puesto la media</div>' : '') + (l.sup && l.manual == null && l.v != null ? '<div class="rec-nota">Medida de casa: peso aproximado</div>' : '') +
        (i && e.c.v != null && rara(e.c.v, i) ? '<div class="rec-nota rojo">¿' + X.num(e.c.v) + ' ' + i.unidad + ' por adulto? Compruébalo</div>' : '') +
        (i && X.sinConfirmar(i) ? '<div class="rec-nota">Alérgenos sin confirmar</div>' : '') + '</div>';
    }).join('');
    X.pintar('<div class="guardar-fijo"><button class="btn" id="rGuardar">Guardar plato</button><p class="error-txt" id="rErr" role="alert" hidden></p></div>' +
      '<div class="tarjeta"><label class="campo"><span>Nombre del plato</span><input class="entrada" id="rNom" value="' + X.esc(r.nombre) + '"></label>' +
      '<div class="dos"><label class="campo"><span>Tipo</span><select class="entrada" id="rTipo">' + X.TIPOS.map(function (t) { return '<option value="' + t.id + '"' + (r.tipo === t.id ? ' selected' : '') + '>' + t.nombre + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Familia</span><select class="entrada" id="rFam"><option value="">Elige…</option>' + X.opcionesFam(r.familia) + '</select></label></div>' +
      '<label class="campo" style="margin:0"><span>La receta es para (adultos)</span><input class="entrada" id="rAd" type="number" min="1" max="500" inputmode="numeric" style="max-width:140px" value="' + (r.adultos || '') + '"></label></div>' +
      '<h3>Ingredientes · cantidad por adulto</h3><div class="tarjeta fina">' + (filas || '<p class="sub">Ninguno todavía.</p>') +
      '<input class="entrada" id="rBus" placeholder="Añadir otro ingrediente…" autocomplete="off" style="margin-top:10px"><div id="rRes" class="lista-bus"></div></div>' +
      (no.length ? '<h3>No incluidos</h3><div class="tarjeta fina">' + no.map(function (k) { return '<div class="fila"><span class="izq">' + X.esc(r.lineas[k].orig) + '</span><button type="button" class="enlace" data-mete="' + k + '">Añadir</button></div>'; }).join('') + '<p class="sub peq" style="margin:8px 0 0">No cuentan para la compra ni para los alérgenos. Si alguno lleva alérgenos (mezclas de especias, colorantes…), añádelo.</p></div>' : '') +
      '<h3>Cómo se hace</h3><div class="tarjeta">' + X.camposPasos('rCond', conds(r), 'rPasos', r.pasos) + '</div>' +
      (r.saltadas.length ? '<div class="tarjeta fina"><b>No parecen ingredientes</b>' + r.saltadas.map(function (t) { return '<div class="sub peq">' + X.esc(t) + '</div>'; }).join('') + '</div>' : '') +
      '<p class="sub peq" style="text-align:center">' + (si.length && (coste || sinP) ? 'Coste por adulto: ' + (coste ? X.num(coste) + ' €' : 'sin datos') + (sinP ? ' · sin precio: ' + sinP + ' de ' + si.length : '') + '<br>' : '') + 'El plato queda pendiente de aprobar. Los niños y el margen se calculan después, en la compra.</p>');
    $('#rNom').oninput = function () { r.nombre = this.value; };
    $('#rTipo').onchange = function () { r.tipo = this.value; };
    $('#rFam').onchange = function () { r.familia = this.value; };
    $('#rAd').onchange = function () { var n = parseInt(this.value, 10); r.adultos = n > 0 ? n : null; quieto(); };
    $('#rCond').oninput = function () { r.condimentos = this.value; };
    $('#rPasos').oninput = function () { r.pasos = this.value; };
    $('#rGuardar').onclick = guardar;
    [].forEach.call(document.querySelectorAll('[data-mete]'), function (b) { b.onclick = function () { r.lineas[+b.dataset.mete].dentro = true; quieto(); }; });
    [].forEach.call(document.querySelectorAll('.rec-l'), function (f) {
      var l = r.lineas[+f.dataset.k];
      [].forEach.call(f.querySelectorAll('[data-a]'), function (b) {
        b.onclick = function () {
          var a = b.dataset.a;
          if (a === 'fuera') { l.dentro = false; quieto(); } else if (a === 'si') { l.seguro = true; l.visto = true; quieto(); } else elegir(l);
        };
      });
      f.querySelector('.rec-c').onchange = function () { var v = aNum(this.value); l.manual = v > 0 ? v : null; quieto(); };
      var p = f.querySelector('.rec-p'); if (p) p.onchange = function () { var v = aNum(p.value); l.pieza = v > 0 ? v : null; l.piezaMia = v > 0; quieto(); };
    });
    X.buscador('rBus', 'rRes', items, function (id) { pon({ orig: 'Añadido a mano', nombre: X.ingrediente(id).nombre, v: null, t: null }, id); }, function (t) { X.ingRapido(t, function (i) { pon({ orig: 'Añadido a mano', nombre: i.nombre, v: null, t: null }, i.id); }); });
    function pon(l, id) { r.lineas.push(Object.assign(l, { ing: id, seguro: true, lista: [], pieza: null, manual: null, dentro: true })); quieto(); }
  }
  /** Condimentos: los escritos o, si no se han tocado, lo que queda fuera de la receta. */
  function conds(r) { return r.condimentos != null ? r.condimentos : X.cap(r.lineas.filter(function (l) { return !dentro(l, r); }).map(function (l) { return (l.nombre || l.orig).toLowerCase(); }).join(', ')); }
  function quieto() { var y = window.scrollY; vRevisar(); window.scrollTo(0, y); }
  function items() {
    return indice().map(function (c) { var i = c.i; return { id: i.id, nombre: i.nombre, orden: c.us ? 0 : 1, sub: i.unidad + (i.categoria ? ' · ' + i.categoria : '') + (c.us ? ' · en vuestros platos' : ''), iconos: i.alergenos.length ? X.iconosDe(i.alergenos, 'p') : '' }; });
  }
  function elegir(l) {
    X.modal('¿Cuál de los vuestros?', '<p class="sub" style="margin-top:0">En la receta: <b>' + X.esc(l.orig) + '</b></p>' +
      (l.lista.length ? '<div class="lista-bus" id="rPar">' + l.lista.map(function (id) { var i = X.ingrediente(id); return i ? '<button type="button" class="res-bus" data-id="' + X.esc(id) + '"><span class="izq">' + X.esc(i.nombre) + ' <span class="sub peq">' + i.unidad + (i.categoria ? ' · ' + X.esc(i.categoria) : '') + '</span></span>' + (i.alergenos.length ? X.iconosDe(i.alergenos, 'p') : '') + '</button>' : ''; }).join('') + '</div>' : '') +
      '<label class="campo" style="margin-top:12px"><span>Buscar otro</span><input class="entrada" id="rBus2" autocomplete="off"></label><div id="rRes2" class="lista-bus"></div><button type="button" class="enlace" id="rCrea">+ Crear «' + X.esc(X.cap(l.nombre)) + '»</button>', true);
    function ya(id) { l.ing = id; l.seguro = true; l.visto = true; X.cerrar(); quieto(); }
    [].forEach.call(document.querySelectorAll('#rPar [data-id]'), function (b) { b.onclick = function () { ya(b.dataset.id); }; });
    X.buscador('rBus2', 'rRes2', items, ya, crea); $('#rCrea').onclick = function () { crea(l.nombre); };
    function crea(t) { X.ingRapido(t, function (i) { ya(i.id); }); }
  }
  function revisa(r) {
    if (!r.nombre.trim()) return 'Escribe el nombre del plato.';
    if (!r.familia) return 'Elige la familia del plato.';
    var rep = X.Datos.lista('platos').filter(function (y) { return norm(y.nombre) === norm(r.nombre); })[0];
    if (rep) return 'Ya hay un plato «' + rep.nombre + '». Ponle otro nombre.';
    var d = r.lineas.filter(function (l) { return dentro(l, r); });
    if (!d.length) return 'Añade al menos un ingrediente.';
    var mal = d.filter(function (l) { var e = estadoLinea(l, r); return e.faltan.length || !(e.c.v > 0); });
    if (mal.length) return 'Falta revisar: ' + mal.map(function (l) { return l.nombre || l.orig; }).slice(0, 3).join(', ') + (mal.length > 3 ? '…' : '') + '.';
    return '';
  }
  function guardar() {
    var r = R.lista[R.k], e = revisa(r);
    if (e) { error(e); var f = document.querySelector('.rec-l.falta'); if (f && /^Falta revisar/.test(e)) f.scrollIntoView({ block: 'center' }); return; }
    var suma = {}, orden = [], p2 = pares(), cambia = false;
    r.lineas.forEach(function (l) {
      if (!dentro(l, r)) return;
      var v = porAdulto(l, r).v;
      if (suma[l.ing] == null) { suma[l.ing] = 0; orden.push(l.ing); }
      suma[l.ing] += v;
      if (l.orig !== 'Añadido a mano' && (l.visto || l.piezaMia)) {            // se recuerda para la próxima receta
        var k = clave(l.nombre), n = { i: l.ing }; if (l.piezaMia && !l.env) n.p = l.pieza;
        if (k && JSON.stringify(p2[k]) !== JSON.stringify(n)) { delete p2[k]; p2[k] = n; cambia = true; }
      }
    });
    var notas = ['Receta para ' + r.adultos + (r.origen ? ' · ' + r.origen : '')]; if (!r.adultos) notas = r.origen ? [r.origen] : [];
    var p = X.Datos.poner('platos', { nombre: r.nombre.trim(), tipo: r.tipo, familia: r.familia, estado: 'pendiente', comentario: '', notas: notas.join('. '), condimentos: conds(r).trim(), pasos: X.limpiaPasos(r.pasos), margen: null,
      ingredientes: orden.map(function (id) { return { ing: id, cant: Math.round(suma[id] * 100) / 100 }; }) });
    if (cambia) { var ks = Object.keys(p2); while (ks.length > 600) delete p2[ks.shift()]; X.Datos.ponerAjuste('meta.recetas.pares', p2); }
    X.toast('Plato creado · pendiente de aprobar'); r.hecha = p.id;
    if (R.lista.length > 1 && R.lista.some(function (x) { return !x.hecha; })) { X.ir('/receta/varias'); return; }
    R = null; X.salta('/plato/' + p.id);
  }

  // ---------- Excel ----------
  var COLS = ['Plato', 'Tipo', 'Familia', 'Para (adultos)', 'Ingrediente', 'Cantidad', 'Unidad', 'Condimentos', 'Pasos'];
  function plantilla() {
    X.cargarXLSX(function () {
      var L = window.XLSX, wb = L.utils.book_new(), ws = L.utils.aoa_to_sheet([COLS, ['Arroz con pollo (ejemplo: bórralo)', 'Segundo', 'Arroz', 4, 'Arroz', 320, 'g', 'Sal, aceite de oliva', 'Dorar el pollo.\nSofreír la cebolla.\nAñadir el arroz y el caldo; cocer 18 minutos.'], ['', '', '', '', 'Pollo troceado', 600, 'g'], ['', '', '', '', 'Cebolla', 1, 'ud']]);
      ws['!cols'] = [34, 12, 18, 14, 30, 10, 12, 30, 60].map(function (w) { return { wch: w }; }); L.utils.book_append_sheet(wb, ws, 'Recetas');
      var wa = L.utils.aoa_to_sheet([['Cómo rellenar'], ['Una fila por ingrediente. El nombre del plato, solo en la primera fila de cada receta.'], ['«Para (adultos)» es para cuántos adultos son las cantidades escritas: la app las divide.'], ['Unidad: g, kg, ml, l, ud, cucharada, taza, lata…'], ['Tipo: ' + X.TIPOS.map(function (t) { return t.nombre; }).join(', ')], ['Familia: ' + X.familias().map(function (f) { return f.nombre; }).join(', ')], ['Condimentos y Pasos: opcionales, en la primera fila de cada receta. Los pasos, uno por línea dentro de la celda (Alt + Intro).'], ['No hace falta poner sal, aceite ni especias, salvo que lleven alérgenos.']]);
      wa['!cols'] = [{ wch: 100 }]; L.utils.book_append_sheet(wb, wa, 'Cómo rellenar');
      L.writeFile(wb, 'Plantilla_recetas.xlsx');
    });
  }
  function leerFilas(filas) {
    var c = {}, ini = -1;
    filas.some(function (f, k) { var n = f.map(function (x) { return norm(x); }); if (n.indexOf('ingrediente') < 0) return false; ini = k; n.forEach(function (t, j) { if (/^condimento/.test(t)) c.o = j; else if (/^pasos|^como se hace|^elaboracion/.test(t)) c.s = j; else if (/^plato|^receta/.test(t)) c.p = j; else if (/^tipo/.test(t)) c.t = j; else if (/^familia/.test(t)) c.f = j; else if (/^para|adultos|personas|raciones/.test(t)) c.a = j; else if (/^ingrediente/.test(t)) c.i = j; else if (/^cantidad/.test(t)) c.c = j; else if (/^unidad/.test(t)) c.u = j; }); return true; });
    if (ini < 0 || c.p == null) throw new Error('Faltan las columnas «Plato» e «Ingrediente». Usa la plantilla.');
    var rs = [], act = null, v = function (f, k) { return c[k] == null ? '' : String(f[c[k]] == null ? '' : f[c[k]]).trim(); };
    filas.slice(ini + 1).forEach(function (f) {
      var p = v(f, 'p'), ing = v(f, 'i'); if (!p && !ing) return;
      if (p && (!act || norm(p) !== norm(act.nombre))) {
        var ti = norm(v(f, 't')), fa = norm(v(f, 'f'));
        act = { nombre: p, tipo: (X.TIPOS.filter(function (t) { return norm(t.nombre) === ti || t.id === ti; })[0] || { id: 'segundo' }).id, familia: (X.familias().filter(function (t) { return norm(t.nombre) === fa || t.id === fa; })[0] || { id: '' }).id, adultos: parseInt(v(f, 'a'), 10) || null, pasos: v(f, 's'), condimentos: v(f, 'o') || null, lineas: [], saltadas: [] };
        rs.push(act);
      }
      if (!act || !ing) return;
      var ca = v(f, 'c').replace(/^(\d+)\.(\d+)$/, '$1,$2'), l = leerLinea((ca ? ca + ' ' + (v(f, 'u') && !/^uds?\.?$/i.test(v(f, 'u')) ? v(f, 'u') + ' de ' : '') : '') + ing); if (l.nombre) act.lineas.push(l);
    });
    return rs.filter(function (r) { return r.lineas.length && !/\(ejemplo/i.test(r.nombre); });
  }
  function excel() {
    var inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.xlsx,.xlsm,.xls,.csv'; inp.id = 'rArchivo'; inp.hidden = true; document.body.appendChild(inp);
    inp.onchange = function () {
      var f = inp.files && inp.files[0]; inp.remove(); if (!f) return;
      X.cargarXLSX(function () {
        var rd = new FileReader();
        rd.onload = function () {
          var rs;
          try { var wb = window.XLSX.read(new Uint8Array(rd.result), { type: 'array' }); rs = leerFilas(window.XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' })); }
          catch (e) { error('No se ha podido leer el Excel. ' + e.message); return; }
          if (!rs.length) { error('El Excel no tiene recetas (la fila de ejemplo no cuenta).'); return; }
          R.lista = rs.map(function (d) { d.origen = 'Excel ' + f.name; return nueva(d); }); R.k = 0;
          X.ir(rs.length > 1 ? '/receta/varias' : '/receta/revisar');
        };
        rd.readAsArrayBuffer(f);
      });
    };
    inp.click();
  }
  function vVarias() {
    X.titulo('Recetas del Excel', '/receta');
    var pend = R.lista.filter(function (r) { return !r.hecha; }).length;
    X.pintar('<p class="sub">' + (pend ? 'Abre cada una, repásala y guárdala. Quedan ' + pend + ' de ' + R.lista.length + '.' : 'Todas guardadas.') + '</p><div class="tarjeta fina">' + R.lista.map(function (r, k) {
      var e = r.hecha ? '' : revisa(r);
      return '<div class="fila toca" data-r="' + k + '"><span class="izq"><b>' + X.esc(r.nombre) + '</b><br><span class="sub peq">' + X.plural(r.lineas.length, 'ingrediente', 'ingredientes') + (r.adultos ? ' · para ' + r.adultos : '') + '</span></span><span class="etiqueta ' + (r.hecha ? '' : 'pendiente') + '">' + (r.hecha ? 'Guardada' : e ? 'Por revisar' : 'Lista') + '</span></div>';
    }).join('') + '</div>');
    [].forEach.call(document.querySelectorAll('[data-r]'), function (d) { d.onclick = function () { var r = R.lista[+d.dataset.r]; if (r.hecha) { X.ir('/plato/' + r.hecha); return; } R.k = +d.dataset.r; X.ir('/receta/revisar'); }; });
  }
  window.Recetas = { vista: vista, _leerTexto: leerTexto, _leerLinea: leerLinea, _buscar: function (n) { return buscar(n); }, _estado: function () { return R; }, _api: function (a) { X = a; } };
})();
