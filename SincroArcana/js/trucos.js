// js/trucos.js
// ===== TRUCOS DEL D20 PERSONAL ("Potenciar", 1 por turno) =====
// El D20 no se usa para tomar ni activar cartas: solo para el truco de la runa, y solo si su resultado
// cumple el Requisito D20 de esa runa (ver REQ_D20 en datos.js). Gastan el D20 (queda usado) solo los
// trucos que lo usan como dado de Toma o Activacion (Thurisaz, Perth, Raidho).

function d20De(j) { return j.dados.filter(function(d) { return d.personal; })[0] || null; }
function registrarD20(j, d) {
    j.d20Ult = valorDado(d);
    j.ronda.d20Max = Math.max(j.ronda.d20Max || 0, valorDado(d));
}
function sumarAlD20(d, delta) { d.mod = (d.mod || 0) + delta; }
function mayorOpciones(filtro) {
    return partida.mayores.map(function(m, i) {
        return { valor: i, texto: MAYORES[m.n].nombre + ' (' + (m.inv ? 'Invertido' : 'Normal') + ')', disabled: !filtro(m) };
    });
}
function tomarGratisDelCentro(j, d, t, fin, quien) {
    elegirCartas('Elige la carta del Centro', partida.centro, 1, false, function(sel) {
        if (!sel || !sel.length) return;
        var i = partida.centro.indexOf(sel[0]);
        if (i === -1) return;
        partida.centro.splice(i, 1);
        var z = colocarCarta(j, sel[0], null);   // Activacion primero
        reponerCentro();
        d.usado = true; t.acciones++; t.jugadas++;
        logReg(nom(myId) + ' toma ' + MENORES[sel[0]].nombre + ' del Centro con el D20 (' + quien + ', a ' + (z === 'act' ? 'Activacion' : 'Sincronia') + ').');
        fin();
    }, true);
}
function forzarMayorNormal(j, d, t, fin, quien) {
    elegirOpcion('Mayor a forzar a Normal', mayorOpciones(function(m) { return m.inv; }), function(i) {
        if (i === null) return;
        partida.mayores[i].inv = false;
        logReg(nom(myId) + ' fuerza ' + MAYORES[partida.mayores[i].n].nombre + ' a Normal (' + quien + ').');
        fin();
    }, true);
}
function intercambiarConCentro(j, d, t, fin, quien) {
    elegirCartas('Carta tuya a cambiar', cartasMano(j), 1, false, function(a) {
        if (!a || !a.length) return;
        elegirCartas('Carta del Centro que recibes', partida.centro, 1, false, function(b) {
            if (!b || !b.length) return;
            var zona = quitarCartaDeMano(j, a[0]);
            if (!zona) return;
            partida.centro.splice(partida.centro.indexOf(b[0]), 1);
            partida.centro.push(a[0]);
            colocarCarta(j, b[0], zona);
            logReg(nom(myId) + ' cambia ' + MENORES[a[0]].nombre + ' por ' + MENORES[b[0]].nombre + ' del Centro (' + quien + ').');
            fin();
        }, true);
    }, true);
}
// Das 1 carta a un rival y robas 1 de su mano
function intercambioForzado(j, fin, quien) {
    elegirCartas('Carta que das al rival', cartasMano(j), 1, false, function(sel) {
        if (!sel || !sel.length) return;
        elegirRival('Rival del intercambio', function(rv) {
            if (!rv || !quitarCartaDeMano(j, sel[0])) return;
            colocarCarta(J(rv), sel[0], null);
            var c = azar(cartasMano(J(rv)).filter(function(x) { return x !== sel[0]; }));
            if (c) {
                var enSinc = J(rv).sinc.indexOf(c) !== -1;
                if (enSinc && tienePasiva(rv, 6, false)) c = azar(J(rv).act.filter(function(x) { return x !== sel[0]; }));
                if (c) { quitarCartaDeMano(J(rv), c); colocarCarta(j, c, null); }
            }
            logReg(nom(myId) + ' intercambia cartas con ' + nom(rv) + ' (' + quien + ').');
            fin();
        });
    }, true);
}
function convertirAD12(j, d, fin, restr, quien, bono) {
    d.v = Math.min(valorDado(d), 12); d.mod = bono || 0; d.t = 'd12';
    if (restr) d.restr = restr;
    logReg(nom(myId) + ' convierte su D20 en un D12 con resultado ' + valorDado(d) + ' (' + quien + ').');
    fin();
}

var TRUCOS = {
    1: { cond: function() { return null; },
         run: function(j, d, t, fin) {
             elegirOpcion('Fehu: que quieres hacer?', [
                 { valor: 'normal', texto: 'Forzar un Mayor a Normal', disabled: !partida.mayores.some(function(m) { return m.inv; }) },
                 { valor: 'runa', texto: 'Proteger mi Runa de ser robada esta ronda' }
             ], function(v) {
                 if (!v) return;
                 if (v === 'runa') { j.runaProt = true; logReg(nom(myId) + ' protege su Runa esta ronda (Fehu).'); fin(); }
                 else forzarMayorNormal(j, d, t, fin, 'Fehu');
             }, true);
         } },
    2: { cond: function(j, d) { return d.t === 'd20' ? null : 'El D20 ya es un D12.'; },
         run: function(j, d, t, fin) { convertirAD12(j, d, fin, null, 'Uruz'); } },
    3: { cond: function() { return partida.centro.length ? null : 'El Centro esta vacio.'; },
         run: function(j, d, t, fin) { tomarGratisDelCentro(j, d, t, fin, 'Thurisaz'); } },
    4: { cond: function(j, d) { return d.t !== 'd20' ? 'El D20 ya es un D12.' : (j.act.length ? null : 'No tienes cartas en Activacion.'); },
         run: function(j, d, t, fin) { convertirAD12(j, d, fin, 'act', 'Ansuz: solo activa 1 carta'); } },
    5: { cond: function(j, d, t) { return elegiblesRaidho(j, d, t).length ? null : 'Ninguna carta de tu Activacion (Umbral D10+) se puede activar con este D20.'; },
         run: function(j, d, t, fin) {
             var lista = elegiblesRaidho(j, d, t);
             elegirCartas('Carta de Umbral D10+ a activar con el D20', lista, 1, false, function(sel) {
                 if (!sel || !sel.length) return;
                 t.truco = true;
                 ejecutarActivacion(sel[0], d, null);   // gasta el D20, ignora el Umbral y publica el resultado
             }, true);
         } },
    6: { cond: function(j, d) { return valorDado(d) < 20 ? null : 'El D20 ya vale 20.'; },
         run: function(j, d, t, fin) { var c = valorDado(d); sumarAlD20(d, Math.min(20, c * 2) - c); registrarD20(j, d); logReg(nom(myId) + ' duplica su D20: ' + valorDado(d) + ' (Kaunaz).'); fin(); } },
    7: { cond: function(j) { return cartasMano(j).length && rivalesDe(myId).length ? null : 'Necesitas una carta y un rival.'; },
         run: function(j, d, t, fin) { intercambioForzado(j, fin, 'Gebo'); } },
    8: { cond: function(j, d) { return d.t === 'd20' ? null : 'El D20 ya es un D12.'; },
         run: function(j, d, t, fin) { convertirAD12(j, d, fin, null, 'Wunjo, +2 aplicado', 2); } },
    9: { cond: function(j, d) { return j.dados.some(function(x) { return x.id !== d.id && !x.res && x.v !== null && x.v !== undefined; }) ? null : 'No hay otro dado del pool con resultado.'; },
         run: function(j, d, t, fin) {
             elegirDado('Dado cuyo resultado copias en el D20', function(x) { return x.id !== d.id; }, function(src) {
                 var c = valorDado(d); sumarAlD20(d, valorDado(src) - c); registrarD20(j, d);
                 logReg(nom(myId) + ' copia un resultado en su D20: ' + valorDado(d) + ' (Hagalaz).'); fin();
             });
         } },
    10: { cond: function() { return null; },
          run: function(j, d, t, fin) { j.d20Bono = (j.d20Bono || 0) + 1; j.nauthizOn = true; sumarAlD20(d, 1); registrarD20(j, d); logReg(nom(myId) + ': el D20 gana +1 permanente y seguira subiendo cada ronda (Nauthiz).'); fin(); } },
    11: { cond: function(j) { return j.ronda.isa ? 'Isa ya bloquea el descarte esta ronda.' : null; },
          run: function(j, d, t, fin) { j.ronda.isa = true; logReg(nom(myId) + ' bloquea el descarte por dados bajos esta ronda (Isa).'); fin(); } },
    12: { cond: function() { return partida.centro.length ? null : 'El Centro esta vacio.'; },
          run: function(j, d, t, fin) {
              elegirCartas('Carta del Centro que pasa a tu Sincronia', partida.centro, 1, false, function(sel) {
                  if (!sel || !sel.length) return;
                  var i = partida.centro.indexOf(sel[0]);
                  if (i === -1) return;
                  partida.centro.splice(i, 1); j.sinc.push(sel[0]); reponerCentro();
                  logReg(nom(myId) + ' mueve ' + MENORES[sel[0]].nombre + ' del Centro a su Sincronia (Jara).'); fin();
              }, true);
          } },
    13: { cond: function() { return partida.centro.length ? null : 'El Centro esta vacio.'; },
          run: function(j, d, t, fin) { tomarGratisDelCentro(j, d, t, fin, 'Perth'); } },
    14: { cond: function(j) { return cartasMano(j).length && partida.centro.length ? null : 'Necesitas una carta tuya y una en el Centro.'; },
          run: function(j, d, t, fin) { intercambiarConCentro(j, d, t, fin, 'Eihwaz'); } },
    15: { cond: function(j) { return cartasMano(j).length && rivalesDe(myId).length ? null : 'Necesitas una carta y un rival.'; },
          run: function(j, d, t, fin) { intercambioForzado(j, fin, 'Algiz'); } },
    16: { cond: function() { return rivalesDe(myId).some(function(id) { return J(id).act.length; }) ? null : 'Ningun rival tiene cartas en Activacion.'; },
          run: function(j, d, t, fin) {
              elegirRival('Rival al que robas', function(rv) {
                  if (!rv) return;
                  var c = azar(J(rv).act);
                  if (!c) { showNotice(nom(rv) + ' no tiene cartas en Activacion.'); return; }
                  robarCartaDeRival(myId, rv, c, 'sinc');
                  fin();
              });
          } },
    17: { cond: function(j) { return cartasMano(j).length ? null : 'No tienes cartas.'; },
          run: function(j, d, t, fin) {
              elegirCartas('Carta a mover entre manos', cartasMano(j), 1, false, function(sel) {
                  if (!sel || !sel.length) return;
                  var enAct = j.act.indexOf(sel[0]) !== -1;
                  j.limRonda = (j.limRonda || 0) + 1;   // +1 al limite de Activacion esta ronda
                  quitarCartaDeMano(j, sel[0]);
                  if (enAct) j.sinc.push(sel[0]); else j.act.push(sel[0]);
                  logReg(nom(myId) + ' mueve ' + MENORES[sel[0]].nombre + ' y suma +1 a su limite de Activacion esta ronda (Teiwaz).'); fin();
              }, true);
          } },
    18: { cond: function(j) { return cartasMano(j).length && partida.centro.length ? null : 'Necesitas una carta tuya y una en el Centro.'; },
          run: function(j, d, t, fin) { intercambiarConCentro(j, d, t, fin, 'Berkana'); } },
    19: { cond: function() { return null; },
          run: function(j, d, t, fin) {
              var ops = []; for (var i = 1; i <= 20; i++) ops.push({ valor: i, texto: String(i) });
              elegirOpcion('Segunda tirada del D20: que salio?', ops, function(v) {
                  if (v === null) return;
                  if (v > valorDado(d)) { d.v = v; d.mod = j.d20Bono || 0; }
                  registrarD20(j, d);
                  logReg(nom(myId) + ' tira el D20 otra vez (' + v + ') y conserva ' + valorDado(d) + ' (Ehwaz).'); fin();
              }, true, 5);
          } },
    20: { cond: function() { return null; },
          run: function(j, d, t, fin) { d.v = null; d.mod = 0; logReg(nom(myId) + ' relanza su D20 (Mannaz): indica el nuevo resultado.'); fin(); } },
    21: { pasivo: true, cumple: function() { return false; } },   // Laguz: se relanza solo al confirmar la tirada
    22: { cond: function() { return partida.mayores.some(function(m) { return m.ronda === partida.ronda; }) ? null : 'Ningun Mayor se revelo esta ronda.'; },
          run: function(j, d, t, fin) {
              elegirOpcion('Mayor revelado esta ronda', mayorOpciones(function(m) { return m.ronda === partida.ronda; }), function(i) {
                  if (i === null) return;
                  var m = partida.mayores[i];
                  elegirOpcion('Orientacion de ' + MAYORES[m.n].nombre, [{ valor: 'n', texto: 'Normal' }, { valor: 'i', texto: 'Invertida' }], function(o) {
                      if (!o) return;
                      m.inv = (o === 'i');
                      logReg(nom(myId) + ' elige la orientacion de ' + MAYORES[m.n].nombre + ': ' + (m.inv ? 'Invertida' : 'Normal') + ' (Ingwaz).'); fin();
                  }, true);
              }, true);
          } },
    23: { cond: function() { return partida.mayores.some(function(m) { return !m.inv && !m.prot; }) ? null : 'No hay Mayores normales sin proteger.'; },
          run: function(j, d, t, fin) {
              elegirOpcion('Mayor que proteges de ser invertido', mayorOpciones(function(m) { return !m.inv && !m.prot; }), function(i) {
                  if (i === null) return;
                  partida.mayores[i].prot = true;
                  logReg(nom(myId) + ' protege ' + MAYORES[partida.mayores[i].n].nombre + ' de ser invertido hasta el inicio de la proxima ronda (Dagaz).'); fin();
              }, true);
          } },
    24: { cond: function() { return partida.mayores.some(function(m) { return m.inv; }) ? null : 'No hay Mayores invertidos.'; },
          run: function(j, d, t, fin) { forzarMayorNormal(j, d, t, fin, 'Othala'); } },
    25: { cond: function() { return null; },
          run: function(j, d, t, fin) {
              elegirOpcion('El D20 cuenta como 1 carta de que palo?', LISTA_PALOS.map(function(p) { return { valor: p, texto: PALOS[p].nombre }; }), function(p) {
                  if (!p) return;
                  j.d20Palo = p; registrarD20(j, d);
                  logReg(nom(myId) + ': su D20 cuenta como 1 carta de ' + PALOS[p].nombre + ' (Wyrd).'); fin();
              }, true);
          } }
};

function elegiblesRaidho(j, d, t) {
    var v = valorDado(d);
    return j.act.filter(function(id) {
        var c = MENORES[id];
        return c.umbral >= 10 && v >= c.act && (t.activadasIds || []).indexOf(id) === -1 && t.bloqCarta !== id &&
            !(tienePasiva(myId, 2, true) && c.palo === 'copas');
    });
}

// Estado del truco para la interfaz: { rune, texto, req, listo, auto, motivo }
function infoTruco() {
    var r = { rune: null, texto: '', req: '', listo: false, auto: false, motivo: '' };
    if (!partida.iniciada || partida.fin || !tengoProgreso()) return r;
    var j = J(myId);
    if (!j.runa) { r.motivo = 'No tienes Runa.'; return r; }
    var tr = TRUCOS[j.runa];
    r.rune = j.runa; r.texto = fmtD(RUNAS[j.runa].truco); r.req = reqD20Texto(j.runa);
    if (!tr) return r;
    r.auto = !!tr.pasivo;
    var t = partida.turno, d = d20De(j);
    if (!esMiTurno() || !t || !t.tirado) { r.motivo = 'Solo en tu turno, despues de confirmar la tirada.'; return r; }
    if (!d || d.usado) { r.motivo = 'El D20 ya se uso.'; return r; }
    if (d.v === null || d.v === undefined) { r.motivo = 'Indica primero el resultado del D20.'; return r; }
    if (tr.pasivo) { r.listo = tr.cumple(j, d); return r; }
    if (t.truco) { r.motivo = 'Ya usaste el truco del D20 en este turno.'; return r; }
    if (!cumpleReqD20(j.runa, valorDado(d))) { r.motivo = 'Tu D20 no cumple el requisito: ' + r.req + '.'; return r; }
    var m = tr.cond ? tr.cond(j, d, t) : null;
    if (m) { r.motivo = m; return r; }
    r.listo = true;
    return r;
}

function usarTruco() {
    var inf = infoTruco();
    if (inf.auto) { showNotice('Este truco es automatico: ' + inf.texto, 'Potenciar'); return; }
    if (!inf.listo) { showNotice(inf.motivo || 'El truco no esta disponible ahora.', 'Potenciar'); return; }
    var j = J(myId), t = partida.turno, d = d20De(j);
    cerrarZoom();
    TRUCOS[j.runa].run(j, d, t, function() { t.truco = true; dadoSel = null; commit(); });
}
window.infoTruco = infoTruco;
window.usarTruco = usarTruco;
window.d20De = d20De;
