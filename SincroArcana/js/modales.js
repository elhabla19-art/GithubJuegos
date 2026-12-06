// modales.js
// ===== TODAS LAS FUNCIONES DE MODALES =====
// (abrir, cerrar, mostrar/ocultar), EXCEPTO las de zoom (en zoom.js).

var pendingRemoveId = null;   // ID del jugador a eliminar
var pendingClaim = null;      // Datos del jugador en reclamo

// ===== 1. MODALES GENERICOS =====
function showLoading(text) {
    document.getElementById('loadingText').textContent = text;
    document.getElementById('loadingModal').style.display = 'flex';
}
function hideLoading() {
    document.getElementById('loadingModal').style.display = 'none';
}
function showNotice(text, title) {
    if (title === undefined) title = 'Aviso';
    var titleEl = document.getElementById('noticeTitle');
    var textEl = document.getElementById('noticeText');
    if (titleEl) titleEl.textContent = fmtD(title);
    if (textEl) textEl.textContent = fmtD(text);
    var modal = document.getElementById('noticeModal');
    if (modal) modal.style.display = 'flex';
}
function closeNotice() {
    var modal = document.getElementById('noticeModal');
    if (modal) modal.style.display = 'none';
}

// ===== 2. MODAL DE RECLAMO (nombre duplicado) =====
function showClaimModal(claim) {
    var modal = document.getElementById('claimModal');
    var text = document.getElementById('claimText');
    if (text) {
        var j = partida.jugadores[claim.oldId];
        text.textContent = 'Ya hay un jugador "' + claim.name + '" en la sala' +
            (j ? ' con ' + (j.runa ? 'la runa ' + getRuna(j.runa).nombre : 'ninguna runa') + ' y ' + j.pv + ' PV' : '') + '. Eres tu (te desconectaste antes)?';
    }
    if (modal) modal.style.display = 'flex';
}

function acceptClaim() {
    if (!pendingClaim) return;
    var staleTempId = myId;

    broadcastRemove(staleTempId);
    delete playersData[staleTempId];
    forgetJoiningId(staleTempId);

    // Asumo la identidad anterior: el heroe y la posicion ya viven en
    // partida.jugadores bajo ese id, asi que no hay nada que copiar.
    myId = pendingClaim.oldId;
    if (!playersData[myId]) playersData[myId] = { name: myName, offline: false };
    playersData[myId].name = myName;
    playersData[myId].offline = false;

    document.getElementById('claimModal').style.display = 'none';
    pendingClaim = null;
    actualizarUI();
    saveSession();

    broadcastRequestState();
    broadcastState('sync');
}

function declineClaim() {
    pendingClaim = null;
    document.getElementById('claimModal').style.display = 'none';
    revealJoiningId(myId);
    if (mqttClient && currentRoom) {
        mqttClient.publish('heroesbarcadia/room/' + currentRoom, JSON.stringify({ action: 'claim_declined', id: myId }));
    }
}

// ===== 3. MODALES DEL ANFITRION =====

// 3a. Reiniciar partida
function resetGlobalGame() {
    if (!currentRoom) {
        resetLocalGame();
        return;
    }
    if (hostId !== myId) {
        showNotice(hostId ? 'Solo el anfitrion de la sala puede reiniciar la partida.' : 'Todavia no hay un anfitrion asignado en la sala. Espera un momento e intenta de nuevo.');
        return;
    }
    var modal = document.getElementById('resetGameModal');
    if (modal) {
        modal.style.display = 'flex';
    } else {
        showNotice('No se pudo abrir el dialogo de reinicio. Recarga la pagina e intenta de nuevo.');
    }
}

function closeResetGameModal() {
    var modal = document.getElementById('resetGameModal');
    if (modal) modal.style.display = 'none';
}

function confirmResetGlobalGame() {
    closeResetGameModal();
    if (hostId !== myId) return;
    var v = siguienteVersion();
    resetLocalGame(v);
    broadcastReset(v);
    broadcastState('sync');
}

// 3b. Eliminar jugador
function solicitarEliminarJugador(id) {
    if (hostId !== myId) {
        showNotice('Solo el anfitrion puede eliminar jugadores.');
        return;
    }
    if (id === myId || !playersData[id]) return;
    pendingRemoveId = id;
    var nombre = playersData[id].name || 'este jugador';
    var textEl = document.getElementById('removePlayerText');
    if (textEl) {
        textEl.textContent = 'Eliminar a "' + nombre + '" de la sala? Sus cartas volveran al descarte y no podra seguir jugando salvo que vuelva a entrar.';
    }
    var modal = document.getElementById('removePlayerModal');
    if (modal) {
        modal.style.display = 'flex';
    } else {
        pendingRemoveId = null;
        showNotice('No se pudo abrir el dialogo de eliminar jugador. Recarga la pagina e intenta de nuevo.');
    }
}

function closeRemovePlayerModal() {
    pendingRemoveId = null;
    var modal = document.getElementById('removePlayerModal');
    if (modal) modal.style.display = 'none';
}

function confirmRemovePlayer() {
    var id = pendingRemoveId;
    closeRemovePlayerModal();
    if (!id || hostId !== myId || !playersData[id]) return;

    quitarJugadorDeJuego(id);
    partida.version = siguienteVersion();
    delete playersData[id];
    forgetJoiningId(id);
    broadcastRemove(id);
    broadcastState('sync');

    actualizarUI();
    saveSession();
}

// ===== 4. SELECTORES GENERICOS (opciones, cartas, si/no) =====
var selectCb = null;
var selectEstado = null;

function cerrarSelect() {
    var m = document.getElementById('selectModal');
    if (m) m.style.display = 'none';
    selectCb = null; selectEstado = null;
    setTimeout(function() { if (typeof procesarEventos === 'function') procesarEventos(); }, 80);   // por si hay una decision pendiente en espera
}

// Aviso breve y no bloqueante
function mostrarToast(txt) {
    var z = document.getElementById('toastZona');
    if (!z) return;
    var d = document.createElement('div');
    d.className = 'toast';
    d.textContent = fmtD(txt);
    z.appendChild(d);
    setTimeout(function() { d.classList.add('fuera'); }, 6500);
    setTimeout(function() { if (d.parentNode) d.parentNode.removeChild(d); }, 7200);
    while (z.children.length > 4) z.removeChild(z.firstChild);
}
window.mostrarToast = mostrarToast;
function imgCarta(id) {
    var c = MENORES[id];
    return '<img src="' + c.imagen + '" alt="' + escaparHtml(c.nombre) + '" onerror="cartaSinImagen(this)">';
}
function cartaSinImagen(img) {
    var d = document.createElement('div');
    d.className = 'carta-fallback';
    d.textContent = img.alt || '?';
    if (img.parentNode) img.parentNode.replaceChild(d, img);
}
window.cartaSinImagen = cartaSinImagen;

// opciones: [{ valor, texto }]  -> cb(valor) o cb(null) si se cancela
function elegirOpcion(titulo, opciones, cb, cancelable, rejilla) {
    var m = document.getElementById('selectModal');
    var lista = document.getElementById('selectLista');
    document.getElementById('selectTitulo').textContent = fmtD(titulo);
    lista.innerHTML = '';
    lista.className = 'select-lista' + (rejilla ? ' select-rejilla' : '');
    lista.style.display = ''; lista.style.gridTemplateColumns = '';
    if (typeof rejilla === 'number') { lista.classList.add('cols'); lista.style.display = 'grid'; lista.style.gridTemplateColumns = 'repeat(' + rejilla + ', 1fr)'; }
    document.getElementById('selectOk').style.display = 'none';
    var canc = document.getElementById('selectCancel');
    canc.style.display = cancelable === false ? 'none' : '';
    opciones.forEach(function(op) {
        var b = document.createElement('button');
        b.className = 'modal-btn btn-outline select-op';
        b.textContent = fmtD(op.texto);
        if (op.disabled) b.disabled = true;
        b.addEventListener('click', function() { var f = selectCb; cerrarSelect(); if (f) f(op.valor); });
        lista.appendChild(b);
    });
    selectCb = cb;
    selectEstado = { cancelar: function() { var f = selectCb; cerrarSelect(); if (f) f(null); } };
    m.style.display = 'flex';
}

// Elegir n cartas de una lista de ids de menores. opcional=true permite elegir menos.
function elegirCartas(titulo, ids, n, opcional, cb, cancelable) {
    if (!ids.length) { cb([]); return; }
    n = Math.min(n, ids.length);
    var m = document.getElementById('selectModal');
    var lista = document.getElementById('selectLista');
    document.getElementById('selectTitulo').textContent = fmtD(titulo) + (n > 1 ? ' (elige ' + n + ')' : '');
    lista.innerHTML = '';
    lista.className = 'select-lista select-cartas';
    var sel = [];
    var ok = document.getElementById('selectOk');
    ok.style.display = '';
    var canc = document.getElementById('selectCancel');
    canc.style.display = cancelable ? '' : 'none';
    function refrescar() { ok.disabled = !(opcional ? sel.length <= n : sel.length === n); ok.textContent = 'Confirmar (' + sel.length + '/' + n + ')'; }
    ids.forEach(function(id, i) {
        var d = document.createElement('div');
        d.className = 'select-carta';
        d.innerHTML = imgCarta(id) + '<span>' + escaparHtml(MENORES[id].nombre) + '</span>';
        d.addEventListener('click', function() {
            var k = sel.indexOf(i);
            if (k !== -1) { sel.splice(k, 1); d.classList.remove('sel'); }
            else if (sel.length < n) { sel.push(i); d.classList.add('sel'); }
            else if (n === 1) {
                Array.prototype.forEach.call(lista.children, function(x) { x.classList.remove('sel'); });
                sel = [i]; d.classList.add('sel');
            }
            refrescar();
        });
        lista.appendChild(d);
    });
    selectCb = cb;
    selectEstado = {
        cancelar: function() { var f = selectCb; cerrarSelect(); if (f) f(null); },
        confirmar: function() { var f = selectCb; var r = sel.map(function(i) { return ids[i]; }); cerrarSelect(); if (f) f(r); }
    };
    refrescar();
    m.style.display = 'flex';
}

function preguntarSiNo(texto, cb) {
    elegirOpcion(texto, [{ valor: true, texto: 'Si' }, { valor: false, texto: 'No' }], function(v) { cb(!!v); }, false);
}
function elegirRival(titulo, cb) {
    var rs = rivalesDe(myId);
    if (!rs.length) { cb(null); return; }
    if (rs.length === 1) { cb(rs[0]); return; }
    elegirOpcion(titulo, rs.map(function(id) { return { valor: id, texto: nom(id) + ' (' + J(id).pv + ' PV)' }; }), cb, true);
}

document.addEventListener('DOMContentLoaded', function() {
    var ok = document.getElementById('selectOk'), canc = document.getElementById('selectCancel');
    if (ok) ok.addEventListener('click', function() { if (selectEstado && selectEstado.confirmar) selectEstado.confirmar(); });
    if (canc) canc.addEventListener('click', function() { if (selectEstado) selectEstado.cancelar(); });
});
window.elegirOpcion = elegirOpcion;
window.elegirCartas = elegirCartas;
window.preguntarSiNo = preguntarSiNo;
window.elegirRival = elegirRival;

window.showLoading = showLoading;
window.hideLoading = hideLoading;
window.showNotice = showNotice;
window.closeNotice = closeNotice;
window.showClaimModal = showClaimModal;
window.acceptClaim = acceptClaim;
window.declineClaim = declineClaim;
window.resetGlobalGame = resetGlobalGame;
window.closeResetGameModal = closeResetGameModal;
window.confirmResetGlobalGame = confirmResetGlobalGame;
window.solicitarEliminarJugador = solicitarEliminarJugador;
window.closeRemovePlayerModal = closeRemovePlayerModal;
window.confirmRemovePlayer = confirmRemovePlayer;
