// js/pasivas.js
// ===== ARCANOS MAYORES (condiciones y habilidades pasivas), RUNAS Y REGLAS DE USO DE DADOS =====

// ----- Habilidades de Mayor activas -----
function habilidadVigente(pid, m, idx) {
    // Solo recibe la habilidad del Mayor quien cumple su condicion
    var j = J(pid);
    var ok = cumpleCondicion(m.n, pid);
    var clave = String(idx);
    if (ok) { if (j.runa === RUNA_DAGAZ) j.habCache[clave] = true; return true; }
    return !!(j.runa === RUNA_DAGAZ && j.habCache[clave]);   // Dagaz: se mantiene hasta fin de ronda
}

// Lista de pasivas activas: maximo 2 perjuicios invertidos
function pasivasActivas(pid) {
    var res = [], inv = 0;
    partida.mayores.forEach(function(m, idx) {
        if (!habilidadVigente(pid, m, idx)) return;
        if (m.inv) { if (inv >= 2) return; inv++; }
        res.push({ n: m.n, inv: m.inv, idx: idx });
    });
    return res;
}
function tienePasiva(pid, n, inv) {
    if (!J(pid)) return false;
    return pasivasActivas(pid).some(function(p) { return p.n === n && !!p.inv === !!inv; });
}
window.pasivasActivas = pasivasActivas;
window.tienePasiva = tienePasiva;

// ----- Condiciones de los Mayores (se evaluan al final de cada ronda) -----
function cumpleCondicion(n, pid) {
    var j = J(pid), c = contarPalos(pid), r = j.ronda;
    var tot = c.oros + c.bastos + c.copas + c.espadas;
    var distintos = LISTA_PALOS.filter(function(p) { return c[p] > 0; }).length;
    var numCartas = cartasMano(j).length;
    switch (n) {
        case 0: return distintos >= 3;
        case 1: return r.activadas >= 3;
        case 2: return c.copas >= 2;
        case 3: return c.oros >= 3;
        case 4:
            if (c.espadas < 1) return false;
            return rivalesDe(pid).every(function(id) { return c.espadas > contarPalos(id).espadas; });
        case 5: return LISTA_PALOS.some(function(p) { return c[p] >= 3; });
        case 6: return LISTA_PALOS.filter(function(p) { return c[p] >= 2; }).length >= 2;
        case 7: return r.activadas >= 4;
        case 8: return j.pv >= 5;
        case 9: return numCartas <= 3;
        case 10: return Math.max(r.d20Max || 0, 0) >= 15;
        case 11: return j.runa === RUNA_FEHU || j.runa === RUNA_OTHALA;
        case 12: return j.reserva === 0;
        case 13: return !!r.descVol;
        case 14: return c.copas >= 2 && c.oros >= 2;
        case 15: return !!r.robaDado;
        case 16: return !!r.forzoDesc;
        case 17: return distintos >= 3 && numCartas >= 3;
        case 18: return !!j.runa && j.runa !== j.runaInicial;
        case 19: return j.pv >= 8;
        case 20: return r.activadas >= 5;
        case 21: return distintos >= 4;
    }
    return false;
}
window.cumpleCondicion = cumpleCondicion;

// ----- Efectos entre jugadores que respetan las defensas -----
function descartarDeRival(origen, rivalId, cardId) {
    var rj = J(rivalId);
    if (!rj || !cardId) return false;
    if (tienePasiva(rivalId, 2, false)) {
        logReg(nom(rivalId) + ' es inmune al descarte (La Sacerdotisa).');
        return false;
    }
    if (!descartarCarta(rivalId, cardId, 'forzado')) return false;
    if (J(origen)) J(origen).ronda.forzoDesc = true;
    logReg(nom(origen) + ' fuerza a ' + nom(rivalId) + ' a descartar ' + MENORES[cardId].nombre + '.');
    return true;
}
function robarCartaDeRival(origen, rivalId, cardId, zonaDestino) {
    var rj = J(rivalId), j = J(origen);
    if (!rj || !j || !cardId) return false;
    var enSinc = rj.sinc.indexOf(cardId) !== -1;
    if (enSinc && tienePasiva(rivalId, 6, false)) {
        logReg('La Sincronia de ' + nom(rivalId) + ' no puede ser robada (Los Enamorados).');
        return false;
    }
    quitarCartaDeMano(rj, cardId);
    colocarCarta(j, cardId, zonaDestino || 'sinc');
    logReg(nom(origen) + ' roba una carta a ' + nom(rivalId) + '.');
    return true;
}
window.descartarDeRival = descartarDeRival;
window.robarCartaDeRival = robarCartaDeRival;

// ----- Inicio de ronda -----
function paloAutomatico(pid) {
    var j = J(pid), c = contarPalos(pid), mejor = null, val = -1;
    LISTA_PALOS.forEach(function(p) {
        var v = c[p] < 3 ? c[p] + 10 : c[p];   // se prefiere el palo mas cercano a las 3 cartas
        if (v > val) { val = v; mejor = p; }
    });
    return mejor;
}
function hookInicioRonda() {
    partida.orden.forEach(function(pid) {
        var j = J(pid);
        if (!j) return;
        j.habCache = {};
        j.paloAnulado = null;
        j.palosExtra = {};
        var act = pasivasActivas(pid);
        var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };

        if (tiene(3, false)) { j.reserva = Math.min(j.reservaMax, j.reserva + 1); logReg(nom(pid) + ': La Emperatriz da +1 d6.'); }
        if (tiene(14, false)) { j.reserva = Math.min(j.reservaMax, j.reserva + 1); logReg(nom(pid) + ': La Templanza da +1 d6.'); }
        if (tiene(19, false)) { cambiarPv(pid, 1); logReg(nom(pid) + ': El Sol da +1 PV.'); }
        if (tiene(5, false) && partida.descarte.length) {
            var c = azar(partida.descarte);
            partida.descarte.splice(partida.descarte.indexOf(c), 1);
            j.sinc.push(c);
            logReg(nom(pid) + ': El Hierofante recupera ' + MENORES[c].nombre + ' del descarte.');
        }
        if (tiene(21, false) || j.runa === RUNA_WYRD) {
            var p = paloAutomatico(pid);
            j.palosExtra[p] = (j.palosExtra[p] || 0) + (tiene(21, false) && j.runa === RUNA_WYRD ? 2 : 1);
            logReg(nom(pid) + ' cuenta 1 carta extra de ' + PALOS[p].nombre + ' esta ronda.');
        }
        if (j.runa === RUNA_PERTH && partida.centro.length) {
            var cc = partida.centro.shift();
            j.sinc.push(cc);
            reponerCentro();
            logReg(nom(pid) + ': Perth recupera ' + MENORES[cc].nombre + ' del Centro.');
        }
        // Perjuicios
        if (tiene(1, true)) {
            var i6 = j.pool.indexOf('d6');
            if (i6 !== -1) { j.pool[i6] = 'd4'; logReg(nom(pid) + ': El Mago invertido reduce un d6 a d4.'); }
        }
        if (tiene(3, true)) { j.reserva = Math.max(0, j.reserva - 1); logReg(nom(pid) + ': La Emperatriz invertida quita 1 d6.'); }
        if (tiene(14, true)) { j.reserva = Math.max(0, j.reserva - 1); logReg(nom(pid) + ': La Templanza invertida quita 1 d6.'); }
        if (tiene(19, true)) { cambiarPv(pid, -1); logReg(nom(pid) + ': El Sol invertido quita 1 PV.'); }
        if (tiene(5, true) && j.sinc.length) {
            var d = azar(j.sinc);
            descartarCarta(pid, d, 'voluntario');
            logReg(nom(pid) + ': El Hierofante invertido descarta ' + MENORES[d].nombre + '.');
        }
        if (tiene(18, true)) {
            var normales = partida.mayores.filter(function(m) { return !m.inv && !m.prot; });
            var m = azar(normales);
            if (m) { m.inv = true; logReg(nom(pid) + ': La Luna invertida invierte ' + MAYORES[m.n].nombre + '.'); }
        }
        if (tiene(21, true)) {
            j.paloAnulado = azar(LISTA_PALOS);
            logReg(nom(pid) + ': El Mundo invertido anula ' + PALOS[j.paloAnulado].nombre + ' esta ronda.');
        }
    });
    // La proteccion de Dagaz dura hasta aqui (el reparto de perjuicios del inicio de ronda)
    partida.mayores.forEach(function(m) { m.prot = false; });
}

// ----- Inicio de turno -----
function hookInicioTurno(pid) {
    var j = J(pid), t = partida.turno;
    var act = pasivasActivas(pid);
    var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };
    var rivales = rivalesDe(pid);
    var rival = azar(rivales);

    if (tiene(0, false)) t.movLibre = true;
    if (tiene(4, false) && rival) { var r4 = azar(cartasMano(J(rival))); if (r4) descartarDeRival(pid, rival, r4); }
    if (tiene(13, false) && rival) { var r13 = azar(cartasMano(J(rival))); if (r13) descartarDeRival(pid, rival, r13); }
    if (tiene(16, false) && rival) { var r16 = azar(J(rival).act); if (r16) descartarDeRival(pid, rival, r16); }
    if (tiene(9, false) && j.act.length <= 3) { robarAMano(pid, 1); logReg(nom(pid) + ': El Ermitano roba 1 carta extra.'); }
    if (tiene(20, false)) { robarAMano(pid, 1); logReg(nom(pid) + ': El Juicio roba 1 carta extra.'); }
    if (tiene(15, false) && rival && J(rival).reserva > 0) {
        J(rival).reserva--; j.reserva = Math.min(j.reservaMax, j.reserva + 1);
        logReg(nom(pid) + ' roba 1 d6 de reserva a ' + nom(rival) + ' (El Diablo).');
    }
    // Perjuicios
    if (tiene(0, true)) { var a0 = azar(j.act); if (a0) { descartarCarta(pid, a0, 'forzado'); logReg(nom(pid) + ': El Loco invertido descarta ' + MENORES[a0].nombre + '.'); } }
    if (tiene(13, true) || tiene(16, true)) {
        var a13 = azar(j.act);
        if (a13) { descartarCarta(pid, a13, 'forzado'); logReg(nom(pid) + ' descarta ' + MENORES[a13].nombre + ' por un perjuicio de Mayor.'); }
    }
    if (tiene(12, true) && j.act.length <= 2) {
        var a12 = azar(j.act);
        if (a12) { descartarCarta(pid, a12, 'forzado'); logReg(nom(pid) + ': El Colgado invertido descarta ' + MENORES[a12].nombre + '.'); }
    }
    if (tiene(4, true) && rival) {
        var a4 = azar(j.act);
        if (a4) { robarCartaDeRival(rival, pid, a4, 'act'); logReg(nom(rival) + ' roba una carta de Activacion a ' + nom(pid) + ' (El Emperador invertido).'); }
    }
    if (tiene(15, true) && rival && j.reserva > 0) {
        j.reserva--; J(rival).reserva = Math.min(J(rival).reservaMax, J(rival).reserva + 1);
        logReg(nom(rival) + ' roba 1 d6 de reserva a ' + nom(pid) + ' (El Diablo invertido).');
    }
    if (tiene(17, true)) {
        var top = robarMazoCarta();
        if (top) { partida.descarte.push(top); logReg(nom(pid) + ': La Estrella invertida descarta ' + MENORES[top].nombre + ' del mazo.'); }
    }
    if (tiene(11, true)) t.bloqCarta = azar(j.act);
}

// ----- Despues de tirar los dados -----
function hookPostTirada(pid) {
    var j = J(pid), t = partida.turno, act = pasivasActivas(pid);
    var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };
    var normales = function() { return j.dados.filter(function(d) { return !d.personal && d.v !== null && d.v !== undefined; }); };

    if (tiene(7, false)) { nuevoDado(j, 'd6', { temp: true }); logReg(nom(pid) + ': El Carro agrega un d6 temporal (tiralo e indica su resultado).'); }
    if (j.runa === RUNA_EHWAZ || (j.runa === RUNA_MANNAZ && !j.ronda.extra)) { if (j.runa === RUNA_MANNAZ) j.ronda.extra = true; nuevoDado(j, 'd6', { temp: true }); logReg(nom(pid) + ': ' + RUNAS[j.runa].nombre + ' agrega un d6 temporal.'); }

    if (tiene(10, true)) {
        var d10 = azar(normales());
        if (d10) { d10.v = null; d10.mod = 0; logReg(nom(pid) + ': La Rueda invertida obliga a relanzar un ' + d10.t + ' (indica su nuevo resultado).'); }
    }
    if (tiene(8, true)) {
        var d8 = azar(normales());
        if (d8) { d8.mod = (d8.mod || 0) - 1; logReg(nom(pid) + ': La Justicia invertida reduce un ' + d8.t + ' en 1.'); }
    }
    if (tiene(7, true)) {
        var bajos = normales().filter(function(d) { return !d.temp; });
        bajos.sort(function(a, b) { return valorDado(a) - valorDado(b); });
        if (bajos[0]) {
            j.dados.splice(j.dados.indexOf(bajos[0]), 1);
            logReg(nom(pid) + ': El Carro invertido pierde el dado mas bajo (' + bajos[0].t + ' = ' + valorDado(bajos[0]) + ').');
        }
    }
    if (tiene(6, true)) {
        var d6 = azar(normales());
        if (d6) { t.bloqDado = d6.id; logReg(nom(pid) + ': Los Enamorados invertidos bloquean un ' + d6.t + ' este turno.'); }
    }
    var d20 = j.dados.filter(function(d) { return d.personal; })[0];
    if (j.runa === RUNA_LAGUZ && d20 && d20.v === 1) {
        d20.v = null; d20.mod = 0; t.truco = true;
        logReg(nom(pid) + ': Laguz relanza el D20 (saco 1): indica su nuevo resultado.');
    }
    if (j.runa === RUNA_NAUTHIZ && !j.ronda.nth) {
        j.ronda.nth = true;
        normales().forEach(function(d) { d.mod = (d.mod || 0) + 1; });
        logReg(nom(pid) + ': Nauthiz suma +1 a sus dados.');
    }
}

// ----- Uso de dados: Umbral, Toma y Activacion -----
function siguienteTamano(tam) {
    var i = ESCALA_DADOS.indexOf(tam);
    return i === -1 || i >= ESCALA_DADOS.length - 1 ? tam : ESCALA_DADOS[i + 1];
}
// Devuelve { ok, motivo, token } ; token = 'm11' | 'ansuz' | 'raidho' si hace falta gastar una habilidad
function evaluarUso(pid, d, cartaId, modo) {
    var j = J(pid), t = partida.turno, c = MENORES[cartaId];
    if (!t || !t.tirado) return { ok: false, motivo: 'Primero tira los dados.' };
    if (d.usado) return { ok: false, motivo: 'Ese dado ya se uso.' };
    if (d.v === null || d.v === undefined) return { ok: false, motivo: 'Primero indica el resultado de ese dado.' };
    if (t.bloqDado === d.id) return { ok: false, motivo: 'Ese dado esta bloqueado este turno.' };
    var v = valorDado(d);
    if (modo === 'toma') {
        if (tienePasiva(pid, 9, true)) return { ok: false, motivo: 'El Ermitano invertido te impide tomar cartas del Centro.' };
        if (v < c.toma) return { ok: false, motivo: 'Necesitas un dado con resultado >= ' + c.toma + ' para tomarla.' };
    } else {
        if (tienePasiva(pid, 2, true) && c.palo === 'copas') return { ok: false, motivo: 'La Sacerdotisa invertida: no puedes activar Copas.' };
        if (t.bloqCarta === cartaId) return { ok: false, motivo: 'Esta carta esta bloqueada este turno.' };
        if (v < c.act) return { ok: false, motivo: 'Necesitas un dado con resultado >= ' + c.act + ' para activarla.' };
    }
    if (d.t === 'd20') return { ok: false, motivo: 'El D20 personal solo se usa para el truco de tu runa.' };
    if (d.restr === 'act' && modo === 'toma') return { ok: false, motivo: 'Este dado solo puede activar cartas (Ansuz).' };
    var tam = carasDe(d.t);
    if (tienePasiva(pid, 1, false) && tam === 4) tam = 6;
    if (tam <= c.umbral) return { ok: true };
    if (j.runa === RUNA_THURISAZ && c.umbral <= 6) return { ok: true };
    if (modo === 'act' && tienePasiva(pid, 11, false) && !t.ignorar) return { ok: false, motivo: 'El dado es demasiado grande para el Umbral (d' + c.umbral + ').', token: 'm11' };
    if (modo === 'act' && j.runa === RUNA_ANSUZ && !partida.turno.runaPoder && tam <= siguienteTamano(c.umbral)) return { ok: false, motivo: 'El dado supera el Umbral (d' + c.umbral + ').', token: 'ansuz' };
    if (modo === 'act' && j.runa === RUNA_RAIDHO && !partida.turno.runaPoder) return { ok: false, motivo: 'El dado supera el Umbral (d' + c.umbral + ').', token: 'raidho' };
    return { ok: false, motivo: 'El dado (' + d.t + ') supera el Umbral de la carta (d' + c.umbral + ').' };
}
window.evaluarUso = evaluarUso;

function consumirToken(pid, token) {
    var j = J(pid), t = partida.turno;
    if (token === 'm11') t.ignorar = true;
    else partida.turno.runaPoder = true;
    return token;
}

// Magnitud final de una activacion
function calcularMagnitud(pid, d, token) {
    var j = J(pid), t = partida.turno;
    var m = valorDado(d);
    if (d.t === 'd20') m = Math.min(m, TOPE_MAGNITUD_D20);
    if (token === 'raidho') m = Math.max(1, Math.floor(m / 2));
    if (token === 'ansuz') m += 1;
    if (t.armado === 'kaunaz') m *= 2;
    return m;
}
window.calcularMagnitud = calcularMagnitud;
window.consumirToken = consumirToken;
