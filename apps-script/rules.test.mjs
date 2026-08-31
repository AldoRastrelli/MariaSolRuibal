import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("./rules.gs", import.meta.url), "utf8");
(0, eval)(source);

const { toMinutes, toHhMm, generateDaySlots, countOverlapping, slotsForPatient } = globalThis;

const MORNING_AND_AFTERNOON = [
  { start: "09:00", end: "13:00" },
  { start: "14:00", end: "18:00" }
];

function event(start, end, { isNewPatient = false, isBlocking = false } = {}) {
  return { startMin: toMinutes(start), endMin: toMinutes(end), isNewPatient, isBlocking };
}

test("toMinutes and toHhMm round-trip", () => {
  assert.equal(toMinutes("09:30"), 570);
  assert.equal(toHhMm(570), "09:30");
  assert.equal(toHhMm(0), "00:00");
  assert.equal(toHhMm(1439), "23:59");
});

test("generateDaySlots covers each window", () => {
  const slots = generateDaySlots(MORNING_AND_AFTERNOON, 60);
  assert.deepEqual(slots.map(toHhMm), ["09:00", "10:00", "11:00", "12:00", "14:00", "15:00", "16:00", "17:00"]);
});

test("generateDaySlots drops a slot that does not fit in the window", () => {
  const slots = generateDaySlots([{ start: "09:00", end: "12:30" }], 60);
  assert.deepEqual(slots.map(toHhMm), ["09:00", "10:00", "11:00"]);
});

test("countOverlapping ignores events that only touch the boundary", () => {
  const events = [event("08:00", "09:00"), event("10:00", "11:00")];
  assert.equal(countOverlapping(events, toMinutes("09:00"), toMinutes("10:00")), 0);
});

test("countOverlapping counts partial overlaps", () => {
  const events = [event("09:30", "10:30")];
  assert.equal(countOverlapping(events, toMinutes("09:00"), toMinutes("10:00")), 1);
  assert.equal(countOverlapping(events, toMinutes("10:00"), toMinutes("11:00")), 1);
});

const OPTIONS_RETURNING = { slotMinutes: 60, maxPerSlot: 3, patientType: "recurrente" };
const OPTIONS_NEW = { slotMinutes: 60, maxPerSlot: 3, patientType: "nueva" };
const ALL_SLOTS = generateDaySlots(MORNING_AND_AFTERNOON, 60);

test("returning patient sees every slot on an empty day", () => {
  assert.deepEqual(slotsForPatient(ALL_SLOTS, [], OPTIONS_RETURNING), ALL_SLOTS);
});

test("returning patient can book a slot with fewer than 3 events", () => {
  const events = [event("09:00", "10:00"), event("09:00", "10:00")];
  const available = slotsForPatient(ALL_SLOTS, events, OPTIONS_RETURNING);
  assert.ok(available.includes(toMinutes("09:00")));
});

test("returning patient cannot book a full slot", () => {
  const events = [event("09:00", "10:00"), event("09:00", "10:00"), event("09:00", "10:00")];
  const available = slotsForPatient(ALL_SLOTS, events, OPTIONS_RETURNING);
  assert.ok(!available.includes(toMinutes("09:00")));
  assert.ok(available.includes(toMinutes("10:00")));
});

test("new patient sees every slot on an empty day", () => {
  assert.deepEqual(slotsForPatient(ALL_SLOTS, [], OPTIONS_NEW), ALL_SLOTS);
});

test("new patient sees nothing on a day with any event", () => {
  const events = [event("17:00", "18:00")];
  assert.deepEqual(slotsForPatient(ALL_SLOTS, events, OPTIONS_NEW), []);
});

test("a new-patient booking blocks the whole day for everyone", () => {
  const events = [event("09:00", "10:00", { isNewPatient: true })];
  assert.deepEqual(slotsForPatient(ALL_SLOTS, events, OPTIONS_RETURNING), []);
  assert.deepEqual(slotsForPatient(ALL_SLOTS, events, OPTIONS_NEW), []);
});

test("an all-day blocking event removes the day for everyone", () => {
  const events = [event("00:00", "23:59", { isBlocking: true })];
  assert.deepEqual(slotsForPatient(ALL_SLOTS, events, OPTIONS_RETURNING), []);
  assert.deepEqual(slotsForPatient(ALL_SLOTS, events, OPTIONS_NEW), []);
});

test("a partial blocking event removes only the slots it covers", () => {
  const events = [event("09:00", "11:00", { isBlocking: true })];
  const available = slotsForPatient(ALL_SLOTS, events, OPTIONS_RETURNING);
  assert.ok(!available.includes(toMinutes("09:00")));
  assert.ok(!available.includes(toMinutes("10:00")));
  assert.ok(available.includes(toMinutes("11:00")));
});
