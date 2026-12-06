// js/trucos.js
// ===== TRUCOS DEL D20 PERSONAL ("Potenciar", 1 por turno) =====
// El D20 no se usa para tomar ni activar cartas: solo para el truco de la runa, y solo si su resultado
// cumple el Requisito D20 de esa runa (ver REQ_D20 en datos.js).
// Los efectos "el rival no puede..." se guardan en el rival (j.ef) y duran hasta el final de su proximo turno;
// las protecciones (j.prot) duran hasta el inicio de tu siguiente turno.

function d20De(j) { return j.dados.filter(function(d) { return d.personal; })[0] || null; }
function registrarD20(j, d) {
    j.d20Ult = valorDado(d);
    j.ronda.d20Max = Math.max(j.ronda.d20Max || 0, valorDado(d));
}
function mayorOpciones(filtro) {
    return partida.mayores.map(function(m, i) {
        return { valor: i, texto: MAYORES[m.n].nombre + ' (' + (m.inv ? 'Invertido' : 'Normal') + ')', disabled: !filtro(m) };
    });
}
function convertirAD12(j, d, fin, quien) {
    d.v = Math.min(valorDado(d), 12); d.mod = 0; d.t = 'd12';
    logReg(nom(myId) + ' convierte su D20 en un D12 con resultado ' + valorDado(d) + ' (' + quien + ').');
    fin();
}
// El rival afectado es el que elegiste en la vista de tu runa (rival objetivo)
function conRival(titulo, cb) { var rv = objetivoDe(myId); if (!rv) { showNotice('No hay rivales.'); return; } cb(rv); }
function dadosPoolValorados(j, excluirId) {
    return j.dados.filter(function(x) { return !x.res && x.t !== 'd20' && !x.personal && x.id !== excluirId && x.v !== null && x.v !== undefined; });
}

var TRUCOS = {
    1: { cond: function() { return null; },
         run: function(j, d, t, fin) { j.prot.robo = true; logReg(nom(myId) + ': sus dados y cartas no pueden ser robados hasta su proximo turno (Fehu).'); fin(); } },
    2: { cond: function(j, d) { return d.t === 'd20' ? null : 'El D20 ya es un D12.'; },
         run: function(j, d, t, fin) { convertirAD12(j, d, fin, 'Uruz: usalo en una Toma o Activacion'); } },
    3: { cond: function(j, d, t) { return (t.tomadas || 0) >= 3 ? 'Ya tomaste 3 cartas este turno.' : (partida.centro.length ? null : 'El Centro esta vacio.'); },
         run: function(j, d, t, fin) {
             elegirCartas('Elige la carta del Centro (sin gastar dado de Toma)', partida.centro, 1, false, function(sel) {
                 if (!sel || !sel.length) return;
                 var i = partida.centro.indexOf(sel[0]);
                 if (i === -1) return;
                 partida.centro.splice(i, 1);
                 var z = colocarCarta(j, sel[0], null);
                 reponerCentro();
                 t.acciones++; t.jugadas++; t.tomadas = (t.tomadas || 0) + 1;
                 logReg(nom(myId) + ' toma ' + MENORES[sel[0]].nombre + ' del Centro sin gastar dado (Thurisaz, a ' + (z === 'act' ? 'Activacion' : 'Sincronia') + ').');
                 fin();
             }, true);
         } },
    4: { cond: function(j) { return j.act.length ? null : 'No tienes cartas en Activacion.'; },
         run: function(j, d, t, fin) {
             elegirCartas('Carta cuyo Umbral sube hasta D12 este turno', j.act, 1, false, function(sel) {
                 if (!sel || !sel.length) return;
                 t.umbralExtra[sel[0]] = 12;
                 logReg(nom(myId) + ' sube el Umbral de ' + MENORES[sel[0]].nombre + ' hasta D12 este turno (Ansuz).'); fin();
             }, true);
         } },
    5: { cond: function() { return rivalesDe(myId).length ? null : 'No hay rivales.'; },
         run: function(j, d, t, fin) {
             conRival('Raidho: a que rival?', function(rv) {
                 if (protegidoDados(rv)) { logReg(nom(rv) + ' protege sus dados (Nauthiz): el efecto no se aplica.'); return fin(); }
                 J(rv).ef.sinDadoMin = 8;
                 logReg(nom(rv) + ' no podra usar dados D8 o superiores en su proximo turno (Raidho).'); fin();
             });
         } },
    6: { cond: function(j, d, t) { return t.armado === 'kaunaz' && t.sinTope ? 'Kaunaz ya esta preparado.' : null; },
         run: function(j, d, t, fin) { t.armado = 'kaunaz'; t.sinTope = true; logReg(nom(myId) + ' prepara Kaunaz: su proxima activacion duplica la Magnitud sin limite.'); fin(); } },
    7: { cond: function() { return rivalesDe(myId).length ? null : 'No hay rivales.'; },
         run: function(j, d, t, fin) { conRival('Gebo: a que rival?', function(rv) { forzarIntercambioManos(myId, rv, 1, false, fin); }); } },
    8: { cond: function(j) { return dadosPoolValorados(j).length ? null : 'No hay dados del pool con resultado.'; },
         run: function(j, d, t, fin) {
             elegirDado('Dado de tu pool que recibe +2', function(x) { return x.t !== 'd20'; }, function(x) {
                 x.mod = (x.mod || 0) + 2;
                 logReg(nom(myId) + ' suma +2 a un ' + x.t.toUpperCase() + ' con el D20 (Wunjo): ' + valorDado(x) + '.'); fin();
             });
         } },
    9: { cond: function(j) { return dadosPoolValorados(j).length >= 2 ? null : 'Necesitas 2 dados del pool con resultado.'; },
         run: function(j, d, t, fin) {
             elegirDado('Dado cuyo resultado copias', function(x) { return x.t !== 'd20'; }, function(src) {
                 elegirDado('Dado que recibe ese resultado', function(x) { return x.t !== 'd20' && x.id !== src.id; }, function(dest) {
                     dest.v = valorDado(src); dest.mod = 0;
                     logReg(nom(myId) + ' copia el resultado ' + dest.v + ' en otro dado (Hagalaz).'); fin();
                 });
             });
         } },
    10: { cond: function() { return null; },
          run: function(j, d, t, fin) { j.prot.dadosEf = true; logReg(nom(myId) + ': sus dados no pueden ser reducidos ni bloqueados por rivales hasta su proximo turno (Nauthiz).'); fin(); } },
    11: { cond: function() { return null; },
          run: function(j, d, t, fin) { j.prot.cambio = true; logReg(nom(myId) + ': sus cartas no pueden ser descartadas ni forzadas a cambiar de mano hasta su proximo turno (Isa).'); fin(); } },
    12: { cond: function() { return partida.mazo.length || partida.descarte.length ? null : 'No quedan cartas.'; },
          run: function(j, d, t, fin) {
              var c = robarMazoCarta();
              if (!c) return;
              j.sinc.push(c);
              logReg(nom(myId) + ' roba 1 carta del mazo y la coloca en su Sincronia (Jara).'); fin();
          } },
    13: { cond: function() { return rivalesDe(myId).some(function(id) { return J(id).act.length; }) ? null : 'Ningun rival tiene cartas en Activacion.'; },
          run: function(j, d, t, fin) {
              conRival('Perth: a que rival le robas?', function(rv) {
                  elegirCartaDeRival(rv, 'Perth: que carta de Activacion robas?', true, false, function(c) {
                      robarCartaDeRival(myId, rv, c, 'sinc'); fin();
                  });
              });
          } },
    14: { cond: function() { return palosUltimoMayor() ? (rivalesDe(myId).length ? null : 'No hay rivales.') : 'El ultimo Mayor es de todos los palos: no hay restriccion posible.'; },
          run: function(j, d, t, fin) {
              conRival('Eihwaz: a que rival?', function(rv) {
                  J(rv).ef.soloPalos = palosUltimoMayor();
                  logReg(nom(rv) + ' solo podra activar cartas de ' + J(rv).ef.soloPalos.map(function(p) { return PALOS[p].nombre; }).join(' / ') + ' en su proximo turno (Eihwaz).'); fin();
              });
          } },
    15: { cond: function() { return rivalesDe(myId).length ? null : 'No hay rivales.'; },
          run: function(j, d, t, fin) {
              conRival('Algiz: a que rival?', function(rv) {
                  crearPendiente(myId, rv, { tipo: 'descarta', n: 1, donde: 'sinc' });   // el rival elige cual
                  if (J(rv).reserva > 0 && !protegidoRobo(rv, 'dados')) {
                      J(rv).reserva--; j.reserva = Math.min(j.reservaMax, j.reserva + 1); sincronizarDadosReserva(j);
                      logReg(nom(myId) + ' roba 1 D6r a ' + nom(rv) + ' (Algiz).');
                  }
                  fin();
              });
          } },
    16: { cond: function() { return rivalesDe(myId).some(function(id) { return J(id).act.length; }) ? null : 'Ningun rival tiene cartas en Activacion.'; },
          run: function(j, d, t, fin) {
              conRival('Sowulo: a que rival le robas?', function(rv) {
                  elegirCartaDeRival(rv, 'Sowulo: que carta de Activacion robas?', true, false, function(c) {
                      robarCartaDeRival(myId, rv, c, 'act'); fin();
                  });
              });
          } },
    17: { cond: function() { return rivalesDe(myId).length ? null : 'No hay rivales.'; },
          run: function(j, d, t, fin) { conRival('Teiwaz: a que rival?', function(rv) { forzarIntercambioManos(myId, rv, 2, false, fin); }); } },
    18: { cond: function() { return null; },
          run: function(j, d, t, fin) { j.limRonda = (j.limRonda || 0) + 1; logReg(nom(myId) + ' aumenta su limite de Activacion en 1 hasta el final de la ronda (Berkana).'); fin(); } },
    19: { cond: function() { return null; },
          run: function(j, d, t, fin) { nuevoDado(j, 'd6', { temp: true }); logReg(nom(myId) + ' tira 1 D6 extra (Ehwaz): indica su resultado.'); fin(); } },
    20: { cond: function() { return rivalesDe(myId).length ? null : 'No hay rivales.'; },
          run: function(j, d, t, fin) {
              conRival('Mannaz: a que rival?', function(rv) {
                  if (protegidoDados(rv)) { logReg(nom(rv) + ' protege sus dados (Nauthiz): el efecto no se aplica.'); return fin(); }
                  J(rv).ef.sinDado = (J(rv).ef.sinDado || []).concat([4]);
                  logReg(nom(rv) + ' no podra usar dados D4 en su proximo turno (Mannaz).'); fin();
              });
          } },
    21: { cond: function() { return partida.descarte.length ? null : 'El descarte esta vacio.'; },
          run: function(j, d, t, fin) {
              elegirCartas('Carta del descarte que recuperas', partida.descarte, 1, false, function(sel) {
                  if (!sel || !sel.length) return;
                  var i = partida.descarte.indexOf(sel[0]);
                  if (i === -1) return;
                  partida.descarte.splice(i, 1); colocarCarta(j, sel[0], null);
                  logReg(nom(myId) + ' recupera ' + MENORES[sel[0]].nombre + ' del descarte (Laguz).'); fin();
              }, true);
          } },
    22: { cond: function() { return partida.mayores.length ? null : 'No hay Mayores en mesa.'; },
          run: function(j, d, t, fin) {
              elegirOpcion('Mayor cuya orientacion eliges', mayorOpciones(function() { return true; }), function(i) {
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
                  logReg(nom(myId) + ' protege ' + MAYORES[partida.mayores[i].n].nombre + ' de ser invertido o desactivado durante esta ronda (Dagaz).'); fin();
              }, true);
          } },
    24: { cond: function() { return partida.mayores.some(function(m) { return m.inv; }) ? null : 'No hay Mayores invertidos.'; },
          run: function(j, d, t, fin) {
              elegirOpcion('Mayor a forzar a Normal durante esta ronda', mayorOpciones(function(m) { return m.inv; }), function(i) {
                  if (i === null) return;
                  partida.mayores[i].inv = false; partida.mayores[i].prot = true;
                  logReg(nom(myId) + ' fuerza ' + MAYORES[partida.mayores[i].n].nombre + ' a Normal durante esta ronda (Othala).'); fin();
              }, true);
          } },
    25: { cond: function() { return null; },
          run: function(j, d, t, fin) { j.limRonda = (j.limRonda || 0) + 1; logReg(nom(myId) + ' aumenta su limite de Activacion en 1 hasta el final de la ronda (Wyrd).'); fin(); } }
};

// Estado del truco para la interfaz: { rune, texto, req, listo, auto, motivo }
function infoTruco() {
    var r = { rune: null, texto: '', req: '', listo: false, auto: false, motivo: '' };
    if (!partida.iniciada || partida.fin || !tengoProgreso()) return r;
    var j = J(myId);
    if (!j.runa) { r.motivo = 'No tienes Runa.'; return r; }
    var tr = TRUCOS[j.runa];
    r.rune = j.runa; r.texto = fmtD(RUNAS[j.runa].truco); r.req = reqD20Texto(j.runa);
    if (!tr) return r;
    var t = partida.turno, d = d20De(j);
    if (!esMiTurno() || !t || !t.tirado) { r.motivo = 'Solo en tu turno, despues de confirmar la tirada.'; return r; }
    if (!d) { r.motivo = 'No puedes usar tu D20 este turno.'; return r; }
    if (d.usado) { r.motivo = 'El D20 ya se uso.'; return r; }
    if (d.v === null || d.v === undefined) { r.motivo = 'Indica primero el resultado del D20.'; return r; }
    if (t.truco) { r.motivo = 'Ya usaste el truco del D20 en este turno.'; return r; }
    if (!cumpleReqD20(j.runa, valorDado(d))) { r.motivo = 'Tu D20 no cumple el requisito: ' + r.req + '.'; return r; }
    var m = tr.cond ? tr.cond(j, d, t) : null;
    if (m) { r.motivo = m; return r; }
    r.listo = true;
    return r;
}

function usarTruco() {
    var inf = infoTruco();
    if (!inf.listo) { showNotice(inf.motivo || 'El truco no esta disponible ahora.', 'Potenciar'); return; }
    var j = J(myId), t = partida.turno, d = d20De(j);
    cerrarZoom();
    TRUCOS[j.runa].run(j, d, t, function() { t.truco = true; dadoSel = null; commit(); });
}
window.infoTruco = infoTruco;
window.usarTruco = usarTruco;
window.d20De = d20De;
