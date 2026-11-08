# 🎉 Jaleo Party

Juego de fiesta estilo «party game» para jugar con amigos: un ordenador o una tele hace de **pantalla grande** y cada jugador usa su **móvil como mando** entrando en una web. Usa los sensores del móvil (acelerómetro y giroscopio), la vibración y un locutor con voz sintética que se mete con vosotros.

**Jugar:** https://jaleo-party-gav.web.app

## Cómo se juega

1. En el ordenador/tele abre la web y pulsa **«Esta es la pantalla»** → **Crear sala**. Pon pantalla completa y sube el volumen.
2. Cada jugador escanea el **QR** con el móvil (o entra en `/play.html` y escribe el código de 4 letras).
3. El primero en entrar es el 👑: elige desde su móvil un **Modo fiesta** (5, 8 o todos los juegos al azar, con clasificación final) o un juego suelto. También se puede elegir con el ratón en la pantalla grande.
4. Antes de cada juego salen las instrucciones; cuando todos pulsan «¡Listo!» empieza.

Atajos en la pantalla grande: `Espacio` salta la espera, `Esc` cancela el minijuego actual. Clic en un jugador del lobby para echarlo.

## Minijuegos (20)

| | Juego | Tipo | Mecánica |
|---|---|---|---|
| 🧊 | Sumo sobre Hielo | Todos contra todos | Inclina el móvil para patinar en una pista que encoge y embiste a los demás al agua |
| 🤠 | Duelo al Amanecer | Todos contra todos | Móvil en la cadera; al ver «¡FUEGO!» desenfunda de un tirón. Cuidado con «¡FUET!» |
| 🍾 | Champán Ruso | Todos contra todos | Agita para meter presión y descorcha antes de que explote (límite secreto) |
| 💣 | La Bomba | Todos contra todos | Patata caliente: supera una prueba en el móvil y endósale la bomba a alguien |
| 🏃 | 100 Metros Vallas | Todos contra todos | Alterna IZQ/DER para correr y da un tirón al móvil para saltar vallas |
| 🎨 | Daltónico | Todos contra todos | Efecto Stroop: ¿color de la tinta o lo que pone? Los botones también mienten |
| 🏎️ | Autos Locos | Todos contra todos | El móvil es el volante: esquiva conos, vacas y patrullas y coge birras |
| 🎣 | La Pesca | Todos contra todos | Tirón para lanzar, tirón para enganchar y girar el móvil para recoger sin romper el sedal |
| 💰 | El Atraco | Todos contra todos | Gira el móvil como la rueda de una caja fuerte guiándote por la vibración y el «caliente/frío» |
| 🗣️ | El Berrido | Todos contra todos | Tu cohete sube cuanto más gritas al micro: mantenlo dentro del túnel |
| 🚀 | La Avaricia | Todos contra todos | El multiplicador sube hasta que el cohete explota: salta a tiempo para cobrar |
| 🧟 | Apocalipsis en el Bar | Cooperativo | El móvil es una pistola (giroscopio): apunta a la tele, toca para disparar, agita para recargar |
| 🍹 | Barra Libre | Cooperativo | Cada uno tiene unas botellas: echad los ingredientes en orden y agitad para servir |
| 🧠 | Simón Borracho | Cooperativo | Repetid entre todos una secuencia de colores repartidos entre los móviles |
| 🪢 | Tira y Afloja | Por equipos | Agita el móvil como un loco para ganar la cuerda. Al mejor de 3 |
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
  js/play.js        unión a la sala, sensores y mando
  js/games/*.js     un archivo por minijuego (parte de pantalla + parte de mando)
```

Estructura en la base de datos: `rooms/{CÓDIGO}/` con `state` (fase y juego), `players`, `in` (entrada continua de cada móvil), `ev` (eventos sueltos de los móviles) y `g` (datos del minijuego: `pub` para todos, `priv/{jugador}` privados, `buzz` para vibrar).

### Añadir un minijuego

Crea `public/js/games/mijuego.js` exportando `{ id, name, emoji, tag, min, desc, how, host(H), ctrl(C) }` y añádelo en `games/index.js`. Mira `daltonico.js` como ejemplo sencillo.

## Desarrollo y despliegue

```bash
# probar en local (http://localhost:5173/host.html)
python -m http.server 5173 --directory public

# publicar web y reglas de la base de datos
firebase deploy --only hosting,database
```

Para probar los sensores desde el móvil hace falta HTTPS, así que lo más cómodo es desplegar y abrir la URL pública.
