// js/juego.js
// ===== ESTADO DE LA PARTIDA Y FLUJO DE TURNOS =====
// Todo lo que cambia vive en "partida" y lleva un numero de version. Cada accion se
// aplica en el cliente que la hace y publica el estado completo ('estado'); los demas
// solo aceptan versiones mayores. Asi el azar (dados, mazos) nunca desincroniza.
//
// partida = {
//   version, iniciada, fin, ganadores: [ids],
//   ronda (1..6), vuelta (1..3: cada jugador tira 1 vez por vuelta), centroTam, orden: [ids], turnoIdx,
//   mazo: [idMenor], descarte: [idMenor], centro: [idMenor],
//   mayoresMazo: [n], mayores: [{ n, inv, ronda }],   // en mesa
//   runasBanco: [nRuna],
//   jugadores: { id: jugador }, turno: {...}, registro: [texto]
// }
// jugador = { pv, runa, runaInicial, act:[], sinc:[], pool:['d4',...], dados:[], reserva, reservaMax,
//             palosExtra:{palo:n}, paloAnulado, habCache:{}, ronda:{activadas,descVol,forzoDesc,sinc,movReac,runaPoder,m18} }
// dado = { id, t:'d6', v, mod, usado, temp, personal, gastos }

var POOL_INICIAL = ['d4', 'd4', 'd6', 'd6', 'd8'];

function nuevaPartidaVacia(version) {
    return {
        version: version || 0, iniciada: false, fin: false, ganadores: [],
        ronda: 1, vuelta: 1, centroTam: CENTRO_TAMANO, orden: [], turnoIdx: 0,
        mazo: [], descarte: [], centro: [],
        mayoresMazo: [], mayores: [], runasBanco: [],
        jugadores: {}, turno: null, registro: []
    };
}
var partida = nuevaPartidaVacia();

function siguienteVersion() { return Math.max((partida.version || 0) + 1, Date.now()); }

function nuevoEstadoRonda() {
    return { activadas: 0, d20Max: 0, extra: false, descVol: false, forzoDesc: false, sinc: false, movReac: false, runaPoder: false, m18: false, robaDado: false };
}
function nuevoTurno(pid) {
    return { pid: pid, tirado: false, acciones: 0, forzados: 0, ignorar: false, ajuste: false, relanzo: false,
        movLibre: false, bloqCarta: null, bloqDado: null, armado: null, m12: false, m17: false, uruz: false,
        runaPoder: false, truco: false, sinc: false, m18: false };
}

function aplicarPartida(p) {
    partida = p || nuevaPartidaVacia();
    ['mazo', 'descarte', 'centro', 'mayoresMazo', 'mayores', 'runasBanco', 'registro', 'orden', 'ganadores'].forEach(function(k) {
        if (!partida[k]) partida[k] = [];
    });
    if (!partida.jugadores) partida.jugadores = {};
    for (var pid in partida.jugadores) {
        var j = partida.jugadores[pid];
        if (!j.act) j.act = [];
        if (!j.sinc) j.sinc = [];
        if (!j.pool) j.pool = POOL_INICIAL.slice();
        if (!j.dados) j.dados = [];
        if (!j.palosExtra) j.palosExtra = {};
        if (!j.habCache) j.habCache = {};
        if (!j.ronda) j.ronda = nuevoEstadoRonda();
    }
    gameStarted = !!partida.iniciada;
}

function tengoProgreso() { return !!(partida && partida.jugadores && partida.jugadores[myId]); }
window.tengoProgreso = tengoProgreso;
function soyAnfitrionOLocal() { return !currentRoom || hostId === myId; }
function turnoActualId() {
    if (!partida.iniciada || partida.fin || !partida.orden.length) return null;
    return partida.orden[partida.turnoIdx % partida.orden.length];
}
function esMiTurno() { return turnoActualId() === myId; }
function jugadoresVisibles() {
    return Object.keys(playersData).filter(function(id) {
        return !(typeof isJoiningHidden === 'function' && isJoiningHidden(id));
    });
}

// ===== AYUDAS =====
function J(pid) { return partida.jugadores[pid]; }
function nom(pid) { return playersData[pid] ? playersData[pid].name : '---'; }
function logReg(txt) {
    partida.registro.push(txt);
    if (partida.registro.length > 120) partida.registro.shift();
}
function rivalesDe(pid) { return partida.orden.filter(function(id) { return id !== pid && partida.jugadores[id]; }); }
function azar(arr) { return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null; }
function cartasMano(j) { return j.act.concat(j.sinc); }
function esMio(pid) { return pid === myId; }

function valorDado(d) {
    if (d.v === null || d.v === undefined) return 0;   // dado aun sin resultado
    var c = carasDe(d.t);
    return Math.max(1, Math.min(c, d.v + (d.mod || 0)));
}

// Cuenta de palos en el tablero (Activacion + Sincronia) con extras y anulaciones
function contarPalos(pid) {
    var j = J(pid), c = { oros: 0, bastos: 0, copas: 0, espadas: 0 };
    cartasMano(j).forEach(function(id) { c[MENORES[id].palo]++; });
    for (var p in j.palosExtra) if (c[p] !== undefined) c[p] += j.palosExtra[p];
    if (j.d20Palo && c[j.d20Palo] !== undefined) c[j.d20Palo]++;   // truco de Wyrd (D20 cuenta como 1 carta)
    if (j.paloAnulado && c[j.paloAnulado] !== undefined) c[j.paloAnulado] = 0;
    return c;
}

// ===== MAZO / CENTRO / CARTAS =====
function robarMazoCarta() {
    if (!partida.mazo.length && partida.descarte.length) {
        partida.mazo = mezclar(partida.descarte);
        partida.descarte = [];
        logReg('Se baraja el descarte para formar un nuevo mazo.');
    }
    return partida.mazo.shift() || null;
}
function reponerCentro() {
    while (partida.centro.length < (partida.centroTam || CENTRO_TAMANO)) {
        var c = robarMazoCarta();
        if (!c) break;
        partida.centro.push(c);
    }
}
// Coloca una carta en la mano: zona 'act' | 'sinc' | null (preferida por palo). Activacion maximo 3.
function colocarCarta(j, id, zona) {
    var z = zona || ZONA_PREFERIDA[MENORES[id].palo];
    if (z === 'act' && j.act.length >= MAX_ACTIVACION) z = 'sinc';
    if (z === 'act') j.act.push(id); else j.sinc.push(id);
    return z;
}
function quitarCartaDeMano(j, id) {
    var i = j.act.indexOf(id);
    if (i !== -1) { j.act.splice(i, 1); return 'act'; }
    i = j.sinc.indexOf(id);
    if (i !== -1) { j.sinc.splice(i, 1); return 'sinc'; }
    return null;
}
function robarAMano(pid, n) {
    var j = J(pid), robadas = [];
    for (var i = 0; i < n; i++) {
        var c = robarMazoCarta();
        if (!c) break;
        colocarCarta(j, c, null);
        robadas.push(c);
    }
    return robadas;
}
function descartarCarta(pid, id, motivo) {
    var j = J(pid);
    if (!quitarCartaDeMano(j, id)) return false;
    if (motivo === 'forzado' && j.runa === RUNA_ISA) partida.centro.push(id);   // Isa: al Centro boca arriba
    else partida.descarte.push(id);
    return true;
}

// ===== INICIAR PARTIDA (solo anfitrion) =====
function iniciarJuego() {
    if (currentRoom && hostId !== myId) {
        showNotice(hostId ? 'Solo el anfitrion de la sala puede iniciar la partida.' : 'Todavia no hay un anfitrion asignado en la sala. Espera un momento e intenta de nuevo.');
        return;
    }
    if (partida.iniciada) { showNotice('La partida ya esta en curso. Usa "Reiniciar Todo" para empezar otra.'); return; }
    var ids = jugadoresVisibles();
    if (ids.length < 2 && currentRoom) {
        showNotice('Se necesitan al menos 2 jugadores para iniciar (hay ' + ids.length + ').');
        return;
    }
    if (ids.length === 0) { showNotice('No hay jugadores en la sala.'); return; }
    if (ids.length > MAX_JUGADORES) { showNotice('Maximo ' + MAX_JUGADORES + ' jugadores por partida. Hay ' + ids.length + '.'); return; }

    pedirD6Orientacion('Tira el d6 de orientacion del primer Arcano Mayor (1-3 Invertido, 4-6 Normal). Que salio?', function(d6) {
        if (d6 === null) return;
        construirPartida(ids, d6);
    });
}

// Pide el resultado de un d6 de orientacion tirado en la vida real
function pedirD6Orientacion(titulo, cb) {
    // Solo los 6 numeros: la carta toma la orientacion que salga (1-3 Invertido, 4-6 Normal)
    var ops = [];
    for (var i = 1; i <= 6; i++) ops.push({ valor: i, texto: String(i) });
    elegirOpcion('D6 de orientacion del Arcano Mayor. Que salio?', ops, function(v) { cb(v === null ? null : v); }, true, true);
}
window.pedirD6Orientacion = pedirD6Orientacion;

function construirPartida(ids, d6Inicial) {
    var p = nuevaPartidaVacia(siguienteVersion());
    p.iniciada = true;
    p.orden = mezclar(ids);
    p.mazo = mezclar(IDS_MENORES);
    p.mayoresMazo = mezclar(rangoNumeros(TOTAL_MAYORES).map(function(n) { return n - 1; }));
    var runas = mezclar(rangoNumeros(TOTAL_RUNAS));
    p.runasBanco = runas.slice(p.orden.length);
    p.centroTam = 2 * p.orden.length;   // el doble de cartas que jugadores
    aplicarPartida(p);

    p.orden.forEach(function(pid, i) {
        var j = {
            pv: 0, runa: runas[i], runaInicial: runas[i], act: [], sinc: [], pool: POOL_INICIAL.slice(), dados: [],
            reserva: 3, reservaMax: 3, palosExtra: {}, paloAnulado: null, habCache: {}, ronda: nuevoEstadoRonda()
        };
        partida.jugadores[pid] = j;
        for (var k = 0; k < CARTAS_INICIALES; k++) {
            var c = robarMazoCarta();
            if (c) { if (j.act.length < MAX_ACTIVACION) j.act.push(c); else j.sinc.push(c); }
        }
    });
    reponerCentro();
    logReg('Comienza la partida. Ronda 1 de ' + TOTAL_RONDAS + ' (' + VUELTAS_POR_RONDA + ' turnos por jugador en cada ronda). Centro de ' + p.centroTam + ' cartas.');
    revelarMayor(d6Inicial);
    hookInicioRonda();
    partida.turnoIdx = 0;
    iniciarTurno(partida.orden[0]);

    gameInitiator = myId;
    partida.version = siguienteVersion();
    broadcastStart(partida);
    actualizarUI();
    saveSession();
}
window.iniciarJuego = iniciarJuego;

// Publica el estado tras cualquier accion
function commit() {
    partida.version = siguienteVersion();
    broadcastEstado();
    actualizarUI();
    saveSession();
}
window.commit = commit;

// ===== MAYORES =====
function revelarMayor(d6) {
    var n = partida.mayoresMazo.shift();
    if (n === undefined) return null;
    var d = (d6 === undefined || d6 === null) ? tirarD(6) : d6;
    var m = { n: n, inv: d <= 3, ronda: partida.ronda, orient: d };
    partida.mayores.push(m);
    logReg('Se revela ' + MAYORES[n].nombre + ' (d6 = ' + d + '): ' + (m.inv ? 'INVERTIDO' : 'Normal') + '.');
    return m;
}
function pvMayor(m) {
    var base = MAYORES[m.n].pv, k = Math.max(0, partida.ronda - m.ronda);
    return Math.max(1, Math.floor(base / Math.pow(2, k)));
}

// ===== PV =====
function cambiarPv(pid, delta) {
    var j = J(pid);
    if (!j) return 0;
    var antes = j.pv;
    j.pv = Math.max(0, j.pv + delta);
    return j.pv - antes;
}

// ===== TURNOS =====
function iniciarTurno(pid) {
    var j = J(pid);
    partida.turno = nuevoTurno(pid);
    // Los dados son fisicos: aparecen como figuras sin resultado y el jugador indica lo que saco
    j.dados = [];
    j.pool.forEach(function(tp) { nuevoDado(j, tp); });
    nuevoDado(j, 'd20', { personal: true });
    if (typeof hookInicioTurno === 'function') hookInicioTurno(pid);
}

// v = null: el jugador aun debe indicar el resultado de la tirada fisica
function nuevoDado(j, tipo, extra) {
    var d = { id: 0, t: tipo, v: null, mod: 0, usado: false, temp: false, personal: false, gastos: 0 };
    for (var k in (extra || {})) d[k] = extra[k];
    d.id = (j.dados.reduce(function(m, x) { return Math.max(m, x.id); }, 0)) + 1;
    j.dados.push(d);
    return d;
}

function dadosPendientes(j) { return j.dados.filter(function(d) { return !d.usado && (d.v === null || d.v === undefined); }); }
function todosConValor(j) { return j.dados.length > 0 && j.dados.every(function(d) { return d.v !== null && d.v !== undefined; }); }

// El jugador indica el resultado fisico de un dado. Editable hasta confirmar la tirada;
// despues solo los dados que quedaron pendientes (relanzados o ganados durante el turno).
function fijarValorDado(dadoId, valor) {
    if (!partida.iniciada || partida.fin || !esMiTurno()) return;
    var j = J(myId), t = partida.turno, d = null;
    j.dados.forEach(function(x) { if (x.id === dadoId) d = x; });
    if (!d || d.usado) return;
    var pendiente = d.v === null || d.v === undefined;
    if (t.tirado && !pendiente) { showNotice('Este dado ya esta confirmado.'); return; }
    if (valor < 1 || valor > carasDe(d.t)) return;
    d.v = valor; d.mod = 0; d.gastos = 0;
    if (t.tirado) logReg(nom(myId) + ' indica el resultado de un ' + d.t + ': ' + valor + '.');
    commit();
}
window.fijarValorDado = fijarValorDado;

// Confirma la tirada: ya no se pueden editar los resultados. Aplica los efectos posteriores a la tirada.
function confirmarTirada() {
    if (!partida.iniciada || partida.fin) return;
    if (!esMiTurno()) { showNotice('No es tu turno.'); return; }
    var t = partida.turno, j = J(myId);
    if (t.tirado) { showNotice('Ya confirmaste la tirada de este turno.'); return; }
    if (!todosConValor(j)) { showNotice('Indica primero el resultado de todos tus dados: toca cada figura y elige el valor que sacaste.'); return; }
    var d20 = j.dados.filter(function(d) { return d.personal; })[0];
    d20.mod = j.d20Bono || 0;   // Nauthiz: bono permanente del D20
    j.d20Ult = valorDado(d20);
    j.ronda.d20Max = Math.max(j.ronda.d20Max || 0, valorDado(d20));
    t.tirado = true;
    logReg(nom(myId) + ' tira: ' + j.dados.map(function(d) { return d.t + '=' + d.v; }).join(', ') + '.');
    if (typeof hookPostTirada === 'function') hookPostTirada(myId);
    // Sin Runa: un 20 natural en el d20 personal (cara del dado, sin modificadores) la recupera
    if (!j.runa && d20.v === 20 && partida.runasBanco.length) {
        logReg(nom(myId) + ' saca un 20 natural en su d20 personal: recupera una Runa.');
        elegirRunaDelBanco('20 natural. Elige la Runa que recuperas', false, function(n) {
            if (n) tomarRunaDelBanco(myId, n, 'natural');
            commit();
        });
        return;
    }
    commit();
}
window.confirmarTirada = confirmarTirada;
window.tirarDados = confirmarTirada;   // compatibilidad

// Gasta 1 d6 de reserva para modificar un dado (+1 / -1; maximo 2 por dado, 3 con Fehu)
function modificarDado(dadoId, delta) {
    if (!esMiTurno() || !partida.turno.tirado) return;
    var j = J(myId), d = null;
    j.dados.forEach(function(x) { if (x.id === dadoId) d = x; });
    if (!d || d.usado) return;
    if (d.personal) { showNotice('El d20 personal no se modifica con d6 de reserva.'); return; }
    var limite = (j.runa === RUNA_FEHU) ? 3 : 2;
    if ((d.gastos || 0) >= limite) { showNotice('Maximo ' + limite + ' d6 de reserva por tirada en un mismo dado.'); return; }
    if (j.reserva <= 0) { showNotice('No te quedan d6 en la reserva.'); return; }
    var nuevo = valorDado(d) + delta;
    if (nuevo < 1 || nuevo > carasDe(d.t)) { showNotice('El dado no puede salirse de su rango.'); return; }
    j.reserva--;
    d.gastos = (d.gastos || 0) + 1;
    d.mod = (d.mod || 0) + delta;
    logReg(nom(myId) + ' gasta 1 d6 de reserva: ' + d.t + ' ' + (delta > 0 ? '+1' : '-1') + ' (ahora ' + valorDado(d) + ').');
    commit();
}
window.modificarDado = modificarDado;

// ===== FIN DE TURNO: descartes obligatorios, regla de oro, paso al siguiente =====
// Cartas que se descartarian por dados sobrantes (prioridad a Activacion). No modifica el estado.
function descartesForzados(pid) {
    var j = J(pid), res = [];
    if (!j) return res;
    var restantes = j.act.concat(j.sinc);
    j.dados.filter(function(d) { return !d.usado && d.v !== null && d.v !== undefined; }).forEach(function(d) {
        var v = valorDado(d);
        if (d.personal && j.runa === RUNA_ISA && v <= 3) return;   // truco de Isa (d20)
        for (var i = 0; i < restantes.length; i++) {
            if (MENORES[restantes[i]].desc >= v) {
                res.push({ dado: d.id, carta: restantes[i] });
                restantes.splice(i, 1);
                break;
            }
        }
    });
    return res;
}
window.descartesForzados = descartesForzados;

var d6Orient = null;   // resultado del d6 de orientacion del proximo Mayor (lo indica quien cierra la ronda)
function esUltimoTurnoDeRonda() {
    return partida.turnoIdx === partida.orden.length - 1 && partida.vuelta >= VUELTAS_POR_RONDA;
}

function terminarTurno() {
    if (!partida.iniciada || partida.fin) return;
    var turnoId = turnoActualId();
    if (!(turnoId === myId || (soyAnfitrionOLocal() && turnoId))) { showNotice('Solo puedes terminar tu propio turno.'); return; }
    var pid = turnoId, j = J(pid), t = partida.turno;
    if (!t.tirado) { showNotice('Primero indica y confirma el resultado de tus dados.'); return; }
    if (pid === myId) {
        if (dadosPendientes(j).length) { showNotice('Indica el resultado de tus dados nuevos antes de terminar el turno.'); return; }
        var ay = calcularAyudas();
        if (t.acciones === 0 && !Object.keys(ay.forzados).length && ay.hayJugadas) {
            showNotice('Tienes jugadas posibles: debes tomar o activar al menos una carta. Solo puedes descartar cuando no tienes jugadas y ningun dado sobrante te obliga a descartar.', 'Regla de oro');
            return;
        }
    }

    // Si se cierra la ronda se revelara otro Mayor: hay que tirar su d6 de orientacion antes de tocar nada
    if (esUltimoTurnoDeRonda() && partida.ronda < TOTAL_RONDAS && partida.mayoresMazo.length && d6Orient === null) {
        pedirD6Orientacion('Se cierra la ronda: tira el d6 de orientacion del siguiente Arcano Mayor. Que salio?', function(d) {
            if (d === null) return;
            d6Orient = d;
            terminarTurno();
        });
        return;
    }

    // Descartes forzados por dados sobrantes
    descartesForzados(pid).forEach(function(f) {
        var d = null;
        j.dados.forEach(function(x) { if (x.id === f.dado) d = x; });
        descartarCarta(pid, f.carta, 'forzado');
        t.forzados++; t.acciones++;
        logReg(nom(pid) + ' descarta ' + MENORES[f.carta].nombre + ' (dado sobrante ' + d.t + '=' + valorDado(d) + ').');
    });

    // Regla de oro: al menos 1 carta tomada, activada o descartada
    if (t.acciones === 0 && cartasMano(j).length > 0 && pid === myId) {
        elegirCartas('Regla de oro: debes tomar, activar o descartar al menos 1 carta. Elige una para descartar.',
            cartasMano(j), 1, false, function(sel) {
                if (!sel || !sel.length) return;
                descartarCarta(pid, sel[0], 'voluntario');
                j.ronda.descVol = true;
                t.acciones++;
                logReg(nom(pid) + ' descarta ' + MENORES[sel[0]].nombre + ' voluntariamente (regla de oro).');
                pasarAlSiguiente();
            });
        commit();
        return;
    }
    pasarAlSiguiente();
}
window.terminarTurno = terminarTurno;

function pasarAlSiguiente() {
    var pid = turnoActualId();
    if (pid) {
        var j = J(pid);
        j.dados = j.dados.filter(function(d) { return false; });   // los dados se vuelven a tirar cada turno
    }
    partida.turnoIdx++;
    if (partida.turnoIdx >= partida.orden.length) {
        partida.turnoIdx = 0;
        if (partida.vuelta < VUELTAS_POR_RONDA) {
            partida.vuelta++;
            logReg('Vuelta ' + partida.vuelta + ' de ' + VUELTAS_POR_RONDA + ' de la ronda ' + partida.ronda + '.');
        } else {
            finDeRonda();
        }
    }
    if (!partida.fin) iniciarTurno(partida.orden[partida.turnoIdx]);
    commit();
}

// ===== FIN DE RONDA: cosecha =====
function finDeRonda() {
    logReg('--- Cosecha de la ronda ' + partida.ronda + ' ---');
    partida.orden.forEach(function(pid) {
        var j = J(pid);
        if (!j) return;
        partida.mayores.forEach(function(m) {
            if (typeof cumpleCondicion !== 'function' || !cumpleCondicion(m.n, pid)) return;
            var pv = pvMayor(m);
            if (m.inv) {
                var perd = -cambiarPv(pid, -pv);
                logReg(nom(pid) + ' cumple ' + MAYORES[m.n].nombre + ' (invertido): -' + perd + ' PV.');
            } else {
                cambiarPv(pid, pv);
                logReg(nom(pid) + ' cumple ' + MAYORES[m.n].nombre + ': +' + pv + ' PV.');
            }
        });
    });
    // Recuperacion de estabilidad y limpieza de dados temporales
    partida.orden.forEach(function(pid) {
        var j = J(pid);
        j.reserva = Math.min(j.reservaMax, j.reserva + 1);
        j.habCache = {};
        j.paloAnulado = null;
        j.palosExtra = {};
        j.d20Palo = null;
        j.ronda = nuevoEstadoRonda();
    });

    if (partida.ronda >= TOTAL_RONDAS) { terminarPartida(); return; }
    partida.ronda++;
    partida.vuelta = 1;
    reponerCentro();
    revelarMayor(d6Orient);
    d6Orient = null;
    logReg('Comienza la ronda ' + partida.ronda + ' de ' + TOTAL_RONDAS + '.');
    hookInicioRonda();
}

function terminarPartida() {
    partida.fin = true;
    var max = -1;
    partida.orden.forEach(function(pid) { max = Math.max(max, J(pid).pv); });
    partida.ganadores = partida.orden.filter(function(pid) { return J(pid).pv === max; });
    logReg('Fin de la partida. ' + (partida.ganadores.length > 1 ? 'Empate entre ' : 'Gana ') +
        partida.ganadores.map(nom).join(' y ') + ' con ' + max + ' PV.');
}

// ===== JUGADOR ELIMINADO O QUE SALE =====
function quitarJugadorDeJuego(pid) {
    if (!partida.jugadores[pid]) return;
    var j = partida.jugadores[pid];
    partida.descarte = partida.descarte.concat(j.act, j.sinc);
    if (j.runa) partida.runasBanco.push(j.runa);
    var idx = partida.orden.indexOf(pid);
    delete partida.jugadores[pid];
    if (idx !== -1) {
        partida.orden.splice(idx, 1);
        if (idx < partida.turnoIdx) partida.turnoIdx--;
        else if (idx === partida.turnoIdx && partida.orden.length) {
            if (partida.turnoIdx >= partida.orden.length) { partida.turnoIdx = 0; }
            iniciarTurno(partida.orden[partida.turnoIdx]);
        }
        if (!partida.orden.length) partida.turnoIdx = 0;
    }
}
window.quitarJugadorDeJuego = quitarJugadorDeJuego;

// ===== UI GENERAL =====
function actualizarUI() {
    var startBtn = document.getElementById('startGameBtn');
    if (startBtn) {
        startBtn.disabled = !!partida.iniciada;
        startBtn.textContent = partida.iniciada ? 'Partida en curso' : 'Iniciar partida';
        startBtn.style.display = soyAnfitrionOLocal() ? '' : 'none';
    }
    var enTurno = partida.iniciada && !partida.fin && esMiTurno();
    var rollBtn = document.getElementById('rollBtn');
    if (rollBtn) {
        rollBtn.style.display = partida.iniciada ? '' : 'none';
        rollBtn.textContent = 'Confirmar tirada';
        rollBtn.disabled = !(enTurno && partida.turno && !partida.turno.tirado && tengoProgreso() && todosConValor(J(myId)));
        rollBtn.style.display = (partida.iniciada && enTurno && partida.turno && !partida.turno.tirado) ? '' : 'none';
    }
    var passBtn = document.getElementById('passTurnBtn');
    if (passBtn) {
        var turnoId = turnoActualId();
        var puede = partida.iniciada && !partida.fin && partida.turno && partida.turno.tirado &&
            (esMiTurno() || (soyAnfitrionOLocal() && !!turnoId));
        passBtn.style.display = partida.iniciada ? '' : 'none';
        passBtn.disabled = !puede;
        passBtn.textContent = (esMiTurno() || !puede) ? 'Terminar turno' : 'Terminar turno (anfitrion)';
    }
    var habBtn = document.getElementById('habilidadesBtn');
    if (habBtn) habBtn.style.display = (partida.iniciada && tengoProgreso() && !partida.fin) ? '' : 'none';
    var sincBtn = document.getElementById('sincroniaBtn');
    if (sincBtn) sincBtn.style.display = (partida.iniciada && tengoProgreso() && !partida.fin) ? '' : 'none';
    var resetBtn = document.getElementById('resetGameBtn');
    if (resetBtn) resetBtn.style.display = (hostId === myId) ? '' : 'none';

    if (typeof renderizarMesa === 'function') renderizarMesa();
    if (typeof renderizarMiZona === 'function') renderizarMiZona();
    renderLeaderboard();
    if (typeof renderRegistro === 'function') renderRegistro();
    if (typeof sincronizarFinPartida === 'function') sincronizarFinPartida();
}
window.actualizarUI = actualizarUI;

function resetLocalGame(version) {
    aplicarPartida(nuevaPartidaVacia(version || siguienteVersion()));
    gameInitiator = null;
    if (typeof cerrarZoom === 'function') cerrarZoom();
    actualizarUI();
    saveSession();
}
window.resetLocalGame = resetLocalGame;
