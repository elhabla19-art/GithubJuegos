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
- Sin botón "Activar" en el zoom. **Descartar solo existe cuando estás obligado** (sin jugadas y sin dados sobrantes que fuercen descartes). Si tienes jugadas posibles no puedes terminar el turno sin tomar o activar una carta.
- El D6 de orientación se pide con solo los 6 números.
- Las cartas ya no parpadean: se reutilizan entre renders.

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
- **Habilidades de Mayor:** solo las recibe quien cumple la condición del Mayor (se evalúa en vivo; normal ayuda, invertido perjudica; máx. 2 perjuicios por turno). Dagaz las mantiene hasta fin de ronda aunque dejes de cumplir.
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
