function toMinutes(hhmm) {
  var parts = hhmm.split(":");
  return Number(parts[0]) * 60 + Number(parts[1]);
}

function toHhMm(totalMinutes) {
  var h = Math.floor(totalMinutes / 60);
  var m = totalMinutes % 60;
  return (h < 10 ? "0" + h : "" + h) + ":" + (m < 10 ? "0" + m : "" + m);
}

function generateDaySlots(windows, slotMinutes) {
  var slots = [];
  windows.forEach(function (w) {
    for (var t = toMinutes(w.start); t + slotMinutes <= toMinutes(w.end); t += slotMinutes) {
      slots.push(t);
    }
  });
  return slots;
}

function countOverlapping(events, startMin, endMin) {
  return events.filter(function (ev) {
    return ev.startMin < endMin && ev.endMin > startMin;
  }).length;
}

function overlapsBlocking(events, startMin, endMin) {
  return events.some(function (ev) {
    return ev.isBlocking && ev.startMin < endMin && ev.endMin > startMin;
  });
}

/*
 * Reglas de negocio:
 * - Un dia con un turno de primera vez queda bloqueado por completo.
 * - Paciente de primera vez: solo puede reservar en un dia sin ningun evento.
 * - Paciente recurrente: hasta maxPerSlot turnos superpuestos por horario.
 * - Un evento bloqueante (dia completo o marcado como bloqueado) anula el horario para todos.
 */
function slotsForPatient(slotTimes, events, options) {
  var dayHasNewPatient = events.some(function (ev) {
    return ev.isNewPatient;
  });
  if (dayHasNewPatient) return [];
  if (options.patientType === "nueva" && events.length > 0) return [];
  return slotTimes.filter(function (t) {
    var end = t + options.slotMinutes;
    if (overlapsBlocking(events, t, end)) return false;
    return countOverlapping(events, t, end) < options.maxPerSlot;
  });
}
