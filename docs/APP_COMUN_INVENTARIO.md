# Pantallas comunes hoy: inventario de la app (versión 1.5)

Hecho el 2-dic-2026 leyendo el código. Es lo que **no se puede perder** al rediseñar Noticias, Perfil, Racha, Hazte
Titular, la bienvenida, la búsqueda global y el ícono de la app (`docs/REDISENO_V2.md`, paso 5). Lo marcado con ⚠ es
débil, falso o no funciona hoy; el rediseño lo arregla o lo quita.

## Noticias · `NoticiasScreen.tsx`, `NewsDetailScreen.tsx`, `services/wordpressApi.ts`

- **Dónde vive:** es la tercera pestaña de la barra. ⚠ Un interruptor remoto (`_meta/wallpapers.enabled`) la cambia por
  Wallpapers. **Decisión del dueño (2-dic-2026): por ahora no hay Wallpapers; la tercera pestaña es Noticias.**
- **De dónde salen:** del WordPress propio, `somosanalistas.com/wp-json/wp/v2/posts` (20 notas, sin paginar). Cada nota
  trae título, extracto, cuerpo, imagen destacada, autor, primera categoría y fecha. ⚠ Si falla, se muestran 11 notas
  falsas con fotos de un banco de imágenes. ⚠ El sitio tiene hoy 5 notas (una de junio de 2026 y cuatro de 2022).
- **Lista:** encabezado; pestañas «Para ti / Siguiendo / Últimas» (⚠ las tres muestran lo mismo); buscador; nota
  destacada con imagen de 220 px, insignia de liga y «⚡ AHORA»; anuncio; carrusel «Más noticias» (3); lista «Todas las
  noticias» con miniatura; otro anuncio fijo abajo. Deslizar para actualizar. ⚠ Sin estado de error, sin caché.
- **Nota:** imagen con efecto al desplazar, insignia, minutos de lectura, título, «Fuente verificada» (⚠ texto fijo; la
  «fuente» es el autor de WordPress), resumen, cuerpo con imágenes, etiquetas, reacciones con seis emojis (⚠ el conteo
  es inventado; la reacción solo se guarda en el teléfono) y compartir (⚠ sin enlace). ⚠ No hay guardar, notas
  relacionadas ni liga con el partido o el equipo.
- **En el partido:** la pestaña «Noticias» eran tres notas falsas. Ya se decidió quitarla.

## Perfil · `PerfilScreen.tsx`

1. Tarjeta de usuario: avatar con iniciales, nombre, usuario, «Editar», «Miembro desde…». Invitado: «Visitante» e
   «Iniciar sesión» (⚠ regresa a la bienvenida). Insignia «Nivel: Suplente» (⚠ dice Suplente aunque sea de pago) que
   abre la comparación Suplente y Titular. Pastilla de racha.
2. «Tus estadísticas» (7 o 30 días): partidos vistos, noticias leídas, racha, favoritos.
3. Invitado: «Tu progreso no está guardado», con Apple (solo iPhone), Google y «Crear cuenta».
4. Ajustes: Notificaciones; Apariencia (⚠ solo claro u oscuro, sin «sistema»); Formato de hora (24 h o 12 h); Ícono de
   la app (de pago); Invitar amigos; Borrar caché. Ocultos: «Canjea un código» (⚠ falso) y «Momios».
5. Anuncio «Es hora del cambio · Sal de las gradas · Ver planes».
6. Información: Sobre Analistas (⚠ los cuatro botones de redes no hacen nada), Califica la app, Contáctanos, Política de
   privacidad, Términos, Idioma (es, en, pt, fr, de, it, tr).
7. Cerrar sesión; Eliminar cuenta (pide escribir «ELIMINAR»); pie con versión.

No existen hoy en Perfil: zona horaria, Modo Estadio, tema del sistema, deportes que se ven.

## Racha · `StreakScreen.tsx`, `UserStatsContext.tsx`

- Número grande con el logro actual, «Siguiente logro» con barra, carrusel de 9 logros (3 Primer brote, 7 En llamas,
  15 Electrizante, 30 Campeón del mes, 50 Diamante en bruto, 100 Crack centenario, 200 Ídolo absoluto, 300 Leyenda
  viviente, 365 GOAT de Analistas), frase al azar e interruptor «¡No rompas la racha!» (⚠ no programa ningún aviso).
- **Reglas:** suma un día por cada día que se abre la app; tres «recuperaciones» automáticas al mes cubren días
  perdidos; sin recuperaciones vuelve a 1. ⚠ La pantalla no enseña las recuperaciones, la mejor racha ni los días en
  que se entró, aunque se guardan.

## Hazte Titular · `HazteTitularScreen.tsx` (RevenueCat)

- Paquete de pago: anual («TITULAR», respaldo $149) y mensual («SUPLENTE», respaldo $19), prueba de 7 días si la
  tienda la ofrece, «Restaura tu compra» y plan gratis «AFICIONADO». Solo iPhone por ahora (en Android está apagado).
- Beneficios que anuncia: Sin anuncios, App más rápida, Stats detalladas, Ícono propio, Contenido exclusivo.
  ⚠ «App más rápida», «Stats detalladas» y «Contenido exclusivo» no existen como funciones. ⚠ Falta el texto de
  renovación automática que pide Apple y los enlaces legales no abren nada. ⚠ Los nombres se cruzan: el nivel gratis
  se llama «Suplente» en Perfil y «Aficionado» aquí, donde «Suplente» es el plan mensual.

## Bienvenida · `onboarding/OnboardingScreen.tsx` (10 pantallas)

Bienvenida («Personalicemos tu app en 40 segundos») → nivel de afición (Espectador, Casual, Fan, Analista) → equipos →
jugadores → ligas → vista previa del feed → notificaciones (⚠ «Fichajes» y «Noticias» no se guardan) → nombre y
registro (Apple, Google o sin cuenta; ⚠ un error de Google se muestra con la palabra «debug») → «Personalizando»
(⚠ porcentaje simulado) → final. Todo habla solo de fútbol («Hub del fútbol»).

## Búsqueda global · `GlobalSearchScreen.tsx`

Campo con foco, «Recientes» (8), «Tendencias» (⚠ inventadas) y resultados por Equipos, Jugadores y Ligas con la
coincidencia resaltada. ⚠ El subtítulo promete noticias y no las busca. Solo se abre desde Partidos.

## Ícono de la app · `AppIconScreen.tsx`

13 opciones (Original, México, Argentina, Portugal, Águilas, Rebaño, Blaugrana, Madrid, City, Dorado, Blanco, Fútbol,
Clásico). De pago. ⚠ El paquete dice «12 diseños». ⚠ Si la compilación no trae el módulo, tocar un ícono no hace nada.
