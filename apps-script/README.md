# Backend de turnos (Google Apps Script)

El formulario de `turnos.html` habla con un Web App de Google Apps Script que corre en la cuenta de Google de Sol y escribe directo en su Google Calendar.

## Reglas que aplica

- Paciente recurrente: puede reservar cualquier horario disponible, con un máximo de 3 turnos superpuestos por horario.
- Paciente de primera vez: solo puede reservar en un día sin ningún evento. Una vez reservado, ese día queda bloqueado por completo para cualquier otro paciente.
- Un evento de día completo, o cualquier evento con "bloqueado" en el título, anula esos horarios para todos (sirve para vacaciones, feriados o cortes puntuales).

## Deploy (una sola vez, desde la cuenta de Google de Sol)

1. Crear un calendario nuevo llamado "Turnos" en [calendar.google.com](https://calendar.google.com) (rueda de Configuración > Agregar calendario > Crear calendario). Usar un calendario aparte evita que sus eventos personales cuenten como turnos.
2. En Configuración del calendario "Turnos" > "Integrar el calendario", copiar el **ID de calendario** (parece un email largo).
3. Ir a [script.google.com](https://script.google.com) > Nuevo proyecto. Nombrarlo "Turnos web".
4. Pegar el contenido de `Code.gs` en el archivo `Código.gs`, y crear un segundo archivo (`+` > Secuencia de comandos) llamado `rules` con el contenido de `rules.gs`.
5. En `Code.gs`, reemplazar `REEMPLAZAR_CON_ID_DEL_CALENDARIO` por el ID copiado en el paso 2, y ajustar `schedule` con los horarios reales de atención.
6. En Configuración del proyecto (rueda) > marcar "Mostrar el archivo de manifiesto appsscript.json", y pegarle el contenido de `appsscript.json` (define la zona horaria de Argentina).
7. Implementar > Nueva implementación > tipo "Aplicación web":
   - Ejecutar como: **Yo**
   - Quién tiene acceso: **Cualquier usuario**
8. Autorizar los permisos que pide (acceso a su propio calendario) y copiar la **URL de la aplicación web** (`https://script.google.com/macros/s/.../exec`).
9. Pegar esa URL en `turnos.js` (constante `SCRIPT_URL`) y publicar el sitio.

## Cambios posteriores

Después de editar el código en script.google.com hay que ir a Implementar > Administrar implementaciones > editar la implementación existente > Versión "Nueva versión". Si se crea una implementación nueva, cambia la URL y hay que actualizar `turnos.js`.

## Configuración rápida (en `Code.gs`)

- `slotMinutes`: duración del turno en minutos.
- `maxPerSlot`: máximo de pacientes recurrentes por horario.
- `daysAhead`: cuántos días hacia adelante se pueden reservar.
- `minHoursNotice`: anticipación mínima para reservar.
- `schedule`: horarios de atención por día de semana (0 = domingo, 6 = sábado). Un día sin entrada no ofrece turnos.

## Tests

Las reglas de disponibilidad están en `rules.gs` (funciones puras) y se testean con Node:

```
node --test apps-script/rules.test.mjs
```
