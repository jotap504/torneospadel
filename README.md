# Pádel Campo Chico

## Uso local

Abrí Iniciar.cmd en Windows o ejecutá `npm ci`, `npm run build` y `npm start` con Node 24. Abrí http://127.0.0.1:4180 en esa computadora. El proceso debe quedarse abierto. El servidor sirve únicamente dist y la API. Evitá servir la carpeta del proyecto con un servidor estático porque contiene datos privados.

El primer inicio genera accesos.local.json. Los usuarios de Acceso staff son admin y organizador. Cada uno usa el valor de su clave. El tercer valor es interno. No publiques ese archivo. Los cuatro eventos de ejemplo y los cambios se guardan en eventos.local.json. Para empezar sin ejemplos, con el servidor detenido guardá una copia del archivo y reemplazá su contenido por [].

## Carga rápida y sorteos

En **Gestión → Carga rápida**, seleccioná la cancha y, si querés, el horario. La lista abre en pendientes. Al guardar el marcador se mantienen los filtros. En **Jugados** podés corregir resultados de partidos habilitados.

En **Gestión → Gestionar → Sorteo**, el administrador o el organizador puede sortear un premio en un evento en juego o finalizado. Cada inscripto tiene una oportunidad en cada sorteo. Tras confirmar se elige al ganador en el servidor y se publica el premio, nombre, cantidad de participantes y fecha en Resultados. Los sorteos son definitivos. Usá un nombre diferente para cada premio, incluso si se repite el tipo de premio.

## Jornada

Ingresá por **Acceso staff** como **admin** u **organizador**. En **Gestión**, cada torneo activo tiene el botón **Editar torneo**, incluso cuando ya empezó.

Con cualquiera de los dos perfiles, entrá en **Gestión → Gestionar → Inscriptos → Editar** para corregir el nombre, la UF, el celular, la categoría o la pareja. Si cambiás de compañero, revisá cómo quedan las parejas antes de guardar. Una vez publicados los cruces, solo podés intercambiar jugadores entre equipos de la misma zona con partidos pendientes. En Escalera se aplica a la ronda actual. Los partidos jugados conservan sus participantes y marcadores. En parejas fijas los puntos quedan en el equipo.

Podés reprogramar el día y la hora, modificar el costo por persona (0 significa gratis) y ajustar el cupo desde **Gestión → Gestionar → Editar torneo**. Los cambios mantienen las personas inscriptas, sus parejas y los resultados. El formulario indica el mínimo de jugadores según las inscripciones y el formato. Si cerraste la inscripción manualmente, ampliar el cupo no la reabre. Compartí una invitación actualizada para avisar los cambios.

En **Gestión → Gestionar → Editar torneo**, ambos perfiles pueden cambiar el nombre, la descripción y condiciones, el premio, la cantidad de canchas y los niveles admitidos. Solo el administrador decide si la lista es pública. Cuando ya se cargaron resultados, cambiar las canchas conserva los turnos jugados y distribuye los partidos pendientes a partir del siguiente turno. Las canchas quedan bloqueadas al finalizar.

Desde **Gestión → Gestionar → Tabla de inscriptos** podés editar datos y categorías, elegir un compañero en la columna **Pareja** y revisar las filas resaltadas antes de guardar. Si ambos jugadores ya tienen pareja, los compañeros anteriores quedan juntos. Podés deshacer el último cambio de pareja. Antes de publicar partidos también podés sumar varias altas individuales o en pareja en la misma tabla. Si la inscripción en pareja es obligatoria, solo se ofrecen parejas. La carga interna permite sumar gente después del cierre sin reabrir la inscripción web.

Con **Tabla de inscriptos → Armar parejas por categoría** se proponen compañeros entre quienes están sin pareja. Primero coinciden los de igual categoría, por orden de inscripción. Si habilitás una categoría de diferencia, se buscan también compañeros de niveles contiguos para los restantes. Revisá la propuesta, tocá **Aplicar parejas** y ajustá la columna **Pareja** antes de guardar. Las parejas nuevas quedan sin zona.

En **Tabla de inscriptos → Armar partidos por zona** elegí el sistema, las rondas cuando corresponda y los minutos por turno, incluido el cambio de cancha. El horario parte del inicio del torneo. Podés modificar cruces, canchas y horarios antes de publicar. **Publicar partidos** guarda también la tabla, cierra inscripciones y fija las zonas. Desde **Partidos y resultados** podés reprogramar los pendientes. En cada partido elegí **Cargar resultado** o **Corregir resultado** y luego **Guardar resultado**. La posición de cada pareja se recalcula al guardar. Escalera muestra la clasificación individual acumulada y permite corregir la ronda actual. El tablero público consulta los cambios cada 12 segundos. En Escalera se organiza una ronda a la vez. El tablero público muestra la fecha y hora de cada partido. Al mover el inicio del torneo se desplaza toda la programación y al cambiar el número de canchas se recalculan los pendientes.

En **Tabla de inscriptos → Armar zonas por categoría**, elegí un máximo de parejas por zona. Revisá los nombres y tocá **Aplicar propuesta**. Podés modificar las zonas manualmente o restaurar la distribución anterior antes de guardar. La propuesta usa la categoría más alta de cada pareja, agrupa niveles cercanos y evita zonas de una sola pareja. Escalera requiere cantidades pares. Los jugadores sin compañero siguen pendientes.

El resumen de la tabla indica cuántas parejas hay en cada zona. Tocá un nombre en **Sin pareja** o **Sin zona** para ir a su fila. Al ordenar por zona, los pendientes quedan al final. Las parejas nuevas empiezan sin zona. Se puede guardar una organización parcial y completar las zonas antes de publicar los partidos.

En la tabla cada pareja ocupa dos filas juntas. Podés ordenar de 4ta a 7ma o al revés según la categoría más alta de la pareja y, en caso de empate, la del compañero. El orden es solo visual. Escribí la zona una vez por pareja y elegí **Guardar cambios**. Las zonas se conservan al cerrar inscripciones y se bloquean al publicar los partidos.

La lista pública está desactivada por defecto. Al activar **Mostrar «Ver inscriptos» al público**, cualquier visitante puede ver nombres, parejas y jugadores que buscan compañero. En Escalera aparecen las parejas iniciales. Los partidos y sus resultados siguen siendo públicos independientemente de la lista. Solo la organización ve la UF, el celular y el nivel individual.

El nivel se declara por jugador al inscribirse. Seleccioná de 4ta a 7ma, una o varias, o elegí Todas. No se pueden quitar categorías con jugadores ya anotados en ellas. Los eventos anteriores aceptan todas hasta que se editen y conservan las inscripciones previas sin asignarles un nivel.

1. Administración publica eventos y puede cancelarlos antes de publicar los cruces. Ambos perfiles pueden organizar y cargar resultados. El organizador tiene acceso a todos los eventos.
2. El socio elige el evento y completa los datos. El celular debe ser distinto para cada jugador. La UF se declara, no se cruza con el padrón del club. El monto es informativo y el cobro queda a cargo de la organización.
3. Al completarse el cupo o al llegar el horario se bloquean nuevas altas. En Gestión elegí cerrar inscripción para armar zonas. Podés dar de baja inscriptos antes de iniciar. Si la inscripción es obligatoria en pareja, la baja incluye al compañero.
4. Emparejá a quienes quedan solos. Asigná un nombre de nivel o letra de zona a cada pareja. La publicación fija zonas y encuentros. Para Escalera ordená el armado inicial por nivel, se enfrentan de a dos parejas en orden de armado en cada zona.
5. Los turnos se asignan respetando las canchas disponibles y el orden de las rondas. Las duraciones son orientativas. Para 16 jugadores en dos canchas, dos zonas de cuatro parejas dan 12 partidos en seis turnos de 20 minutos, más un margen recomendado de 20 minutos.
6. En Resultados se actualiza el tablero cada 12 segundos. En Gestión cargá y corregí marcadores antes de finalizar. Administración puede reabrir resultados. En Escalera solo se corrige la ronda más reciente.

## Criterios de juego

- Para acortar, un set a cuatro con punto de oro. Si está habilitado el mini tiebreak, en 2–2 se define el encuentro al primero que llega a cinco puntos, incluso 5–4. Ingresá solo esos puntos. Para la tabla equivale a 3–2. Sin mini, gana el primero en llegar al objetivo de cuatro o cinco games. En sets de seis se admite 7–5 o 7–6.
- Todos contra todos otorga tres puntos por victoria. Por puntos suma los games ganados y permite limitar las rondas en zonas pares. Las zonas impares juegan el ciclo completo con descansos. En ambos casos se desempata por diferencia de games y se comparte posición si hay igualdad.
- Escalera suma tres puntos individuales por victoria. Después de cada ronda agrupa de a cuatro por clasificación acumulada dentro de cada zona y minimiza parejas repetidas. En mixto toma dos hombres y dos mujeres según el orden de cada género. Con empates completos conserva el orden de armado. No hay cruces entre zonas ni eliminación directa.

## Publicación pendiente

Usar un proyecto Supabase propio. Ejecutar setup.sql en el editor SQL con el propietario de la tabla. El esquema club se mantiene privado. El servidor usa una conexión PostgreSQL con permisos de propietario y transacciones para evitar sobrecupos. El estado de todo el club se guarda en una fila, adecuado para uso interno de volumen bajo. La base nueva empieza vacía.

Configurar el proyecto Vercel con Vite, comando de compilación npm run build y salida dist. Mantener la función api/club.mjs en la raíz del proyecto bajo api. Definir solo en servidor DATABASE_URL (cadena PostgreSQL del pooler de Supabase en modo transacción con contraseña codificada para URL y TLS verificable), ADMIN_PASSWORD, ORG_PASSWORD y SESSION_SECRET. Usar valores aleatorios independientes de al menos 32 caracteres. Nunca utilizar prefijos VITE_ para estos valores. Los accesos locales no se trasladan. No subir archivos privados ni las pruebas locales.

Antes de invitar socios, probar en una vista previa con datos ficticios, verificar permisos y configurar límites de solicitudes para la API pública y copias de seguridad. Decidir si se requiere validación contra padrón o código privado de socios. La versión actual permite inscribirse a quien tenga la dirección.

## Pruebas

`npm test` verifica reglas y privacidad. Las pruebas de integración generan credenciales, datos y servidores locales temporales. No requieren una cuenta del club ni una conexión a Supabase. Instalá Chromium con `npx playwright install chromium` o indicá la ruta del ejecutable en CHROME_PATH.

- `npm run test:edges` comprueba permisos, cierre, bajas, reapertura, correcciones, cancelación, cupos e inscripciones simultáneas.
- `npm run test:api` ejecuta 375 torneos completos mediante HTTP. Cruza cinco variantes de torneo con tres categorías, cinco formatos de marcador y cinco esquemas de zonas. La cantidad de canchas rota entre 1, 2, 3, 4 y 6. También se puede ejecutar una variante con `node qa/matrix.mjs 20` (Escalera), 00 y 01 (Cancha Abierta) o 10 y 11 (Americano).
- `npm run test:browser` compila la app y recorre siete torneos en Chromium con anchos de celular y escritorio. Prueba los dos roles, el formulario público, la invitación, la asignación de zonas y parejas, la carga de todos los resultados y el tablero público después de recargar.
- `npm run test:all` ejecuta todas las suites. La matriz puede tardar varios minutos.

La clasificación final se determina por zona. En Escalera es individual y en las demás modalidades es por pareja. El cupo para Escalera debe ser múltiplo de cuatro, al igual que la cantidad de jugadores de cada zona.

El logo proviene de la imagen incrustada en la [página 6 del documento sobre Campo Chico](https://www.ravdori.co.il/wp-content/uploads/2021/02/e56180a9a33b3079c1868f0b0674d757c109ecde.pdf#page=6). La portada es una imagen generada.

## Invitaciones para WhatsApp

En Gestión, abrí un evento futuro con inscripción abierta y cupo. Elegí Invitación por WhatsApp. Cada vez que abrís la vista se genera el JPG con los datos actuales y un fondo de IA incluido. Podés cambiar entre dos fondos sin servicios externos. En dispositivos compatibles usá Compartir imagen y elegí WhatsApp. En otros descargá el JPG y adjuntalo manualmente. El enlace a WhatsApp con el texto no adjunta el JPG. En producción el mensaje incluye la URL directa del formulario.

Opcionalmente, para crear fondos originales desde el panel, configurá CLOUDFLARE_ACCOUNT_ID y CLOUDFLARE_AI_TOKEN con permiso de ejecución de Workers AI en el entorno del servidor. Reiniciá el proceso local o volvé a desplegar en Vercel. Se habilita Crear otro fondo con IA. Se envía una descripción genérica de pádel sin datos del club ni de los jugadores. Usá Workers Free para evitar consumos pagos. La cuota es compartida y limitada. El fondo nuevo solo dura hasta salir de la vista, descargá la invitación para conservarla.
