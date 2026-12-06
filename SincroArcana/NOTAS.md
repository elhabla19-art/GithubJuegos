# SincroArcana — notas de implementación

## Estructura
```
SincroArcana/
├── index.html, style.css
├── sesion.js, mqtt.js, main.js      (sala, sesión y MQTT conservados; topic: sincroarcana/room/)
├── js/  datos.js  juego.js  pasivas.js  efectos.js  acciones.js
│        ui.js  leaderboard.js  zoom.js  modales.js
└── imagenes/  mayores/  menores/
```
Imágenes esperadas: `imagenes/menores/minor_arcana_{cups|pentacles|swords|wands}_{ace|2..10|page|knight|queen|king}.png`
y `imagenes/mayores/major_arcana_{fool|magician|high_priestess|empress|emperor|hierophant|lovers|chariot|justice|hermit|wheel_of_fortune|strength|hanged_man|death|temperance|devil|tower|star|moon|sun|judgement|world}.png`.
Si falta una imagen se muestra una carta de texto. Los nombres se ajustan en `js/datos.js` (RANGOS y TABLA_MAYORES).

## Sincronización
Cada acción se aplica en el cliente que la hace y publica el estado completo (`action: 'estado'`, versionado).
Los demás solo aceptan versiones mayores. Así el azar (dados, mazos) no desincroniza.

## D20 y runas (actualización)
- El D20 personal **ya no sirve para tomar ni activar cartas**: solo para el truco de tu runa (1 por turno). Los Reyes pasan a Umbral D12, Toma >=7, Activación >=10, Descarte <=5.
- **"1/ronda" se juega como una vez por turno** (poderes de runa, tokens de Umbral, habilidades de Mayor, manipulación).
- Trucos automatizados (se resaltan la runa y el D20 cuando se pueden usar): Fehu y Othala (Mayor a Normal), Uruz (D20→D12), Thurisaz y Perth (tomar del Centro), Ansuz (D20 como D12 para activar 1 carta), Raidho (activar carta de Umbral D10+; magnitud tope 10; exige resultado >= Activación), Kaunaz, Gebo, Wunjo, Hagalaz, Nauthiz, Teiwaz (cambian el resultado del D20; sirven para La Rueda >=15), Isa (D20 <=3 no fuerza descarte), Jara, Eihwaz, Berkana, Algiz, Sowulo, Ehwaz (segunda tirada), Mannaz (D20 <=5 se relanza), Laguz (D20=1 se relanza solo), Dagaz (protege un Mayor Normal de ser invertido hasta el inicio de la próxima ronda) y Wyrd (D20 cuenta como 1 carta del palo elegido hasta fin de ronda). Ingwaz solo es pasiva.
- Interpretaciones: Nauthiz (pasivo) y Mannaz suman su efecto solo en el primer turno de cada ronda; Ehwaz da su D6 extra en cada turno.

## Interfaz (actualización)
- Cartas con el nombre arriba, iconos (🎲 Umbral · ✋ Toma · ⚡ Activación · 🗑 Descarte) e icono del palo en la esquina (Mayores: iconos de sus palos). Sin lupa: toca una carta para usarla si está resaltada o, si no, para verla; mantén pulsado (o clic derecho) para verla siempre.
- El zoom de Mayores muestra: nombre, `Normal/Invertido | ±PV | iconos`, condición, solo la habilidad de su orientación actual y `Cumpliendo / Sin Cumplir`.
- Sin botón "Activar" en el zoom. El botón Descartar del zoom solo aparece en el descarte a elección.
- El D6 de orientación se pide con solo los 6 números.
- Las cartas ya no parpadean: se reutilizan entre renders.

## Rival objetivo, avisos y decisiones del afectado (actualización)
- **Rival objetivo:** en la vista de tu runa (toca tu runa) eliges el rival al que van los efectos de tu runa (poderes y trucos del D20) y de los pasivos de Mayor, hasta que lo cambies ahí. Por defecto es el primer rival; se muestra en tu panel ("Rival objetivo"). Las cartas de la mesa siguen pidiéndote el rival al activarlas.
- **Efectos al azar:** se descartan al azar y se avisa con un mensaje breve (toast) y en el Registro, tanto a quien ataca ("Al azar, Beto descartó X") como al afectado ("Se descartó al azar tu carta X").
- **Decisiones del afectado:** cuando un rival te ataca con un efecto que dice que lo eliges tú, te aparece una ventana (sin cancelar) para elegir:
  - descartar cartas de tu Activación, Sincronía o mano (As y Cinco de Copas, Dos de Espadas, La Torre, Algiz);
  - la zona donde colocas las cartas que te dan (Copas/Bastos/Oros "él elige zona");
  - qué cartas intercambias entre Activación y Sincronía (Seis y Ocho de Copas, Gebo, Teiwaz);
  - qué dados de tu pool descartas (Reina de Espadas).
  Quien ataca no puede terminar su turno hasta que el afectado decida; si el afectado está desconectado se resuelve al azar y se le avisa. Isa y La Sacerdotisa (Sincronía) siguen protegiendo.
- **Robos:** quien ataca elige la carta que roba (Siete y Sota de Copas, Perth, Sowulo); el afectado recibe un aviso.

## Última actualización (Ordenar, compra de D6, tomas, runas y cartas nuevas)
- **Runa:** al tocar tu runa (o "Sin runa") se abre su vista con los tres botones de **Manipulación** (1 por turno): `Reemplazar: −1 carta de cada palo`, `Orientación: Descarta Runa`, `Cambiar Runa: −2 cartas del mismo palo`. Se quitó el botón lateral "Manipulación".
- **Ordenar:** el botón lateral muestra los iconos de los 4 palos; eliges el prioritario y tus cartas de Activación y de Sincronía se muestran agrupadas por palo (el prioritario primero, luego Oros, Bastos, Copas, Espadas) y de menor a mayor. Es solo una vista tuya (no afecta a la partida); el icono ✕ la quita.
- **Máximo 3 cartas tomadas por turno** (Toma con dado o con truco de runa). Activar sigue limitado solo por los dados. Los efectos de cartas que "roban sin gastar dado de Toma" no cuentan.
- **Comprar D6:** botón lateral. Cuesta **10 PV** y descartar 1 carta de tu mano de alguno de los palos del Mayor revelado esta ronda (El Mundo: cualquier palo). Añade un D6 permanente al pool (máx. 10); antes de tirar ya cuenta este turno, después desde el siguiente.
- **Mayores nuevos:** La Sacerdotisa (inmune solo al descarte de Sincronía), El Ermitaño (habilidad: eliges cartas del Centro, que se descartan, y robas 1 del mazo por cada una; solo antes de tirar), El Colgado invertido (con 3+ en Activación descartas 1), La Muerte (descartas 3 cartas rivales al azar / toda tu Activación), El Sol (±3 PV), El Mundo (puedes relanzar tu D20 y escoger / no puedes usar tu D20).
- **Efectos contra rivales:** "no puede usar dados D4/D6/D8+", "solo/no puede activar cartas del palo del último Mayor" y las restricciones de Eihwaz/Raidho/Mannaz duran hasta el final del próximo turno del rival. "Solo 1 activación por turno" (Rey de Copas) dura la ronda. Los dados destruidos, robados o descartados vuelven al pool del rival al final de la ronda. El intercambio Activación↔Sincronía forzado lo elige el afectado (salvo el Caballo de Copas, que elige quien ataca) y vale para su próximo turno.
- **Protecciones (trucos):** Fehu (no te roban dados ni cartas), Nauthiz (no reducen ni bloquean tus dados), Isa (no descartan ni cambian de mano tus cartas); duran hasta el inicio de tu siguiente turno. Fehu pasivo protege tus dados siempre.
- **Runas:** nueva tabla de trucos con Requisito D20. Interpretaciones: Kaunaz (próxima activación ×2 y sin "tope 10"), Hagalaz (copiar el resultado de un dado de tu pool en otro), Wunjo (+2 a un dado de tu pool), Laguz (requisito D20 = 1: recuperas 1 carta del descarte), Ingwaz (robas 1 carta extra al inicio de turno; truco: eliges la orientación de un Mayor), Othala (Mayor a Normal y protegido esta ronda), Thurisaz (cuenta como toma pero no gasta dado), Eihwaz/Raidho/Mannaz (restricciones al rival que eliges).

## Intercambios y reserva (actualización)
- **Intercambios con elección explícita:** Gebo (dado del pool ↔ dado de un rival), Algiz (dar carta), Sowulo (robar carta de Sincronía) y Teiwaz (Activación ↔ Sincronía) se usan **solo antes de tirar los dados**. Se te pregunta tu carta/dado, el jugador y el elemento del rival (Fehu protege los dados; Los Enamorados protegen la Sincronía). El intercambio de dados de Gebo vale ya en este turno (se recrean tus figuras) y el rival lo tiene desde su turno.
- Los trucos del D20 que intercambian cartas (Gebo, Algiz, Berkana, Eihwaz, Sowulo) piden igualmente carta propia, jugador y carta del rival, pero necesariamente después de tirar, porque dependen del resultado del D20.
- **Tope de D6r:** base 3. Solo la carta O12 (Caballo de Oros) sube el tope de reserva a 4; las demás ganancias y recuperaciones (O2, La Emperatriz, La Templanza, +1 por ronda) llenan hasta el tope actual. Los D6r de los efectos rivales (E6, E13, Algiz) se roban o ganan hasta ese tope.

## Reserva D6r, límite de Activación y runas (actualización)
- **D6r (dados de reserva):** 3 por jugador, dados físicos de color turquesa que se tiran junto con los demás y se muestran a la derecha. Al seleccionar un dado (ya confirmada la tirada) aparecen botones **+valor / −valor** por cada D6r; gastarlo lo consume (máx. 2 por dado, 3 con Fehu). El resultado puede superar la cara del dado; no baja de 1. Cada ronda se recupera 1 D6r (hasta el tope). Los D6r temporales (cartas O2/O11) duran la ronda.
- **Límite de Activación:** base 3; Wyrd 4; Berkana +1 por ronda (acumulativo); Jara sin límite; cartas B5 (+1) y B10 (+2) y Mayores (El Loco +1/−1, El Juicio +2/−2, mientras tengas su habilidad activa) lo modifican (máx. 5 salvo Wyrd/Berkana/Jara). Si baja, las cartas sobrantes pasan a Sincronía al inicio del turno.
- **Cartas nuevas:** O4/O9/O13 mejoran un dado de tu pool (permanente); C9 recupera tu runa; E10 roba la runa de un rival (sin daño en PV).
- **Mayores:** nuevos efectos de El Loco, El Mago (D8 temporal / dado a D4 por el turno), La Rueda (mejora/empeora un dado del pool hasta fin de ronda) y El Juicio. Sus habilidades las recibe quien tiene 3+ cartas de su palo.
- **Runas:** cada truco del D20 exige el **Requisito D20** de la tabla (se resalta la runa y el D20 cuando se cumple). Cambios: Gebo (pasivo: intercambiar un dado del pool con un rival; truco: intercambio de cartas), Wunjo (D20→D12 con +2), Nauthiz (+1 por ronda acumulativo), Isa (bloquea descartes por dados bajos esta ronda), Jara (sin límite de Activación; truco: carta del Centro a Sincronía), Teiwaz (+1 al límite esta ronda), Berkana (+1 espacio por ronda), Ingwaz (roba 1 carta extra por ronda; truco: elige orientación de un Mayor revelado esta ronda), Wyrd (límite base 4), Fehu (también protege tu runa de ser robada).
- Solo gastan el D20 los trucos que lo usan como dado de Toma o Activación (Thurisaz, Perth, Raidho).
- Interpretación: Kaunaz usa el requisito de la tabla (D20 >= 10) y duplica el resultado (tope 20), aunque su texto menciona <=10.

## Flujo del turno (actualización)
1. **Antes de tirar:** ordenas tus cartas (mover entre Activación y Sincronía). Si Activación está llena, al mover una carta de Sincronía eliges con cuál de Activación se intercambia. **Después de confirmar la tirada no se puede ordenar** hasta tu siguiente turno (solo la habilidad gratuita de El Loco). Ya no existe el movimiento de reacción fuera de turno.
2. **Jugadas:** cada dado hace una sola acción: tomar una carta del Centro o activar una de tu Activación. Si tienes jugadas posibles, es obligatorio hacer al menos una. Una carta recién tomada necesita otro dado para activarse.
3. **Colocación:** toda carta que ganas va a Activación hasta llenarla (3) y el resto a Sincronía (sin elegir).
4. **Descarte** (fase propia; botón "Pasar a descartar" si aún te quedan jugadas). Se hace con los dados sobrantes (un dado por carta) y las cartas de Activación cuyo Descarte sea >= al dado; al tocar un dado se resaltan en rojo.
   - **Sin tomar ni activar:** descarte **obligatorio** de todas las cartas de Activación que cumplan (un dado por carta). Si ninguna cumple, descartas 1 carta a elección (Activación o Sincronía).
   - **Habiendo tomado o activado:** descarte **voluntario**, máximo 2 cartas: al menos una de Activación con su valor de descarte (con dado). Una de Sincronía (sin dado, solo 1) únicamente después de descartar una de Activación, o sola si no hay forma de descartar una de Activación. Si no quieres descartar, terminas el turno.
   - Los descartes voluntarios cuentan para La Muerte. Ya no se descarta nada automáticamente.
5. **Potenciar:** el truco del D20 solo se activa tocando el D20 (botón "Potenciar"); la runa se resalta cuando se puede usar. No hay botón en el zoom de la runa ni en Habilidades.
6. El D6 de orientación se pide en 2 filas de 3 (1-2-3 / 4-5-6).

## Dados físicos (tirada en la vida real)
- No hay botón "tirar": cada dado es una **figura** (D4 triángulo, D6 cuadrado, D8 rombo, D10 pentágono, D12 hexágono, D20 octágono; el d20 personal marcado con P y los temporales con T).
- Tocas una figura y eliges el **valor que sacaste**. Cuando todos tienen valor pulsas **Confirmar tirada** (después ya no se editan).
- Los dados que ganas durante el turno (d6 temporales) o que debes relanzar (La Rueda, Laguz) aparecen como figuras con "?" para indicar su resultado.
- El d6 de orientación de los Mayores también se tira físico: lo indica el anfitrión al iniciar, quien cierra la ronda al revelar el siguiente, y quien reemplaza un Mayor.
- **Resaltados:** al tocar un dado se iluminan las cartas del Centro que puedes tomar y las de tu Activación que puedes activar (borde punteado dorado = posible usando una habilidad). Sin dado seleccionado se ven con brillo suave las jugables con cualquier dado. Tocar una carta resaltada ejecuta la acción; la lupa abre el zoom.
- **Mayores:** brillan en verde si cumples su condición (habilidad pasiva activa) y en rojo si es un perjuicio activo.
- **Descartes:** si no hay jugadas se avisa que debes descartar. Las cartas que se descartarían por tus dados sobrantes se ven atenuadas con "Se descarta". Si no hay ninguna atenuada y no hiciste nada, puedes tocar cualquier carta de tu mano para descartarla.

## Reglas vigentes (actualización)
- **Inicio:** se revela 1 Mayor; el Centro tiene el doble de cartas que jugadores; nadie empieza con cartas en mano (cada jugador sí empieza con 1 runa).
- **Ronda = 3 turnos por jugador:** el orden da 3 vueltas a la mesa y los dados se tiran 1 vez por turno. Tras la tercera vuelta viene la cosecha y la siguiente ronda.
- **Habilidades de Mayor:** se obtienen con **3 o más cartas del palo asignado** (El Mundo: 3+ de cualquier palo; con 2 palos vale cualquiera de los dos). La **condición de victoria** solo da o quita PV al cierre de la ronda. Dagaz las mantiene hasta fin de ronda aunque bajes de 3 cartas. En el zoom se ven por separado: `Cumpliendo/Sin Cumplir` (victoria) y `Habilidad activa/inactiva`.
- **Manipulación (botón "Manipulación", 1 por ronda en total):**
  - Reemplazar un Mayor: descartar 1 carta de cada palo. Wyrd cuenta como 1 carta de cualquier palo (basta con 3 palos).
  - Cambiar orientación: descartar tu Runa (queda en el banco).
  - Cambiar tu Runa: descartar 2 cartas del mismo palo de tu Sincronía y elegir otra del banco.
- **Sin Runa:** no hay pasivos de runa. Se recupera con un 20 natural en el d20 personal (valor de la cara, sin modificadores) o con la Nueve de Copas.
- **Atajos:** Othala voltea un Mayor sin perder la runa; Fehu fuerza un Mayor a Normal sin coste (ambos en "Habilidades", 1/ronda); E10 y E14 roban la Runa de un rival.

## Decisiones donde el diseño no define la regla (fáciles de cambiar)
- Una ronda = 3 vueltas completas a la mesa (no 3 turnos seguidos de un mismo jugador).
- El límite de 1 manipulación por ronda sigue aplicando a las tres vías de coste.
- La condición de La Luna ("runa distinta a la inicial") exige tener runa.
- Al robar una runa con E10/E14, si ya tienes una se te pregunta y la tuya vuelve al banco.
- Mannaz/Ehwaz agregan su d6 temporal solo en el primer turno de cada ronda.
- Condición de La Rueda: d20 personal >= 15 en cualquiera de sus 3 tiradas de la ronda.
- Activar una carta NO la gasta; cada carta se activa como maximo 1 vez por turno.
- Cada d6 de reserva da ±1 (máx. 2 por dado, 3 con Fehu). Los d6 temporales se tiran al ganarlos.
- "Él elige zona" al recibir cartas: se usa la zona preferida del palo. Descartes/robos al rival: al azar.
- PV de Mayores: floor(base / 2^(rondas desde la revelación)), mínimo 1.
- "Pierdes el dado más bajo" (Carro invertido): ese dado no se usa ese turno.
- "Robar 1 dado a un rival" (condición de El Diablo): ninguna carta lo permite todavía.
- Elección de palo de El Mundo / Wyrd: automática (el palo más cercano a 3 cartas).

## Pendiente
- Gebo (pasivo) sin efecto automático.
