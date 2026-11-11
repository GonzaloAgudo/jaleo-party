# 🎉 Jaleo Party

Juego de fiesta estilo «party game» para jugar con amigos: un ordenador o una tele hace de **pantalla grande** y cada jugador usa su **móvil como mando** entrando en una web. Usa los sensores del móvil (acelerómetro y giroscopio), la vibración y un locutor con voz sintética que se mete con vosotros.

**Jugar:** https://jaleo-party-gav.web.app

## Cómo se juega

1. En el ordenador/tele abre la web y pulsa **«Esta es la pantalla»** → **Crear sala**. Pon pantalla completa y sube el volumen.
2. Cada jugador escanea el **QR** con el móvil (o entra en `/play.html` y escribe el código de 4 letras).
3. El primero en entrar es el 👑: elige desde su móvil un **Modo fiesta** (5, 8 o todos los juegos al azar, con clasificación final), el **Modo tablero** o un juego suelto. También se puede elegir con el ratón en la pantalla grande.
4. Antes de cada juego salen las instrucciones; cuando todos pulsan «¡Listo!» empieza.

Atajos en la pantalla grande: `Espacio` salta la espera, `Esc` cancela el minijuego actual. Clic en un jugador del lobby para echarlo.

## Modo tablero: La Ruta del Jaleo

Camino de 30 casillas; gana el primero en llegar a la meta. Cada ronda:

1. Se juega un minijuego rápido al azar.
2. Según el puesto se gana un extra para el dado: 1º +3, 2º +2, 3º +1. Quien vaya último en el tablero recibe +1 de consuelo.
3. Por orden de clasificación, cada uno tira el dado **agitando el móvil** (o pulsando TIRAR) y avanza.
4. Casillas especiales: 🍺 avanzas 3 · 🕳️ retrocedes 3 · 🔀 te cambias con quien elijas · 🎰 tragaperras (efecto al azar) · 🚓 pierdes el próximo dado · ⭐ vuelves a tirar · 🧲 los que van delante retroceden 2.

## Minijuegos (25)

| | Juego | Tipo | Mecánica |
|---|---|---|---|
| 🧊 | Sumo sobre Hielo | Todos contra todos | Inclina el móvil para patinar en una pista que encoge y embiste a los demás al agua |
| 🤠 | Duelo al Amanecer | Todos contra todos | Móvil en la cadera; al ver «¡FUEGO!» desenfunda de un tirón. Cuidado con «¡FUET!» |
| 🍾 | Champán Ruso | Todos contra todos | Agita para meter presión y descorcha antes de que explote (límite secreto) |
| 💣 | La Bomba | Todos contra todos | Patata caliente: supera una prueba en el móvil y endósale la bomba a alguien |
| 🏃 | 100 Metros Vallas | Todos contra todos | Alterna IZQ/DER para correr y da un tirón al móvil para saltar vallas |
| 🎨 | Daltónico | Todos contra todos | Efecto Stroop: ¿color de la tinta o lo que pone? Los botones también mienten |
| 🚩 | Banderazo | Todos contra todos | Sube y baja la bandera roja y la azul según las órdenes (con trampas); 3 vidas |
| 🚪 | El Portero | Todos contra todos | Cuenta la gente que entra y sale de la discoteca y acierta el número |
| ⏱️ | Reloj Interno | Todos contra todos | Para el crono a ciegas en el segundo exacto |
| 🔍 | Encuentra al Raro | Todos contra todos | Busca el único dibujo distinto y toca su posición en el móvil |
| 🏎️ | Autos Locos | Todos contra todos | El móvil es el volante: esquiva conos, vacas y patrullas y coge birras |
| 🎣 | La Pesca | Todos contra todos | Tirón para lanzar, tirón para enganchar y girar el móvil para recoger sin romper el sedal |
| 💰 | El Atraco | Todos contra todos | Gira el móvil como la rueda de una caja fuerte guiándote por la vibración y el «caliente/frío» |
| 🗣️ | El Berrido | Todos contra todos | Tu cohete sube cuanto más gritas al micro: mantenlo dentro del túnel |
| 🚀 | La Avaricia | Todos contra todos | El multiplicador sube hasta que el cohete explota: salta a tiempo para cobrar |
| 🧟 | Apocalipsis en el Bar | Cooperativo | El móvil es una pistola (giroscopio): apunta a la tele, toca para disparar, agita para recargar |
| 🍹 | Barra Libre | Cooperativo | Cada uno tiene unas botellas: echad los ingredientes en orden y agitad para servir |
| 🧠 | Simón Borracho | Cooperativo | Repetid entre todos una secuencia de colores repartidos entre los móviles |
| 🪢 | Tira y Afloja | Por equipos | Agita el móvil como un loco para ganar la cuerda. Al mejor de 3 |
| 💞 | Almas Gemelas | Social | Por parejas: contestad en secreto «¿playa o montaña?» y sumad si coincidís |
| 🫵 | ¿Quién es Más Probable? | Social | Votación secreta con preguntas incómodas; puntos por coincidir con la mayoría |
| 🤥 | Farol | Social | Inventa una respuesta falsa a un dato real y caza la verdad entre las mentiras |
| 🕵️ | El Impostor | Social | Todos tienen una palabra secreta menos uno. Hablad, sospechad y votad |
| ✏️ | Garabatos | Social | Dibuja en el móvil (se ve en directo en la tele) y los demás adivinan escribiendo |
| 🤐 | Palabra Prohibida | Social | Explica palabras sin decir las prohibidas mientras un censor te vigila |

Si un móvil no da sensores o micrófono (o pruebas en ordenador), cada juego muestra botones de emergencia. El Berrido pide permiso de micrófono al pulsar «¡Listo!».

## Tecnología

- Web estática sin compilación: HTML + CSS + JavaScript (módulos ES).
- **Firebase Realtime Database** para la sala en tiempo real y **Firebase Hosting** para publicarla.
- La pantalla grande es la autoridad: ejecuta la lógica y la física; los móviles envían toques y sensores.
- Los juegos de reflejos usan el reloj del servidor (`.info/serverTimeOffset`) para que todos vean el estímulo a la vez y la medición sea justa.

```
public/
  index.html        portada
  host.html         pantalla grande
  play.html         mando (móvil)
  css/style.css
  js/fb.js          configuración de Firebase
  js/util.js        utilidades, sonidos y locutor
  js/host.js        sala, lobby, intro, resultados y podio
  js/board.js       modo tablero
  js/play.js        unión a la sala, sensores y mando
  js/games/*.js     un archivo por minijuego (parte de pantalla + parte de mando)
```

Estructura en la base de datos: `rooms/{CÓDIGO}/` con `state` (fase y juego), `players`, `in` (entrada continua de cada móvil), `ev` (eventos sueltos de los móviles) y `g` (datos del minijuego: `pub` para todos, `priv/{jugador}` privados, `buzz` para vibrar).

### Añadir un minijuego

Crea `public/js/games/mijuego.js` exportando `{ id, name, emoji, tag, min, desc, how, host(H), ctrl(C) }` y añádelo en `games/index.js`. Mira `daltonico.js` como ejemplo sencillo.

## Desarrollo y despliegue

```bash
# probar en local sin caché (http://localhost:5173/host.html)
python tools/devserver.py 5173

# publicar web y reglas de la base de datos
firebase deploy --only hosting,database
```

Para probar los sensores desde el móvil hace falta HTTPS, así que lo más cómodo es desplegar y abrir la URL pública.
