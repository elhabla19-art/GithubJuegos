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
        [4, 2, 4, 1, [{ op: 'd6rTemp', n: 1 }], 'Gana 1 D6r temporal (dura la ronda).'],
        [6, 3, 5, 1, [{ op: 'ganaPv', f: F(3) }], 'Gana PV = resultado/3 (redondeo arriba).'],
        [6, 3, 5, 2, [{ op: 'mejoraDado' }], 'Mejora 1 dado de tu pool (ej. d4->d6).'],
        [8, 4, 6, 2, [{ op: 'ganaPv', f: F(2) }], 'Gana PV = resultado/2.'],
        [8, 4, 6, 2, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [8, 4, 6, 3, [{ op: 'estab', n: 1 }], 'Gana 1 D6r de estabilidad.'],
        [10, 5, 7, 3, [{ op: 'ganaPv', f: F(2) }], 'Gana PV = resultado/2.'],
        [10, 5, 7, 3, [{ op: 'mejoraDado' }], 'Mejora 1 dado de tu pool (ej. d6->d8).'],
        [10, 5, 8, 3, [{ op: 'ganaPv', f: F(2, 1) }], 'Gana PV = resultado/2 + 1.'],
        [12, 6, 8, 4, [{ op: 'd6rTemp', n: 2 }], 'Gana 2 D6r temporales.'],
        [12, 6, 8, 4, [{ op: 'dar', n: 1 }, { op: 'ganaPv', f: FIJO(2) }], 'Das 1 carta de tu mano a un rival y ganas 2 PV.'],
        [12, 6, 9, 4, [{ op: 'mejoraDado' }], 'Mejora 1 dado de tu pool (ej. d8->d10).'],
        [12, 7, 10, 5, [{ op: 'ganaPv', f: FULL }], 'Gana PV = resultado (tope 10).']
    ],
    bastos: [
        [4, 2, 3, 1, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [4, 2, 4, 1, [{ op: 'mazo', n: 1 }], 'Roba 1 carta del mazo (oculta).'],
        [6, 3, 4, 2, [{ op: 'centro', n: 1 }], 'Roba 1 carta del Centro sin gastar dado de Toma.'],
        [6, 3, 5, 2, [{ op: 'mazo', div: 3 }], 'Roba cartas del mazo = resultado/3.'],
        [8, 4, 6, 3, [{ op: 'limAct', n: 1 }], 'Aumenta tu limite de Activacion en 1 (max 5).'],
        [8, 4, 6, 3, [{ op: 'mazo', n: 2 }], 'Roba 2 cartas del mazo.'],
        [8, 4, 6, 3, [{ op: 'dar', n: 1 }, { op: 'centro', n: 1 }], 'Das 1 carta de tu mano a un rival y robas 1 del Centro.'],
        [10, 5, 7, 3, [{ op: 'mazo', div: 2 }], 'Roba cartas del mazo = resultado/2.'],
        [10, 5, 7, 4, [{ op: 'centro', n: 2 }], 'Roba 2 cartas del Centro sin gastar dados de Toma.'],
        [10, 5, 8, 4, [{ op: 'limAct', n: 2 }], 'Aumenta tu limite de Activacion en 2 (max 5).'],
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
        [10, 5, 7, 3, [{ op: 'recuperaRuna' }], 'Recupera tu runa perdida (si esta en banco o descarte).'],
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
        [10, 5, 8, 3, [{ op: 'robaRuna' }], 'Roba la Runa de un rival (la pierde).'],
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
    ['fool', 'El Loco', ['bastos', 'espadas'], 4, 'Tener 3 o mas palos distintos en tablero.', 'Inicio de ronda: aumenta tu limite de Activacion en 1 (max. 5) hasta que pierdas las 3 cartas.', 'Inicio de ronda: reduce tu limite de Activacion en 1 (min. 2) hasta que pierdas las 3 cartas.'],
    ['magician', 'El Mago', ['oros', 'bastos'], 4, 'Activar 3 cartas en una ronda.', 'Inicio de turno: anade 1 D8 temporal a tu pool (dura el turno).', 'Inicio de turno: reduce 1 dado de tu pool a D4 (dura el turno).'],
    ['high_priestess', 'La Sacerdotisa', ['copas'], 4, 'Tener 2 Copas.', 'Inicio de turno: eres inmune a efectos rivales que te hagan descartar este turno.', 'Inicio de turno: no puedes usar Copas para activar este turno (solo Sincronia).'],
    ['empress', 'La Emperatriz', ['oros'], 5, 'Tener 3 Oros.', 'Inicio de ronda: ganas +1 D6r.', 'Inicio de ronda: pierdes 1 D6r de reserva.'],
    ['emperor', 'El Emperador', ['espadas'], 5, 'Tener mas Espadas que cualquier rival.', 'Inicio de turno: un rival descarta 1 carta al azar.', 'Inicio de turno: un rival roba 1 carta de tu Activacion.'],
    ['hierophant', 'El Hierofante', ['oros', 'copas'], 4, 'Tener 3 cartas del mismo palo.', 'Inicio de ronda: recuperas 1 carta del descarte a Sincronia.', 'Inicio de ronda: descartas 1 carta de Sincronia.'],
    ['lovers', 'Los Enamorados', ['copas', 'bastos'], 4, 'Tener 2 parejas de palos iguales.', 'Inicio de turno: tus cartas en Sincronia no pueden ser robadas este turno.', 'Inicio de turno: 1 dado de tu pool (al azar) no puede usarse este turno.'],
    ['chariot', 'El Carro', ['bastos', 'espadas'], 5, 'Activar 4 cartas en una ronda.', 'Inicio de turno: anade 1 D6 temporal a tu pool.', 'Inicio de turno: pierdes 1 dado (el mas bajo) de tu pool.'],
    ['justice', 'La Justicia', ['oros'], 3, 'Tener PV >= 5 al final de la ronda.', 'Inicio de turno: ajustas 1 dado en \u00b11 (sin gastar D6r).', 'Inicio de turno: 1 dado de tu pool se reduce en 1 (minimo 1).'],
    ['hermit', 'El Ermita\u00f1o', ['copas'], 4, 'Tener <= 3 cartas en tablero.', 'Inicio de turno: si tienes <=3 en Activacion, robas 1 extra.', 'Inicio de turno: no puedes robar cartas del Centro este turno.'],
    ['wheel_of_fortune', 'La Rueda de la Fortuna', ['oros', 'espadas'], 4, 'Tener un D20 personal >= 15.', 'Inicio de ronda: mejora 1 dado de tu pool (ej. D6>D8) hasta fin de ronda.', 'Inicio de ronda: empeora 1 dado de tu pool (ej. D8>D6) hasta fin de ronda.'],
    ['strength', 'La Fuerza', ['espadas', 'bastos'], 4, 'Tener la runa Fehu u Othala.', 'Inicio de turno: ignoras el Umbral de 1 carta este turno.', 'Inicio de turno: 1 carta de tu Activacion (al azar) no puede activarse este turno.'],
    ['hanged_man', 'El Colgado', ['copas'], 3, 'Tener 0 D6r en reserva.', 'Inicio de turno: descartas 1 de Sincronia para robar 2.', 'Inicio de turno: si tienes <=2 en Activacion, descartas 1.'],
    ['death', 'La Muerte', ['espadas'], 4, 'Descartar 1 carta voluntariamente.', 'Inicio de turno: descartas 1 carta rival al azar.', 'Inicio de turno: descartas 1 de tu Activacion.'],
    ['temperance', 'La Templanza', ['copas', 'oros'], 5, 'Tener 2 Copas y 2 Oros.', 'Inicio de ronda: recuperas 1 D6r.', 'Inicio de ronda: pierdes 1 D6r.'],
    ['devil', 'El Diablo', ['espadas'], 4, 'Robar 1 dado a un rival.', 'Inicio de turno: robas 1 D6r de la reserva rival.', 'Inicio de turno: un rival roba 1 D6r de tu reserva.'],
    ['tower', 'La Torre', ['espadas', 'bastos'], 4, 'Forzar a un rival a descartar.', 'Inicio de turno: fuerzas a un rival a descartar 1 de Activacion.', 'Inicio de turno: descartas 1 carta de tu Activacion.'],
    ['star', 'La Estrella', ['copas', 'oros'], 5, 'Tener 3 palos distintos y 3 cartas.', 'Inicio de turno: miras la carta superior del mazo: robala o descartala.', 'Inicio de turno: la carta superior del mazo se descarta.'],
    ['moon', 'La Luna', ['copas', 'espadas'], 4, 'Tener una runa distinta a la inicial.', 'Inicio de ronda: 1/ronda cambias la orientacion de 1 Mayor.', 'Inicio de ronda: 1 Mayor normal al azar se invierte.'],
    ['sun', 'El Sol', ['oros'], 5, 'Tener >= 8 PV acumulados.', 'Inicio de ronda: ganas 1 PV.', 'Inicio de ronda: pierdes 1 PV.'],
    ['judgement', 'El Juicio', ['bastos'], 5, 'Activar 5 cartas en una ronda.', 'Inicio de ronda: aumenta tu limite de Activacion en 2 (max. 5) hasta que pierdas las 3 cartas.', 'Inicio de ronda: reduce tu limite de Activacion en 2 (min. 1) hasta que pierdas las 3 cartas.'],
    ['world', 'El Mundo', ['todos'], 5, 'Tener 4 palos distintos en tablero.', 'Inicio de ronda: eliges 1 palo comodin para condiciones hasta fin de ronda.', 'Inicio de ronda: 1 palo al azar no cuenta para condiciones esta ronda.']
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
    ['\u16A0', 'Fehu', 'Motor / Dados', 'Tus dados no pueden ser robados; limite de D6r por tirada = 3 (en vez de 2).', 'Fuerzas un Arcano Mayor a estar Normal (ignoras la tirada) o proteges tu Runa de ser robada esta ronda.'],
    ['\u16A2', 'Uruz', 'Motor / Dados', '1/ronda: cambias el tamano de 1 dado del pool (D4>D6, D6>D8, D8>D10, D10>D12).', 'Conviertes el propio D20 en un D12 para usarlo como dado de Toma o Activacion.'],
    ['\u16A6', 'Thurisaz', 'Motor / Dados', 'Cartas de Umbral D4 y D6 se activan con cualquier dado.', 'Tomas 1 carta del Centro sin gastar dado de Toma (el D20 hace de comodin).'],
    ['\u16A8', 'Ansuz', 'Motor / Dados', '1/ronda: subes el Umbral de 1 carta en 1 tamano para ganar +1 Magnitud.', 'El D20 cuenta como D12 para el Umbral de una carta (puedes activar una carta de D12 usando el D20).'],
    ['\u16B1', 'Raidho', 'Motor / Dados', '1/ronda: ignoras el Umbral de 1 carta (Magnitud a la mitad).', 'Usas el D20 para activar una carta de Umbral D10+ ignorando el Umbral y sin reducir la Magnitud.'],
    ['\u16B2', 'Kaunaz', 'Valor / Modificadores', '1/ronda: duplicas la Magnitud de 1 activacion.', 'Duplicas el resultado del D20 (tope 20), por ejemplo 10 > 20, para usarlo en el efecto de duplicacion.'],
    ['\u16B7', 'Gebo', 'Valor / Modificadores', '1/ronda: intercambias un dado de tu pool con un rival.', 'Robas 1 carta de la mano de un rival y le das 1 de las tuyas (intercambio forzado).'],
    ['\u16B9', 'Wunjo', 'Valor / Modificadores', '1/ronda: +2 al resultado de 1 dado del pool.', 'El D20 cuenta como un dado del pool con el +2 ya aplicado (puedes usarlo para activar hasta D12 + 2).'],
    ['\u16BA', 'Hagalaz', 'Valor / Modificadores', '1/ronda: igualas el resultado de un dado al de otro dado tuyo.', 'Copias el resultado de un dado de tu pool en el D20 (si tu D8 saco 7, el D20 pasa a valer 7).'],
    ['\u16BE', 'Nauthiz', 'Valor / Modificadores', 'Inicio de ronda: +1 al resultado de todos tus dados del pool.', 'El D20 gana +1 permanente por cada ronda que pase (se acumula).'],
    ['\u16C1', 'Isa', 'Control / Cartas', 'Descarte bajo va al Centro (boca arriba) en vez de a tu pila.', 'Bloqueas el descarte por dados bajos esta ronda (tus dados de valor <= Descarte no te obligan a descartar).'],
    ['\u16C3', 'Jara', 'Control / Cartas', 'No tienes limite de cartas en la Mano de Activacion.', 'Mueves 1 carta del Centro a tu Sincronia sin gastar accion.'],
    ['\u16C8', 'Perth', 'Control / Cartas', 'Inicio de ronda: recuperas 1 carta del Centro.', 'Tomas 1 carta del Centro sin gastar dado de Toma (el D20 es el dado de Toma).'],
    ['\u16C7', 'Eihwaz', 'Control / Cartas', '1/ronda: descartas 1 carta al Centro para robar 1 del mazo.', 'Intercambias 1 carta tuya por 1 del Centro (sin gastar la accion de la habilidad pasiva).'],
    ['\u16C9', 'Algiz', 'Control / Cartas', '1/ronda: das 1 carta a un rival sin gastar accion.', 'Das 1 carta a un rival y robas 1 de su mano (intercambio forzado).'],
    ['\u16CA', 'Sowulo', 'Control / Cartas', '1/ronda: robas 1 carta de la Sincronia rival.', 'Robas 1 carta de la Activacion rival (en vez de la Sincronia).'],
    ['\u16CF', 'Teiwaz', 'Control / Cartas', '1/ronda: intercambias 1 carta de Activacion por 1 de Sincronia.', 'Mueves 1 carta entre manos y ademas el D20 cuenta como +1 a tu limite de Activacion esta ronda.'],
    ['\u16D2', 'Berkana', 'Control / Cartas', '+1 espacio de Activacion por ronda (acumulativo).', 'Cambias 1 carta tuya por 1 del Centro (sin gastar la accion de la habilidad pasiva).'],
    ['\u16D6', 'Ehwaz', 'Tirada / Expansion', '1/ronda: tiras 1 D6 adicional al pool temporal.', 'Tiras el D20 dos veces y eliges el mejor resultado (como si fuera un dado extra).'],
    ['\u16D7', 'Mannaz', 'Tirada / Expansion', 'Inicio de ronda: tiras 1 D6 temporal extra.', 'Si el D20 saca <=5, lo rerollea una vez (obligatorio el nuevo resultado).'],
    ['\u16DA', 'Laguz', 'Tirada / Expansion', '1/ronda: si un dado del pool saca 1, lo rerollea.', 'Si el D20 saca 1, lo rerollea automaticamente (y si el nuevo es mayor, se aplica).'],
    ['\u16DC', 'Ingwaz', 'Tirada / Expansion', 'Inicio de ronda: robas 1 carta adicional del mazo.', 'Eliges la Orientacion (Normal o Invertida) de 1 Arcano Mayor al revelarse esta ronda.'],
    ['\u16DE', 'Dagaz', 'Mayor', 'Habilidades de Mayor no se desactivan si dejas de cumplir su condicion (hasta fin de ronda).', 'Proteges 1 habilidad de Mayor de ser invertida o desactivada por un rival esta ronda.'],
    ['\u16DF', 'Othala', 'Mayor', '1/ronda: cambias orientacion de 1 Mayor (normal<>invertido).', 'Fuerzas un Mayor a Normal (ignoras la tirada de Orientacion) sin gastar la accion pasiva de la runa.'],
    ['\u2205', 'Wyrd (Vacia)', 'Mayor', 'Tu limite base de Activacion es 4 (no 3).', 'El D20 cuenta como 1 carta de cualquier palo para condiciones de Mayor (y no se puede robar ni descartar).']
];
// Requisito del D20 para usar el truco: [operador, valor]
var REQ_D20 = {
    1: ['>=', 12], 2: ['>=', 10], 3: ['>=', 8], 4: ['>=', 10], 5: ['>=', 15], 6: ['>=', 10], 7: ['>=', 10], 8: ['>=', 12], 9: ['>=', 10],
    10: ['>=', 8], 11: ['<=', 5], 12: ['>=', 10], 13: ['>=', 10], 14: ['>=', 8], 15: ['>=', 10], 16: ['>=', 12], 17: ['>=', 8], 18: ['>=', 10],
    19: ['>=', 10], 20: ['<=', 5], 21: ['=', 1], 22: ['>=', 15], 23: ['>=', 12], 24: ['>=', 15], 25: ['>=', 10]
};
function reqD20Texto(n) { var r = REQ_D20[n]; return r ? 'D20 ' + (r[0] === '=' ? '= ' : r[0] + ' ') + r[1] : ''; }
function cumpleReqD20(n, v) {
    var r = REQ_D20[n]; if (!r) return true;
    return r[0] === '>=' ? v >= r[1] : (r[0] === '<=' ? v <= r[1] : v === r[1]);
}
window.reqD20Texto = reqD20Texto; window.cumpleReqD20 = cumpleReqD20;
var RUNAS = {};
(function construirRunas() {
    TABLA_RUNAS.forEach(function(f, i) {
        RUNAS[i + 1] = { n: i + 1, simbolo: f[0], nombre: f[1], grupo: f[2], pasivo: f[3], truco: f[4] };
    });
})();
var TOTAL_RUNAS = 25;
var RUNA_FEHU = 1, RUNA_URUZ = 2, RUNA_THURISAZ = 3, RUNA_ANSUZ = 4, RUNA_RAIDHO = 5, RUNA_KAUNAZ = 6,
    RUNA_GEBO = 7, RUNA_WUNJO = 8, RUNA_HAGALAZ = 9, RUNA_NAUTHIZ = 10, RUNA_ISA = 11, RUNA_JARA = 12, RUNA_PERTH = 13,
    RUNA_EIHWAZ = 14, RUNA_ALGIZ = 15, RUNA_SOWULO = 16, RUNA_TEIWAZ = 17, RUNA_BERKANA = 18, RUNA_EHWAZ = 19,
    RUNA_MANNAZ = 20, RUNA_LAGUZ = 21, RUNA_INGWAZ = 22, RUNA_DAGAZ = 23, RUNA_OTHALA = 24, RUNA_WYRD = 25;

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
