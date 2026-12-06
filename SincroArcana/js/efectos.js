// js/efectos.js
// ===== EJECUCION DE LOS EFECTOS DE LOS ARCANOS MENORES =====
// Cada carta es una lista de operaciones (js/datos.js). Se ejecutan en orden en el
// cliente del jugador activo; las que piden una decision abren un selector.

var OPS_CON_RIVAL = { dar: 1, rivalDesc: 1, rivalPv: 1, robaSinc: 1, robaAct: 1, robaMano: 1, robaRuna: 1,
    swapRival: 1, rivalUnaActivacion: 1, rivalSinDado: 1, rivalPalo: 1, reduceDadoRival: 1, robaD6r: 1, robaDadoRival: 1,
    destruyeDadoRival: 1, descartaDadosRival: 1 };
var SIN_TOPE = false;   // Kaunaz (truco): la proxima activacion ignora los "tope 10" 

function valorFormula(f, mag) {
    if (f.fix !== undefined) return f.fix;
    if (f.full) return SIN_TOPE ? mag : Math.min(mag, 10);
    return Math.ceil(mag / f.div) + (f.plus || 0);
}

function describirOps(c, mag) {
    return c.texto;
}

function ejecutarCarta(pid, carta, mag, cb) {
    var necesitaRival = carta.ops.some(function(o) { return OPS_CON_RIVAL[o.op]; });
    if (!necesitaRival) { ejecutarOps(pid, carta.ops, mag, null, 0, cb); return; }
    if (!rivalesDe(pid).length) {
        logReg('No hay rivales: se ignoran los efectos que lo requieren.');
        ejecutarOps(pid, carta.ops, mag, null, 0, cb);
        return;
    }
    elegirRival('Elige al rival objetivo de ' + carta.nombre, function(rival) {
        if (!rival) { cb(false); return; }   // cancelado: no se activa
        ejecutarOps(pid, carta.ops, mag, rival, 0, function() { cb(true); });
    });
}

function ejecutarOps(pid, ops, mag, rival, i, cb) {
    if (i >= ops.length) { cb(true); return; }
    var op = ops[i], j = J(pid);
    var sig = function() { ejecutarOps(pid, ops, mag, rival, i + 1, cb); };
    var hayRival = !!(rival && J(rival));
    if (OPS_CON_RIVAL[op.op] && !hayRival) { sig(); return; }

    switch (op.op) {
        case 'ganaPv': {
            var g = valorFormula(op.f, mag);
            cambiarPv(pid, g);
            logReg(nom(pid) + ' gana ' + g + ' PV.');
            return sig();
        }
        case 'rivalPv': {
            var p = valorFormula(op.f, mag);
            var perd = -cambiarPv(rival, -p);
            logReg(nom(rival) + ' pierde ' + perd + ' PV por efecto de ' + nom(pid) + '.');
            return sig();
        }
        case 'd6r': {
            var antesR = j.reserva;
            j.reserva = Math.min(j.reservaMax, j.reserva + op.n);
            sincronizarDadosReserva(j);
            logReg(nom(pid) + ' gana ' + (j.reserva - antesR) + ' D6r (' + j.reserva + '/' + j.reservaMax + ').');
            return sig();
        }
        case 'd6rMax': {
            j.reservaMax = Math.max(j.reservaMax, 4);
            j.reserva = Math.min(j.reservaMax, j.reserva + 1);
            sincronizarDadosReserva(j);
            logReg(nom(pid) + ' gana 1 D6r permanente: su reserva maxima es ' + j.reservaMax + '.');
            return sig();
        }
        case 'poolTempRonda': {
            j.poolExtra.push('d6');
            if (partida.turno && partida.turno.pid === pid) nuevoDado(j, 'd6', { temp: true });
            logReg(nom(pid) + ' gana 1 D6 temporal para la ronda (tiralo e indica su resultado).');
            return sig();
        }
        case 'poolMas': {
            if (j.pool.length >= MAX_DADOS) { logReg(nom(pid) + ' ya tiene el maximo de ' + MAX_DADOS + ' dados en su pool.'); return sig(); }
            j.pool.push('d6');
            if (partida.turno && partida.turno.pid === pid) nuevoDado(j, 'd6', {});
            logReg(nom(pid) + ' anade 1 D6 a su pool de forma permanente (tiralo e indica su resultado).');
            return sig();
        }
        case 'limAct': {
            j.limExtra = Math.min(5, (j.limExtra || 0) + op.n);
            logReg(nom(pid) + ' aumenta su limite de Activacion (ahora ' + limiteActivacionJ(j) + ').');
            return sig();
        }
        case 'mejoraDado': {
            var quedan = op.n || 1;
            var mejorar = function() {
                var cand = [];
                j.pool.forEach(function(t, i) { if (carasDe(t) < 12) cand.push({ valor: i, texto: t.toUpperCase() + ' > ' + ('d' + siguienteTamano(carasDe(t))).toUpperCase() + '  (dado ' + (i + 1) + ')' }); });
                if (quedan <= 0 || !cand.length) { if (!cand.length && quedan > 0) logReg(nom(pid) + ' no tiene mas dados que mejorar.'); return sig(); }
                elegirOpcion('Mejora 1 dado de tu pool' + ((op.n || 1) > 1 ? ' (' + quedan + ' por mejorar)' : ''), cand, function(i) {
                    if (i === null) return sig();
                    var de = j.pool[i]; j.pool[i] = 'd' + siguienteTamano(carasDe(de));
                    logReg(nom(pid) + ' mejora un ' + de.toUpperCase() + ' a ' + j.pool[i].toUpperCase() + ' (permanente).');
                    quedan--; mejorar();
                }, false);
            };
            return mejorar();
        }
        case 'reiniciaCentro': {
            partida.mazo = mezclar(partida.mazo.concat(partida.centro));
            partida.centro = [];
            reponerCentro();
            logReg(nom(pid) + ' devuelve las cartas del Centro al mazo y coloca cartas nuevas.');
            return sig();
        }
        case 'swapRival': return forzarIntercambioManos(pid, rival, op.n, !!op.elige, sig);
        case 'rivalUnaActivacion': {
            J(rival).efRonda.unaActivacion = true;
            logReg(nom(rival) + ' solo podra activar 1 carta por turno hasta terminar la ronda.');
            return sig();
        }
        case 'rivalSinDado': {
            if (protegidoDados(rival)) { logReg(nom(rival) + ' protege sus dados (Nauthiz): el efecto no se aplica.'); return sig(); }
            J(rival).ef.sinDado = (J(rival).ef.sinDado || []).concat(op.tam);
            logReg(nom(rival) + ' no podra usar dados D' + op.tam.join('/D') + ' en su proximo turno.');
            return sig();
        }
        case 'rivalPalo': {
            var palosM = palosUltimoMayor();
            if (!palosM) { logReg('El ultimo Arcano Mayor es de todos los palos: el efecto no tiene restriccion.'); return sig(); }
            if (op.modo === 'solo') J(rival).ef.soloPalos = palosM; else J(rival).ef.noPalos = palosM;
            logReg(nom(rival) + (op.modo === 'solo' ? ' solo podra activar cartas de ' : ' no podra activar cartas de ') + palosM.map(function(p) { return PALOS[p].nombre; }).join(' / ') + ' en su proximo turno.');
            return sig();
        }
        case 'robaD6r': {
            if (protegidoRobo(rival, 'dados')) { logReg(nom(rival) + ' esta protegido contra robos de dados.'); return sig(); }
            if (J(rival).reserva <= 0) { logReg(nom(rival) + ' no tiene D6r que robar.'); return sig(); }
            J(rival).reserva--; j.reserva = Math.min(j.reservaMax, j.reserva + 1);
            j.ronda.robaDado = true;
            sincronizarDadosReserva(j);
            logReg(nom(pid) + ' roba 1 D6r a ' + nom(rival) + '.');
            return sig();
        }
        case 'reduceDadoRival':
        case 'robaDadoRival':
        case 'destruyeDadoRival':
        case 'descartaDadosRival': {
            var rj3 = J(rival), robar = op.op === 'robaDadoRival';
            if (robar ? protegidoRobo(rival, 'dados') : protegidoDados(rival)) { logReg(nom(rival) + ' protege sus dados: el efecto no se aplica.'); return sig(); }
            if (op.op === 'descartaDadosRival') {
                var nn = Math.min(op.n, rj3.pool.length);
                if (nn <= 0) { logReg(nom(rival) + ' no tiene dados en su pool.'); return sig(); }
                crearPendiente(pid, rival, { tipo: 'dados', n: nn });
                return sig();
            }
            var veces = 1, hechas = 0;
            var elegirDado3 = function() {
                var cand = [];
                rj3.pool.forEach(function(t, i) { if (op.op !== 'reduceDadoRival' || carasDe(t) > 4) cand.push({ valor: i, texto: t.toUpperCase() + ' de ' + nom(rival) + ' (dado ' + (i + 1) + ')' }); });
                if (hechas >= veces || !cand.length) return sig();
                elegirOpcion('Elige un dado del pool de ' + nom(rival), cand, function(i) {
                    if (i === null) return sig();
                    var tp = rj3.pool[i];
                    if (op.op === 'reduceDadoRival') {
                        var idx = ESCALA_DADOS.indexOf(carasDe(tp)); rj3.pool[i] = 'd' + ESCALA_DADOS[Math.max(0, idx - 1)];
                        logReg(nom(pid) + ' reduce un ' + tp.toUpperCase() + ' de ' + nom(rival) + ' a ' + rj3.pool[i].toUpperCase() + '.');
                    } else {
                        rj3.pool.splice(i, 1); rj3.poolPerdidos.push(tp);
                        if (robar) {
                            j.poolExtra.push(tp); j.ronda.robaDado = true;
                            if (partida.turno && partida.turno.pid === pid) nuevoDado(j, tp, { temp: true });
                            logReg(nom(pid) + ' roba un ' + tp.toUpperCase() + ' a ' + nom(rival) + ' hasta el final de la ronda.');
                        } else if (op.op === 'descartaDadosRival') {
                            j.reserva = Math.min(j.reservaMax, j.reserva + 1); sincronizarDadosReserva(j);
                            logReg(nom(rival) + ' pierde un ' + tp.toUpperCase() + ' hasta el final de la ronda y ' + nom(pid) + ' gana 1 D6r.');
                        } else {
                            logReg(nom(pid) + ' destruye un ' + tp.toUpperCase() + ' de ' + nom(rival) + ' hasta el final de la ronda.');
                        }
                    }
                    hechas++; elegirDado3();
                }, true);
            };
            return elegirDado3();
        }
        case 'mazo': {
            var n = op.n !== undefined ? op.n : (op.div ? Math.ceil(mag / op.div) : (SIN_TOPE ? mag : Math.min(mag, 10)));
            var rob = robarAMano(pid, n);
            logReg(nom(pid) + ' roba ' + rob.length + ' carta(s) del mazo.');
            return sig();
        }
        case 'centro': {
            var restantes = op.n;
            var paso = function() {
                if (restantes <= 0 || !partida.centro.length) { sig(); return; }
                elegirCartas('Roba una carta del Centro sin gastar dado', partida.centro, 1, false, function(sel) {
                    var id = sel && sel[0];
                    if (id) {
                        partida.centro.splice(partida.centro.indexOf(id), 1);
                        var z = colocarCarta(j, id, null);
                        reponerCentro();
                        logReg(nom(pid) + ' roba ' + MENORES[id].nombre + ' del Centro (a ' + (z === 'act' ? 'Activacion' : 'Sincronia') + ').');
                    }
                    restantes--;
                    paso();
                });
            };
            return paso();
        }
        case 'dar': {
            var mano = cartasMano(j);
            if (!mano.length) { logReg(nom(pid) + ' no tiene cartas para dar.'); return sig(); }
            elegirCartas('Elige las cartas que das a ' + nom(rival), mano, op.n, false, function(sel) {
                if (!sel) return sig();
                if (op.tuZona) {
                    elegirOpcion('Zona donde las recibe ' + nom(rival), [
                        { valor: 'act', texto: 'Activacion' }, { valor: 'sinc', texto: 'Sincronia' }
                    ], function(z) {
                        sel.forEach(function(id) { quitarCartaDeMano(j, id); colocarCarta(J(rival), id, z || 'sinc'); });
                        logReg(nom(pid) + ' da ' + sel.length + ' carta(s) a ' + nom(rival) + ' (en ' + ((z || 'sinc') === 'act' ? 'Activacion' : 'Sincronia') + ', lo elige ' + nom(pid) + ').');
                        avisar(rival, nom(pid) + ' te dio ' + sel.length + ' carta(s) y las coloco en ' + ((z || 'sinc') === 'act' ? 'Activacion' : 'Sincronia') + '.');
                        sig();
                    }, false);
                } else {
                    // el receptor elige la zona: las cartas quedan en espera hasta que decida
                    sel.forEach(function(id) { quitarCartaDeMano(j, id); });
                    crearPendiente(pid, rival, { tipo: 'zona', cartas: sel });
                    sig();
                }
            });
            return;
        }
        case 'rivalDesc': {
            if (op.donde === 'azar') {   // al azar: se avisa a quien ataca y a quien recibe
                for (var q = 0; q < op.n; q++) { if (!descartarAlAzar(pid, rival, 'mano')) break; }
            } else {                    // el afectado elige que carta descartar (de su Activacion, Sincronia o mano)
                crearPendiente(pid, rival, { tipo: 'descarta', n: op.n, donde: op.donde });
            }
            return sig();
        }
        case 'recuperaRuna': {
            if (j.runa) { logReg(nom(pid) + ' ya tiene Runa: no hay nada que recuperar.'); return sig(); }
            elegirRunaDelBanco('Recuperas una Runa: elige una del banco', true, function(n) {
                if (n) tomarRunaDelBanco(pid, n, 'recupera');
                sig();
            });
            return;
        }
        case 'robaRuna': {
            var rr = J(rival);
            if (!rr.runa) { logReg(nom(rival) + ' no tiene Runa que robar.'); return sig(); }
            if (rr.runaProt) { logReg(nom(rival) + ' protege su Runa esta ronda (Fehu): no se puede robar.'); return sig(); }
            var robar = function() {
                if (j.runa) partida.runasBanco.push(j.runa);
                logReg(nom(pid) + ' roba la Runa ' + RUNAS[rr.runa].nombre + ' a ' + nom(rival) + '.');
                j.runa = rr.runa; rr.runa = null;
                sig();
            };
            if (j.runa) preguntarSiNo('Ya tienes ' + RUNAS[j.runa].nombre + '. Robar ' + RUNAS[rr.runa].nombre + ' de ' + nom(rival) + ' y devolver la tuya al banco?', function(si) { if (si) robar(); else sig(); });
            else robar();
            return;
        }
        case 'robaSinc':
        case 'robaAct':
        case 'robaMano': {
            var restantes2 = op.n;
            var robarUna = function() {
                if (restantes2 <= 0) return sig();
                if (op.op === 'robaMano') {
                    var cm = azar(cartasMano(J(rival)));
                    if (cm) robarCartaDeRival(pid, rival, cm, 'sinc');
                    restantes2--; return robarUna();
                }
                var etiqueta = op.op === 'robaSinc' ? 'Sincronia' : 'Activacion';
                elegirCartaDeRival(rival, 'Roba una carta de la ' + etiqueta + ' (te quedan ' + restantes2 + ')', op.op === 'robaAct', op.op === 'robaSinc', function(c) {
                    if (!c || !robarCartaDeRival(pid, rival, c, 'sinc')) return sig();
                    restantes2--; robarUna();
                });
            };
            return robarUna();
        }
    }
    sig();
}
window.ejecutarCarta = ejecutarCarta;
