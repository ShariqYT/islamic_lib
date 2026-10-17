import type { Dictionary } from "@/lib/i18n/dictionaries";
import { firstPassDictionary } from "@/lib/i18n/dictionaries/first-pass";

const values = [
  String.raw`IslamicLib — Descubre grabaciones devocionales
Descubre grabaciones devocionales islámicas revisadas, letras, artistas, lanzamientos y listas de reproducción. Conoce a las personas y el significado que hay detrás de cada grabación.`,
  String.raw`Iniciar sesión
Reproducir
Pausar
Reproducir {title}
Compartir
Cerrar
Volver
Siguiente
Anterior
Ver todo
Mostrar todo
Cargando…
Intentar de nuevo
Iniciar sesión
Crear una cuenta
Unirse a la biblioteca
por {name}
{count} grabaciones
1 grabación
Muy pronto
Volver al inicio`,
  String.raw`Idioma
Elegir idioma
Idioma cambiado`,
  String.raw`Navegación principal
Navegación móvil
Abrir el menú de navegación
Cerrar el menú de navegación
Escuchar
Descubrir
Explorar
Tendencias
Nuevos lanzamientos
Corán
Buscar
Estaciones
Creadores
Listas de reproducción
Recordatorios
Ramadán
Grabaciones del Eid
Más
Más páginas públicas
Destacados
Todas las grabaciones
Tendencias actuales
Añadidos recientemente
Leer y escuchar
Encuentra cualquier cosa
Calma, sueño, concentración
Voces verificadas
Selección de la comunidad
Oraciones y dhikr
Fechas hiyri y iftar
Inicia sesión para escuchar, guardar tus favoritos y llevar tu cola contigo en todos tus dispositivos.
Mi biblioteca
Espacio de administración
Instalar la aplicación
Añadir a la pantalla de inicio`,
  String.raw`Inicio de IslamicLib
Buscar en la biblioteca
Cambiar al tema oscuro
Cambiar al tema claro
Administración
Menú de cuenta de {name}
{count} notificaciones sin leer
Escuchando
Para ti
Historial de escucha
Notificaciones
Recordatorios y horarios de oración
Crear
Enviar un nasheed
Mis envíos
Estudio del creador
Configuración de la cuenta
Cerrar sesión
Cerrando sesión…
Oyente
Creador
Moderador
Administrador
Superadministrador`,
  String.raw`Comentarios y correcciones
Menos ruido. Más significado.
Tu próximo momento de calma
empieza aquí.
Encuentra tu sonido
Voces auténticas. Palabras con sentido. Un espacio para bajar el ritmo y escuchar lo importante.
Encuentra lo próximo que vas a escuchar
Descubrir
Comunidad
Información importante
Todas las grabaciones
Tendencias
Nuevos lanzamientos
Estaciones de ambiente
Listas públicas
Corán
Creadores
Nuestro propósito
Enviar un nasheed
Recordatorios
Ramadán y Eid
Consigue la aplicación
Tu biblioteca
Iniciar sesión
Derechos de autor
Informar de un problema de derechos
Privacidad
Condiciones
Creado para escuchar con sentido.`,
  String.raw`Tu espacio. Tu ritmo.
Descubre algo que te acompañe.
Aléjate del ruido. Escúchate.
Encuentra un sonido
para este momento.
Tu nuevo comienzo diario empieza aquí. Descubre grabaciones devocionales islámicas con sentido, encuentra las voces que te gustan y haz sitio para lo que importa.
Encuentra tu sonido
Por qué estamos aquí
Voces auténticas. Palabras con sentido.
Una forma de escuchar realmente distinta.
Un espacio para escuchar con intención
Menos ruido. Más significado.
Bueno para el alma.
Grabación destacada
Abrir la grabación y la letra
Tu nuevo comienzo diario
Un poco más cerca.
Un poco más en calma.
Por qué existe IslamicLib
Voces auténticas y palabras con sentido. Cada grabación se revisa con cuidado, cada letra se presenta en su propia escritura y hay un rincón tranquilo para el Corán y tus recordatorios diarios. Una forma de escuchar realmente distinta.
Explorar la biblioteca
Elige tu próximo capítulo
Sigue tu curiosidad.
Todas las grabaciones
Tendencias actuales
Nuevos lanzamientos
Listas de reproducción
Reproducidas una y otra vez, por algo será
Tu próximo descubrimiento
Ver todas las grabaciones
Las cosas buenas requieren un poco de cuidado
Una pequeña pausa para escuchar.
Se está preparando una nueva colección.
Las grabaciones no están disponibles temporalmente. Inténtalo de nuevo en un momento.
Estamos conectando la biblioteca. Las grabaciones revisadas aparecerán aquí cuando el catálogo esté listo.
Nuestras primeras grabaciones revisadas estarán pronto. Vuelve para descubrir qué escuchar después.
Conoce la biblioteca
Revisados recientemente
Grabaciones añadidas recientemente
Las voces detrás de las grabaciones
Conoce a los artistas
1 grabación destacada
{count} grabaciones destacadas
Explorar el catálogo completo
Grabación destacada
Selección para escuchar
Reproducir selección
Estaciones de ambiente
Pulsa para elegir un estado de ánimo
Todas las estaciones
Más por descubrir
El Noble Corán
Lee, escucha y reflexiona.
Las 114 suras, con traducciones en diez idiomas, significado palabra por palabra, tafsir y recitación verso a verso.
Abrir el Corán
Recordatorios y aleyas
Aleya diaria, horarios de oración y recordatorios amables.
Programa recordatorios para el dhikr, la lectura o una pausa para escuchar con atención: te acompañarán donde vayas.
Configurar recordatorios
Más conexión. Menos desplazamientos.
Más que una lista de reproducción.
Un momento para ti.
Descubre las voces, las historias y las palabras detrás de cada grabación.
Conoce las voces
¿Buscas algo? Busca grabaciones, artistas y letras`,
  String.raw`Ramadán mubarak
Día {day} · horarios del suhur y el iftar, nasheeds de Ramadán y tu lectura completa
Los diez mejores días del año
Hoy es el día de Arafat
Día {day} de Dhul-Hiyya
¡Eid mubarak!
Eid al-Adha mubarak
Celebra con la lista de reproducción del Eid`,
  String.raw`COLECCIÓN ISLAMICLIB
Descubre un sonido
que te llegue al corazón.
Grabaciones revisadas, créditos cuidados y las palabras que acompañan cada escucha. Empieza por lo que te haga bien hoy.
Buscar título, artista o letra
Escucha con atención.
Cada grabación pública se revisa antes de entrar en la colección.
Cómo funciona nuestra revisión
Explorar la colección
Todas las grabaciones
Filtrar por tipo de grabación
Todos los tipos
Nasheeds
Naats
CATÁLOGO PÚBLICO
A TU RITMO
Un buen lugar para empezar
Grabaciones en {language}
Una colección en crecimiento
Los naat estarán disponibles pronto.
Todavía no hay grabaciones de naat revisadas en la colección pública.
Ninguna grabación coincide con estos filtros.
Prueba otro tipo de grabación, idioma o filtro de sonido.
Pautas para los naat
No se permiten instrumentos en los naat.
Comprueba que la grabación siga estas pautas; los envíos se revisan antes de publicarse.
Compruébalo durante la revisión.
Las grabaciones se revisan antes de publicarse.
Filtrar por idioma
Todos los idiomas
Filtrar por sonido
Sonido
Cualquier sonido
Grabaciones publicadas`,
  String.raw`Se normalizan los signos vocálicos árabes y las formas habituales de las letras. Si no hay resultados exactos, se buscan grafías similares en las 300 grabaciones públicas más recientes.
Buscar letras aprobadas
Palabra o frase de la letra
Cualquier artista
Cualquier álbum
Todos los idiomas
Cualquier sonido
Tipo de grabación
Todos los tipos
Nasheed
Naat
Cualquier estado de ánimo
{count} activo(s)
Quitar el filtro {name}
Buscar listas para «{query}»
Resultados de búsqueda
La colección no está disponible temporalmente.
Vuelve a buscar en un momento.
Algunos filtros de búsqueda no son válidos.
Actualízalos e inténtalo de nuevo.
Encuentra lo próximo que vas a escuchar
DESCUBRIR
GRABACIONES PÚBLICAS
Encuentra lo que buscas
Busca en la
colección.
Busca grabaciones revisadas por título, artista, álbum, letras aprobadas, idioma o fecha de lanzamiento.
Buscar título, artista, álbum o transliteración
Buscar título, artista, álbum o transliteración
Buscar
Filtros y orden
Letras, artista, álbum, tipo, idioma, sonido, estado de ánimo, fechas de lanzamiento
Letras
Artista
Álbum
Idioma
Sonido
Estado de ánimo u ocasión
Publicado desde
Publicado hasta
Ordenar por
Más recientes primero
Título A–Z
Restablecer filtros
Aplicar filtros
{count} grabaciones
1 grabación
Resultados para «{query}» en el catálogo público aprobado
Catálogo público aprobado
Ninguna grabación publicada coincide con esos filtros.
Prueba una frase más corta, revisa la ortografía o quita un filtro.`,
  String.raw`Estación {title}
{count} grabaciones mezcladas · la reproducción automática continuará
Esta estación aún está tranquila
Todavía no se han añadido grabaciones.
No se pudo cargar esta estación.
Esta página supera la última grabación.
Vuelve a la primera página para seguir escuchando.
Primera página
La estación se toma un pequeño descanso.
Preparando estaciones
Grabaciones revisadas y etiquetadas por nuestro equipo
DESCUBRIR
ESTACIONES DE AMBIENTE
Pulsa para elegir un estado de ánimo
Estaciones para
cada momento.
Elige un estado de ánimo y las grabaciones revisadas seguirán sonando en un orden aleatorio cuidadosamente preparado. Cuando se termine la estación, la escucha continuará con nasheeds similares.
Estación
Colección
Reproducir
Reproducir estación
Reproducir todo
Temporadas y celebraciones
Colecciones de Ramadán y Eid, seleccionadas entre las grabaciones etiquetadas por los revisores.
Modo Ramadán
Todas las estaciones
Estación de ambiente
Colecciones de temporada
Tras mezclar, la reproducción automática continúa con nasheeds similares
En esta estación
En esta colección
{count} grabaciones revisadas
Esta estación aún está tranquila.
Las grabaciones aparecerán cuando los revisores las etiqueten. Mientras tanto, explora toda la colección.
Explorar nasheeds
Calma
Voces suaves para un corazón en paz.
Sueño
Nasheeds lentos y suaves para terminar el día.
Concentración
Grabaciones estables para estudiar, trabajar y reflexionar.
Infantil
Nasheeds alegres y sencillos para los oyentes más jóvenes.
Ramadán
Nasheeds para el mes bendito: suhur, iftar y las últimas diez noches.
Eid
Nasheeds alegres para Eid al-Fitr y Eid al-Adha.`,
  String.raw`Esta descarga no está disponible ahora. Inténtalo de nuevo en un momento.
Preparando la descarga…
Descargar
Descargar archivo de audio
Iniciando descarga
La persona que subió el archivo permite descargarlo para escucharlo de forma privada.
por
De
Traducción
Encuentra lo próximo que vas a escuchar
GRABACIÓN
APROBADA PARA ESCUCHAR
Nasheed en {language}
Naat en {language}
Duración
Publicado
Idioma
Letra
Sincronizada
Incluido
Créditos
Informar de un problema de derechos sobre esta grabación
Palabras
Las líneas avanzan con la grabación. Selecciona una línea para saltar a ese punto.
La letra de esta grabación y, cuando esté disponible, su traducción.
Apoya a {name}
Compartir esta línea`,
  String.raw`Reproductor de audio
Abrir lo que suena: {title} de {artist}
A continuación, {count} en la cola
Cerrar el reproductor y vaciar la cola
Paneles del reproductor
Vistas de reproducción actual
Letras, cola y detalles
Panel del reproductor
Cerrar panel
A continuación
{count} grabaciones · quedan {time}
No hay nada en la cola después de esta grabación
Mezcla activada: la siguiente grabación se elegirá al azar de esta lista.
Añade grabaciones con Reproducir a continuación o Añadir a la cola desde el menú de cualquier pista.
Reproducido anteriormente
Mezclar
Vaciar
Conectando…
Almacenando en búfer…
Reproduciendo
Reproduciendo ahora
En pausa
Abrir lo que suena
Cerrar lo que suena
Letra
A continuación
Acerca de
Pista siguiente
Pista anterior
Cerrar reproductor
Reproducción automática
Cuando termine la cola, continuarán nasheeds similares.
La reproducción se detendrá cuando termine la cola.
Iniciar una estación
Encuentra algo para añadir
Transmitir
Transmitiendo`,
  String.raw`Grabaciones completas con letras sincronizadas
Tu cola y tu posición te acompañan en todos tus dispositivos
Favoritos, listas de reproducción e historial de escucha
Inicia sesión para escuchar
Necesitas una cuenta gratuita de IslamicLib para escuchar {title}.
Necesitas una cuenta gratuita de IslamicLib para escuchar.`,
  String.raw`Página {page} de {pages}
Anterior
Siguiente
Página anterior
Página siguiente
Página {page}`,
  String.raw`Tu inicio de escucha
Estudio del creador
Un poco de espacio para lo que importa
TU ESPACIO
HAZLO TUYO
TU ESTUDIO
Resumen
Nasheeds que te gustan
Tus listas de reproducción
Álbumes guardados
Siguiendo
Para ti
Historial de escucha
Notificaciones
Recordatorios
Enviar un nasheed
Mis envíos
Configuración de la cuenta
Tus lanzamientos
Estadísticas de escucha
Perfil del creador
Nuevo envío
Estado de revisión
Volver a descubrir`,
  String.raw`Lee · Escucha · Reflexiona
El Noble
Corán.
Todas las suras en árabe original, con transliteración, traducciones en {count} idiomas, significado palabra por palabra, tafsir, recitación verso a verso y modo de memorización.
Empieza con Al-Fatiha
Recordatorios diarios
Suras
Aleyas
Traducciones
Recitación
Todas las suras
Sura {number}
Mequí
Medinense
{count} aleyas
Escuchar la sura
Pausar la recitación
Reanudar la recitación
Traducción
Transliteración
Palabra por palabra
Seguir la recitación
Memorizar
Ir a la aleya
Ir
Tafsir
Sura anterior
Sura siguiente
Recitación · Mishary Alafasy
Leer en contexto`,
  String.raw`Planificador de lectura completa
Completa todo el Corán a tu propio ritmo.
Elige cuántos días. Cada día tendrás una parte igual del mushaf, empezando al principio de una página.
días
días · un juz por día
Aproximadamente {pages} páginas al día
Empezar mi plan
Lectura completa · plan de {days} días
Lectura completa terminada.
Día {day} de {days}
Al día
{count} días de retraso
{count} días de adelanto
Parte de hoy
Ponerte al día
Adelantar lectura
Páginas {from}–{to}
Leer ahora
Marcar como leído
Todas las partes
Restablecer el plan
Has leído todo el Corán.
Alhamdulillah. Empieza un plan nuevo cuando quieras.
Nuevo plan`,
  String.raw`Memorizar
Escucha cada aleya unas cuantas veces y después la sección completa. Oculta el texto para ponerte a prueba.
Aleyas
a
Repetir cada aleya
Repetir la sección
Ocultar el árabe hasta que toque
Empezar a memorizar
Detener la sesión`,
  String.raw`Elegir una ciudad
Cálculos y alertas
Ver los horarios de oración de hoy
Los horarios se calculan en este dispositivo según tu ubicación; nunca sale del navegador.
Encontrar la qibla
Elige tu ubicación para ver la dirección de la Kaaba. En el móvil, la brújula gira contigo.
Usar la brújula del móvil
Detener la brújula
Estás orientado hacia la qibla.
Dirección de la Kaaba, en sentido horario desde el norte geográfico.
A {km} km de La Meca
Recordatorios · Aleyas · Oraciones
Pequeños recordatorios,
una luz que perdura.
Una aleya y una súplica del Corán cada día, horarios de oración según tu ubicación, un contador de dhikr discreto y recordatorios amables para volver a lo importante.
Hoy
Cambia cada medianoche, estés donde estés.
Tus recordatorios
Suenan con IslamicLib abierto, en segundo plano si lo activas y en cualquier lugar al añadirlos a tu calendario.
Horarios de oración
Se calculan en tu dispositivo.
Qibla
En directo en móviles con brújula.
Contador de dhikr
Toca el círculo para contar. El recuento se guarda en este dispositivo.
Leer el Corán
Ramadán y Eid
Recordatorios en segundo plano
Usar mi ubicación
o elegir una ciudad
Cambiar
Próxima oración`,
  String.raw`Horarios de suhur e iftar
Elige tu ubicación para ver cuándo termina el suhur y empieza el iftar con una cuenta atrás en directo. Los datos se quedan en este dispositivo.
Relacionado
Horarios de oración y recordatorios
Planificador de lectura completa
Hoy
Modo Ramadán
Calendario hiyri
El mes de la misericordia
Ramadán
y Eid.
La fecha hiyri de hoy, suhur e iftar con cuenta atrás en directo, fechas importantes del año y nasheeds de temporada: todo se calcula en tu dispositivo.
El año que viene
Ayuno de hoy
Horario de ayuno de hoy
Fin del suhur
Iftar
Para el iftar
Para que termine el suhur
Nasheeds de Ramadán
Lista de reproducción del Eid`,
  String.raw`Tu espacio
Solo para ti`,
  String.raw`Tu inicio de escucha
Qué bueno verte de nuevo.
Qué bueno verte de nuevo.
Inicia sesión para volver a tu biblioteca y a los artistas que sigues.
¿Eres administrador?
Iniciar sesión en administración
Iniciar sesión
TE DAMOS LA BIENVENIDA
Correo electrónico
Contraseña
¿Olvidaste la contraseña?
¿Nuevo en la biblioteca?
Crear una cuenta`,
  String.raw`UN PEQUEÑO DESVÍO / 404
¿Te has desviado un poco?
Encuentra el camino de vuelta.
Es posible que esta página se haya movido o que la grabación ya no esté disponible. Aún quedan muchas cosas por descubrir.
Explorar nasheeds
Buscar en la biblioteca
Tomemos aire
Una pequeña pausa.
La historia no termina aquí.
No se pudo cargar esta parte de la biblioteca. Comprueba la conexión e inténtalo de nuevo. Esta pantalla no modificó tu cuenta ni tus elementos guardados.
Volver a descubrir`,
  String.raw`Verificado
Puesto {rank}
Más voces
Explorar
Ir a una sección de la biblioteca
Tendencias actuales
Novedades de la biblioteca
Lo que escucha la gente
Últimas grabaciones revisadas
Clasificación completa
Ver todo
Grabaciones populares
Nuevas grabaciones
Categorías
Explorar por idioma
Creadores
Las voces detrás del trabajo
Todos los creadores
Clasificación de tendencias
Grabaciones a las que vuelven los oyentes
Nuevos lanzamientos
Álbumes revisados recientemente
Listas de reproducción
Colecciones creadas por oyentes
Corán
Lee y escucha por sura
Todo
Catálogo público completo`,
  String.raw`Solo voces
Voces con daf
Con instrumentos
Nasheeds solo vocales
Nasheeds con daf
Nasheeds con instrumentos
Sonido y estado de ánimo`,
  String.raw`Informar de un error
Informar de un error en la aleya {ref}
Sugerir una corrección
Ayúdanos a corregirlo
Cuéntanos qué está mal. Nuestro equipo revisa cada informe y corrige los errores verificados.
Acerca de
¿Qué necesita atención?
¿Qué está mal?
Describe el error: por ejemplo, una palabra incorrecta, un verso que falta o una traducción que cambia el significado.
Corrección sugerida
Escribe el texto correcto si lo sabes. Indicar una fuente (mushaf, tafsir o libro) nos ayuda a verificarlo.
Opcional
Correo para responderte
Solo si quieres que hagamos un seguimiento. Los oyentes con sesión iniciada reciben avisos automáticamente.
Si has iniciado sesión, recibirás una notificación cuando se resuelva el informe.
Enviar informe
Enviando…
Gracias: se ha enviado tu informe
JazakAllahu khayran. Un revisor lo comprobará pronto.
No se pudo enviar el informe
Describe el problema con al menos 10 caracteres.
Cancelar
Enviar otro informe
Tu informe está en manos de nuestros revisores
Comentarios y correcciones
Ayúdanos a mantener la precisión
¿Has encontrado un error en una aleya, una traducción, una nota de tafsir o la letra de un nasheed? Cuéntanoslo: para nosotros es muy importante que sean precisas las palabras de Allah y las alabanzas a Su Mensajero ﷺ.
Cómo funciona la revisión
Cada informe pasa a la cola que revisan nuestros editores.
El texto coránico y las traducciones se contrastan con un mushaf y traducciones publicadas de confianza antes de hacer cambios.
Si has iniciado sesión, te avisaremos cuando se resuelva tu informe.
Consejo: también puedes informar de una aleya con el botón de bandera junto a ella en el lector del Corán o de la letra en cualquier página de nasheed.
Comentarios generales
Texto coránico (árabe)
Traducción
Tafsir
Letra o traducción
Título, artista o créditos
Calidad de audio o archivo incorrecto
Horarios de oración o recordatorios
Problema del sitio web
Otra cosa`,
].join("\n").split("\n");

values.push('Guía de oración', 'Dúas y reflexión diaria');

export const es: Dictionary = firstPassDictionary(values);
