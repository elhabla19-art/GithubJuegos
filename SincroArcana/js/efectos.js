// js/efectos.js
// ===== EJECUCION DE LOS EFECTOS DE LOS ARCANOS MENORES =====
// Cada carta es una lista de operaciones (js/datos.js). Se ejecutan en orden en el
// cliente del jugador activo; las que piden una decision abren un selector.

var OPS_CON_RIVAL = { dar: 1, rivalDesc: 1, rivalPv: 1, robaSinc: 1, robaAct: 1, robaMano: 1, robaRuna: 1 };

function valorFormula(f, mag) {
    if (f.fix !== undefined) return f.fix;
    if (f.full) return Math.min(mag, 10);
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
        case 'd6temp': {
            for (var k = 0; k < op.n; k++) nuevoDado(j, 'd6', { temp: true });
            logReg(nom(pid) + ' gana ' + op.n + ' d6 temporal(es): tiralos e indica su resultado.');
            return sig();
        }
        case 'd6perm': {
            var antes = j.reservaMax;
            j.reservaMax = Math.min(5, j.reservaMax + op.n);
            j.reserva = Math.min(j.reservaMax, j.reserva + op.n);
            logReg(nom(pid) + ' gana ' + (j.reservaMax - antes) + ' d6 permanente(s) de reserva (max. ' + j.reservaMax + ').');
            return sig();
        }
        case 'estab': {
            j.reserva = Math.min(j.reservaMax, j.reserva + op.n);
            logReg(nom(pid) + ' recupera ' + op.n + ' d6 de estabilidad (' + j.reserva + '/' + j.reservaMax + ').');
            return sig();
        }
        case 'mazo': {
            var n = op.n !== undefined ? op.n : (op.div ? Math.ceil(mag / op.div) : Math.min(mag, 10));
            if (tienePasiva(pid, 20, true)) { logReg(nom(pid) + ' no puede robar del mazo (El Juicio invertido).'); return sig(); }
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
                var dar = function(zona) {
                    sel.forEach(function(id) {
                        quitarCartaDeMano(j, id);
                        colocarCarta(J(rival), id, zona);
                    });
                    logReg(nom(pid) + ' da ' + sel.length + ' carta(s) a ' + nom(rival) + '.');
                    sig();
                };
                if (op.tuZona) {
                    elegirOpcion('Zona donde las recibe ' + nom(rival), [
                        { valor: 'act', texto: 'Activacion' }, { valor: 'sinc', texto: 'Sincronia' }
                    ], function(z) { dar(z || 'sinc'); }, false);
                } else {
                    dar(null);   // el receptor "elige": se usa la zona preferida por palo
                }
            });
            return;
        }
        case 'rivalDesc': {
            var rj = J(rival), hechos = 0;
            var pool = function() {
                if (op.donde === 'act') return rj.act.slice();
                if (op.donde === 'sinc') return rj.sinc.slice();
                return cartasMano(rj);
            };
            for (var q = 0; q < op.n; q++) {
                var cand = azar(pool());
                if (!cand) break;
                if (descartarDeRival(pid, rival, cand)) hechos++; else break;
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
            var rj2 = J(rival);
            for (var r = 0; r < op.n; r++) {
                var fuente = op.op === 'robaSinc' ? rj2.sinc : (op.op === 'robaAct' ? rj2.act : cartasMano(rj2));
                var c = azar(fuente);
                if (!c) break;
                if (!robarCartaDeRival(pid, rival, c, 'sinc')) break;
            }
            return sig();
        }
    }
    sig();
}
window.ejecutarCarta = ejecutarCarta;
