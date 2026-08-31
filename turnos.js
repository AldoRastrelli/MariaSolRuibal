// URL del Web App de Google Apps Script (ver apps-script/README.md)
const SCRIPT_URL = "PEGAR_URL_DEL_SCRIPT";

const state = { type: null, days: [], date: null, time: null };

const stepTipo = document.getElementById("stepTipo");
const stepHorario = document.getElementById("stepHorario");
const stepDatos = document.getElementById("stepDatos");
const stepListo = document.getElementById("stepListo");
const statusMsg = document.getElementById("statusMsg");
const errorMsg = document.getElementById("errorMsg");
const dayList = document.getElementById("dayList");
const slotList = document.getElementById("slotList");
const summaryMsg = document.getElementById("summaryMsg");
const doneMsg = document.getElementById("doneMsg");
const submitBtn = document.getElementById("submitBtn");

const dayFormatter = new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" });

function formatDay(dateStr) {
  const label = dayFormatter.format(new Date(dateStr + "T00:00:00"));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function setStatus(message) {
  statusMsg.textContent = message || "";
  statusMsg.hidden = !message;
}

function scriptConfigured() {
  return SCRIPT_URL.startsWith("https://");
}

stepTipo.querySelectorAll(".option").forEach((button) => {
  button.addEventListener("click", () => {
    state.type = button.dataset.type;
    stepTipo.querySelectorAll(".option").forEach((b) => b.classList.toggle("selected", b === button));
    stepDatos.hidden = true;
    stepHorario.hidden = false;
    loadAvailability();
  });
});

async function loadAvailability(noticeAfterLoad) {
  dayList.innerHTML = "";
  slotList.innerHTML = "";
  state.date = null;
  state.time = null;

  if (!scriptConfigured()) {
    setStatus("El sistema de turnos todavía no está habilitado. Escribinos por WhatsApp para coordinar.");
    return;
  }

  setStatus("Buscando horarios disponibles…");
  try {
    const response = await fetch(`${SCRIPT_URL}?type=${state.type}`);
    const data = await response.json();
    if (!data.ok) throw new Error("bad response");
    state.days = data.days;
  } catch (err) {
    setStatus("No pudimos cargar los horarios. Probá de nuevo en un rato o escribinos por WhatsApp.");
    return;
  }

  if (state.days.length === 0) {
    setStatus(
      state.type === "nueva"
        ? "Por ahora no hay días completamente libres para una primera consulta. Escribinos por WhatsApp y lo coordinamos."
        : "Por ahora no hay horarios disponibles. Escribinos por WhatsApp y lo coordinamos."
    );
    return;
  }

  setStatus(noticeAfterLoad || "");
  renderDays();
}

function renderDays() {
  dayList.innerHTML = "";
  slotList.innerHTML = "";
  state.days.forEach((day) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "pill";
    pill.textContent = formatDay(day.date);
    pill.addEventListener("click", () => {
      state.date = day.date;
      state.time = null;
      dayList.querySelectorAll(".pill").forEach((p) => p.classList.toggle("selected", p === pill));
      renderSlots(day.slots);
    });
    dayList.appendChild(pill);
  });
}

function renderSlots(slots) {
  slotList.innerHTML = "";
  stepDatos.hidden = true;
  slots.forEach((time) => {
    const pill = document.createElement("button");
    pill.type = "button";
    pill.className = "pill pill--slot";
    pill.textContent = time + " hs";
    pill.addEventListener("click", () => {
      state.time = time;
      slotList.querySelectorAll(".pill").forEach((p) => p.classList.toggle("selected", p === pill));
      summaryMsg.textContent = `${formatDay(state.date)} a las ${state.time} hs`;
      errorMsg.hidden = true;
      stepDatos.hidden = false;
      stepDatos.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
    slotList.appendChild(pill);
  });
}

stepDatos.addEventListener("submit", async (event) => {
  event.preventDefault();
  errorMsg.hidden = true;
  submitBtn.disabled = true;
  submitBtn.textContent = "Reservando…";

  const form = new FormData(stepDatos);
  const payload = {
    type: state.type,
    date: state.date,
    time: state.time,
    name: form.get("name"),
    phone: form.get("phone"),
    email: form.get("email"),
    website: form.get("website")
  };

  try {
    const response = await fetch(SCRIPT_URL, { method: "POST", body: JSON.stringify(payload) });
    const data = await response.json();
    if (data.ok) {
      doneMsg.textContent = `Te esperamos el ${formatDay(state.date).toLowerCase()} a las ${state.time} hs en Florida, Vicente López.`;
      stepTipo.hidden = true;
      stepHorario.hidden = true;
      stepDatos.hidden = true;
      stepListo.hidden = false;
      stepListo.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    if (data.error === "slot_taken") {
      stepDatos.hidden = true;
      stepHorario.scrollIntoView({ behavior: "smooth", block: "start" });
      loadAvailability("Ese horario se acaba de ocupar. Elegí otro, ya actualizamos la disponibilidad.");
      return;
    }
    throw new Error(data.error || "unknown");
  } catch (err) {
    errorMsg.textContent = "No pudimos confirmar el turno. Probá de nuevo o escribinos por WhatsApp.";
    errorMsg.hidden = false;
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Confirmar turno";
  }
});
