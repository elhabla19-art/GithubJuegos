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
        jugadores: {}, turno: null, registro: [],
        pendientes: [], pendSeq: 0, avisos: [], avisoSeq: 0
    };
}
var partida = nuevaPartidaVacia();

function siguienteVersion() { return Math.max((partida.version || 0) + 1, Date.now()); }

function nuevoEstadoRonda() {
    return { activadas: 0, d20Max: 0, extra: false, descVol: false, forzoDesc: false, sinc: false, movReac: false, runaPoder: false, m18: false, robaDado: false };
}
function nuevoTurno(pid) {
    return { pid: pid, tirado: false, acciones: 0, forzados: 0, ignorar: false, ajuste: false, relanzo: false,
        jugadas: 0, descartes: 0, descAct: 0, descSinc: 0, faseDesc: false, descLibre: false,
        movLibre: false, bloqCarta: null, bloqDado: null, armado: null, m12: false, m17: false, uruz: false,
        runaPoder: false, truco: false, sinc: false, m18: false, m9: false, tomadas: 0, umbralExtra: {}, sinTope: false };
}

function aplicarPartida(p) {
    partida = p || nuevaPartidaVacia();
    ['mazo', 'descarte', 'centro', 'mayoresMazo', 'mayores', 'runasBanco', 'registro', 'orden', 'ganadores', 'pendientes', 'avisos'].forEach(function(k) {
        if (!partida[k]) partida[k] = [];
    });
    if (!partida.jugadores) partida.jugadores = {};
    if (typeof partida.pendSeq !== 'number') partida.pendSeq = 0;
    if (typeof partida.avisoSeq !== 'number') partida.avisoSeq = 0;
    for (var pid in partida.jugadores) {
        var j = partida.jugadores[pid];
        if (!j.act) j.act = [];
        if (!j.sinc) j.sinc = [];
        if (!j.pool) j.pool = POOL_INICIAL.slice();
        if (!j.dados) j.dados = [];
        if (!j.palosExtra) j.palosExtra = {};
        if (!j.habCache) j.habCache = {};
        if (!j.ronda) j.ronda = nuevoEstadoRonda();
        j.id = pid;
        ['reservaTemp', 'limExtra', 'limRonda', 'berkana'].forEach(function(k) { if (typeof j[k] !== 'number') j[k] = 0; });
        if (!j.poolTemp) j.poolTemp = [];
        if (!j.prot) j.prot = {};
        if (!j.ef) j.ef = {};
        if (!j.efRonda) j.efRonda = {};
        if (!j.poolPerdidos) j.poolPerdidos = [];
        if (!j.poolExtra) j.poolExtra = [];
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
// Avisos breves (toasts) dirigidos a un jugador: se sincronizan con el estado
function avisar(pid, txt) {
    if (!pid) return;
    partida.avisos.push({ id: ++partida.avisoSeq, para: pid, txt: txt, t: Date.now() });
    if (partida.avisos.length > 14) partida.avisos.shift();
}
window.avisar = avisar;
// Rival objetivo de los efectos de tu Runa y de los pasivos de Mayor (se elige en la vista de la runa)
function objetivoDe(pid) {
    var j = J(pid);
    if (!j) return null;
    var rs = rivalesDe(pid);
    if (j.objetivo && rs.indexOf(j.objetivo) !== -1) return j.objetivo;
    return rs[0] || null;
}
window.objetivoDe = objetivoDe;
function rivalesDe(pid) { return partida.orden.filter(function(id) { return id !== pid && partida.jugadores[id]; }); }
function azar(arr) { return arr.length ? arr[Math.floor(Math.random() * arr.length)] : null; }
function cartasMano(j) { return j.act.concat(j.sinc); }
function esMio(pid) { return pid === myId; }

function valorDado(d) {
    if (d.v === null || d.v === undefined) return 0;   // dado aun sin resultado
    var v = Math.max(1, d.v + (d.mod || 0));
    return d.t === 'd20' ? Math.min(20, v) : v;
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
    // Regla: primero se llena la Activacion (max. 3) y el resto va a Sincronia
    var z = zona || 'act';
    if (z === 'act' && j.act.length >= limiteActivacionJ(j)) z = 'sinc';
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
    elegirOpcion('D6 de orientacion del Arcano Mayor. Que salio?', ops, function(v) { cb(v === null ? null : v); }, true, 3);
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
            id: pid, pv: 0, runa: runas[i], runaInicial: runas[i], act: [], sinc: [], pool: POOL_INICIAL.slice(), dados: [],
            reserva: 3, reservaMax: 3, reservaTemp: 0, limExtra: 0, limRonda: 0, berkana: 0, poolTemp: [], runaProt: false,
            prot: {}, ef: {}, efRonda: {}, poolPerdidos: [], poolExtra: [],
            palosExtra: {}, paloAnulado: null, habCache: {}, ronda: nuevoEstadoRonda()
        };
        partida.jugadores[pid] = j;
        for (var k = 0; k < CARTAS_INICIALES; k++) {
            var c = robarMazoCarta();
            if (c) { colocarCarta(j, c, null); }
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
    j.prot = {};   // las protecciones de tus trucos duran hasta el inicio de tu siguiente turno
    j.pool.forEach(function(tp) { nuevoDado(j, tp); });
    (j.poolExtra || []).forEach(function(tp) { nuevoDado(j, tp, { temp: true }); });   // dados robados / ganados para la ronda
    nuevoDado(j, 'd20', { personal: true });
    sincronizarDadosReserva(j);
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

// Dados de reserva D6r: se tiran despues de los demas y sirven para sumar o restar a otro dado
function sincronizarDadosReserva(j) {
    var total = (j.reserva || 0) + (j.reservaTemp || 0);
    var res = j.dados.filter(function(d) { return d.res && !d.usado; });
    while (res.length < total) {
        var temp = res.filter(function(d) { return d.temp; }).length < (j.reservaTemp || 0);
        res.push(nuevoDado(j, 'd6', { res: true, temp: temp }));
    }
    while (res.length > total) {
        var pend = res.filter(function(d) { return d.v === null; });
        var quitar = (pend.length ? pend : res).slice(-1)[0];
        j.dados.splice(j.dados.indexOf(quitar), 1);
        res.splice(res.indexOf(quitar), 1);
    }
}
window.sincronizarDadosReserva = sincronizarDadosReserva;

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
    if (d20) {
        d20.mod = j.d20Bono || 0;   // Nauthiz: bono permanente del D20
        j.d20Ult = valorDado(d20);
        j.ronda.d20Max = Math.max(j.ronda.d20Max || 0, valorDado(d20));
    }
    t.tirado = true;
    logReg(nom(myId) + ' tira: ' + j.dados.map(function(d) { return d.t + '=' + d.v; }).join(', ') + '.');
    if (typeof hookPostTirada === 'function') hookPostTirada(myId);
    // Sin Runa: un 20 natural en el d20 personal (cara del dado, sin modificadores) la recupera
    if (!j.runa && d20 && d20.v === 20 && partida.runasBanco.length) {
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

// Gasta 1 D6r para sumar o restar su valor al resultado de otro dado (maximo 2 D6r por dado, 3 con Fehu)
function usarD6r(dadoId, resId, signo) {
    if (!esMiTurno() || !partida.turno.tirado) return;
    var j = J(myId), d = null, r = null;
    j.dados.forEach(function(x) { if (x.id === dadoId) d = x; if (x.id === resId) r = x; });
    if (!d || !r || d.usado || r.usado || !r.res || d.res) return;
    if (d.v === null || r.v === null) { showNotice('Indica primero el resultado de esos dados.'); return; }
    if (d.t === 'd20') { showNotice('El D20 personal no se modifica con D6r.'); return; }
    var limite = (j.runa === RUNA_FEHU) ? 3 : 2;
    if ((d.gastos || 0) >= limite) { showNotice('Maximo ' + limite + ' D6r por tirada en un mismo dado.'); return; }
    if (signo < 0 && valorDado(d) - r.v < 1) { showNotice('El resultado no puede bajar de 1.'); return; }
    d.mod = (d.mod || 0) + signo * r.v;
    d.gastos = (d.gastos || 0) + 1;
    r.usado = true;
    if (r.temp) j.reservaTemp = Math.max(0, (j.reservaTemp || 0) - 1); else j.reserva = Math.max(0, j.reserva - 1);
    logReg(nom(myId) + ' gasta un D6r (' + r.v + '): ' + d.t.toUpperCase() + ' ' + (signo > 0 ? '+' : '-') + r.v + ' (ahora ' + valorDado(d) + ').');
    commit();
}
window.usarD6r = usarD6r;

// ===== FIN DE TURNO: descartes obligatorios, regla de oro, paso al siguiente =====
// ===== FASES DEL TURNO =====
// 1) Jugadas: cada dado toma UNA carta del Centro o activa UNA carta de Activacion (obligatorio si hay jugadas).
// 2) Descarte (con los dados que sobran, un dado por carta, solo cartas de Activacion con Descarte >= dado):
//      - sin jugadas hechas: se descartan todas las que se pueda (un dado por carta);
//      - con alguna jugada hecha: solo 1 carta.
//    Si no hubo jugadas ni se cumple ninguna condicion de descarte, se descarta 1 carta a eleccion (Activacion o Sincronia).
function jugadasPosibles(pid) {
    var j = J(pid), t = partida.turno;
    if (!j || !t) return false;
    var yaActivada = function(id) { return (t.activadasIds || []).indexOf(id) !== -1; };
    return j.dados.some(function(d) {
        if (d.usado || d.v === null || d.v === undefined) return false;
        return partida.centro.some(function(id) { var e = evaluarUso(pid, d, id, 'toma'); return e.ok || !!e.token; }) ||
            j.act.some(function(id) { if (yaActivada(id)) return false; var e = evaluarUso(pid, d, id, 'act'); return e.ok || !!e.token; });
    });
}
// dadoId -> cartas de Activacion que ese dado permite descartar (Descarte >= resultado)
function descartesPosibles(pid) {
    var j = J(pid), map = {};
    if (j.ronda && j.ronda.isa) return map;   // truco de Isa: los dados bajos no obligan a descartar esta ronda
    j.dados.forEach(function(d) {
        if (d.usado || d.res || d.v === null || d.v === undefined) return;
        var v = valorDado(d);
        map[d.id] = j.act.filter(function(id) { return MENORES[id].desc >= v; });
    });
    return map;
}
function estadoTurno(pid) {
    var j = J(pid), t = partida.turno;
    var r = { fase: 'jugadas', jugadas: 0, descartes: 0, descAct: 0, descSinc: 0, map: {}, hayCombos: false, hayJugadas: false, pendientes: 0,
        puedeActDado: false, puedeSinc: false, obligatorio: false, libre: false, irADescarte: false };
    if (!j || !t || !t.tirado) return r;
    r.jugadas = t.jugadas || 0; r.descartes = t.descartes || 0; r.descAct = t.descAct || 0; r.descSinc = t.descSinc || 0;
    r.pendientes = dadosPendientes(j).length;
    r.hayJugadas = !t.faseDesc && jugadasPosibles(pid);
    r.fase = (t.faseDesc || (!r.hayJugadas && r.pendientes === 0)) ? 'descarte' : 'jugadas';
    r.map = descartesPosibles(pid);
    r.hayCombos = Object.keys(r.map).some(function(k) { return r.map[k].length > 0; });
    if (r.jugadas === 0) {
        // Sin tomar ni activar: descarte OBLIGATORIO de las cartas de Activacion que cumplan (un dado por carta)
        r.puedeActDado = r.hayCombos;
        r.obligatorio = r.hayCombos;
        // Sin nada que cumplir: 1 carta a eleccion (Activacion o Sincronia)
        r.libre = r.fase === 'descarte' && r.descartes === 0 && !r.hayCombos && !t.descLibre && cartasMano(j).length > 0;
    } else {
        // Con alguna jugada: descarte VOLUNTARIO, maximo 2 cartas, al menos una de Activacion con valor de descarte.
        // Una de Sincronia solo despues de descartar una de Activacion, o sola si no hay forma de descartar de Activacion.
        r.puedeActDado = r.descartes < 2 && r.hayCombos;
        r.puedeSinc = r.descSinc === 0 && r.descartes < 2 && j.sinc.length > 0 && (r.descAct >= 1 || !r.hayCombos);
        r.irADescarte = r.fase === 'jugadas' && (r.hayCombos || j.sinc.length > 0);
    }
    return r;
}
window.estadoTurno = estadoTurno;
window.descartesPosibles = descartesPosibles;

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
    if (partida.pendientes.length) {
        partida.pendientes.slice().forEach(function(p) {   // si el jugador afectado esta desconectado se resuelve al azar
            if (!J(p.para) || (playersData[p.para] && playersData[p.para].offline)) resolverPendienteAzar(p.id);
        });
        if (partida.pendientes.length) {
            showNotice('Esperando que ' + partida.pendientes.map(function(p) { return nom(p.para); }).join(' y ') + ' elija(n) lo que debe(n) descartar o cambiar por un efecto rival.', 'Esperando');
            return;
        }
    }

    // Si el anfitrion fuerza el paso de otro jugador no se exigen las fases
    if (pid === myId) {
        var est = estadoTurno(pid);
        if (est.pendientes) { showNotice('Indica el resultado de tus dados nuevos antes de terminar el turno.'); return; }
        if (est.fase === 'jugadas' && est.jugadas === 0 && est.hayJugadas) {
            showNotice('Tienes jugadas posibles: debes tomar una carta del Centro o activar una de tu Activacion antes de terminar.', 'Jugada obligatoria');
            return;
        }
        if (est.obligatorio) {
            showNotice('Debes descartar: selecciona un dado sobrante y toca la carta de Activacion resaltada en rojo (un dado por carta).', 'Descarte obligatorio');
            return;
        }
        if (est.libre) {
            showNotice('No hiciste ninguna jugada ni se cumple ninguna condicion de descarte: descarta 1 carta a tu eleccion (toca una carta de tu mano).', 'Regla de oro');
            return;
        }
    }

    // Si se cierra la ronda se revelara otro Mayor: hay que tirar su d6 de orientacion
    if (esUltimoTurnoDeRonda() && partida.ronda < TOTAL_RONDAS && partida.mayoresMazo.length && d6Orient === null) {
        pedirD6Orientacion('', function(d) {
            if (d === null) return;
            d6Orient = d;
            terminarTurno();
        });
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
        j.ef = {};                                                // las restricciones rivales duran hasta el final de este turno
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
        j.reservaTemp = 0;                       // los D6r temporales duran la ronda
        j.limRonda = 0;                          // Teiwaz (truco) dura la ronda
        j.runaProt = false;
        if (j.nauthizOn) j.d20Bono = (j.d20Bono || 0) + 1;
        (j.poolTemp || []).forEach(function(m) { if (j.pool[m.idx] === m.a) j.pool[m.idx] = m.de; });   // La Rueda dura la ronda
        j.poolTemp = [];
        (j.poolPerdidos || []).forEach(function(t) { if (j.pool.length < MAX_DADOS) j.pool.push(t); });   // dados destruidos o robados vuelven
        j.poolPerdidos = []; j.poolExtra = [];
        j.efRonda = {};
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
    partida.pendientes = partida.pendientes.filter(function(p) {
        if (p.tipo === 'zona' && (p.para === pid || p.origen === pid)) partida.descarte = partida.descarte.concat(p.cartas || []);
        return p.para !== pid && p.origen !== pid;
    });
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
    var ordBtn = document.getElementById('ordenarBtn');
    if (ordBtn) ordBtn.style.display = (partida.iniciada && tengoProgreso() && !partida.fin) ? '' : 'none';
    var compBtn = document.getElementById('comprarBtn');
    if (compBtn) compBtn.style.display = (partida.iniciada && tengoProgreso() && !partida.fin) ? '' : 'none';
    var resetBtn = document.getElementById('resetGameBtn');
    if (resetBtn) resetBtn.style.display = (hostId === myId) ? '' : 'none';

    if (typeof renderizarMesa === 'function') renderizarMesa();
    if (typeof renderizarMiZona === 'function') renderizarMiZona();
    renderLeaderboard();
    if (typeof renderRegistro === 'function') renderRegistro();
    if (typeof sincronizarFinPartida === 'function') sincronizarFinPartida();
    if (typeof procesarEventos === 'function') procesarEventos();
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
