// js/pasivas.js
// ===== ARCANOS MAYORES (condiciones y habilidades pasivas), RUNAS Y REGLAS DE USO DE DADOS =====

// ----- Habilidades de Mayor activas -----
function habilidadVigente(pid, m, idx) {
    // La habilidad pasiva se obtiene con 3 o mas cartas de alguno de los palos asignados al Mayor
    // (la condicion de victoria solo da o quita PV). El Mundo: 3+ cartas de cualquier palo.
    var j = J(pid), def = MAYORES[m.n], c = contarPalos(pid);
    var ok = def.palos[0] === 'todos' ? LISTA_PALOS.some(function(p) { return c[p] >= 3; })
                                      : def.palos.some(function(p) { return c[p] >= 3; });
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
    if (rj.prot && rj.prot.cambio) { logReg(nom(rivalId) + ' esta protegido (Isa): sus cartas no pueden ser descartadas por efectos rivales.'); return false; }
    if (rj.sinc.indexOf(cardId) !== -1 && tienePasiva(rivalId, 2, false)) {
        logReg(nom(rivalId) + ' es inmune al descarte de Sincronia (La Sacerdotisa).');
        return false;
    }
    if (!descartarCarta(rivalId, cardId, 'forzado')) return false;
    if (J(origen)) J(origen).ronda.forzoDesc = true;
    logReg(nom(origen) + ' fuerza a ' + nom(rivalId) + ' a descartar ' + MENORES[cardId].nombre + '.');
    return true;
}
// Protecciones contra robos: Fehu (pasivo) protege los dados; su truco protege dados y cartas hasta tu siguiente turno
function protegidoRobo(pid, tipo) {
    var j = J(pid);
    if (!j) return false;
    if (tipo === 'dados' && j.runa === RUNA_FEHU) return true;
    return !!(j.prot && j.prot.robo);
}
// Nauthiz (truco): tus dados no pueden ser reducidos, bloqueados ni descartados por efectos rivales
function protegidoDados(pid) { var j = J(pid); return !!(j && j.prot && j.prot.dadosEf); }
function robarCartaDeRival(origen, rivalId, cardId, zonaDestino) {
    var rj = J(rivalId), j = J(origen);
    if (!rj || !j || !cardId) return false;
    if (protegidoRobo(rivalId, 'cartas')) { logReg(nom(rivalId) + ' esta protegido: sus cartas no pueden ser robadas.'); return false; }
    var enSinc = rj.sinc.indexOf(cardId) !== -1;
    if (enSinc && tienePasiva(rivalId, 6, false)) {
        logReg('La Sincronia de ' + nom(rivalId) + ' no puede ser robada (Los Enamorados).');
        return false;
    }
    quitarCartaDeMano(rj, cardId);
    colocarCarta(j, cardId, zonaDestino || 'sinc');
    logReg(nom(origen) + ' roba ' + MENORES[cardId].nombre + ' a ' + nom(rivalId) + '.');
    avisar(rivalId, nom(origen) + ' te robo ' + MENORES[cardId].nombre + '.');
    return true;
}
// ----- Decisiones pendientes: el jugador afectado elige lo que descarta / cambia / donde coloca -----
function permitidasDescarte(para, donde) {
    var rj = J(para);
    if (!rj || (rj.prot && rj.prot.cambio)) return [];
    var l = donde === 'act' ? rj.act.slice() : (donde === 'sinc' ? rj.sinc.slice() : cartasMano(rj));
    if (tienePasiva(para, 2, false)) l = l.filter(function(id) { return rj.sinc.indexOf(id) === -1; });   // La Sacerdotisa protege la Sincronia
    return l;
}
function crearPendiente(origen, para, datos) {
    var rj = J(para);
    if (!rj) return null;
    if (datos.tipo === 'descarta') {
        if (rj.prot && rj.prot.cambio) { logReg(nom(para) + ' esta protegido (Isa): sus cartas no pueden ser descartadas.'); avisar(origen, nom(para) + ' esta protegido: no se descarto nada.'); return null; }
        var perm = permitidasDescarte(para, datos.donde);
        if (!perm.length) { logReg(nom(para) + ' no tiene cartas que pueda descartar por ese efecto.'); avisar(origen, nom(para) + ' no tenia cartas que descartar.'); return null; }
        datos.n = Math.min(datos.n, perm.length);
    }
    var p = { id: ++partida.pendSeq, para: para, origen: origen };
    for (var k in datos) p[k] = datos[k];
    partida.pendientes.push(p);
    var quien = nom(origen), cuando = nom(para);
    var txt, reg;
    if (p.tipo === 'descarta') { txt = quien + ' te obliga a descartar ' + p.n + ' carta(s). Eliges tu.'; reg = quien + ' obliga a ' + cuando + ' a descartar ' + p.n + ' carta(s) (lo elige ' + cuando + ').'; }
    else if (p.tipo === 'zona') { txt = quien + ' te da ' + p.cartas.length + ' carta(s): elige donde colocarlas.'; reg = quien + ' da ' + p.cartas.length + ' carta(s) a ' + cuando + ' (el elige la zona).'; }
    else if (p.tipo === 'swap') { txt = quien + ' te obliga a intercambiar ' + p.n + ' carta(s) de Activacion por Sincronia. Eliges tu.'; reg = quien + ' obliga a ' + cuando + ' a intercambiar ' + p.n + ' carta(s) (lo elige ' + cuando + ').'; }
    else { txt = quien + ' te obliga a descartar ' + p.n + ' dado(s) de tu pool. Eliges tu.'; reg = quien + ' obliga a ' + cuando + ' a descartar ' + p.n + ' dado(s) del pool (lo elige ' + cuando + ').'; }
    logReg(reg);
    avisar(para, txt);
    avisar(origen, 'Esperando que ' + cuando + ' elija.');
    if (playersData[para] && playersData[para].offline) resolverPendienteAzar(p.id);
    return p;
}
function quitarPendiente(id) {
    var i = -1;
    partida.pendientes.forEach(function(p, k) { if (p.id === id) i = k; });
    return i === -1 ? null : partida.pendientes.splice(i, 1)[0];
}
// sel: descarta -> [ids]; zona -> 'act'|'sinc'; swap -> {act:[ids], sinc:[ids]}; dados -> [indices del pool]
function resolverPendiente(id, sel, alAzar) {
    var p = quitarPendiente(id);
    if (!p) return;
    var rj = J(p.para), og = J(p.origen);
    if (!rj) return;
    var marca = alAzar ? ' (al azar)' : '';
    if (p.tipo === 'descarta') {
        var perm = permitidasDescarte(p.para, p.donde);
        sel = (sel || []).filter(function(c) { return perm.indexOf(c) !== -1; }).slice(0, p.n);
        sel.forEach(function(c) {
            descartarCarta(p.para, c, 'forzado');
            logReg(nom(p.para) + ' descarta ' + MENORES[c].nombre + marca + ' (efecto de ' + nom(p.origen) + ').');
            avisar(p.origen, nom(p.para) + ' descarto ' + MENORES[c].nombre + marca + '.');
        });
        if (sel.length && og) og.ronda.forzoDesc = true;
    } else if (p.tipo === 'zona') {
        var zona = sel === 'sinc' ? 'sinc' : 'act';
        p.cartas.forEach(function(c) { colocarCarta(rj, c, zona); });
        logReg(nom(p.para) + ' coloca ' + p.cartas.length + ' carta(s) recibida(s) en ' + (zona === 'act' ? 'Activacion' : 'Sincronia') + marca + '.');
        avisar(p.origen, nom(p.para) + ' coloco las cartas en ' + (zona === 'act' ? 'Activacion' : 'Sincronia') + '.');
    } else if (p.tipo === 'swap') {
        var as = ((sel && sel.act) || []).filter(function(c) { return rj.act.indexOf(c) !== -1; });
        var ss = ((sel && sel.sinc) || []).filter(function(c) { return rj.sinc.indexOf(c) !== -1; });
        var n = Math.min(as.length, ss.length);
        as = as.slice(0, n); ss = ss.slice(0, n);
        as.forEach(function(c) { rj.act.splice(rj.act.indexOf(c), 1); rj.sinc.push(c); });
        ss.forEach(function(c) { rj.sinc.splice(rj.sinc.indexOf(c), 1); rj.act.push(c); });
        logReg(nom(p.para) + ' intercambia ' + n + ' carta(s) de Activacion por Sincronia' + marca + ' (efecto de ' + nom(p.origen) + ').');
        avisar(p.origen, nom(p.para) + ' intercambio ' + n + ' carta(s)' + marca + '.');
    } else if (p.tipo === 'dados') {
        var idx = (sel || []).slice(0, p.n).filter(function(i, k, a) { return a.indexOf(i) === k && rj.pool[i]; }).sort(function(a, b) { return b - a; });
        idx.forEach(function(i) {
            var tp = rj.pool.splice(i, 1)[0]; rj.poolPerdidos.push(tp);
            if (og) og.reserva = Math.min(og.reservaMax, og.reserva + 1);
            logReg(nom(p.para) + ' descarta un ' + tp.toUpperCase() + ' de su pool hasta fin de ronda' + marca + '; ' + nom(p.origen) + ' gana 1 D6r.');
            avisar(p.origen, nom(p.para) + ' descarto un ' + tp.toUpperCase() + marca + '; ganas 1 D6r.');
        });
        if (og) sincronizarDadosReserva(og);
    }
}
function resolverPendienteAzar(id) {
    var p = null;
    partida.pendientes.forEach(function(x) { if (x.id === id) p = x; });
    if (!p) return;
    var rj = J(p.para);
    if (!rj) { quitarPendiente(id); return; }
    var sel;
    if (p.tipo === 'descarta') sel = mezclar(permitidasDescarte(p.para, p.donde)).slice(0, p.n);
    else if (p.tipo === 'zona') sel = 'act';
    else if (p.tipo === 'swap') { var n = Math.min(p.n, rj.act.length, rj.sinc.length); sel = { act: mezclar(rj.act).slice(0, n), sinc: mezclar(rj.sinc).slice(0, n) }; }
    else sel = mezclar(rj.pool.map(function(t, i) { return i; })).slice(0, p.n);
    avisar(p.para, 'Se resolvio al azar un efecto de ' + nom(p.origen) + ' porque no estabas disponible.');
    resolverPendiente(id, sel, true);
}
// Descarte al azar de un rival: avisa a ambos de que fue al azar y que carta se descarto
function descartarAlAzar(origen, rv, donde) {
    var perm = permitidasDescarte(rv, donde || 'mano');
    if (!perm.length) { logReg(nom(rv) + ' no tiene cartas que pueda descartar por ese efecto.'); avisar(origen, nom(rv) + ' no tenia cartas que descartar (o esta protegido).'); return false; }
    var c = azar(perm);
    if (!descartarCarta(rv, c, 'forzado')) return false;
    if (J(origen)) J(origen).ronda.forzoDesc = true;
    logReg(nom(rv) + ' descarta ' + MENORES[c].nombre + ' al azar (efecto de ' + nom(origen) + ').');
    avisar(rv, 'Se descarto al azar tu carta ' + MENORES[c].nombre + ' (efecto de ' + nom(origen) + ').');
    avisar(origen, 'Al azar, ' + nom(rv) + ' descarto ' + MENORES[c].nombre + '.');
    return true;
}
window.permitidasDescarte = permitidasDescarte; window.crearPendiente = crearPendiente; window.resolverPendiente = resolverPendiente;
window.resolverPendienteAzar = resolverPendienteAzar; window.descartarAlAzar = descartarAlAzar;
window.protegidoRobo = protegidoRobo; window.protegidoDados = protegidoDados;

// Palos del ultimo Arcano Mayor revelado ('todos' = sin efecto)
function palosUltimoMayor() {
    var m = partida.mayores[partida.mayores.length - 1];
    if (!m) return null;
    var ps = MAYORES[m.n].palos;
    return ps[0] === 'todos' ? null : ps.slice();
}
// El rival intercambia n cartas de su Activacion por n de su Sincronia (al azar o elegidas por el atacante)
function forzarIntercambioManos(origen, rv, n, elige, cb) {
    var rj = J(rv);
    if (rj.prot && rj.prot.cambio) { logReg(nom(rv) + ' esta protegido (Isa): no puede ser forzado a cambiar cartas de mano.'); avisar(origen, nom(rv) + ' esta protegido: no hubo intercambio.'); return cb(); }
    n = Math.min(n, rj.act.length, rj.sinc.length);
    if (n <= 0) { logReg(nom(rv) + ' no tiene cartas suficientes para intercambiar.'); avisar(origen, nom(rv) + ' no tenia cartas suficientes.'); return cb(); }
    if (!elige) { crearPendiente(origen, rv, { tipo: 'swap', n: n }); return cb(); }   // lo elige el afectado
    elegirCartas('Cartas de la Activacion de ' + nom(rv) + ' que pasan a Sincronia', rj.act, n, false, function(a) {
        if (!a) return cb();
        elegirCartas('Cartas de la Sincronia de ' + nom(rv) + ' que pasan a Activacion', rj.sinc, n, false, function(b) {
            if (!b) return cb();
            a.forEach(function(c) { rj.act.splice(rj.act.indexOf(c), 1); rj.sinc.push(c); });
            b.forEach(function(c) { rj.sinc.splice(rj.sinc.indexOf(c), 1); rj.act.push(c); });
            logReg(nom(origen) + ' elige que ' + n + ' carta(s) de ' + nom(rv) + ' pasan de Activacion a Sincronia y viceversa.');
            avisar(rv, nom(origen) + ' eligio que ' + n + ' carta(s) tuyas cambian entre Activacion y Sincronia.');
            cb();
        }, true);
    }, true);
}
window.palosUltimoMayor = palosUltimoMayor; window.forzarIntercambioManos = forzarIntercambioManos;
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

// ----- Limite de Activacion (base 3; Wyrd 4; Berkana +1 por ronda; Jara sin limite; cartas y Mayores lo modifican) -----
function limiteActivacionJ(j) {
    var pid = j.id;
    if (j.runa === RUNA_JARA) return 99;
    var base = (j.runa === RUNA_WYRD ? 4 : MAX_ACTIVACION) + (j.runa === RUNA_BERKANA ? (j.berkana || 0) : 0);
    var bonus = j.limExtra || 0;
    if (tienePasiva(pid, 0, false)) bonus += 1;     // El Loco
    if (tienePasiva(pid, 20, false)) bonus += 2;    // El Juicio
    var l = Math.max(base, Math.min(5, base + bonus));
    if (tienePasiva(pid, 0, true)) l = Math.max(2, l - 1);
    if (tienePasiva(pid, 20, true)) l = Math.max(1, l - 2);
    return l + (j.limRonda || 0);
}
// Ganar D6r sube el tope de la reserva (hasta 5); recuperar (Templanza, fin de ronda) solo llena hasta el tope
var TOPE_RESERVA_ABSOLUTO = 5;
function ganarD6r(j, n) {
    j.reservaMax = Math.min(TOPE_RESERVA_ABSOLUTO, j.reservaMax + n);
    j.reserva = Math.min(j.reservaMax, j.reserva + n);
}
window.ganarD6r = ganarD6r;
function limiteActivacion(pid) { return limiteActivacionJ(J(pid)); }
// Si el limite baja, las cartas sobrantes de Activacion pasan a Sincronia
function normalizarActivacion(pid) {
    var j = J(pid), lim = limiteActivacionJ(j);
    while (j.act.length > lim) {
        var c = j.act.pop();
        j.sinc.push(c);
        logReg(nom(pid) + ': ' + MENORES[c].nombre + ' pasa a Sincronia (limite de Activacion ' + lim + ').');
    }
}
window.limiteActivacion = limiteActivacion; window.limiteActivacionJ = limiteActivacionJ; window.normalizarActivacion = normalizarActivacion;

function hookInicioRonda() {
    partida.orden.forEach(function(pid) {
        var j = J(pid);
        if (!j) return;
        j.habCache = {};
        j.paloAnulado = null;
        j.palosExtra = {};
        if (j.runa === RUNA_BERKANA) { j.berkana = (j.berkana || 0) + 1; logReg(nom(pid) + ': Berkana suma +1 espacio de Activacion.'); }
        var act = pasivasActivas(pid);
        var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };

        if (tiene(3, false)) { j.reserva = Math.min(j.reservaMax, j.reserva + 1); logReg(nom(pid) + ': La Emperatriz da +1 D6r.'); }
        if (tiene(14, false)) { j.reserva = Math.min(j.reservaMax, j.reserva + 1); logReg(nom(pid) + ': La Templanza da +1 D6r.'); }
        if (tiene(19, false)) { cambiarPv(pid, 3); logReg(nom(pid) + ': El Sol da +3 PV.'); }
        if (tiene(5, false) && partida.descarte.length) {
            var c = azar(partida.descarte);
            partida.descarte.splice(partida.descarte.indexOf(c), 1);
            j.sinc.push(c);
            logReg(nom(pid) + ': El Hierofante recupera ' + MENORES[c].nombre + ' del descarte.');
        }
        if (j.runa === RUNA_PERTH && partida.centro.length) {
            var cc = partida.centro.shift();
            colocarCarta(j, cc, null);
            reponerCentro();
            logReg(nom(pid) + ': Perth recupera ' + MENORES[cc].nombre + ' del Centro.');
        }
        // La Rueda: mejora / empeora 1 dado del pool hasta fin de ronda
        if (tiene(10, false)) {
            var mejor = -1;
            j.pool.forEach(function(t, i) { if (carasDe(t) < 12 && (mejor === -1 || carasDe(t) < carasDe(j.pool[mejor]))) mejor = i; });
            if (mejor !== -1) {
                var de = j.pool[mejor], a2 = 'd' + siguienteTamano(carasDe(de));
                j.pool[mejor] = a2; j.poolTemp.push({ idx: mejor, de: de, a: a2 });
                logReg(nom(pid) + ': La Rueda mejora un ' + de.toUpperCase() + ' a ' + a2.toUpperCase() + ' hasta fin de ronda.');
            }
        }
        if (tiene(10, true)) {
            var peor = -1;
            j.pool.forEach(function(t, i) { if (carasDe(t) > 4 && (peor === -1 || carasDe(t) > carasDe(j.pool[peor]))) peor = i; });
            if (peor !== -1) {
                var de2 = j.pool[peor], idx = ESCALA_DADOS.indexOf(carasDe(de2)), a3 = 'd' + ESCALA_DADOS[Math.max(0, idx - 1)];
                j.pool[peor] = a3; j.poolTemp.push({ idx: peor, de: de2, a: a3 });
                logReg(nom(pid) + ': La Rueda invertida empeora un ' + de2.toUpperCase() + ' a ' + a3.toUpperCase() + ' hasta fin de ronda.');
            }
        }
        // Perjuicios
        if (tiene(3, true)) { j.reserva = Math.max(0, j.reserva - 1); logReg(nom(pid) + ': La Emperatriz invertida quita 1 D6r.'); }
        if (tiene(14, true)) { j.reserva = Math.max(0, j.reserva - 1); logReg(nom(pid) + ': La Templanza invertida quita 1 D6r.'); }
        if (tiene(19, true)) { cambiarPv(pid, -3); logReg(nom(pid) + ': El Sol invertido quita 3 PV.'); }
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
        normalizarActivacion(pid);
    });
    // La proteccion de Dagaz dura hasta aqui (el reparto de perjuicios del inicio de ronda)
    partida.mayores.forEach(function(m) { m.prot = false; });
}

// ----- Inicio de turno -----
function hookInicioTurno(pid) {
    var j = J(pid), t = partida.turno;
    normalizarActivacion(pid);
    var act = pasivasActivas(pid);
    var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };
    var rival = objetivoDe(pid);   // rival elegido en la vista de la runa

    if (tiene(1, false)) { nuevoDado(j, 'd8', { temp: true }); logReg(nom(pid) + ': El Mago anade un D8 temporal (tiralo e indica su resultado).'); }
    if (tiene(4, false) && rival) descartarAlAzar(pid, rival, 'mano');
    if (tiene(13, false) && rival) {
        for (var q = 0; q < 3; q++) descartarAlAzar(pid, rival, 'mano');
    }
    if (tiene(16, false) && rival) crearPendiente(pid, rival, { tipo: 'descarta', n: 1, donde: 'act' });
    if (j.runa === RUNA_INGWAZ) { var rb = robarAMano(pid, 1); if (rb.length) logReg(nom(pid) + ': Ingwaz roba 1 carta adicional del mazo.'); }
    if (tiene(15, false) && rival && J(rival).reserva > 0 && !protegidoRobo(rival, 'dados')) {
        J(rival).reserva--; j.reserva = Math.min(j.reservaMax, j.reserva + 1);
        j.ronda.robaDado = true;
        logReg(nom(pid) + ' roba 1 D6r de la reserva de ' + nom(rival) + ' (El Diablo).');
    }
    // Perjuicios
    if (tiene(1, true)) {
        var grandes = j.dados.filter(function(d) { return !d.personal && !d.res && carasDe(d.t) > 4; });
        grandes.sort(function(a, b) { return carasDe(b.t) - carasDe(a.t); });
        if (grandes[0]) { logReg(nom(pid) + ': El Mago invertido reduce un ' + grandes[0].t.toUpperCase() + ' a D4 este turno.'); grandes[0].t = 'd4'; }
    }
    if (tiene(13, true)) {
        var todas = j.act.slice();
        todas.forEach(function(c) { descartarCarta(pid, c, 'forzado'); });
        if (todas.length) logReg(nom(pid) + ': La Muerte invertida descarta toda su mano de Activacion.');
    }
    if (tiene(16, true)) {
        var a16 = azar(j.act);
        if (a16) { descartarCarta(pid, a16, 'forzado'); logReg(nom(pid) + ' descarta ' + MENORES[a16].nombre + ' (La Torre invertida).'); }
    }
    if (tiene(12, true) && j.act.length >= 3) {
        var a12 = azar(j.act);
        if (a12) { descartarCarta(pid, a12, 'forzado'); logReg(nom(pid) + ': El Colgado invertido descarta ' + MENORES[a12].nombre + '.'); }
    }
    if (tiene(4, true) && rival) {
        var a4 = azar(j.act);
        if (a4) { robarCartaDeRival(rival, pid, a4, 'act'); avisar(pid, 'Al azar, ' + nom(rival) + ' te robo ' + MENORES[a4].nombre + ' de tu Activacion (El Emperador invertido).'); }
    }
    if (tiene(15, true) && rival && j.reserva > 0 && !protegidoRobo(pid, 'dados')) {
        j.reserva--; J(rival).reserva = Math.min(J(rival).reservaMax, J(rival).reserva + 1);
        J(rival).ronda.robaDado = true;
        logReg(nom(rival) + ' roba 1 D6r de la reserva de ' + nom(pid) + ' (El Diablo invertido).');
    }
    if (tiene(17, true)) {
        var top = robarMazoCarta();
        if (top) { partida.descarte.push(top); logReg(nom(pid) + ': La Estrella invertida descarta ' + MENORES[top].nombre + ' del mazo.'); }
    }
    if (tiene(11, true)) t.bloqCarta = azar(j.act);
    if (tiene(21, true)) {   // El Mundo invertido: no puedes usar tu D20
        var d20x = j.dados.filter(function(d) { return d.personal; })[0];
        if (d20x) { j.dados.splice(j.dados.indexOf(d20x), 1); logReg(nom(pid) + ': El Mundo invertido te impide usar tu D20 este turno.'); }
    }
    sincronizarDadosReserva(j);   // la reserva pudo cambiar (El Diablo)
}

// ----- Despues de tirar los dados -----
function hookPostTirada(pid) {
    var j = J(pid), t = partida.turno, act = pasivasActivas(pid);
    var tiene = function(n, inv) { return act.some(function(p) { return p.n === n && !!p.inv === !!inv; }); };
    var normales = function() { return j.dados.filter(function(d) { return !d.personal && !d.res && d.v !== null && d.v !== undefined; }); };

    if (tiene(7, false)) { nuevoDado(j, 'd6', { temp: true }); logReg(nom(pid) + ': El Carro agrega un D6 temporal (tiralo e indica su resultado).'); }
    if (j.runa === RUNA_EHWAZ || (j.runa === RUNA_MANNAZ && !j.ronda.extra)) { if (j.runa === RUNA_MANNAZ) j.ronda.extra = true; nuevoDado(j, 'd6', { temp: true }); logReg(nom(pid) + ': ' + RUNAS[j.runa].nombre + ' agrega un D6 temporal.'); }

    if (tiene(8, true)) {
        var d8 = azar(normales());
        if (d8) { d8.mod = (d8.mod || 0) - 1; logReg(nom(pid) + ': La Justicia invertida reduce un ' + d8.t.toUpperCase() + ' en 1.'); }
    }
    if (tiene(7, true)) {
        var bajos = normales().filter(function(d) { return !d.temp; });
        bajos.sort(function(a, b) { return valorDado(a) - valorDado(b); });
        if (bajos[0]) {
            j.dados.splice(j.dados.indexOf(bajos[0]), 1);
            logReg(nom(pid) + ': El Carro invertido pierde el dado mas bajo (' + bajos[0].t.toUpperCase() + ' = ' + valorDado(bajos[0]) + ').');
        }
    }
    if (tiene(6, true)) {
        var d6 = azar(normales());
        if (d6) { t.bloqDado = d6.id; logReg(nom(pid) + ': Los Enamorados invertidos bloquean un ' + d6.t.toUpperCase() + ' este turno.'); }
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
    if (d.res) return { ok: false, motivo: 'Los D6r solo sirven para sumar o restar a otro dado.' };
    if (t.bloqDado === d.id) return { ok: false, motivo: 'Ese dado esta bloqueado este turno.' };
    var v = valorDado(d);
    var ef = j.ef || {}, tamD = carasDe(d.t);
    if (ef.sinDado && ef.sinDado.indexOf(tamD) !== -1) return { ok: false, motivo: 'Un efecto rival te impide usar dados D' + tamD + ' este turno.' };
    if (ef.sinDadoMin && tamD >= ef.sinDadoMin) return { ok: false, motivo: 'Un efecto rival te impide usar dados D' + ef.sinDadoMin + ' o superiores este turno.' };
    if (modo === 'toma') {
        if ((t.tomadas || 0) >= 3) return { ok: false, motivo: 'Solo puedes tomar un maximo de 3 cartas por turno.' };
        if (tienePasiva(pid, 9, true)) return { ok: false, motivo: 'El Ermitano invertido te impide tomar cartas del Centro.' };
        if (v < c.toma) return { ok: false, motivo: 'Necesitas un dado con resultado >= ' + c.toma + ' para tomarla.' };
    } else {
        if (tienePasiva(pid, 2, true) && c.palo === 'copas') return { ok: false, motivo: 'La Sacerdotisa invertida: no puedes activar Copas.' };
        if (t.bloqCarta === cartaId) return { ok: false, motivo: 'Esta carta esta bloqueada este turno.' };
        if (ef.soloPalos && ef.soloPalos.indexOf(c.palo) === -1) return { ok: false, motivo: 'Un efecto rival solo te deja activar cartas de ' + ef.soloPalos.map(function(p) { return PALOS[p].nombre; }).join(' o ') + '.' };
        if (ef.noPalos && ef.noPalos.indexOf(c.palo) !== -1) return { ok: false, motivo: 'Un efecto rival te impide activar cartas de ' + PALOS[c.palo].nombre + ' este turno.' };
        if (j.efRonda && j.efRonda.unaActivacion && (t.activadasIds || []).length >= 1) return { ok: false, motivo: 'Un efecto rival (Rey de Copas) solo te deja activar 1 carta por turno esta ronda.' };
        if (v < c.act) return { ok: false, motivo: 'Necesitas un dado con resultado >= ' + c.act + ' para activarla.' };
    }
    if (d.t === 'd20') return { ok: false, motivo: 'El D20 personal solo se usa para el truco de tu runa.' };
    if (d.restr === 'act' && modo === 'toma') return { ok: false, motivo: 'Este dado solo puede activar cartas (Ansuz).' };
    var tam = carasDe(d.t);
    var umb = Math.max(c.umbral, (t.umbralExtra && t.umbralExtra[cartaId]) || 0);   // Ansuz (truco) sube el Umbral de 1 carta
    if (tam <= umb) return { ok: true };
    if (j.runa === RUNA_THURISAZ && umb <= 6) return { ok: true };
    if (modo === 'act' && tienePasiva(pid, 11, false) && !t.ignorar) return { ok: false, motivo: 'El dado es demasiado grande para el Umbral (d' + umb + ').', token: 'm11' };
    if (modo === 'act' && j.runa === RUNA_ANSUZ && !partida.turno.runaPoder && tam <= siguienteTamano(umb)) return { ok: false, motivo: 'El dado supera el Umbral (d' + umb + ').', token: 'ansuz' };
    if (modo === 'act' && j.runa === RUNA_RAIDHO && !partida.turno.runaPoder) return { ok: false, motivo: 'El dado supera el Umbral (d' + umb + ').', token: 'raidho' };
    return { ok: false, motivo: 'El dado (' + d.t + ') supera el Umbral de la carta (d' + umb + ').' };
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
