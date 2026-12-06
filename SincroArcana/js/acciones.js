// js/acciones.js
// ===== ACCIONES DEL JUGADOR: tomar, activar, descartar, mover, Sincronia, habilidades y runas =====

var dadoSel = null;   // id del dado seleccionado en mi mesa (solo interfaz)

function miDado(id) {
    var j = J(myId), r = null;
    if (j) j.dados.forEach(function(d) { if (d.id === id) r = d; });
    return r;
}
function validarMiTurnoTirado() {
    if (!partida.iniciada || partida.fin) return false;
    if (!esMiTurno()) { showNotice('No es tu turno.'); return false; }
    if (!partida.turno.tirado) { showNotice('Primero tira los dados.'); return false; }
    return true;
}

// ===== TOMAR UNA CARTA DEL CENTRO CON UN DADO =====
function tomarCarta(cartaId) {
    if (!validarMiTurnoTirado()) return;
    if (partida.turno.faseDesc) { showNotice('Ya pasaste a la fase de descarte.'); return; }
    var d = miDado(dadoSel);
    if (!d) { showNotice('Selecciona primero un dado de tu mesa.'); return; }
    var ev = evaluarUso(myId, d, cartaId, 'toma');
    if (!ev.ok) { showNotice(ev.motivo); return; }
    var j = J(myId), t = partida.turno;
    var i = partida.centro.indexOf(cartaId);
    if (i === -1) return;
    partida.centro.splice(i, 1);
    var zona = colocarCarta(j, cartaId, null);   // Activacion primero; si esta llena, Sincronia
    d.usado = true; t.acciones++; t.jugadas++; t.tomadas = (t.tomadas || 0) + 1;
    reponerCentro();
    dadoSel = null;
    logReg(nom(myId) + ' toma ' + MENORES[cartaId].nombre + ' del Centro con ' + d.t + '=' + valorDado(d) + ' (a ' + (zona === 'act' ? 'Activacion' : 'Sincronia') + ').');
    cerrarZoom();
    commit();
}
window.tomarCarta = tomarCarta;

// ===== ACTIVAR UNA CARTA DE LA MANO DE ACTIVACION =====
function activarCarta(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var d = miDado(dadoSel), j = J(myId), t = partida.turno;
    if (t.faseDesc) { showNotice('Ya pasaste a la fase de descarte.'); return; }
    if (!d) { showNotice('Selecciona primero un dado de tu mesa.'); return; }
    if (j.act.indexOf(cartaId) === -1) { showNotice('Solo puedes activar cartas de tu mano de Activacion.'); return; }
    if ((t.activadasIds || []).indexOf(cartaId) !== -1) { showNotice('Esa carta ya se activo este turno.'); return; }
    var ev = evaluarUso(myId, d, cartaId, 'act');
    if (!ev.ok && ev.token) {
        var nombres = { m11: 'La Fuerza: ignorar el Umbral de esta carta', ansuz: 'Ansuz: subir el Umbral 1 tamano (+1 Magnitud)', raidho: 'Raidho: ignorar el Umbral (Magnitud a la mitad)' };
        preguntarSiNo(ev.motivo + '\nUsar ' + nombres[ev.token] + '?', function(si) { if (si) ejecutarActivacion(cartaId, d, ev.token); });
        return;
    }
    if (!ev.ok) { showNotice(ev.motivo); return; }
    ejecutarActivacion(cartaId, d, null);
}
window.activarCarta = activarCarta;

function ejecutarActivacion(cartaId, d, token) {
    var j = J(myId), t = partida.turno, carta = MENORES[cartaId];
    var mag = calcularMagnitud(myId, d, token);
    d.usado = true;
    t.acciones++; t.jugadas++; j.ronda.activadas++;
    t.activadasIds = (t.activadasIds || []).concat([cartaId]);
    cerrarZoom();
    SIN_TOPE = !!t.sinTope;
    ejecutarCarta(myId, carta, mag, function(ok) {
        SIN_TOPE = false;
        if (ok === false) {   // cancelada: se deshace
            d.usado = false; t.acciones--; t.jugadas--; j.ronda.activadas--;
            t.activadasIds.pop();
            commit();
            return;
        }
        if (token) consumirToken(myId, token);
        if (t.armado === 'kaunaz') { t.armado = null; t.sinTope = false; }
        dadoSel = null;
        logReg(nom(myId) + ' activa ' + carta.nombre + ' con ' + d.t + '=' + valorDado(d) + ' (magnitud ' + mag + '): ' + carta.texto);
        commit();
    });
}

// ===== FASE DE DESCARTE =====
function irADescarte() {
    if (!validarMiTurnoTirado()) return;
    var est = estadoTurno(myId);
    if (!est.irADescarte) return;
    partida.turno.faseDesc = true;
    dadoSel = null;
    logReg(nom(myId) + ' pasa a la fase de descarte.');
    commit();
}
window.irADescarte = irADescarte;

// Descarte con un dado: el dado seleccionado fija que carta de Activacion se puede descartar
function descartarConDado(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var t = partida.turno, j = J(myId), d = miDado(dadoSel);
    var est = estadoTurno(myId);
    if (est.fase !== 'descarte') { showNotice('Primero toma o activa cartas; despues pasas a descartar.'); return; }
    if (!d || d.usado || d.v === null) { showNotice('Selecciona primero un dado sobrante.'); return; }
    if (!est.puedeActDado) { showNotice(est.jugadas > 0 ? 'Ya descartaste el maximo de cartas de este turno.' : 'No hay mas cartas que descartar.'); return; }
    var lista = est.map[d.id] || [];
    if (lista.indexOf(cartaId) === -1) { showNotice('Ese dado (' + d.t.toUpperCase() + ' = ' + valorDado(d) + ') no permite descartar esa carta.'); return; }
    var voluntario = est.jugadas > 0;
    descartarCarta(myId, cartaId, 'forzado');
    d.usado = true; t.descartes++; t.descAct++; t.acciones++;
    if (voluntario) j.ronda.descVol = true;   // con jugadas hechas el descarte es voluntario
    dadoSel = null;
    logReg(nom(myId) + ' descarta ' + MENORES[cartaId].nombre + ' (dado ' + d.t.toUpperCase() + '=' + valorDado(d) + (voluntario ? ', voluntario' : '') + ').');
    cerrarZoom();
    commit();
}
window.descartarConDado = descartarConDado;

// Descarte voluntario de 1 carta de Sincronia (solo con jugadas hechas)
function descartarSinc(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var t = partida.turno, j = J(myId), est = estadoTurno(myId);
    if (!est.puedeSinc) {
        showNotice(est.hayCombos && est.descAct === 0
            ? 'Primero debes descartar una carta de Activacion (con un dado); despues podras descartar una de Sincronia.'
            : 'No puedes descartar mas cartas de Sincronia este turno.', 'Descarte');
        return;
    }
    if (j.sinc.indexOf(cartaId) === -1) return;
    descartarCarta(myId, cartaId, 'voluntario');
    t.descartes++; t.descSinc++; t.acciones++;
    j.ronda.descVol = true;
    logReg(nom(myId) + ' descarta ' + MENORES[cartaId].nombre + ' de su Sincronia (voluntario).');
    cerrarZoom();
    commit();
}
window.descartarSinc = descartarSinc;

// Descarte a eleccion: solo si no hubo jugadas ni se cumple ninguna condicion de descarte
function descartarLibre(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var j = J(myId), est = estadoTurno(myId);
    if (!est.libre) {
        showNotice('Solo puedes descartar a tu eleccion si no hiciste jugadas y ninguna carta de Activacion cumple una condicion de descarte.', 'Descarte');
        return;
    }
    if (!descartarCarta(myId, cartaId, 'voluntario')) return;
    j.ronda.descVol = true;
    partida.turno.descLibre = true; partida.turno.acciones++;
    logReg(nom(myId) + ' descarta ' + MENORES[cartaId].nombre + ' a su eleccion (regla de oro).');
    cerrarZoom();
    commit();
}
window.descartarLibre = descartarLibre;
window.descartarVoluntario = descartarLibre;   // compatibilidad

// ===== MOVER CARTAS ENTRE MANOS =====
// Las cartas solo se ordenan en tu turno, ANTES de confirmar la tirada. Despues quedan fijas hasta tu siguiente turno
// (salvo el movimiento gratuito de El Loco).
function puedoMover(cartaId) {
    var j = J(myId);
    if (!j || !partida.iniciada || partida.fin) return { ok: false };
    if (!esMiTurno()) return { ok: false, motivo: 'Solo puedes ordenar tus cartas en tu turno, antes de tirar los dados.' };
    var t = partida.turno;
    if (!t.tirado) return { ok: true, tipo: 'libre' };
    if (t.movLibre) return { ok: true, tipo: 'loco' };
    return { ok: false, motivo: 'Despues de tirar los dados no puedes ordenar tus cartas hasta tu siguiente turno.' };
}
function moverCarta(cartaId) {
    var j = J(myId);
    var pm = puedoMover(cartaId);
    if (!pm.ok) { if (pm.motivo) showNotice(pm.motivo); return; }
    var enAct = j.act.indexOf(cartaId) !== -1;
    var hecho = function(extra) {
        if (pm.tipo === 'loco') partida.turno.movLibre = false;
        logReg(nom(myId) + ' mueve ' + MENORES[cartaId].nombre + ' a ' + (enAct ? 'Sincronia' : 'Activacion') + (extra || '') + '.');
        cerrarZoom();
        commit();
    };
    if (enAct) {
        quitarCartaDeMano(j, cartaId); j.sinc.push(cartaId);
        hecho();
        return;
    }
    if (j.act.length < limiteActivacionJ(j)) {
        quitarCartaDeMano(j, cartaId); j.act.push(cartaId);
        hecho();
        return;
    }
    // Activacion llena: se intercambia por una carta de Activacion que elijas
    elegirCartas('Activacion llena: elige la carta que pasa a Sincronia en su lugar', j.act, 1, false, function(sel) {
        if (!sel || !sel.length) return;
        var i = j.act.indexOf(sel[0]);
        if (i === -1 || j.sinc.indexOf(cartaId) === -1) return;
        j.act[i] = cartaId;
        j.sinc.splice(j.sinc.indexOf(cartaId), 1);
        j.sinc.push(sel[0]);
        hecho(' (intercambia con ' + MENORES[sel[0]].nombre + ')');
    }, true);
}
window.moverCarta = moverCarta;
window.puedoMover = puedoMover;

// ===== RUNAS: banco, recuperar y descartar =====
function elegirRunaDelBanco(titulo, cancelable, cb) {
    var banco = partida.runasBanco.map(function(n) { return { valor: n, texto: RUNAS[n].simbolo + ' ' + RUNAS[n].nombre + ' (' + RUNAS[n].grupo + ')' }; });
    if (!banco.length) { showNotice('No quedan runas en el banco.'); cb(null); return; }
    elegirOpcion(titulo, banco, cb, !!cancelable);
}
function tomarRunaDelBanco(pid, n, motivo) {
    var j = J(pid), i = partida.runasBanco.indexOf(n);
    if (i === -1) return false;
    partida.runasBanco.splice(i, 1);
    if (j.runa) partida.runasBanco.push(j.runa);
    j.runa = n;
    logReg(nom(pid) + (motivo === 'natural' ? ' recupera' : (motivo === 'recupera' ? ' recupera (Nueve de Copas)' : ' toma')) + ' la Runa ' + RUNAS[n].nombre + '.');
    return true;
}
function descartarRuna(pid) {
    var j = J(pid);
    if (!j || !j.runa) return false;
    partida.runasBanco.push(j.runa);
    logReg(nom(pid) + ' descarta su Runa ' + RUNAS[j.runa].nombre + '.');
    j.runa = null;
    return true;
}
window.elegirRunaDelBanco = elegirRunaDelBanco;
window.tomarRunaDelBanco = tomarRunaDelBanco;
window.descartarRuna = descartarRuna;

// ===== MANIPULACION (1 por ronda en total) =====
// Por la via normal tiene un coste alto:
//   - Reemplazar un Mayor: descartar 1 carta de cada palo (Wyrd cuenta como 1 carta de cualquier palo).
//   - Cambiar su orientacion: descartar tu Runa (Othala y Fehu lo evitan, ver Habilidades).
//   - Cambiar tu Runa: descartar 2 cartas del mismo palo de tu Sincronia.
function estadoManipulacion() {
    var no = function(m) { return { ok: false, motivo: m }; };
    var r = { reemplazo: no(''), orient: no(''), runa: no('') };
    if (!tengoProgreso() || !partida.iniciada || partida.fin) return r;
    var j = J(myId), t = partida.turno;
    var bloqueo = !esMiTurno() ? 'Solo en tu turno' : (t.sinc ? 'Ya usaste una manipulacion en este turno' : '');
    var cuentaSinc = { oros: 0, bastos: 0, copas: 0, espadas: 0 };
    j.sinc.forEach(function(id) { cuentaSinc[MENORES[id].palo]++; });
    var mano = cartasMano(j);
    var faltan = LISTA_PALOS.filter(function(p) { return !mano.some(function(id) { return MENORES[id].palo === p; }); }).length;
    var comodin = j.runa === RUNA_WYRD ? 1 : 0;
    r.reemplazo = bloqueo ? no(bloqueo) : (!partida.mayores.length || !partida.mayoresMazo.length ? no('No hay Mayores que reemplazar') :
        (faltan > comodin ? no('Necesitas 1 carta de cada palo' + (comodin ? ' (Wyrd cubre 1)' : '')) : { ok: true }));
    r.orient = bloqueo ? no(bloqueo) : (!j.runa ? no('No tienes Runa que descartar') : (!partida.mayores.length ? no('No hay Mayores') : { ok: true }));
    r.runa = bloqueo ? no(bloqueo) : (!j.runa ? no('No tienes Runa') :
        (!LISTA_PALOS.some(function(p) { return cuentaSinc[p] >= 2; }) ? no('Necesitas 2 cartas del mismo palo en Sincronia') :
        (!partida.runasBanco.length ? no('No quedan runas en el banco') : { ok: true })));
    r.cuentaSinc = cuentaSinc;
    return r;
}
function ejecutarManipulacion(tipo) {
    var est = estadoManipulacion();
    if (!est[tipo] || !est[tipo].ok) { showNotice(est[tipo] ? est[tipo].motivo : 'No disponible.', 'Manipulacion'); return; }
    cerrarZoom();
    if (tipo === 'reemplazo') reemplazarMayor();
    else if (tipo === 'orient') orientacionPorRuna();
    else cambiarRunaSinc(est.cuentaSinc);
}
window.estadoManipulacion = estadoManipulacion;
window.ejecutarManipulacion = ejecutarManipulacion;

function elegirMayorIdx(titulo, cb) {
    elegirOpcion(titulo, partida.mayores.map(function(m, i) {
        return { valor: i, texto: MAYORES[m.n].nombre + ' (' + (m.inv ? 'Invertido' : 'Normal') + ')', disabled: !!(m.prot && !m.inv) };
    }), function(i) { if (i !== null) cb(i); }, true);
}

function reemplazarMayor() {
    var j = J(myId), mano = cartasMano(j);
    var palos = LISTA_PALOS.filter(function(p) { return mano.some(function(id) { return MENORES[id].palo === p; }); });
    var continuar = function(aPagar) {
        elegirMayorIdx('Mayor a reemplazar', function(i) {
            var elegidas = [];
            var paso = function(k) {
                if (k >= aPagar.length) {
                    pedirD6Orientacion('Tira el d6 de orientacion del nuevo Arcano Mayor. Que salio?', function(dd) {
                        if (dd === null) return;   // cancelado: no se paga nada
                        elegidas.forEach(function(id) { descartarCarta(myId, id, 'voluntario'); });
                        var viejo = partida.mayores[i].n, nuevo = partida.mayoresMazo.shift();
                        partida.mayores[i] = { n: nuevo, inv: dd <= 3, ronda: partida.ronda, orient: dd };
                        partida.turno.sinc = true;
                        logReg(nom(myId) + ' descarta ' + elegidas.length + ' cartas y reemplaza ' + MAYORES[viejo].nombre + ' por ' + MAYORES[nuevo].nombre +
                            ' (d6 = ' + dd + ': ' + (dd <= 3 ? 'Invertido' : 'Normal') + ').');
                        commit();
                    });
                    return;
                }
                var p = aPagar[k];
                var opciones = mano.filter(function(id) { return MENORES[id].palo === p; });
                elegirCartas('Descarta 1 carta de ' + PALOS[p].nombre, opciones, 1, false, function(sel) {
                    if (!sel || !sel.length) return;   // cancelado: no se paga nada
                    elegidas.push(sel[0]);
                    paso(k + 1);
                }, true);
            };
            paso(0);
        });
    };
    if (j.runa === RUNA_WYRD && palos.length === 4) {
        elegirOpcion('Wyrd cuenta como 1 carta de que palo?', palos.map(function(p) { return { valor: p, texto: PALOS[p].nombre }; }), function(cub) {
            if (!cub) return;
            continuar(palos.filter(function(p) { return p !== cub; }));
        }, true);
    } else {
        continuar(palos);
    }
}

function orientacionPorRuna() {
    var j = J(myId);
    elegirMayorIdx('Mayor a voltear', function(i) {
        preguntarSiNo('Para voltear ' + MAYORES[partida.mayores[i].n].nombre + ' descartaras tu Runa ' + RUNAS[j.runa].nombre + ' y te quedaras sin sus beneficios hasta recuperar otra. Continuar?', function(si) {
            if (!si) return;
            var m = partida.mayores[i];
            descartarRuna(myId);
            m.inv = !m.inv;
            partida.turno.sinc = true;
            logReg(nom(myId) + ' voltea ' + MAYORES[m.n].nombre + ' (ahora ' + (m.inv ? 'Invertido' : 'Normal') + ').');
            commit();
        });
    });
}

function cambiarRunaSinc(cuenta) {
    var j = J(myId);
    var elegibles = j.sinc.filter(function(id) { return cuenta[MENORES[id].palo] >= 2; });
    elegirCartas('Descarta 2 cartas del mismo palo (de tu Sincronia)', elegibles, 2, false, function(sel) {
        if (!sel || sel.length < 2) return;
        if (MENORES[sel[0]].palo !== MENORES[sel[1]].palo) { showNotice('Las 2 cartas deben ser del mismo palo.'); return; }
        elegirRunaDelBanco('Elige tu nueva runa', true, function(n) {
            if (!n) return;
            sel.forEach(function(id) { descartarCarta(myId, id, 'voluntario'); });
            var vieja = j.runa;
            tomarRunaDelBanco(myId, n, 'cambio');   // la anterior vuelve al banco
            logReg(nom(myId) + ' cambia su runa ' + RUNAS[vieja].nombre + ' por ' + RUNAS[n].nombre + ' (descartando 2 cartas).');
            partida.turno.sinc = true;
            commit();
        });
    }, true);
}

// ===== HABILIDADES (Mayores activos y poderes de runa) =====
function elegirDado(titulo, filtro, cb) {
    var j = J(myId);
    var dd = j.dados.filter(function(d) { return !d.usado && !d.res && d.v !== null && d.v !== undefined && filtro(d); });
    if (!dd.length) { showNotice('No hay un dado valido para esto.'); return; }
    elegirOpcion(titulo, dd.map(function(d) { return { valor: d.id, texto: d.t + ' = ' + valorDado(d) + (d.personal ? ' (d20 personal)' : '') + (d.temp ? ' (temporal)' : '') }; }),
        function(id) { if (id !== null) cb(miDado(id)); }, true);
}
function flipMayor(titulo, cb) {
    elegirOpcion(titulo, partida.mayores.map(function(m, i) {
        return { valor: i, texto: MAYORES[m.n].nombre + ' (' + (m.inv ? 'Invertido' : 'Normal') + ')', disabled: !!(m.prot && !m.inv) };
    }), function(i) { if (i !== null) cb(partida.mayores[i]); }, true);
}
function elegirMiCarta(titulo, ids, cb) {
    elegirCartas(titulo, ids, 1, false, function(sel) { if (sel && sel.length) cb(sel[0]); }, true);
}

// Rival objetivo (elegido en la vista de la runa)
function conObjetivo(cb) { var rv = objetivoDe(myId); if (!rv) { showNotice('No hay rivales.'); return; } cb(rv); }

// ----- Intercambios con eleccion explicita (mi elemento, jugador y su elemento) -----
// Los dados del pool de este turno se recrean segun j.pool (solo antes de tirar, cuando aun no tienen resultado)
function retiparDadosPool(j) {
    var dd = j.dados.filter(function(d) { return !d.temp && !d.personal && !d.res; });
    dd.forEach(function(d, i) { if (j.pool[i] && d.v === null) d.t = j.pool[i]; });
}
// Cartas de un rival que se pueden elegir (la Sincronia protegida por Los Enamorados no)
function cartasElegiblesRival(rv, soloAct, soloSinc) {
    var rj = J(rv), l = [];
    if (!soloSinc) l = l.concat(rj.act);
    if (!soloAct && !tienePasiva(rv, 6, false)) l = l.concat(rj.sinc);
    return l;
}
function elegirCartaDeRival(rv, titulo, soloAct, soloSinc, cb) {
    var lista = cartasElegiblesRival(rv, soloAct, soloSinc);
    if (!lista.length) { showNotice(nom(rv) + ' no tiene cartas que puedas elegir.'); cb(null); return; }
    elegirCartas(titulo + ' (' + nom(rv) + ')', lista, 1, false, function(sel) { if (sel && sel.length) cb(sel[0]); else cb(null); }, true);
}
function intercambioDados(j) {
    var mios = j.pool.map(function(t, i) { return { valor: i, texto: 'Mi ' + t.toUpperCase() + ' (dado ' + (i + 1) + ')' }; });
    elegirOpcion('Gebo: que dado tuyo entregas?', mios, function(a) {
        if (a === null) return;
        conObjetivo(function(rv) {
            if (!rv) return;
            var rj = J(rv);
            if (rj.runa === RUNA_FEHU) { showNotice(nom(rv) + ' tiene Fehu: sus dados no pueden ser robados.'); return; }
            var suyos = rj.pool.map(function(t, i) { return { valor: i, texto: t.toUpperCase() + ' de ' + nom(rv) + ' (dado ' + (i + 1) + ')' }; });
            elegirOpcion('Gebo: que dado de ' + nom(rv) + ' recibes?', suyos, function(b) {
                if (b === null) return;
                var tmp = j.pool[a]; j.pool[a] = rj.pool[b]; rj.pool[b] = tmp;
                retiparDadosPool(j);
                j.ronda.robaDado = true; partida.turno.runaPoder = true;
                logReg(nom(myId) + ' intercambia su ' + rj.pool[b].toUpperCase() + ' por el ' + j.pool[a].toUpperCase() + ' de ' + nom(rv) + ' (Gebo).');
                commit();
            }, true);
        });
    }, true);
}
window.cartasElegiblesRival = cartasElegiblesRival;
window.elegirCartaDeRival = elegirCartaDeRival;

// ===== COMPRAR UN D6: 10 PV + descartar 1 carta del palo asignado al Mayor de esta ronda =====
function comprarD6() {
    if (!tengoProgreso() || !partida.iniciada || partida.fin) return;
    if (!esMiTurno()) { showNotice('Solo puedes comprar dados en tu turno.', 'Comprar D6'); return; }
    var j = J(myId);
    if (j.pv < 10) { showNotice('Necesitas 10 PV para comprar un D6 (tienes ' + j.pv + ').', 'Comprar D6'); return; }
    if (j.pool.length >= MAX_DADOS) { showNotice('Tu pool ya tiene el maximo de ' + MAX_DADOS + ' dados.', 'Comprar D6'); return; }
    var deRonda = partida.mayores.filter(function(m) { return m.ronda === partida.ronda; });
    var m = deRonda[deRonda.length - 1];
    if (!m) { showNotice('No hay un Arcano Mayor revelado esta ronda.', 'Comprar D6'); return; }
    var palos = MAYORES[m.n].palos[0] === 'todos' ? LISTA_PALOS : MAYORES[m.n].palos;
    var cartas = cartasMano(j).filter(function(id) { return palos.indexOf(MENORES[id].palo) !== -1; });
    var nombres = palos.map(function(p) { return PALOS[p].nombre; }).join(' / ');
    if (!cartas.length) { showNotice('Necesitas una carta de ' + nombres + ' (palo de ' + MAYORES[m.n].nombre + ', el Mayor de esta ronda) para descartarla.', 'Comprar D6'); return; }
    elegirCartas('Comprar D6: 10 PV y descartar 1 carta de ' + nombres, cartas, 1, false, function(sel) {
        if (!sel || !sel.length) return;
        if (!descartarCarta(myId, sel[0], 'voluntario')) return;
        cambiarPv(myId, -10);
        j.pool.push('d6');
        if (!partida.turno.tirado) nuevoDado(j, 'd6', {});   // si aun no tiraste, el dado nuevo cuenta ya este turno
        logReg(nom(myId) + ' compra un D6 (10 PV y descarta ' + MENORES[sel[0]].nombre + ')' + (partida.turno.tirado ? '; lo usara desde el proximo turno.' : '; tiralo e indica su resultado.'));
        commit();
    }, true);
}
window.comprarD6 = comprarD6;

function listarHabilidades() {
    var j = J(myId), t = partida.turno, lista = [];
    if (!j || !esMiTurno() || !t) return lista;
    var enRonda = !partida.turno.runaPoder;
    var add = function(texto, disponible, run, motivo) { lista.push({ texto: texto, disponible: !!disponible, run: run, motivo: motivo || '' }); };
    var tirado = t.tirado;

    // --- Mayores ---
    if (tienePasiva(myId, 8, false)) add('La Justicia: ajustar 1 dado en \u00b11 (gratis, 1/turno)', tirado && !t.ajuste, function() {
        elegirDado('Dado a ajustar', function(d) { return !d.personal; }, function(d) {
            elegirOpcion('Ajuste', [{ valor: 1, texto: '+1' }, { valor: -1, texto: '-1' }], function(delta) {
                if (!delta) return;
                var nv = valorDado(d) + delta;
                if (nv < 1 || nv > carasDe(d.t)) { showNotice('Fuera de rango.'); return; }
                d.mod = (d.mod || 0) + delta; t.ajuste = true;
                logReg(nom(myId) + ' ajusta un ' + d.t + ' en ' + (delta > 0 ? '+1' : '-1') + ' (La Justicia).');
                commit();
            }, true);
        });
    });
    if (tienePasiva(myId, 9, false)) add('El Ermitano: elige cartas del Centro y roba 1 carta del mazo por cada una (1/turno, solo antes de tirar)', !tirado && !t.m9 && j.act.length <= 3 && partida.centro.length > 0, function() {
        elegirCartas('Cartas del Centro que escoges (cada una te da 1 carta del mazo)', partida.centro, partida.centro.length, true, function(sel) {
            if (!sel || !sel.length) return;
            sel.forEach(function(id) { var i = partida.centro.indexOf(id); if (i !== -1) { partida.centro.splice(i, 1); partida.descarte.push(id); } });
            var rob = robarAMano(myId, sel.length);
            reponerCentro(); t.m9 = true;
            logReg(nom(myId) + ' escoge ' + sel.length + ' carta(s) del Centro y roba ' + rob.length + ' del mazo (El Ermitano).');
            commit();
        }, true);
    }, tirado ? 'solo antes de tirar los dados' : '');
    if (tienePasiva(myId, 21, false)) add('El Mundo: relanzar tu D20 y escoger el resultado (1/turno)', tirado && !!d20De(j) && !t.mundo, function() {
        var dd = d20De(j);
        var ops = []; for (var q = 1; q <= 20; q++) ops.push({ valor: q, texto: String(q) });
        elegirOpcion('Relanzas tu D20: que salio?', ops, function(v) {
            if (v === null) return;
            var actual = valorDado(dd);
            elegirOpcion('Que resultado conservas?', [{ valor: 'a', texto: 'El anterior (' + actual + ')' }, { valor: 'n', texto: 'El nuevo (' + v + ')' }], function(c) {
                if (!c) return;
                if (c === 'n') { dd.v = v; dd.mod = j.d20Bono || 0; }
                t.mundo = true; registrarD20(j, dd);
                logReg(nom(myId) + ' relanza su D20 (' + v + ') y conserva ' + valorDado(dd) + ' (El Mundo).'); commit();
            }, false, 2);
        }, true, 5);
    });
    if (tienePasiva(myId, 12, false)) add('El Colgado: descartar 1 de Sincronia y robar 2 cartas (1/turno)', !t.m12 && j.sinc.length > 0, function() {
        elegirMiCarta('Carta de Sincronia a descartar', j.sinc, function(id) {
            if (!descartarCarta(myId, id, 'voluntario')) return; robarAMano(myId, 2); t.m12 = true;
            logReg(nom(myId) + ' descarta ' + MENORES[id].nombre + ' y roba 2 cartas (El Colgado).');
            commit();
        });
    });
    if (tienePasiva(myId, 17, false)) add('La Estrella: mirar la carta superior del mazo (1/turno)', !t.m17, function() {
        var top = partida.mazo[0] || (partida.descarte.length ? (partida.mazo = mezclar(partida.descarte), partida.descarte = [], partida.mazo[0]) : null);
        if (!top) { showNotice('No quedan cartas.'); return; }
        elegirOpcion('Carta superior: ' + MENORES[top].nombre, [{ valor: 'robar', texto: 'Robarla' }, { valor: 'descartar', texto: 'Descartarla' }], function(a) {
            if (!a) return;
            partida.mazo.shift();
            if (a === 'robar') colocarCarta(j, top, null); else partida.descarte.push(top);
            t.m17 = true;
            logReg(nom(myId) + ' ' + (a === 'robar' ? 'roba' : 'descarta') + ' la carta superior del mazo (La Estrella).');
            commit();
        }, true);
    });
    if (tienePasiva(myId, 18, false)) add('La Luna: cambiar la orientacion de 1 Mayor (1/turno)', !partida.turno.m18 && partida.mayores.length > 0, function() {
        flipMayor('Mayor a voltear', function(m) {
            m.inv = !m.inv; partida.turno.m18 = true;
            logReg(nom(myId) + ' voltea ' + MAYORES[m.n].nombre + ' (La Luna).');
            commit();
        });
    });
    // --- Runas ---
    var rn = RUNAS[j.runa];
    var runaTxt = function(s) { return rn.simbolo + ' ' + rn.nombre + ': ' + s; };
    var cartasTodas = cartasMano(j);
    var normales = function(d) { return !d.personal; };
    switch (j.runa) {
        case RUNA_URUZ: add(runaTxt('cambiar el tamano de 1 dado (1/turno)'), enRonda && tirado, function() {
            elegirDado('Dado a agrandar', function(d) { return !d.personal && carasDe(d.t) < 12; }, function(d) {
                var ant = d.t; d.t = 'd' + siguienteTamano(carasDe(d.t)); partida.turno.runaPoder = true;
                logReg(nom(myId) + ' cambia un ' + ant + ' a ' + d.t + ' (Uruz).'); commit();
            });
        }); break;
        case RUNA_KAUNAZ: add(runaTxt('duplicar la Magnitud de tu proxima activacion (1/turno)'), enRonda && tirado && t.armado !== 'kaunaz', function() {
            t.armado = 'kaunaz'; partida.turno.runaPoder = true;
            logReg(nom(myId) + ' prepara Kaunaz: su proxima activacion duplica la Magnitud.'); commit();
        }); break;
        case RUNA_WUNJO: add(runaTxt('+2 al resultado de 1 dado (1/turno)'), enRonda && tirado, function() {
            elegirDado('Dado a potenciar', normales, function(d) {
                d.mod = (d.mod || 0) + 2; partida.turno.runaPoder = true;
                logReg(nom(myId) + ' suma +2 a un ' + d.t + ' (Wunjo).'); commit();
            });
        }); break;
        case RUNA_HAGALAZ: add(runaTxt('igualar un dado al valor de otro (1/turno)'), enRonda && tirado, function() {
            elegirDado('Dado que cambia', normales, function(dest) {
                elegirDado('Dado cuyo valor se copia', function(d) { return d.id !== dest.id; }, function(src) {
                    dest.v = Math.min(valorDado(src), carasDe(dest.t)); dest.mod = 0; partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' iguala un ' + dest.t + ' a ' + dest.v + ' (Hagalaz).'); commit();
                });
            });
        }); break;
        case RUNA_LAGUZ: add(runaTxt('relanzar un dado que saco 1 (1/turno)'), enRonda && tirado, function() {
            elegirDado('Dado con resultado 1', function(d) { return d.v === 1; }, function(d) {
                d.v = null; d.mod = 0; partida.turno.runaPoder = true;
                logReg(nom(myId) + ' relanza un ' + d.t + ' (Laguz): indica su nuevo resultado.'); commit();
            });
        }); break;
        case RUNA_GEBO: add(runaTxt('intercambiar un dado de tu pool con un rival (solo antes de tirar, 1/turno)'), enRonda && !tirado && rivalesDe(myId).length > 0, function() { intercambioDados(j); }, tirado ? 'solo antes de tirar los dados' : ''); break;
        case RUNA_EIHWAZ: add(runaTxt('descartar 1 carta al Centro y robar 1 del mazo (1/turno)'), enRonda && cartasTodas.length > 0, function() {
            elegirMiCarta('Carta a enviar al Centro', cartasTodas, function(id) {
                if (!quitarCartaDeMano(j, id)) return; partida.centro.push(id); robarAMano(myId, 1); partida.turno.runaPoder = true;
                logReg(nom(myId) + ' envia ' + MENORES[id].nombre + ' al Centro y roba 1 carta (Eihwaz).'); commit();
            });
        }); break;
        case RUNA_ALGIZ: add(runaTxt('dar 1 carta a un rival (solo antes de tirar, 1/turno)'), enRonda && !tirado && cartasTodas.length > 0 && rivalesDe(myId).length > 0, function() {
            elegirMiCarta('Algiz: que carta tuya das?', cartasTodas, function(id) {
                conObjetivo(function(rv) {
                    if (!rv) return;
                    if (!quitarCartaDeMano(j, id)) return; colocarCarta(J(rv), id, null); partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' da ' + MENORES[id].nombre + ' a ' + nom(rv) + ' (Algiz).'); commit();
                });
            });
        }, tirado ? 'solo antes de tirar los dados' : ''); break;
        case RUNA_SOWULO: add(runaTxt('robar 1 carta de la Sincronia de un rival (solo antes de tirar, 1/turno)'), enRonda && !tirado && rivalesDe(myId).length > 0, function() {
            conObjetivo(function(rv) {
                if (!rv) return;
                elegirCartaDeRival(rv, 'Sowulo: que carta de Sincronia robas?', false, true, function(c) {
                    if (robarCartaDeRival(myId, rv, c, 'sinc')) partida.turno.runaPoder = true;
                    commit();
                });
            });
        }, tirado ? 'solo antes de tirar los dados' : ''); break;
        case RUNA_TEIWAZ: add(runaTxt('intercambiar 1 carta de Activacion por 1 de Sincronia (solo antes de tirar, 1/turno)'), enRonda && !tirado && j.act.length > 0 && j.sinc.length > 0, function() {
            elegirMiCarta('Teiwaz: carta de Activacion que entregas a Sincronia', j.act, function(a) {
                elegirMiCarta('Teiwaz: carta de Sincronia que pasa a Activacion', j.sinc, function(s) {
                    if (j.act.indexOf(a) === -1 || j.sinc.indexOf(s) === -1) return;
                    var i = j.act.indexOf(a);
                    j.act[i] = s; j.sinc.splice(j.sinc.indexOf(s), 1); j.sinc.push(a); partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' intercambia ' + MENORES[a].nombre + ' y ' + MENORES[s].nombre + ' (Teiwaz).'); commit();
                });
            });
        }, tirado ? 'solo antes de tirar los dados' : ''); break;
        case RUNA_OTHALA: add(runaTxt('cambiar la orientacion de 1 Mayor sin descartar tu Runa (1/turno)'), enRonda && partida.mayores.length > 0, function() {
            flipMayor('Mayor a voltear', function(m) {
                m.inv = !m.inv; partida.turno.runaPoder = true;
                logReg(nom(myId) + ' voltea ' + MAYORES[m.n].nombre + ' (Othala).'); commit();
            });
        }); break;
    }
    return lista;
}

function abrirHabilidades() {
    if (!tengoProgreso() || !partida.iniciada) return;
    var j = J(myId), rn = RUNAS[j.runa];
    var runaTxt = rn ? ('Tu runa: ' + rn.simbolo + ' ' + rn.nombre + '\n' + rn.pasivo) : 'No tienes Runa. Saca un 20 natural en tu d20 personal (o usa la Nueve de Copas) para recuperar una.';
    if (!esMiTurno()) { showNotice('Tus habilidades activas solo se usan en tu turno.\n\n' + runaTxt, 'Habilidades'); return; }
    var lista = listarHabilidades();
    if (!lista.length) { showNotice('No tienes habilidades activas disponibles ahora (las de Mayor solo las recibe quien cumple su condicion).\n\n' + runaTxt, 'Habilidades'); return; }
    elegirOpcion('Habilidades disponibles', lista.map(function(h, i) {
        return { valor: i, texto: h.texto + (h.disponible ? '' : ' [' + (h.motivo || 'no disponible ahora') + ']'), disabled: !h.disponible };
    }), function(i) { if (i !== null) lista[i].run(); }, true);
}
window.abrirHabilidades = abrirHabilidades;
