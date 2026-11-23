# Reglas generales del backend
El backend está pensado como contenedor del dominio del negocio.

Se consta de dos juegos, uno estilo pasapalabra y otro de preguntas y respuestas.
Cada juego debe ser de carácter diario, donde todos los usuarios obitienen el mismo
juego (palabras o preguntas) en el día.

Para obtener las palabras y preguntas diarias, se hacen consultas a `ms-conector`
( A partir de ahora "conector"). Por cada consulta subsecuente, se asume
que el conector obtendrá una respuesta diferente, por lo que se la
deberá persistir en memoria durante un día entero. El horario al que se realizan
los cambios en el juego puede ser cambiado en la configuración de la aplicación.
Se puede optar por un horario predeterminado como las 00:00 horas en Argentina.

Si bien se asume que actualmente el conector se encarga tanto de la generación
de palabras para el pasapalabra como de las preguntas para la trivia, se presume
que esto puede cambiar a futuro, por lo cual se requiere tratar al servicio del conector
como dos servicios diferentes desde el punto de vista del backend.

Se debe tener en cuenta el caso de que haya un juego vigente durante el horario de
actualización. En ese caso, el juego debería seguir funcionando con los datos del día
anterior. Es decir, una vez creado un juego (el jugador inició la partida), las palabras
o preguntas para ese juego NO deben cambiar.

Ambos juegos son temporizados, por lo cual solamente se pueden obtener respuestas
de los usuarios dentro de dicho período de tiempo. En el caso de ambos juegos,
se opta por diferentes estrategias a la hora de la obtención de las respuestas,
por lo que en las secciones correspondientes para cada juego se ahondará en esto.

Ningún jugador puede crear más de una partida por modalidad durante el día. Entiéndase "día"
como el horario al cual se actualizan los roscos y las trivias.

Ambos juegos poseen diferentes leaderboards: día, semanal y global (históricos)

# Reglas para Pasapalabra

## Modalidades de juego
- Rosco completo (todas las letras obtenidas del conector).
- Rosco reducido (mitad de las letras obtenidas del conector)

Es importante resaltar que las letras del rosco reducido se deben obtener con otra
consulta al conector. NO deben ser conseguidas a partir de una misma consulta, de lo
contrario el rosco reducido duplicaría las palabras del otro rosco.

## Interacción con el usuario
- Un jugador inicia una partida de una de las dos modalidades.
- El juego le muestra la primera letra con la definición de la palabra.
- El jugador tiene 3 opciones:
    - Responder (escribe una palabra)
    - Pasar (continúa a la siguiente palabra)
    - Pedir pista obtiene una letra aleatoria)

Solamente se pueden obtener 3 pistas en total por juego.

## Manejo del tiempo
- El temporizador es único y fijo para la totalidad de las palabras.
- El tiempo total se calcula por 6 segundos multiplicado por la cantidad de letras
    en el rosco.
- Para los perdedores, se asume que acumularon todo el tiempo de juego.

## Manejo de los leaderboards
El leaderboard se maneja con los siguientes criterios, ordenados de mayor a menor
jerarquía. En caso de que el criterio de mayor jerarquía sea suficiente, se ignora
el resto. En caso de empate, se opta por el siguiente, y así sucesivamente.

- Cantidad de roscos completados. Más roscos, mejor puesto.
- Cantidad de tiempo acumulado. Menos tiempo, mejor puesto.
- Cantidad de palabras correctas. Más correctas, mejor puesto.
- Cantidad de palabras incorrectas. Menos incorrectas, mejor puesto.
- Cantidad de intentos. Menos intentos, mejor puesto.
- Cantidad de pistas utilizadas. Menos pista utilizadas, mejor puesto.

## Glosario

Términos necesarios para evitar ambigüedades

### Intento 
Cada vez que se pide obtener la respuesta de una palabra, sin importar si el jugador optó
por responderla o si decidió "pasar"

### Palabra incorrecta
Palabra que se haya escrito de forma errónea por el jugador. Las palabras a la cuales
NO se les haya escrito una respuesta NO se consideran erróneas, sino "sin responder",
sin importar si el juego finalizó o no.

## Otras consideraciones
- El tiempo acumulado para un jugador que no haya completado un rosco (es decir, que
no haya respondido todas las palabras correctamente) se asume que es el tiempo total de la
partida. Esto es para evitar que un jugador abuse del criterio del tiempo acumulado para
mejorar sus resultados en el leaderboard.

# Reglas para Trivia

## Manejo del tiempo
- Se tendrá un tiempo de 20 segundos para responder cada pregunta.
- Se debe tener en cuenta de que el tiempo restante de preguntas anteriores no se acumula,
por lo cual si el jugador respondió antes la pregunta, ese tiempo se descarta.
