// js/datos.js
// ===== DATOS DEL JUEGO: PALOS, ARCANOS MENORES, ARCANOS MAYORES Y RUNAS =====
// Imagenes:  imagenes/menores/minor_arcana_<palo>_<rango>.png
//            imagenes/mayores/major_arcana_<nombre>.png
// Las runas no tienen imagen: se dibujan con su simbolo del Futhark.

var TOTAL_RONDAS = 6;
var MAX_JUGADORES = 6;
var MAX_DADOS = 10;
var MAX_ACTIVACION = 3;
var CARTAS_INICIALES = 0;          // nadie empieza con cartas
var VUELTAS_POR_RONDA = 3;         // cada jugador tira los dados 3 veces por ronda (1 vez por turno)
var TOPE_MAGNITUD_D20 = 10;
var CENTRO_TAMANO = 5;             // por defecto; al iniciar vale 2 x jugadores

var PALOS = {
    oros:    { nombre: 'Oros',    token: 'pentacles', color: '#F2CF1D', icono: '\u25C9' },
    bastos:  { nombre: 'Bastos',  token: 'wands',     color: '#118C3C', icono: '\u2698' },
    copas:   { nombre: 'Copas',   token: 'cups',      color: '#5A92C2', icono: '\u2615' },
    espadas: { nombre: 'Espadas', token: 'swords',    color: '#DE3F2A', icono: '\u2694' }
};
var LISTA_PALOS = ['oros', 'bastos', 'copas', 'espadas'];
var PREFIJO_PALO = { oros: 'O', bastos: 'B', copas: 'C', espadas: 'E' };
var ZONA_PREFERIDA = { oros: 'act', bastos: 'act', copas: 'sinc', espadas: 'sinc' };

var RANGOS = [
    ['ace', 'As'], ['2', 'Dos'], ['3', 'Tres'], ['4', 'Cuatro'], ['5', 'Cinco'], ['6', 'Seis'], ['7', 'Siete'],
    ['8', 'Ocho'], ['9', 'Nueve'], ['10', 'Diez'], ['page', 'Sota'], ['knight', 'Caballo'], ['queen', 'Reina'], ['king', 'Rey']
];

// ----- Efectos de los menores (cada carta = lista de operaciones) -----
// f (formula de PV): {fix:n} | {div:d, plus:p} | {full:true}  (sobre el resultado del dado)
function F(div, plus) { return { div: div, plus: plus || 0 }; }
var FIJO = function(n) { return { fix: n }; };
var FULL = { full: true };

// [umbral, toma, activacion, descarte, [ops], texto]
var TABLA_MENORES = {
    oros: [
        [4, 2, 3, 1, [{ op: 'ganaPv', f: FIJO(1) }], 'Gana 1 PV.'],
        [4, 2, 4, 1, [{ op: 'd6temp', n: 1 }], 'Gana 1 d6 temporal (dura la ronda).'],
        [6, 3, 5, 1, [{ op: 'ganaPv', f: F(3) }], 'Gana PV = resultado/3 (redondeo arriba).'],
        [6, 3, 5, 2, [{ op: 'd6perm', n: 1 }], 'Gana 1 d6 permanente a tu reserva (max. 5).'],
        [8, 4, 6, 2, [{ op: 'ganaPv', f: F(2) }], 'Gana PV = resultado/2.'],
        [8, 4, 6, 2, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [8, 4, 6, 3, [{ op: 'estab', n: 1 }], 'Gana 1 d6 de estabilidad (recupera de reserva).'],
        [10, 5, 7, 3, [{ op: 'ganaPv', f: F(2) }], 'Gana PV = resultado/2.'],
        [10, 5, 7, 3, [{ op: 'centro', n: 2 }], 'Roba 2 cartas del Centro sin gastar dados de Toma.'],
        [10, 5, 8, 3, [{ op: 'ganaPv', f: F(2, 1) }], 'Gana PV = resultado/2 + 1.'],
        [12, 6, 8, 4, [{ op: 'd6temp', n: 2 }], 'Gana 2 d6 temporales.'],
        [12, 6, 8, 4, [{ op: 'dar', n: 1 }, { op: 'ganaPv', f: FIJO(2) }], 'Das 1 carta de tu mano a un rival y ganas 2 PV.'],
        [12, 6, 9, 4, [{ op: 'd6perm', n: 2 }], 'Gana 2 d6 permanentes a tu reserva (max. 5).'],
        [12, 7, 10, 5, [{ op: 'ganaPv', f: FULL }], 'Gana PV = resultado (tope 10).']
    ],
    bastos: [
        [4, 2, 3, 1, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [4, 2, 4, 1, [{ op: 'mazo', n: 1 }], 'Roba 1 carta del mazo.'],
        [6, 3, 4, 2, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [6, 3, 5, 2, [{ op: 'mazo', div: 3 }], 'Roba cartas del mazo = resultado/3.'],
        [8, 4, 6, 3, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [8, 4, 6, 3, [{ op: 'mazo', n: 2 }], 'Roba 2 cartas del mazo.'],
        [8, 4, 6, 3, [{ op: 'dar', n: 1 }, { op: 'centro', n: 1 }], 'Das 1 carta de tu mano a un rival y robas 1 del Centro.'],
        [10, 5, 7, 3, [{ op: 'mazo', div: 2 }], 'Roba cartas del mazo = resultado/2.'],
        [10, 5, 7, 4, [{ op: 'centro', n: 2 }], 'Roba 2 cartas del Centro sin gastar dados de Toma.'],
        [10, 5, 8, 4, [{ op: 'mazo', n: 3 }], 'Roba 3 cartas del mazo.'],
        [12, 6, 8, 4, [{ op: 'centro', n: 3 }], 'Roba 3 cartas del Centro sin gastar dados de Toma.'],
        [12, 6, 8, 5, [{ op: 'mazo', n: 2 }, { op: 'centro', n: 1 }], 'Roba 2 cartas del mazo + 1 del Centro.'],
        [12, 6, 9, 5, [{ op: 'mazo', n: 4 }], 'Roba 4 cartas del mazo.'],
        [12, 7, 10, 5, [{ op: 'mazo', full: true }], 'Roba cartas del mazo = resultado (tope 10).']
    ],
    copas: [
        [4, 2, 3, 1, [{ op: 'rivalDesc', n: 1, donde: 'act' }], 'Un rival descarta 1 carta de su Activacion.'],
        [4, 2, 4, 1, [{ op: 'dar', n: 1 }], 'Das 1 carta de tu mano a un rival (el elige zona).'],
        [6, 3, 4, 2, [{ op: 'rivalDesc', n: 1, donde: 'azar' }], 'Un rival descarta 1 carta al azar de su mano.'],
        [6, 3, 5, 2, [{ op: 'dar', n: 2 }], 'Das 2 cartas de tu mano a un rival (el elige zona).'],
        [8, 4, 6, 2, [{ op: 'rivalDesc', n: 2, donde: 'sinc' }], 'Un rival descarta 2 cartas de su Sincronia.'],
        [8, 4, 6, 3, [{ op: 'dar', n: 1 }, { op: 'robaSinc', n: 1 }], 'Das 1 carta a un rival y robas 1 de su Sincronia.'],
        [8, 4, 6, 3, [{ op: 'robaSinc', n: 1 }], 'Roba 1 carta de la Sincronia rival (va a tu Sincronia).'],
        [10, 5, 7, 3, [{ op: 'dar', n: 2, tuZona: true }], 'Das 2 cartas de tu mano a un rival (tu eliges zona).'],
        [10, 5, 7, 3, [{ op: 'robaSinc', n: 2 }, { op: 'recuperaRuna' }], 'Roba 2 cartas de la Sincronia rival (van a tu Sincronia). Si no tienes Runa, recuperas una del banco.'],
        [10, 5, 8, 3, [{ op: 'dar', n: 3 }], 'Das 3 cartas de tu mano a un rival (el elige zona).'],
        [12, 6, 8, 4, [{ op: 'robaAct', n: 2 }], 'Roba 2 cartas de la Activacion rival (van a tu Sincronia).'],
        [12, 6, 8, 4, [{ op: 'dar', n: 2 }, { op: 'robaMano', n: 2 }], 'Das 2 cartas a un rival y robas 2 de su mano.'],
        [12, 6, 9, 4, [{ op: 'dar', n: 3, tuZona: true }], 'Das 3 cartas de tu mano a un rival (tu eliges zona).'],
        [12, 7, 10, 5, [{ op: 'dar', n: 2 }, { op: 'robaAct', n: 2 }], 'Das 2 cartas a un rival y robas 2 de su Activacion.']
    ],
    espadas: [
        [4, 2, 3, 1, [{ op: 'rivalPv', f: FIJO(1) }], 'Un rival pierde 1 PV.'],
        [4, 2, 4, 1, [{ op: 'dar', n: 1 }], 'Das 1 carta de tu mano a un rival (el elige zona).'],
        [6, 3, 4, 2, [{ op: 'rivalPv', f: F(3) }], 'Un rival pierde PV = resultado/3.'],
        [6, 3, 5, 2, [{ op: 'rivalDesc', n: 1, donde: 'azar' }], 'Un rival descarta 1 carta al azar de su mano.'],
        [8, 4, 6, 2, [{ op: 'rivalPv', f: F(2) }], 'Un rival pierde PV = resultado/2.'],
        [8, 4, 6, 3, [{ op: 'dar', n: 2 }], 'Das 2 cartas de tu mano a un rival (el elige zona).'],
        [8, 4, 6, 3, [{ op: 'rivalDesc', n: 2, donde: 'azar' }], 'Un rival descarta 2 cartas al azar de su mano.'],
        [10, 5, 7, 3, [{ op: 'rivalPv', f: F(2) }], 'Un rival pierde PV = resultado/2.'],
        [10, 5, 7, 3, [{ op: 'rivalDesc', n: 2, donde: 'act' }], 'Un rival descarta 2 cartas de su Activacion.'],
        [10, 5, 8, 3, [{ op: 'rivalPv', f: F(2, 1) }, { op: 'robaRuna' }], 'Un rival pierde PV = resultado/2 + 1 y le robas su Runa.'],
        [12, 6, 8, 4, [{ op: 'dar', n: 2 }, { op: 'rivalDesc', n: 1, donde: 'azar' }], 'Das 2 cartas de tu mano a un rival y el descarta 1 al azar.'],
        [12, 6, 8, 4, [{ op: 'rivalPv', f: F(2, 2) }], 'Un rival pierde PV = resultado/2 + 2.'],
        [12, 6, 9, 4, [{ op: 'rivalDesc', n: 99, donde: 'act' }], 'Un rival descarta su mano de Activacion (todas).'],
        [12, 7, 10, 5, [{ op: 'dar', n: 3 }, { op: 'rivalPv', f: FULL }, { op: 'robaRuna' }], 'Das 3 cartas de tu mano a un rival, pierde PV = resultado (tope 10) y le robas la Runa.']
    ]
};

var MENORES = {};
var IDS_MENORES = [];
(function construirMenores() {
    LISTA_PALOS.forEach(function(palo) {
        TABLA_MENORES[palo].forEach(function(fila, i) {
            var id = PREFIJO_PALO[palo] + (i + 1);
            MENORES[id] = {
                id: id, palo: palo, rango: i + 1,
                nombre: RANGOS[i][1] + ' de ' + PALOS[palo].nombre,
                imagen: 'imagenes/menores/minor_arcana_' + PALOS[palo].token + '_' + RANGOS[i][0] + '.png',
                umbral: fila[0], toma: fila[1], act: fila[2], desc: fila[3], ops: fila[4], texto: fila[5]
            };
            IDS_MENORES.push(id);
        });
    });
})();

// ----- ARCANOS MAYORES -----
// [slug imagen, nombre, palos, PV base, condicion (texto), habilidad normal, habilidad invertida]
var TABLA_MAYORES = [
    ['fool', 'El Loco', ['bastos', 'espadas'], 4, 'Tener 3 o mas palos distintos en tablero.', 'Mueves 1 carta entre manos al inicio de tu turno sin gastar accion.', 'Al inicio de tu turno, descartas 1 carta al azar de tu Activacion.'],
    ['magician', 'El Mago', ['oros', 'bastos'], 4, 'Activar 3 cartas en una ronda.', 'Tus d4 cuentan como d6 para Umbral.', 'Un d6 de tu pool se reduce a d4 cada ronda (el mas alto).'],
    ['high_priestess', 'La Sacerdotisa', ['copas'], 4, 'Tener 2 Copas.', 'Eres inmune a efectos rivales que te hagan descartar.', 'No puedes usar Copas para activar (solo Sincronia).'],
    ['empress', 'La Emperatriz', ['oros'], 5, 'Tener 3 Oros.', 'Ganas +1 d6 al inicio de cada ronda (ademas del base).', 'Pierdes 1 d6 de reserva al inicio de cada ronda.'],
    ['emperor', 'El Emperador', ['espadas'], 5, 'Tener mas Espadas que cualquier rival.', 'Al inicio de tu turno, un rival descarta 1 carta al azar.', 'Al inicio de tu turno, un rival roba 1 carta de tu Activacion.'],
    ['hierophant', 'El Hierofante', ['oros', 'copas'], 4, 'Tener 3 cartas del mismo palo.', 'Recuperas 1 carta del descarte a Sincronia al inicio de ronda.', 'Debes descartar 1 carta de Sincronia al inicio de ronda.'],
    ['lovers', 'Los Enamorados', ['copas', 'bastos'], 4, 'Tener 2 parejas de palos iguales.', 'Tus cartas en Sincronia no pueden ser robadas.', '1 dado de tu pool (al azar) no puede usarse cada turno.'],
    ['chariot', 'El Carro', ['bastos', 'espadas'], 5, 'Activar 4 cartas en una ronda.', '+1 dado d6 temporal a tu pool cada turno.', 'Pierdes 1 dado (el mas bajo) de tu pool cada turno.'],
    ['justice', 'La Justicia', ['oros'], 3, 'Tener PV >= 5 al final de la ronda.', 'Puedes ajustar 1 dado en \u00b11 una vez por turno (sin gastar d6).', '1 dado de tu pool se reduce en 1 cada turno (minimo 1).'],
    ['hermit', 'El Ermita\u00f1o', ['copas'], 4, 'Tener <= 3 cartas en tablero.', 'Si tienes <=3 cartas en Activacion, robas 1 carta extra al inicio de turno.', 'No puedes robar cartas del Centro.'],
    ['wheel_of_fortune', 'La Rueda de la Fortuna', ['oros', 'espadas'], 4, 'Tener un d20 personal >= 15.', 'Puedes rerollear 1 dado una vez por turno.', '1 dado de tu pool se rerollea al azar cada turno.'],
    ['strength', 'La Fuerza', ['espadas', 'bastos'], 4, 'Tener la runa de Fehu o Othala.', 'Ignoras el Umbral de 1 carta por turno.', '1 carta de tu Activacion (al azar) no puede activarse cada turno.'],
    ['hanged_man', 'El Colgado', ['copas'], 3, 'Tener 0 d6 en reserva.', 'Puedes descartar 1 carta de Sincronia para robar 2 al inicio de turno.', 'Si tienes <=2 cartas en Activacion, descartas 1 al inicio de turno.'],
    ['death', 'La Muerte', ['espadas'], 4, 'Descartar 1 carta voluntariamente.', 'Al inicio de tu turno, descartas 1 carta rival al azar.', 'Al inicio de tu turno, descartas 1 carta de tu Activacion.'],
    ['temperance', 'La Templanza', ['copas', 'oros'], 5, 'Tener 2 Copas y 2 Oros.', 'Recuperas 1 d6 de estabilidad al inicio de cada ronda.', 'Pierdes 1 d6 de estabilidad al inicio de cada ronda.'],
    ['devil', 'El Diablo', ['espadas'], 4, 'Robar 1 dado a un rival.', 'Al inicio de tu turno, robas 1 d6 de la reserva rival.', 'Al inicio de tu turno, un rival roba 1 d6 de tu reserva.'],
    ['tower', 'La Torre', ['espadas', 'bastos'], 4, 'Forzar a un rival a descartar.', 'Al inicio de tu turno, fuerzas a un rival a descartar 1 carta de Activacion.', 'Al inicio de tu turno, descartas 1 carta de tu Activacion.'],
    ['star', 'La Estrella', ['copas', 'oros'], 5, 'Tener 3 palos distintos y 3 cartas.', 'Miras la carta superior del mazo: robala o descartala al inicio de turno.', 'La carta superior del mazo se descarta al inicio de tu turno.'],
    ['moon', 'La Luna', ['copas', 'espadas'], 4, 'Tener una runa distinta a la inicial.', 'Puedes cambiar la orientacion de 1 Mayor una vez por ronda.', '1 Mayor normal al azar se invierte al inicio de cada ronda.'],
    ['sun', 'El Sol', ['oros'], 5, 'Tener >= 8 PV acumulados.', 'Ganas 1 PV al inicio de cada ronda.', 'Pierdes 1 PV al inicio de cada ronda.'],
    ['judgement', 'El Juicio', ['bastos'], 5, 'Activar 5 cartas en una ronda.', 'Robas 1 carta extra al inicio de cada turno.', 'No puedes robar cartas de tu mazo (solo del Centro).'],
    ['world', 'El Mundo', ['todos'], 5, 'Tener 4 palos distintos en tablero.', 'Eliges 1 palo al inicio de cada ronda: cuenta como 1 carta extra para condiciones.', '1 palo al azar no cuenta para condiciones cada ronda.']
];
var MAYORES = {};
(function construirMayores() {
    TABLA_MAYORES.forEach(function(f, i) {
        MAYORES[i] = {
            n: i, slug: f[0], nombre: f[1], palos: f[2], pv: f[3], condicion: f[4], normal: f[5], invertida: f[6],
            imagen: 'imagenes/mayores/major_arcana_' + f[0] + '.png'
        };
    });
})();
var TOTAL_MAYORES = 22;

// ----- RUNAS (25) -----
// [simbolo, nombre, grupo, pasivo, truco con d20 personal]
var TABLA_RUNAS = [
    ['\u16A0', 'Fehu', 'Umbral', 'Tus dados no pueden ser robados; limite de D6 por tirada = 3.', 'Fuerzas un Mayor a Normal (ignoras tirada).'],
    ['\u16A2', 'Uruz', 'Umbral', '1/ronda: cambia el tamano de 1 dado (D4>D6, etc.).', 'Conviertes el resultado del D20 en un D12 (tope 12).'],
    ['\u16A6', 'Thurisaz', 'Umbral', 'Cartas de Umbral D4 y D6 se activan con cualquier dado.', 'Usas el D20 para tomar una carta del Centro (sin gastar dado de Toma).'],
    ['\u16A8', 'Ansuz', 'Umbral', '1/ronda: subes el Umbral de 1 carta en 1 tamano para ganar +1 Magnitud.', 'El D20 cuenta como D12 para activar 1 carta.'],
    ['\u16B1', 'Raidho', 'Umbral', '1/ronda: ignoras el Umbral de 1 carta (Magnitud a la mitad).', 'Usas el D20 para activar una carta de Umbral D10+ sin gastar Activacion.'],
    ['\u16B2', 'Kaunaz', 'Valor', '1/ronda: duplicas la Magnitud de 1 activacion.', 'Duplicas el resultado del D20 (tope 20) para un efecto runico.'],
    ['\u16B7', 'Gebo', 'Valor', '1/ronda: inviertes el signo de 1 modificador.', 'Lees el resultado del D20 invertido (20>1, 18>3, etc.).'],
    ['\u16B9', 'Wunjo', 'Valor', '1/ronda: +2 al resultado de 1 dado.', 'Sumas +3 al resultado de tu D20 (tope 10).'],
    ['\u16BA', 'Hagalaz', 'Valor', '1/ronda: igualas el resultado de un dado al de otro.', 'Copias el resultado de otro dado tuyo en el D20.'],
    ['\u16BE', 'Nauthiz', 'Valor', 'Inicio de ronda: +1 al resultado de todos tus dados.', 'Tu D20 suma +1 permanente a su resultado.'],
    ['\u16C1', 'Isa', 'Descarte', 'Descarte bajo va al Centro (boca arriba).', 'Si el D20 saca <=3, no fuerza descarte.'],
    ['\u16C3', 'Jara', 'Descarte', '1/ronda: envias 1 carta al Centro sin gastar accion.', 'Devuelves 1 carta al Centro usando el D20.'],
    ['\u16C8', 'Perth', 'Descarte', 'Inicio de ronda: recuperas 1 carta del Centro.', 'Tomas 1 carta del Centro usando el D20.'],
    ['\u16C7', 'Eihwaz', 'Descarte', '1/ronda: descartas 1 carta al Centro para robar 1 del mazo.', 'Intercambias 1 carta tuya por 1 del Centro.'],
    ['\u16C9', 'Algiz', 'Intercambio', '1/ronda: das 1 carta a un rival.', 'Das 1 carta a un rival y robas 1 de su mano.'],
    ['\u16CA', 'Sowulo', 'Intercambio', '1/ronda: robas 1 carta de la Sincronia rival.', 'Robas 1 carta de la Activacion rival.'],
    ['\u16CF', 'Teiwaz', 'Intercambio', '1/ronda: intercambias 1 carta de Activacion por 1 de Sincronia.', 'Mueves 1 carta entre manos y sumas +1 al D20.'],
    ['\u16D2', 'Berkana', 'Intercambio', '1/ronda: cambias 1 carta tuya por 1 del Centro.', 'Cambias 1 carta tuya por 1 del Centro.'],
    ['\u16D6', 'Ehwaz', 'Tirada', '1/ronda: tiras 1 D6 adicional.', 'Tiras el D20 dos veces y eliges el mejor resultado.'],
    ['\u16D7', 'Mannaz', 'Tirada', 'Inicio de ronda: tiras 1 D6 temporal extra.', 'Si el D20 saca <=5, lo rerollea una vez.'],
    ['\u16DA', 'Laguz', 'Tirada', '1/ronda: si un dado saca 1, lo rerollea.', 'Si el D20 saca 1, lo rerollea automaticamente.'],
    ['\u16DC', 'Ingwaz', 'Tirada', '1/ronda: niegas un robo de dado rival.', 'Tu D20 no puede ser robado.'],
    ['\u16DE', 'Dagaz', 'Mayor', 'Habilidades de Mayor no se desactivan si dejas de cumplir su condicion (hasta fin de ronda).', 'Proteges 1 habilidad de Mayor de ser invertida.'],
    ['\u16DF', 'Othala', 'Mayor', '1/ronda: cambias orientacion de 1 Mayor.', 'Fuerzas un Mayor a Normal (ignoras tirada).'],
    ['\u2205', 'Wyrd (Vacia)', 'Mayor', 'Inicio de ronda: eliges 1 palo comodin para condiciones.', 'El D20 cuenta como 1 carta de cualquier palo.']
];
var RUNAS = {};
(function construirRunas() {
    TABLA_RUNAS.forEach(function(f, i) {
        RUNAS[i + 1] = { n: i + 1, simbolo: f[0], nombre: f[1], grupo: f[2], pasivo: f[3], truco: f[4] };
    });
})();
var TOTAL_RUNAS = 25;
var RUNA_FEHU = 1, RUNA_URUZ = 2, RUNA_THURISAZ = 3, RUNA_ANSUZ = 4, RUNA_RAIDHO = 5, RUNA_KAUNAZ = 6,
    RUNA_WUNJO = 8, RUNA_HAGALAZ = 9, RUNA_NAUTHIZ = 10, RUNA_ISA = 11, RUNA_JARA = 12, RUNA_PERTH = 13,
    RUNA_EIHWAZ = 14, RUNA_ALGIZ = 15, RUNA_SOWULO = 16, RUNA_TEIWAZ = 17, RUNA_BERKANA = 18, RUNA_EHWAZ = 19,
    RUNA_MANNAZ = 20, RUNA_LAGUZ = 21, RUNA_DAGAZ = 23, RUNA_OTHALA = 24, RUNA_WYRD = 25;

// ----- UTILIDADES -----
// Los dados se escriben con D mayuscula (D4, D6...) en todo texto visible
function fmtD(s) { return String(s).replace(/\bd(4|6|8|10|12|20)\b/g, 'D$1'); }
window.fmtD = fmtD;

// Iconos SVG de los palos (se pintan con el color del palo)
var SVG_PALO = {
    oros: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 6l1.8 4 4.2.4-3.2 2.8 1 4.2-3.8-2.2-3.8 2.2 1-4.2L6 10.4l4.2-.4z" fill="currentColor"/>',
    bastos: '<path d="M6 20L17 5" stroke="currentColor" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M17 5c3 0 4 1 4 3-3 0-4-1-4-3zM12 12c-3 0-4-1-4-3 3 0 4 1 4 3z" fill="currentColor"/>',
    copas: '<path d="M5 4h14c0 6-2.5 9-7 9S5 10 5 4z" fill="currentColor"/><path d="M12 13v6M8 20h8" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" fill="none"/>',
    espadas: '<path d="M12 1.5l2.4 3.2V15H9.6V4.7z" fill="currentColor"/><path d="M6.5 15h11M12 15v7" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" fill="none"/>'
};
function iconoPalo(palo, tam) {
    tam = tam || 16;
    if (!SVG_PALO[palo]) return '';
    return '<svg class="icono-palo" viewBox="0 0 24 24" width="' + tam + '" height="' + tam + '" style="color:' + PALOS[palo].color + '" aria-label="' + PALOS[palo].nombre + '">' + SVG_PALO[palo] + '</svg>';
}
function iconosPalosMayor(m) {
    var ps = MAYORES[m.n === undefined ? m : m.n].palos;
    if (ps[0] === 'todos') ps = LISTA_PALOS;
    return ps.map(function(p) { return iconoPalo(p, 16); }).join('');
}
window.iconoPalo = iconoPalo; window.iconosPalosMayor = iconosPalosMayor;
function mezclar(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
}
function rangoNumeros(n) { var r = []; for (var i = 1; i <= n; i++) r.push(i); return r; }
function tirarD(caras) { return 1 + Math.floor(Math.random() * caras); }
function carasDe(tipo) { return parseInt(String(tipo).replace('d', ''), 10); }
var ESCALA_DADOS = [4, 6, 8, 10, 12, 20];

function getMenor(id) { return MENORES[id]; }
function getMayor(n) { return MAYORES[n]; }
function getRuna(n) { return RUNAS[n]; }
function colorPalo(palo) { return PALOS[palo] ? PALOS[palo].color : '#888'; }

window.getMenor = getMenor; window.getMayor = getMayor; window.getRuna = getRuna;
