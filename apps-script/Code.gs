var CONFIG = {
  // ID del calendario de turnos (Configuracion del calendario > Integrar el calendario > ID de calendario)
  calendarId: "REEMPLAZAR_CON_ID_DEL_CALENDARIO",
  slotMinutes: 60,
  maxPerSlot: 3,
  daysAhead: 28,
  minHoursNotice: 12,
  newPatientTag: "[PRIMERA VEZ]",
  // Horarios de atencion por dia de semana (0 = domingo ... 6 = sabado)
  schedule: {
    1: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }],
    2: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }],
    3: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }],
    4: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }],
    5: [{ start: "09:00", end: "13:00" }, { start: "14:00", end: "18:00" }]
  }
};

function doGet(e) {
  var type = e && e.parameter && e.parameter.type === "nueva" ? "nueva" : "recurrente";
  return jsonOutput({ ok: true, days: computeAvailability(type) });
}

function doPost(e) {
  var data;
  try {
    data = JSON.parse(e.postData.contents);
  } catch (err) {
    return jsonOutput({ ok: false, error: "bad_request" });
  }
  // Honeypot anti-spam: campo oculto que ningun humano completa
  if (data.website) return jsonOutput({ ok: true });

  var type = data.type === "nueva" ? "nueva" : "recurrente";
  var name = String(data.name || "").trim();
  var phone = String(data.phone || "").trim();
  var email = String(data.email || "").trim();
  var validFields =
    name && name.length <= 80 &&
    phone && phone.length <= 40 &&
    email.length <= 80 &&
    /^\d{4}-\d{2}-\d{2}$/.test(String(data.date)) &&
    /^\d{2}:\d{2}$/.test(String(data.time));
  if (!validFields) return jsonOutput({ ok: false, error: "bad_request" });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var day = parseDate(data.date);
    var requested = toMinutes(data.time);
    if (availableSlotsFor(day, type).indexOf(requested) === -1) {
      return jsonOutput({ ok: false, error: "slot_taken" });
    }

    var start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(requested / 60), requested % 60);
    var end = new Date(start.getTime() + CONFIG.slotMinutes * 60000);
    var title = (type === "nueva" ? CONFIG.newPatientTag + " " : "") + "Turno: " + name;
    var description =
      "Tipo: " + (type === "nueva" ? "Primera consulta" : "Paciente recurrente") +
      "\nTelefono: " + phone +
      (email ? "\nEmail: " + email : "") +
      "\nReservado desde la web.";
    getCalendar().createEvent(title, start, end, { description: description });
    return jsonOutput({ ok: true, date: data.date, time: data.time });
  } finally {
    lock.releaseLock();
  }
}

function computeAvailability(patientType) {
  var days = [];
  var today = new Date();
  for (var i = 0; i < CONFIG.daysAhead; i++) {
    var day = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    var slots = availableSlotsFor(day, patientType);
    if (slots.length > 0) {
      days.push({
        date: Utilities.formatDate(day, Session.getScriptTimeZone(), "yyyy-MM-dd"),
        slots: slots.map(toHhMm)
      });
    }
  }
  return days;
}

function availableSlotsFor(day, patientType) {
  var windows = CONFIG.schedule[day.getDay()];
  if (!windows) return [];
  var minStartMs = Date.now() + CONFIG.minHoursNotice * 3600000;
  var slotTimes = generateDaySlots(windows, CONFIG.slotMinutes).filter(function (t) {
    var slotStart = new Date(day.getFullYear(), day.getMonth(), day.getDate(), Math.floor(t / 60), t % 60);
    return slotStart.getTime() >= minStartMs;
  });
  if (slotTimes.length === 0) return [];
  return slotsForPatient(slotTimes, fetchDayEvents(day), {
    slotMinutes: CONFIG.slotMinutes,
    maxPerSlot: CONFIG.maxPerSlot,
    patientType: patientType
  });
}

function fetchDayEvents(day) {
  var dayStart = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  var dayEnd = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
  return getCalendar().getEvents(dayStart, dayEnd).map(function (ev) {
    return {
      startMin: Math.max(0, Math.round((ev.getStartTime() - dayStart) / 60000)),
      endMin: Math.min(1440, Math.round((ev.getEndTime() - dayStart) / 60000)),
      isNewPatient: ev.getTitle().indexOf(CONFIG.newPatientTag) !== -1,
      isBlocking: ev.isAllDayEvent() || /bloquead/i.test(ev.getTitle())
    };
  });
}

function getCalendar() {
  return CalendarApp.getCalendarById(CONFIG.calendarId);
}

function parseDate(str) {
  var p = str.split("-");
  return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
}

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
