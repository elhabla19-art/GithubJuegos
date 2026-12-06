// js/zoom.js
// ===== VER EN GRANDE: menores, mayores, runas y jugadores =====

function abrirModalZoom(html) {
    var modal = document.getElementById('zoomModal');
    document.getElementById('zoomContent').innerHTML = fmtD(html);
    modal.style.display = 'flex';
    return document.getElementById('zoomContent');
}
function on(id, f) { var e = document.getElementById(id); if (e) e.addEventListener('click', f); }

// contexto: 'centro' | 'mia' | 'otro'
function abrirZoomMenor(id, contexto) {
    var c = MENORES[id];
    var h = '<div class="zoom-nombre" style="color:' + colorPalo(c.palo) + '">' + iconoPalo(c.palo, 22) + ' ' + escaparHtml(c.nombre) + '</div>' +
        '<div class="zoom-imagen"><img src="' + c.imagen + '" alt="' + escaparHtml(c.nombre) + '" onerror="cartaSinImagen(this)"></div>' +
        '<div class="carta-iconos grande">' + htmlIconosMenor(c) + '</div>' +
        '<div class="zoom-stats">' + escaparHtml(c.texto) + '</div>';
    var botones = '';
    var enMiTurno = tengoProgreso() && esMiTurno() && partida.turno && partida.turno.tirado;
    if (contexto === 'centro' && enMiTurno) botones += '<button class="modal-btn btn-primary" id="zTomar">Tomar con el dado seleccionado</button>';
    if (contexto === 'mia') {
        var j = J(myId), enAct = j && j.act.indexOf(id) !== -1;
        var pm = puedoMover(id);
        if (pm.ok) botones += '<button class="modal-btn btn-secondary" id="zMover">Mover a ' + (enAct ? 'Sincronia' : 'Activacion') + (!enAct && j.act.length >= limiteActivacionJ(j) ? ' (intercambiar)' : '') + '</button>';
        // Descartar solo cuando es un descarte a eleccion (sin jugadas ni condicion de descarte)
        var ayZ = enMiTurno ? calcularAyudas() : null;
        if (ayZ && ayZ.puedeSinc && !enAct) botones += '<button class="modal-btn btn-danger" id="zDescSinc">Descartar de Sincronia</button>';
        if (enMiTurno && calcularAyudas().libre) botones += '<button class="modal-btn btn-danger" id="zDescartar">Descartar</button>';
    }
    abrirModalZoom(h + (botones ? '<div class="zoom-acciones">' + botones + '</div>' : '') + '<button class="modal-btn btn-outline" id="zCerrar">Cerrar</button>');
    on('zTomar', function() { tomarCarta(id); });
    on('zMover', function() { moverCarta(id); });
    on('zDescartar', function() { descartarLibre(id); });
    on('zDescSinc', function() { descartarSinc(id); });
    on('zCerrar', cerrarZoom);
}

function abrirZoomMayor(n) {
    var def = MAYORES[n];
    var idx = -1;
    partida.mayores.forEach(function(m, i) { if (m.n === n) idx = i; });
    var m = idx !== -1 ? partida.mayores[idx] : null;
    var normal = !m || !m.inv;
    var h = '<div class="zoom-nombre">' + escaparHtml(def.nombre) + '</div>' +
        '<div class="zoom-imagen"><img src="' + def.imagen + '" alt="' + escaparHtml(def.nombre) + '" onerror="cartaSinImagen(this)" class="' + (m && m.inv ? 'img-invertida' : '') + '"></div>';
    if (m) {
        h += '<div class="mayor-linea"><span class="' + (m.inv ? 'mal' : 'bien') + '">' + (m.inv ? 'Invertido' : 'Normal') + '</span> | <span>' + (m.inv ? '-' : '+') + pvMayor(m) + ' PV</span> | <span class="iconos">' + iconosPalosMayor(n) + '</span></div>';
    }
    h += '<div class="zoom-stats"><span>Condicion de victoria:</span> ' + escaparHtml(def.condicion) + '</div>';
    if (m && tengoProgreso()) {
        var cumple = cumpleCondicion(n, myId);
        h += '<div class="estado-cumple ' + (cumple ? 'si' : 'no') + '">' + (cumple ? 'Cumpliendo' : 'Sin Cumplir') + '</div>';
    }
    h += '<div class="zoom-stats"><span>Habilidad ' + (normal ? 'Normal' : 'Invertida') + ' (3+ cartas de <span class="iconos-inline">' + iconosPalosMayor(n) + '</span>):</span> ' + escaparHtml(normal ? def.normal : def.invertida) + '</div>';
    if (m && tengoProgreso()) {
        var vig = habilidadVigente(myId, m, idx);
        h += '<div class="estado-cumple ' + (vig ? 'si' : 'no') + '">' + (vig ? 'Habilidad activa' : 'Habilidad inactiva') + '</div>';
    }
    abrirModalZoom(h + '<button class="modal-btn btn-outline" id="zCerrar">Cerrar</button>');
    on('zCerrar', cerrarZoom);
}

function abrirZoomRuna(n) {
    var r = n ? RUNAS[n] : null;
    var mia = tengoProgreso() && (J(myId).runa || 0) === (n || 0);
    var inf = (r && mia) ? infoTruco() : null;
    var h = r
        ? '<div class="runa-grande">' + r.simbolo + '</div><div class="zoom-nombre">' + escaparHtml(r.nombre) + ' <small>' + r.grupo + '</small></div>' +
          '<div class="zoom-stats"><span>Pasivo:</span> ' + escaparHtml(r.pasivo) + '</div>' +
          '<div class="zoom-stats ' + (inf && inf.listo ? 'hab-activa' : '') + '"><span>Potenciar con el D20 (1/turno, ' + reqD20Texto(n) + '):</span> ' + escaparHtml(r.truco) + '</div>'
        : '<div class="runa-grande">\u2205</div><div class="zoom-nombre">Sin runa</div>' +
          '<div class="zoom-stats">No tienes los beneficios pasivos de una runa. Para recuperarla saca un 20 natural en tu D20 (cara del dado, sin modificadores) o usa la Nueve de Copas.</div>';
    var botones = '';
    if (mia && rivalesDe(myId).length) {
        // Rival al que van los efectos de tu runa y de los pasivos de Mayor, hasta que lo cambies aqui
        var objActual = objetivoDe(myId);
        botones += '<div class="zoom-acciones"><div class="zoom-stats"><span>Rival objetivo</span> (efectos de tu runa y pasivos de Mayor)</div><div class="objetivo-lista">' +
            rivalesDe(myId).map(function(id) {
                return '<button class="modal-btn btn-outline obj-btn' + (id === objActual ? ' sel' : '') + '" data-obj="' + escaparHtml(id) + '">' + escaparHtml(nom(id)) + ' (' + J(id).pv + ' PV)</button>';
            }).join('') + '</div></div>';
    }
    if (mia) {
        // Manipulacion de Mayores y de tu runa (1 por turno): cuesta cartas o la propia runa
        var est = estadoManipulacion();
        var fila = function(key, texto) {
            return '<button class="modal-btn btn-outline" id="zManip_' + key + '"' + (est[key].ok ? '' : ' disabled') + '>' + texto + '</button>' +
                (est[key].ok ? '' : '<span class="manip-motivo">' + escaparHtml(est[key].motivo) + '</span>');
        };
        botones += '<div class="zoom-acciones"><div class="zoom-stats"><span>Manipulacion (1/turno)</span></div>' +
            fila('reemplazo', 'Reemplazar: \u22121 carta de cada palo') +
            fila('orient', 'Orientaci\u00f3n: Descarta Runa') +
            fila('runa', 'Cambiar Runa: \u22122 cartas del mismo palo') + '</div>';
    }
    abrirModalZoom(h + botones + '<button class="modal-btn btn-outline" id="zCerrar">Cerrar</button>');
    ['reemplazo', 'orient', 'runa'].forEach(function(k) { on('zManip_' + k, function() { ejecutarManipulacion(k); }); });
    Array.prototype.forEach.call(document.querySelectorAll('#zoomContent [data-obj]'), function(b) {
        b.addEventListener('click', function() {
            J(myId).objetivo = b.getAttribute('data-obj');
            commit();
            abrirZoomRuna(n);   // refresca la seleccion
        });
    });
    on('zCerrar', cerrarZoom);
}

function abrirZoomJugador(pid) {
    var j = J(pid);
    if (!j) return;
    var rn = RUNAS[j.runa] || { simbolo: '\u2205', nombre: 'Sin runa', pasivo: 'Este jugador no tiene Runa.' };
    var h = '<div class="runa-grande">' + rn.simbolo + '</div><div class="zoom-nombre">' + escaparHtml(nom(pid)) + ' <small>' + rn.nombre + '</small></div>' +
        '<div class="zoom-stats"><span>' + j.pv + ' PV</span> \u00b7 D6r ' + j.reserva + '/' + j.reservaMax + ' \u00b7 Pool ' + j.pool.join(' ').toUpperCase() + ' + D20</div>' +
        '<div class="zoom-stats">' + miniPalos(pid) + ' \u00b7 Activacion ' + j.act.length + ' \u00b7 Sincronia ' + j.sinc.length + '</div>' +
        '<div class="zoom-stats"><span>Runa:</span> ' + escaparHtml(rn.pasivo) + '</div>';
    h += '<div class="zoom-stats"><span>Activacion</span></div><div class="fila-cartas peq">' + (j.act.map(function(id) { return htmlCartaMenorEstatica(id, 'otro'); }).join('') || '<span class="vacio">Vacia</span>') + '</div>';
    h += '<div class="zoom-stats"><span>Sincronia</span></div><div class="fila-cartas peq">' + (j.sinc.map(function(id) { return htmlCartaMenorEstatica(id, 'otro'); }).join('') || '<span class="vacio">Vacia</span>') + '</div>';
    var cont = abrirModalZoom(h + '<button class="modal-btn btn-outline" id="zCerrar">Cerrar</button>');
    on('zCerrar', cerrarZoom);
    Array.prototype.forEach.call(cont.querySelectorAll('.carta.otro'), function(el) {
        el.addEventListener('click', function() { abrirZoomMenor(el.getAttribute('data-id'), 'otro'); });
    });
}

function cerrarZoom() {
    var modal = document.getElementById('zoomModal');
    if (modal) modal.style.display = 'none';
}
function cerrarZoomOAtras() { cerrarZoom(); }

document.addEventListener('DOMContentLoaded', function() {
    var modal = document.getElementById('zoomModal');
    modal.addEventListener('click', function(e) { if (e.target === modal) cerrarZoom(); });
});
window.abrirZoomMenor = abrirZoomMenor;
window.abrirZoomMayor = abrirZoomMayor;
window.abrirZoomRuna = abrirZoomRuna;
window.abrirZoomJugador = abrirZoomJugador;
window.cerrarZoom = cerrarZoom;
window.cerrarZoomOAtras = cerrarZoomOAtras;
