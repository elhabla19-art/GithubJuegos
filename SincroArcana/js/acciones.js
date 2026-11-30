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
    var d = miDado(dadoSel);
    if (!d) { showNotice('Selecciona primero un dado de tu mesa.'); return; }
    var ev = evaluarUso(myId, d, cartaId, 'toma');
    if (!ev.ok) { showNotice(ev.motivo); return; }
    var j = J(myId), t = partida.turno;
    elegirOpcion('Donde quieres poner ' + MENORES[cartaId].nombre + '?', [
        { valor: 'act', texto: 'Activacion (' + j.act.length + '/' + MAX_ACTIVACION + ')', disabled: j.act.length >= MAX_ACTIVACION },
        { valor: 'sinc', texto: 'Sincronia' }
    ], function(zona) {
        if (!zona) return;
        var i = partida.centro.indexOf(cartaId);
        if (i === -1) return;
        partida.centro.splice(i, 1);
        colocarCarta(j, cartaId, zona);
        d.usado = true; t.acciones++;
        reponerCentro();
        dadoSel = null;
        logReg(nom(myId) + ' toma ' + MENORES[cartaId].nombre + ' del Centro con ' + d.t + '=' + valorDado(d) + '.');
        cerrarZoom();
        commit();
    }, true);
}
window.tomarCarta = tomarCarta;

// ===== ACTIVAR UNA CARTA DE LA MANO DE ACTIVACION =====
function activarCarta(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var d = miDado(dadoSel), j = J(myId), t = partida.turno;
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
    t.acciones++; j.ronda.activadas++;
    t.activadasIds = (t.activadasIds || []).concat([cartaId]);
    cerrarZoom();
    ejecutarCarta(myId, carta, mag, function(ok) {
        if (ok === false) {   // cancelada: se deshace
            d.usado = false; t.acciones--; j.ronda.activadas--;
            t.activadasIds.pop();
            commit();
            return;
        }
        if (token) consumirToken(myId, token);
        if (t.armado === 'kaunaz') t.armado = null;
        dadoSel = null;
        logReg(nom(myId) + ' activa ' + carta.nombre + ' con ' + d.t + '=' + valorDado(d) + ' (magnitud ' + mag + '): ' + carta.texto);
        commit();
    });
}

// ===== DESCARTAR VOLUNTARIAMENTE =====
function descartarVoluntario(cartaId) {
    if (!validarMiTurnoTirado()) return;
    var j = J(myId);
    if (!calcularAyudas().modoDescarte) {
        showNotice('Solo puedes descartar cuando estas obligado: sin jugadas posibles y sin cartas que tus dados sobrantes obliguen a descartar.', 'Descarte');
        return;
    }
    if (!descartarCarta(myId, cartaId, 'voluntario')) return;
    j.ronda.descVol = true;
    partida.turno.acciones++;
    logReg(nom(myId) + ' descarta ' + MENORES[cartaId].nombre + ' voluntariamente.');
    cerrarZoom();
    commit();
}
window.descartarVoluntario = descartarVoluntario;

// ===== MOVER CARTAS ENTRE MANOS =====
function puedoMover(cartaId) {
    var j = J(myId);
    if (!j || !partida.iniciada || partida.fin) return { ok: false };
    var enAct = j.act.indexOf(cartaId) !== -1;
    if (!esMiTurno()) {
        return j.ronda.movReac ? { ok: false, motivo: 'Ya moviste una carta como reaccion esta ronda.' } : { ok: true, tipo: 'reaccion' };
    }
    var t = partida.turno;
    if (!t.tirado) return { ok: true, tipo: 'libre' };
    if (!enAct) return { ok: true, tipo: 'libre' };   // Sincronia -> Activacion siempre
    if (t.movLibre) return { ok: true, tipo: 'loco' };
    return { ok: false, motivo: 'Despues de tirar solo puedes pasar cartas de Sincronia a Activacion.' };
}
function moverCarta(cartaId) {
    var j = J(myId);
    var pm = puedoMover(cartaId);
    if (!pm.ok) { if (pm.motivo) showNotice(pm.motivo); return; }
    var enAct = j.act.indexOf(cartaId) !== -1;
    if (!enAct && j.act.length >= MAX_ACTIVACION) { showNotice('Tu Activacion esta llena (maximo ' + MAX_ACTIVACION + ').'); return; }
    quitarCartaDeMano(j, cartaId);
    if (enAct) j.sinc.push(cartaId); else j.act.push(cartaId);
    if (pm.tipo === 'reaccion') j.ronda.movReac = true;
    if (pm.tipo === 'loco') partida.turno.movLibre = false;
    logReg(nom(myId) + ' mueve ' + MENORES[cartaId].nombre + ' a ' + (enAct ? 'Sincronia' : 'Activacion') + '.');
    cerrarZoom();
    commit();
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
function abrirControlSincronia() {
    if (!tengoProgreso() || !partida.iniciada || partida.fin) return;
    if (!esMiTurno()) { showNotice('Solo puedes manipular Mayores o tu Runa en tu turno.'); return; }
    var j = J(myId);
    if (partida.turno.sinc) { showNotice('Ya usaste una manipulacion en este turno.'); return; }
    var cuentaSinc = { oros: 0, bastos: 0, copas: 0, espadas: 0 };
    j.sinc.forEach(function(id) { cuentaSinc[MENORES[id].palo]++; });
    var mano = cartasMano(j);
    var faltan = LISTA_PALOS.filter(function(p) { return !mano.some(function(id) { return MENORES[id].palo === p; }); }).length;
    var comodin = j.runa === RUNA_WYRD ? 1 : 0;
    var ops = [
        { valor: 'reemplazo', texto: 'Reemplazar un Mayor: descarta 1 carta de cada palo' + (comodin ? ' (Wyrd cubre 1 palo)' : ''),
          disabled: faltan > comodin || !partida.mayores.length || !partida.mayoresMazo.length },
        { valor: 'orient', texto: 'Cambiar la orientacion de un Mayor: descartas tu Runa', disabled: !j.runa || !partida.mayores.length },
        { valor: 'runa', texto: 'Cambiar mi Runa: descarta 2 cartas del mismo palo de tu Sincronia',
          disabled: !j.runa || !LISTA_PALOS.some(function(p) { return cuentaSinc[p] >= 2; }) || !partida.runasBanco.length }
    ];
    elegirOpcion('Manipulacion (1 por turno)', ops, function(v) {
        if (v === 'reemplazo') reemplazarMayor();
        else if (v === 'orient') orientacionPorRuna();
        else if (v === 'runa') cambiarRunaSinc(cuentaSinc);
    }, true);
}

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
window.abrirControlSincronia = abrirControlSincronia;

// ===== HABILIDADES (Mayores activos y poderes de runa) =====
function elegirDado(titulo, filtro, cb) {
    var j = J(myId);
    var dd = j.dados.filter(function(d) { return !d.usado && d.v !== null && d.v !== undefined && filtro(d); });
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
    if (tienePasiva(myId, 10, false)) add('La Rueda: relanzar 1 dado (1/turno)', tirado && !t.relanzo, function() {
        elegirDado('Dado a relanzar', function(d) { return !d.personal; }, function(d) {
            d.v = null; d.mod = 0; t.relanzo = true;
            logReg(nom(myId) + ' relanza un ' + d.t + ' (La Rueda): indica su nuevo resultado.');
            commit();
        });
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
    if (tienePasiva(myId, 0, false)) add('El Loco: mover 1 carta entre manos (gratis, 1/turno)', t.movLibre, function() {
        showNotice('Abre una carta de tu mano y usa "Mover a ...": el movimiento gratuito de El Loco esta disponible.', 'El Loco');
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
        case RUNA_JARA: add(runaTxt('enviar 1 carta de tu mano al Centro (1/turno)'), enRonda && cartasTodas.length > 0, function() {
            elegirMiCarta('Carta a enviar al Centro', cartasTodas, function(id) {
                if (!quitarCartaDeMano(j, id)) return; partida.centro.push(id); partida.turno.runaPoder = true;
                logReg(nom(myId) + ' envia ' + MENORES[id].nombre + ' al Centro (Jara).'); commit();
            });
        }); break;
        case RUNA_EIHWAZ: add(runaTxt('descartar 1 carta al Centro y robar 1 del mazo (1/turno)'), enRonda && cartasTodas.length > 0, function() {
            elegirMiCarta('Carta a enviar al Centro', cartasTodas, function(id) {
                if (!quitarCartaDeMano(j, id)) return; partida.centro.push(id); robarAMano(myId, 1); partida.turno.runaPoder = true;
                logReg(nom(myId) + ' envia ' + MENORES[id].nombre + ' al Centro y roba 1 carta (Eihwaz).'); commit();
            });
        }); break;
        case RUNA_ALGIZ: add(runaTxt('dar 1 carta a un rival (1/turno)'), enRonda && cartasTodas.length > 0 && rivalesDe(myId).length > 0, function() {
            elegirMiCarta('Carta a dar', cartasTodas, function(id) {
                elegirRival('Rival que la recibe', function(rv) {
                    if (!rv) return;
                    if (!quitarCartaDeMano(j, id)) return; colocarCarta(J(rv), id, null); partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' da ' + MENORES[id].nombre + ' a ' + nom(rv) + ' (Algiz).'); commit();
                });
            });
        }); break;
        case RUNA_SOWULO: add(runaTxt('robar 1 carta de la Sincronia de un rival (1/turno)'), enRonda && rivalesDe(myId).length > 0, function() {
            elegirRival('Rival al que robas', function(rv) {
                if (!rv) return;
                var c = azar(J(rv).sinc);
                if (!c) { showNotice(nom(rv) + ' no tiene cartas en Sincronia.'); return; }
                if (robarCartaDeRival(myId, rv, c, 'sinc')) partida.turno.runaPoder = true;
                commit();
            });
        }); break;
        case RUNA_TEIWAZ: add(runaTxt('intercambiar 1 carta de Activacion por 1 de Sincronia (1/turno)'), enRonda && j.act.length > 0 && j.sinc.length > 0, function() {
            elegirMiCarta('Carta de Activacion', j.act, function(a) {
                elegirMiCarta('Carta de Sincronia', j.sinc, function(s) {
                    if (j.act.indexOf(a) === -1 || j.sinc.indexOf(s) === -1) return;
                    quitarCartaDeMano(j, a); quitarCartaDeMano(j, s);
                    j.act.push(s); j.sinc.push(a); partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' intercambia ' + MENORES[a].nombre + ' y ' + MENORES[s].nombre + ' (Teiwaz).'); commit();
                });
            });
        }); break;
        case RUNA_BERKANA: add(runaTxt('cambiar 1 carta de tu mano por 1 del Centro (1/turno)'), enRonda && cartasTodas.length > 0 && partida.centro.length > 0, function() {
            elegirMiCarta('Carta de tu mano', cartasTodas, function(mine) {
                elegirCartas('Carta del Centro', partida.centro, 1, false, function(sel) {
                    if (!sel || !sel.length) return;
                    var zona = quitarCartaDeMano(j, mine);
                    if (!zona) return;
                    partida.centro.splice(partida.centro.indexOf(sel[0]), 1);
                    partida.centro.push(mine);
                    colocarCarta(j, sel[0], zona);
                    partida.turno.runaPoder = true;
                    logReg(nom(myId) + ' cambia ' + MENORES[mine].nombre + ' por ' + MENORES[sel[0]].nombre + ' del Centro (Berkana).'); commit();
                }, true);
            });
        }); break;
        case RUNA_OTHALA: add(runaTxt('cambiar la orientacion de 1 Mayor sin descartar tu Runa (1/turno)'), enRonda && partida.mayores.length > 0, function() {
            flipMayor('Mayor a voltear', function(m) {
                m.inv = !m.inv; partida.turno.runaPoder = true;
                logReg(nom(myId) + ' voltea ' + MAYORES[m.n].nombre + ' (Othala).'); commit();
            });
        }); break;
    }
    var inf = infoTruco();
    if (inf.rune && !inf.auto) add('D20: ' + inf.texto, inf.listo, usarTruco, inf.motivo);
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
        return { valor: i, texto: h.texto + (h.disponible ? '' : ' [no disponible ahora]'), disabled: !h.disponible };
    }), function(i) { if (i !== null) lista[i].run(); }, true);
}
window.abrirHabilidades = abrirHabilidades;
