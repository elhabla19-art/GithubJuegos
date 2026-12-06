// js/ui.js
// ===== RENDER DE LA MESA Y DE MI ZONA =====
// Las cartas se crean una sola vez y se reutilizan entre renders (clave por carta): asi las imagenes
// no parpadean al seleccionar o actualizar. Los dados son fisicos: el jugador indica su resultado.

function dadoLibreConValor(d) { return !d.usado && d.v !== null && d.v !== undefined; }

// ----- Ayudas calculadas para el jugador (resaltados, descartes, avisos) -----
function calcularAyudas() {
    var r = { activo: false, puedeSinc: false, fase: 'jugadas', centro: {}, act: {}, hayJugadas: false, est: null, descDado: [], descAlgun: {}, libre: false, pendientes: 0 };
    if (!partida.iniciada || partida.fin || !tengoProgreso() || !esMiTurno() || !partida.turno || !partida.turno.tirado) return r;
    r.activo = true;
    var j = J(myId), t = partida.turno;
    var est = estadoTurno(myId);
    r.est = est; r.fase = est.fase; r.pendientes = est.pendientes; r.libre = est.libre; r.puedeSinc = est.puedeSinc; r.hayJugadas = est.hayJugadas;
    var sel = miDado(dadoSel);
    var selOk = sel && dadoLibreConValor(sel);
    if (est.fase === 'jugadas') {
        var libres = j.dados.filter(dadoLibreConValor);
        var lista = (selOk && sel.t !== 'd20' && !sel.res) ? [sel] : libres;
        var yaActivada = function(id) { return (t.activadasIds || []).indexOf(id) !== -1; };
        var marca = function(mapa, id, ev) {
            if (ev.ok) mapa[id] = 'ok';
            else if (ev.token && mapa[id] !== 'ok') mapa[id] = 'token';
        };
        lista.forEach(function(d) {
            partida.centro.forEach(function(id) { marca(r.centro, id, evaluarUso(myId, d, id, 'toma')); });
            j.act.forEach(function(id) { if (!yaActivada(id)) marca(r.act, id, evaluarUso(myId, d, id, 'act')); });
        });
    } else if (est.puedeActDado) {
        // Fase de descarte: con un dado seleccionado se resaltan en rojo las cartas que ese dado obliga a descartar
        if (selOk) r.descDado = est.map[sel.id] || [];
        Object.keys(est.map).forEach(function(k) { est.map[k].forEach(function(id) { r.descAlgun[id] = true; }); });
    }
    return r;
}
window.calcularAyudas = calcularAyudas;

// ----- HTML comun de una carta menor (zoom, listas) -----
function htmlIconosMenor(c) {
    return '<span title="Umbral (tamano maximo de dado)">\uD83C\uDFB2 D' + c.umbral + '</span>' +
        '<span title="Toma (valor minimo para tomarla)">\u270B \u2265' + c.toma + '</span>' +
        '<span title="Activacion (valor minimo para activarla)">\u26A1 \u2265' + c.act + '</span>' +
        '<span title="Descarte (descartada si un dado sobrante saca esto o menos)">\uD83D\uDDD1 \u2264' + c.desc + '</span>';
}
function htmlCartaMenorEstatica(id, clase) {
    var c = MENORES[id];
    return '<div class="carta menor ' + (clase || '') + '" data-id="' + id + '" style="--palo:' + colorPalo(c.palo) + '">' +
        '<div class="carta-nombre">' + escaparHtml(c.nombre) + '</div>' +
        '<div class="carta-img"><img src="' + c.imagen + '" alt="' + escaparHtml(c.nombre) + '" onerror="cartaSinImagen(this)">' +
        '<span class="palo-corner">' + iconoPalo(c.palo, 18) + '</span></div>' +
        '<div class="carta-iconos">' + htmlIconosMenor(c) + '</div></div>';
}
function miniPalos(pid) {
    var c = contarPalos(pid);
    return LISTA_PALOS.map(function(p) { return '<span class="mini-palo">' + iconoPalo(p, 14) + '<b>' + c[p] + '</b></span>'; }).join(' ');
}

// ----- Reutilizacion de elementos -----
function sincronizarFila(fila, items, textoVacio) {
    var existentes = {};
    Array.prototype.slice.call(fila.children).forEach(function(el) {
        if (el.getAttribute('data-key')) existentes[el.getAttribute('data-key')] = el;
        else fila.removeChild(el);
    });
    var usados = {}, previo = null;
    items.forEach(function(it) {
        var el = existentes[it.key];
        if (!el) { el = it.crear(); el.setAttribute('data-key', it.key); }
        usados[it.key] = true;
        it.actualizar(el);
        var ref = previo ? previo.nextSibling : fila.firstChild;
        if (el !== ref) fila.insertBefore(el, ref);
        previo = el;
    });
    Object.keys(existentes).forEach(function(k) { if (!usados[k] && existentes[k].parentNode === fila) fila.removeChild(existentes[k]); });
    if (!items.length) {
        var v = document.createElement('span');
        v.className = 'vacio'; v.textContent = textoVacio || 'Vacio';
        fila.appendChild(v);
    }
}
// click normal + pulsacion larga / clic derecho = ver carta en grande
function enlazarCarta(el, accionClick, accionZoom) {
    var timer = null;
    el.addEventListener('click', function() { if (el._lp) { el._lp = false; return; } accionClick(); });
    el.addEventListener('contextmenu', function(e) { e.preventDefault(); accionZoom(); });
    el.addEventListener('touchstart', function() { el._lp = false; timer = setTimeout(function() { el._lp = true; accionZoom(); }, 550); }, { passive: true });
    ['touchend', 'touchmove', 'touchcancel'].forEach(function(ev) { el.addEventListener(ev, function() { clearTimeout(timer); }, { passive: true }); });
}

function crearCartaMenorEl(id, zona) {
    var c = MENORES[id];
    var el = document.createElement('div');
    el.className = 'carta menor';
    el.setAttribute('data-id', id);
    el.style.setProperty('--palo', colorPalo(c.palo));
    el.innerHTML = '<div class="carta-nombre">' + escaparHtml(c.nombre) + '</div>' +
        '<div class="carta-img"><img src="' + c.imagen + '" alt="' + escaparHtml(c.nombre) + '" onerror="cartaSinImagen(this)">' +
        '<span class="palo-corner">' + iconoPalo(c.palo, 18) + '</span></div>' +
        '<div class="carta-iconos">' + htmlIconosMenor(c) + '</div>';
    var zoom = function() { abrirZoomMenor(id, zona === 'centro' ? 'centro' : 'mia'); };
    enlazarCarta(el, function() {
        var ay = calcularAyudas(), sel = miDado(dadoSel);
        var haySel = ay.activo && ay.fase === 'jugadas' && sel && dadoLibreConValor(sel) && sel.t !== 'd20' && !sel.res;
        var j = J(myId);
        if (zona === 'centro') {
            if (haySel && ay.centro[id] === 'ok') tomarCarta(id); else zoom();
            return;
        }
        if (zona === 'act' && haySel && ay.act[id]) { activarCarta(id); return; }
        if (ay.activo && ay.fase === 'descarte') {
            if (ay.descDado.indexOf(id) !== -1 && zona === 'act') { descartarConDado(id); return; }
            if (zona === 'sinc' && ay.puedeSinc) {
                preguntarSiNo('Descartar ' + MENORES[id].nombre + ' de tu Sincronia?', function(si) { if (si) descartarSinc(id); });
                return;
            }
            if (ay.libre && j && cartasMano(j).indexOf(id) !== -1) {
                preguntarSiNo('Descartar ' + MENORES[id].nombre + '?', function(si) { if (si) descartarLibre(id); });
                return;
            }
        }
        zoom();
    }, zoom);
    return el;
}

function crearMayorEl(n) {
    var def = MAYORES[n];
    var el = document.createElement('div');
    el.className = 'carta mayor';
    el.setAttribute('data-mayor', n);
    el.innerHTML = '<div class="carta-nombre">' + escaparHtml(def.nombre) + '</div>' +
        '<div class="carta-img"><img src="' + def.imagen + '" alt="' + escaparHtml(def.nombre) + '" onerror="cartaSinImagen(this)">' +
        '<span class="palo-corner multi">' + iconosPalosMayor(n) + '</span><span class="hab-badge"></span></div>' +
        '<div class="mayor-pie"></div>';
    var zoom = function() { abrirZoomMayor(n); };
    enlazarCarta(el, zoom, zoom);
    return el;
}
function actualizarMayorEl(el, m, estado) {
    el.className = 'carta mayor' + (m.inv ? ' invertido' : '') + (estado === 'bien' ? ' hab-activa' : (estado === 'mal' ? ' hab-perjuicio' : ''));
    var badge = el.querySelector('.hab-badge');
    badge.textContent = estado === 'bien' ? 'Habilidad activa' : (estado === 'mal' ? 'Perjuicio activo' : '');
    badge.className = 'hab-badge' + (estado === 'mal' ? ' mal' : '') + (estado ? '' : ' oculto');
    el.querySelector('.mayor-pie').textContent = (m.inv ? 'Invertido' : 'Normal') + ' \u00b7 ' + (m.inv ? '-' : '+') + pvMayor(m) + ' PV' + (m.prot ? ' \u00b7 Protegido' : '');
}

function actualizarClaseCarta(el, extra) { el.className = 'carta menor' + (extra ? ' ' + extra : ''); }

// ===== ORDENAR (vista local de mis cartas) =====
// Agrupa por palo (el palo de prioridad primero; luego Oros, Bastos, Copas, Espadas) y de menor a mayor rango
var ordenPrioridad = null;
function ordenarIds(ids) {
    if (!ordenPrioridad) return ids;
    var orden = [ordenPrioridad].concat(LISTA_PALOS.filter(function(p) { return p !== ordenPrioridad; }));
    return ids.slice().sort(function(a, b) {
        var ca = MENORES[a], cb = MENORES[b];
        var d = orden.indexOf(ca.palo) - orden.indexOf(cb.palo);
        return d !== 0 ? d : ca.rango - cb.rango;
    });
}
function toggleOrdenar() {
    var cont = document.getElementById('ordenIconos');
    if (!cont) return;
    if (cont.style.display !== 'none') { cont.style.display = 'none'; return; }
    cont.innerHTML = '<span class="orden-etiqueta">Palo prioritario:</span>' + LISTA_PALOS.map(function(p) {
        return '<button type="button" class="orden-btn' + (ordenPrioridad === p ? ' sel' : '') + '" data-palo="' + p + '" title="' + PALOS[p].nombre + '">' + iconoPalo(p, 26) + '</button>';
    }).join('') + '<button type="button" class="orden-btn orden-limpiar" data-palo="" title="Sin ordenar">\u2715</button>';
    cont.style.display = 'flex';
    Array.prototype.forEach.call(cont.querySelectorAll('[data-palo]'), function(b) {
        b.addEventListener('click', function() {
            ordenPrioridad = b.getAttribute('data-palo') || null;
            cont.style.display = 'none';
            actualizarUI();
        });
    });
}
window.toggleOrdenar = toggleOrdenar;

// ===== MESA =====
function renderizarMesa() {
    var cont = document.getElementById('tablero');
    if (!cont) return;
    if (!partida.iniciada) {
        cont.innerHTML = '<div class="tablero-vacio">El anfitrion debe presionar "Iniciar partida" para comenzar</div>';
        cont.removeAttribute('data-sk');
        return;
    }
    if (cont.getAttribute('data-sk') !== '1') {
        cont.innerHTML = '<div class="mesa-info" id="mesaInfo"></div>' +
            '<h4 class="mesa-titulo">Arcanos Mayores en mesa <small>(brillan si tienes 3+ cartas de su palo: su habilidad es tuya)</small></h4><div class="fila-cartas" id="filaMayores"></div>' +
            '<h4 class="mesa-titulo">Centro</h4><div class="fila-cartas" id="filaCentro"></div>';
        cont.setAttribute('data-sk', '1');
    }
    var ay = calcularAyudas();
    var sel = miDado(dadoSel), haySel = ay.activo && sel && dadoLibreConValor(sel) && sel.t !== 'd20' && !sel.res;
    var activos = {};
    if (tengoProgreso()) pasivasActivas(myId).forEach(function(p) { activos[p.idx] = p.inv ? 'mal' : 'bien'; });

    document.getElementById('mesaInfo').innerHTML = '<b>Ronda ' + partida.ronda + ' / ' + TOTAL_RONDAS + '</b> \u00b7 Vuelta ' + partida.vuelta + ' / ' + VUELTAS_POR_RONDA +
        ' \u00b7 Mazo ' + partida.mazo.length + ' \u00b7 Descarte ' + partida.descarte.length + ' \u00b7 Banco de runas ' + partida.runasBanco.length;

    sincronizarFila(document.getElementById('filaMayores'), partida.mayores.map(function(m, i) {
        return { key: 'm' + m.n, crear: function() { return crearMayorEl(m.n); }, actualizar: function(el) { actualizarMayorEl(el, m, activos[i]); } };
    }), 'Ninguno');

    sincronizarFila(document.getElementById('filaCentro'), partida.centro.map(function(id) {
        return { key: 'c' + id, crear: function() { return crearCartaMenorEl(id, 'centro'); }, actualizar: function(el) {
            var clase = '';
            if (ay.activo) {
                if (ay.centro[id] === 'ok') clase = haySel ? 'resaltada' : 'resaltada-suave';
                else if (ay.centro[id] === 'token') clase = 'resaltada-token';
                else if (haySel) clase = 'no-elegible';
            }
            actualizarClaseCarta(el, clase);
        } };
    }), 'Vacio');
}

// ===== DADOS (figuras) =====
function puntosPoligono(n, r, rotGrados) {
    var pts = [];
    for (var i = 0; i < n; i++) {
        var a = (rotGrados + i * 360 / n - 90) * Math.PI / 180;
        pts.push((30 + r * Math.cos(a)).toFixed(1) + ',' + (31 + r * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
}
var FORMAS_DADO = {
    d4: { n: 3, rot: 0, r: 29 }, d6: { n: 4, rot: 45, r: 27 }, d8: { n: 4, rot: 0, r: 29 },
    d10: { n: 5, rot: 0, r: 28 }, d12: { n: 6, rot: 0, r: 28 }, d20: { n: 8, rot: 22.5, r: 28 }
};
function svgDado(t, texto) {
    var f = FORMAS_DADO[t] || FORMAS_DADO.d6;
    return '<svg viewBox="0 0 60 62" class="dado-svg"><polygon class="dado-forma" points="' + puntosPoligono(f.n, f.r, f.rot) + '"/>' +
        '<text x="30" y="' + (t === 'd4' ? 42 : 37) + '" text-anchor="middle" class="dado-num">' + texto + '</text></svg>';
}
function htmlDado(d, trucoListo) {
    var pend = d.v === null || d.v === undefined;
    var bloq = partida.turno && partida.turno.bloqDado === d.id;
    var cambiado = !pend && (d.mod || 0) !== 0;
    var cls = 'dado' + (d.usado ? ' usado' : '') + (dadoSel === d.id ? ' sel' : '') + (d.personal ? ' personal' : '') + (d.temp ? ' temporal' : '') +
        (bloq ? ' bloqueado' : '') + (pend ? ' pendiente' : '') + (cambiado ? ' mod' : '') + (d.res ? ' reserva' : '') + (d.personal && trucoListo ? ' truco-listo' : '');
    return '<div class="' + cls + '" data-dado="' + d.id + '" title="' + (d.res ? 'D6r (reserva)' : d.t.toUpperCase()) + (d.personal ? ' personal' : '') + (d.temp ? ' temporal' : '') + '">' +
        svgDado(d.t, pend ? '?' : valorDado(d)) +
        '<span class="dado-tipo">' + (d.res ? 'D6r' : d.t.toUpperCase()) + (d.personal ? ' \u00b7 P' : '') + (d.temp ? ' \u00b7 T' : '') + '</span></div>';
}

function textoAviso(ay) {
    var j = J(myId), t = partida.turno;
    var total = j.dados.length, listos = j.dados.filter(function(d) { return d.v !== null && d.v !== undefined; }).length;
    if (!t.tirado) {
        if (listos < total) return { txt: 'Ordena tus cartas ahora (despues de tirar no se podran mover). Luego tira tus dados en la vida real: toca cada figura y elige el valor que sacaste (' + listos + '/' + total + ' listos).', alerta: false };
        return { txt: 'Todos los dados tienen valor. Ordena tus cartas si quieres y pulsa "Confirmar tirada" (despues no podras moverlas).', alerta: false };
    }
    var est = ay.est, partes = [], alerta = false;
    if (ay.pendientes) partes.push('Tienes ' + ay.pendientes + ' dado(s) sin valor: tocalos e indica su resultado.');
    if (est.fase === 'jugadas') {
        if (est.hayJugadas) partes.push(est.jugadas === 0 ? 'Debes tomar o activar una carta: toca un dado y se resaltan las cartas posibles (cada dado hace una sola accion). Con un dado seleccionado puedes sumar o restar un D6r.' : 'Puedes seguir tomando o activando con otros dados.');
        if (est.irADescarte) partes.push('Descarte opcional: pulsa "Pasar a descartar" cuando termines tus jugadas, o termina el turno.');
    } else if (est.jugadas === 0) {
        if (est.obligatorio) { partes.push('Descarte obligatorio: toca un dado sobrante y luego la carta de Activacion que se resalta en rojo (un dado por carta).'); alerta = true; }
        else if (est.libre) { partes.push('Sin jugadas ni condiciones de descarte: descarta 1 carta a tu eleccion tocandola (Activacion o Sincronia).'); alerta = true; }
    } else {
        var op = [];
        if (est.puedeActDado) op.push('toca un dado y la carta de Activacion en rojo');
        if (est.puedeSinc) op.push('toca una carta de Sincronia');
        if (op.length) partes.push('Descarte voluntario (max. 2 cartas, una de Activacion como minimo; la de Sincronia solo despues): ' + op.join(' o ') + '. Si no quieres descartar, termina el turno.');
    }
    var inf = infoTruco();
    if (inf.listo) partes.push(inf.auto ? 'Tu D20 cumple la condicion de tu runa (' + RUNAS[inf.rune].nombre + ').' : 'Tu D20 puede potenciar con ' + RUNAS[inf.rune].nombre + ': tocalo.');
    if (!partes.length) partes.push('Puedes terminar tu turno.');
    return { txt: partes.join(' '), alerta: alerta };
}

// ===== MI ZONA =====
function renderizarMiZona() {
    var cont = document.getElementById('my-hero-container');
    var turnoEl = document.getElementById('turnoDisplay');
    var movEl = document.getElementById('movimientoDisplay');
    var zona = document.getElementById('miZona');
    if (!cont || !zona) return;

    var turnoId = turnoActualId();
    if (turnoEl) {
        turnoEl.className = 'turno-display' + (esMiTurno() ? ' mio' : '');
        var rv = 'Ronda ' + partida.ronda + ' (vuelta ' + partida.vuelta + '/' + VUELTAS_POR_RONDA + ')';
        if (partida.fin) turnoEl.textContent = 'Fin del juego \u00b7 ' + (partida.ganadores.length > 1 ? 'Empate: ' : 'Gana ') + partida.ganadores.map(nom).join(' y ');
        else if (!partida.iniciada) turnoEl.textContent = 'Partida sin iniciar';
        else if (esMiTurno()) turnoEl.textContent = rv + ' \u00b7 \u00a1Es tu turno!';
        else turnoEl.textContent = rv + ' \u00b7 Turno de ' + nom(turnoId);
    }

    var j = J(myId);
    var ay = calcularAyudas();
    if (movEl) {
        movEl.className = 'orden-nota';
        if (!partida.iniciada || partida.fin || !esMiTurno() || !j) movEl.textContent = '';
        else { var av = textoAviso(ay); movEl.textContent = fmtD(av.txt); if (av.alerta) movEl.className += ' alerta'; }
    }
    if (!j) {
        cont.innerHTML = '<div class="empty-message">' + (partida.iniciada ? 'No participas en esta partida (entraste despues de repartir).' : 'Aun no hay partida') + '</div>';
        zona.innerHTML = ''; zona.removeAttribute('data-sk');
        return;
    }
    var inf = infoTruco();
    var rn = RUNAS[j.runa];
    cont.className = 'hero-panel';
    cont.innerHTML =
        (rn ? '<div class="mi-runa' + (inf.listo ? ' truco-listo' : '') + '" id="miRuna" title="Toca para ver la runa"><span class="runa-simbolo">' + rn.simbolo + '</span><span class="runa-nombre">' + rn.nombre + '</span></div>'
            : '<div class="mi-runa sin-runa" id="miRuna" title="Sin runa"><span class="runa-simbolo">\u2205</span><span class="runa-nombre">Sin runa</span></div>') +
        '<div class="mis-stats"><span class="stat"><b>' + j.pv + '</b> PV</span>' +
        '<span class="stat"><b>' + j.reserva + '/' + j.reservaMax + '</b> D6r' + (j.reservaTemp ? ' (+' + j.reservaTemp + ' temp.)' : '') + '</span>' +
        '<span class="stat">Pool: ' + j.pool.join(' ').toUpperCase() + ' + D20</span></div>' +
        '<div class="mis-stats">' + miniPalos(myId) + '</div>' +
        (rivalesDe(myId).length ? '<div class="mis-stats"><span class="stat">Rival objetivo: <b>' + escaparHtml(nom(objetivoDe(myId))) + '</b></span></div>' : '');
    document.getElementById('miRuna').addEventListener('click', function() { abrirZoomRuna(j.runa || 0); });

    if (zona.getAttribute('data-sk') !== '1') {
        zona.innerHTML = '<h4 class="mesa-titulo" id="tituloDados">Mis dados</h4><div class="fila-dados" id="filaDados"></div><div id="zonaPicker"></div>' +
            '<h4 class="mesa-titulo" id="tituloAct">Activacion</h4><div class="fila-cartas" id="filaAct"></div>' +
            '<h4 class="mesa-titulo" id="tituloSinc">Sincronia</h4><div class="fila-cartas" id="filaSinc"></div>';
        zona.setAttribute('data-sk', '1');
    }
    var t = partida.turno, miTurno = esMiTurno() && t;
    var d = miDado(dadoSel);
    document.getElementById('tituloDados').innerHTML = 'Mis dados' + (miTurno ? ' <small>(toca una figura)</small>' : '');
    var filaDados = document.getElementById('filaDados');
    var htmlD = '';
    if (!j.dados.length) htmlD = '<span class="vacio">Tus dados aparecen en tu turno.</span>';
    j.dados.filter(function(x) { return !x.res; }).forEach(function(x) { htmlD += htmlDado(x, inf.listo); });
    var resDados = j.dados.filter(function(x) { return x.res; });
    if (resDados.length) htmlD += '<span class="sep-reserva" title="Dados de reserva"></span>';
    resDados.forEach(function(x) { htmlD += htmlDado(x, false); });
    filaDados.innerHTML = htmlD;

    var h = '';
    if (miTurno) {
        if (d && !d.usado) {
            var pendiente = d.v === null || d.v === undefined;
            var editable = !t.tirado || pendiente;
            if (editable) {
                h += '<div class="picker"><div class="picker-titulo">Que salio en tu ' + d.t.toUpperCase() + (d.personal ? ' personal' : '') + (d.temp ? ' temporal' : '') + '?</div><div class="picker-valores">';
                for (var n = 1; n <= carasDe(d.t); n++) h += '<button type="button" class="picker-btn' + (d.v === n ? ' sel' : '') + '" data-val="' + n + '">' + n + '</button>';
                h += '</div></div>';
            } else if (d.t === 'd20') {
                h += '<div class="mod-dado"><span>D20 = <b>' + valorDado(d) + '</b> \u00b7 solo sirve para potenciar con tu runa.</span>' +
                    (inf.listo && !inf.auto ? '<button class="modal-btn btn-primary" id="btnTruco">Potenciar</button><span class="truco-texto">' + escaparHtml(inf.texto) + '</span>' :
                        '<span class="vacio">' + escaparHtml(inf.listo ? 'Tu D20 cumple la condicion: ' + inf.texto : (inf.motivo || '')) + '</span>') + '</div>';
            } else if (d.res) {
                h += '<div class="mod-dado"><span>D6r = <b>' + valorDado(d) + '</b> \u00b7 selecciona otro dado para sumarlo o restarlo.</span></div>';
            } else {
                var libresR = j.dados.filter(function(x) { return x.res && !x.usado && x.v !== null && x.v !== undefined; });
                var limR = (j.runa === RUNA_FEHU) ? 3 : 2;
                h += '<div class="mod-dado"><span>' + d.t.toUpperCase() + ' = <b>' + valorDado(d) + '</b> (D6r usados: ' + (d.gastos || 0) + '/' + limR + ')</span>';
                if (!libresR.length) h += '<span class="vacio">No tienes D6r disponibles.</span>';
                libresR.forEach(function(r) {
                    h += '<span class="par-d6r"><button class="modal-btn btn-reserva" data-d6r="' + r.id + '" data-signo="1">+' + r.v + '</button><button class="modal-btn btn-reserva" data-d6r="' + r.id + '" data-signo="-1">\u2212' + r.v + '</button></span>';
                });
                h += '</div>';
            }
        } else if (!t.tirado && todosConValor(j)) {
            h += '<div class="mod-dado"><button class="modal-btn btn-primary" id="btnConfirmarInline">Confirmar tirada</button></div>';
        }
    }
    if (miTurno && t.tirado && ay.est && ay.est.irADescarte) h += '<div class="mod-dado"><button class="modal-btn btn-danger" id="btnIrDescarte">Pasar a descartar</button></div>';
    var picker = document.getElementById('zonaPicker');
    picker.innerHTML = h;

    Array.prototype.forEach.call(filaDados.querySelectorAll('[data-dado]'), function(el) {
        el.addEventListener('click', function() {
            if (!esMiTurno() || !partida.iniciada || partida.fin) return;
            var id = parseInt(el.getAttribute('data-dado'), 10), dd = miDado(id);
            if (!dd || dd.usado) return;
            dadoSel = (dadoSel === id) ? null : id;
            actualizarUI();
        });
    });
    Array.prototype.forEach.call(picker.querySelectorAll('[data-val]'), function(el) {
        el.addEventListener('click', function() {
            var id = dadoSel;
            dadoSel = null;
            fijarValorDado(id, parseInt(el.getAttribute('data-val'), 10));
        });
    });
    Array.prototype.forEach.call(picker.querySelectorAll('[data-d6r]'), function(el) {
        el.addEventListener('click', function() { usarD6r(dadoSel, parseInt(el.getAttribute('data-d6r'), 10), parseInt(el.getAttribute('data-signo'), 10)); });
    });
    var inline = document.getElementById('btnConfirmarInline');
    if (inline) inline.addEventListener('click', confirmarTirada);
    var bi = document.getElementById('btnIrDescarte');
    if (bi) bi.addEventListener('click', irADescarte);
    var bt = document.getElementById('btnTruco');
    if (bt) bt.addEventListener('click', usarTruco);

    document.getElementById('tituloAct').textContent = 'Activacion (' + j.act.length + '/' + (limiteActivacionJ(j) > 50 ? '\u221e' : limiteActivacionJ(j)) + ')';
    document.getElementById('tituloSinc').textContent = 'Sincronia (' + j.sinc.length + ')';
    var haySel = ay.activo && ay.fase === 'jugadas' && d && dadoLibreConValor(d) && d.t !== 'd20' && !d.res;
    var claseMia = function(id, enAct) {
        var c = '';
        var usada = t && t.pid === myId && (t.activadasIds || []).indexOf(id) !== -1;
        if (usada) c += ' usada';
        if (ay.activo) {
            if (ay.fase === 'jugadas') {
                if (enAct && ay.act[id] === 'ok') c += haySel ? ' resaltada' : ' resaltada-suave';
                else if (enAct && ay.act[id] === 'token') c += ' resaltada-token';
                else if (enAct && haySel) c += ' no-elegible';
            } else {
                if (ay.descDado.indexOf(id) !== -1) c += ' descarte-rojo';
                else if (ay.descAlgun[id]) c += ' descarte-prev';
                else if (ay.libre || (ay.puedeSinc && !enAct)) c += ' elegible-descarte';
            }
        }
        return c.trim();
    };
    sincronizarFila(document.getElementById('filaAct'), ordenarIds(j.act).map(function(id) {
        return { key: 'a' + id, crear: function() { return crearCartaMenorEl(id, 'act'); }, actualizar: function(el) { actualizarClaseCarta(el, claseMia(id, true)); } };
    }), 'Vacia');
    sincronizarFila(document.getElementById('filaSinc'), ordenarIds(j.sinc).map(function(id) {
        return { key: 's' + id, crear: function() { return crearCartaMenorEl(id, 'sinc'); }, actualizar: function(el) { actualizarClaseCarta(el, claseMia(id, false)); } };
    }), 'Vacia');
}

// ===== AVISOS Y DECISIONES PENDIENTES =====
var avisoVisto = null;
function procesarAvisos() {
    var max = 0;
    partida.avisos.forEach(function(a) { max = Math.max(max, a.id); });
    if (avisoVisto === null) { avisoVisto = max; return; }
    partida.avisos.forEach(function(a) {
        if (a.id > avisoVisto && a.para === myId && Date.now() - a.t < 90000) mostrarToast(a.txt);
    });
    avisoVisto = Math.max(avisoVisto, max);
}

var pendienteEnCurso = null;
function finPendiente(p) { pendienteEnCurso = null; commit(); }
function procesarPendientes() {
    if (!partida.iniciada || !tengoProgreso()) return;
    if (pendienteEnCurso !== null) {
        var sigue = partida.pendientes.some(function(p) { return p.id === pendienteEnCurso; });
        if (sigue) return;
        pendienteEnCurso = null;
    }
    var sm = document.getElementById('selectModal');
    if (sm && sm.style.display === 'flex') return;   // espera a que termine la seleccion en curso
    var p = partida.pendientes.filter(function(x) { return x.para === myId; })[0];
    if (!p) return;
    pendienteEnCurso = p.id;
    var quien = nom(p.origen);
    if (p.tipo === 'descarta') {
        var perm = permitidasDescarte(myId, p.donde), n = Math.min(p.n, perm.length);
        var donde = p.donde === 'act' ? 'de tu Activacion' : (p.donde === 'sinc' ? 'de tu Sincronia' : 'de tu mano');
        if (!n) { resolverPendiente(p.id, []); return finPendiente(p); }
        elegirCartas(quien + ' te obliga a descartar ' + n + ' carta(s) ' + donde + '. Elige', perm, n, false, function(sel) {
            resolverPendiente(p.id, sel || []); finPendiente(p);
        });
    } else if (p.tipo === 'zona') {
        var j = J(myId), hay = j.act.length < limiteActivacionJ(j);
        elegirOpcion(quien + ' te da ' + p.cartas.map(function(id) { return MENORES[id].nombre; }).join(', ') + '. Donde las colocas?', [
            { valor: 'act', texto: 'Activacion (' + j.act.length + '/' + limiteActivacionJ(j) + (hay ? '' : ', llena: iran a Sincronia') + ')' },
            { valor: 'sinc', texto: 'Sincronia' }
        ], function(z) { resolverPendiente(p.id, z || 'sinc'); finPendiente(p); }, false);
    } else if (p.tipo === 'swap') {
        var j2 = J(myId), n2 = Math.min(p.n, j2.act.length, j2.sinc.length);
        if (!n2) { resolverPendiente(p.id, { act: [], sinc: [] }); return finPendiente(p); }
        elegirCartas(quien + ' te obliga a intercambiar cartas: elige ' + n2 + ' de tu Activacion que pasan a Sincronia', j2.act, n2, false, function(a) {
            elegirCartas('Ahora elige ' + n2 + ' de tu Sincronia que pasan a Activacion', j2.sinc, n2, false, function(b) {
                resolverPendiente(p.id, { act: a || [], sinc: b || [] }); finPendiente(p);
            });
        });
    } else if (p.tipo === 'dados') {
        var j3 = J(myId), elegidos = [];
        var siguiente = function() {
            if (elegidos.length >= p.n || elegidos.length >= j3.pool.length) { resolverPendiente(p.id, elegidos); return finPendiente(p); }
            var ops = [];
            j3.pool.forEach(function(t, i) { if (elegidos.indexOf(i) === -1) ops.push({ valor: i, texto: t.toUpperCase() + ' (dado ' + (i + 1) + ')' }); });
            elegirOpcion(quien + ' te obliga a descartar ' + p.n + ' dado(s) de tu pool (vuelven al final de la ronda). Elige el ' + (elegidos.length + 1), ops, function(i) {
                elegidos.push(i === null ? ops[0].valor : i); siguiente();
            }, false);
        };
        siguiente();
    }
}
function procesarEventos() {
    procesarAvisos();
    procesarPendientes();
}
window.procesarEventos = procesarEventos;

// ===== REGISTRO =====
function renderRegistro() {
    var el = document.getElementById('registroList');
    if (!el) return;
    var items = partida.registro.slice(-60).reverse();
    el.innerHTML = items.length ? items.map(function(t) { return '<div class="registro-item">' + escaparHtml(fmtD(t)) + '</div>'; }).join('') :
        '<div class="registro-item">Sin eventos todavia.</div>';
}

// ===== FIN DE LA PARTIDA =====
var finMostrado = null;
function sincronizarFinPartida() {
    if (!partida.fin) { finMostrado = null; return; }
    var clave = partida.version;
    if (finMostrado === clave) return;
    finMostrado = clave;
    var ranking = partida.orden.slice().sort(function(a, b) { return J(b).pv - J(a).pv; });
    var txt = ranking.map(function(id, i) { return (i + 1) + '. ' + nom(id) + ' \u2014 ' + J(id).pv + ' PV'; }).join('\n');
    showNotice((partida.ganadores.length > 1 ? 'Empate entre ' : 'Gana ') + partida.ganadores.map(nom).join(' y ') + '\n\n' + txt, 'Fin de la partida');
}
window.renderizarMesa = renderizarMesa;
window.renderizarMiZona = renderizarMiZona;
window.renderRegistro = renderRegistro;
window.sincronizarFinPartida = sincronizarFinPartida;
window.htmlCartaMenorEstatica = htmlCartaMenorEstatica;
