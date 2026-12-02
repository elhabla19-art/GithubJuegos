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
    var r = RUNAS[n];
    var inf = (tengoProgreso() && J(myId).runa === n) ? infoTruco() : null;
    var h = '<div class="runa-grande">' + r.simbolo + '</div><div class="zoom-nombre">' + escaparHtml(r.nombre) + ' <small>' + r.grupo + '</small></div>' +
        '<div class="zoom-stats"><span>Pasivo:</span> ' + escaparHtml(r.pasivo) + '</div>' +
        '<div class="zoom-stats ' + (inf && inf.listo ? 'hab-activa' : '') + '"><span>Potenciar con el D20 (1/turno, ' + reqD20Texto(n) + '):</span> ' + escaparHtml(r.truco) + '</div>';
    abrirModalZoom(h + '<button class="modal-btn btn-outline" id="zCerrar">Cerrar</button>');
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
