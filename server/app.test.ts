import { protect } from "../shared.ts";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "./app.ts";
import { connect } from "./database/connection.ts";
const db = await connect(true);
after(() => db.close());
const app = createApp(db);
const a = request.agent(app),
  b = request.agent(app);
const key = (await request(app).get("/api/key")).body;
const account = {
  name: "Test",
  email: "a@example.org",
  credential: await protect("Test@123", key),
};
const r = { day: "2024-02-29", slot: 0, value: 101 };
test("registration, logout and login", async () => {
  await a.post("/api/register").send(account).expect(200);
  await a.post("/api/logout").expect(204);
  await a.get("/api/readings").expect(401);
  await a.post("/api/login").send(account).expect(200);
  await b
    .post("/api/register")
    .send({ ...account, email: "b@example.org" })
    .expect(200);
});
test("rejects invalid dates, slots and glucose values", async () => {
  for (const change of [
    { day: "2023-02-29" },
    { day: "2999-12-31" },
    { slot: 4 },
    ...["", 39, 601, 50.2].map((value) => ({ value })),
  ])
    await a
      .post("/api/readings")
      .send({ ...r, ...change })
      .expect(400);
});
test("limits slots and isolates edits and deletes", async () => {
  const {
    body: { id },
  } = await a.post("/api/readings").send(r).expect(201);
  await a.post("/api/readings").send(r).expect(409);
  await b.get("/api/readings").expect(200, []);
  await b
    .put("/api/readings/" + id)
    .send(r)
    .expect(404);
  await b.delete("/api/readings/" + id).expect(404);
  await a
    .put("/api/readings/" + id)
    .send({ ...r, value: 40 })
    .expect(200);
  for (const slot of [1, 2, 3])
    await a
      .post("/api/readings")
      .send({ ...r, slot })
      .expect(201);
  await a
    .post("/api/readings")
    .send(r)
    .expect(409, /4 readings/);
  await a.delete("/api/readings/" + id).expect(204);
});
test("previous December, selected day and month to date exclude later dates", async () => {
  for (const [day, value] of [
    ["2023-12-31", 600],
    ["2024-01-01", 100],
    ["2024-01-02", 101],
    ["2024-01-03", 200],
  ])
    await a
      .post("/api/readings")
      .send({ ...r, day, value })
      .expect(201);
  const {
    body: { stats },
  } = await a.get("/api/reports?day=2024-01-02").expect(200);
  assert.deepEqual(stats[1], {
    count: 2,
    low: 100,
    high: 101,
    average: "100.5",
  });
  assert.equal(stats[0].high, 101);
  assert.equal(stats[2].low, 600);
});

test("doctor can only read assigned reports", async () => {
  const doctor = request.agent(app);
  await doctor
    .post("/api/register")
    .send({ ...account, email: "doc@example.org", role: "doctor" })
    .expect(200);
  await doctor.get("/api/patients").expect(403);
  const doc = await db.users.findOneByOrFail({ email: "doc@example.org" });
  const patient = await db.users.findOneByOrFail({ email: account.email });
  await db.users.update(doc.id, { role: "doctor" });
  await db.assignments.insert({ doctorId: doc.id, patientId: patient.id });
  const { body } = await doctor.get("/api/patients").expect(200);
  assert.equal(body.length, 1);
  const url = "/api/reports?day=2024-01-01&patient=";
  await doctor.get(url + body[0].id).expect(200);
  await doctor.get(url + 999).expect(403);
  await a.get(url + body[0].id).expect(403);
  await doctor.post("/api/readings").send(r).expect(403);
});
test("rejects weak or oversized passwords", async () => {
  for (const password of [
    "test@123",
    "TEST@123",
    "Test1234",
    "Test@abc",
    "A@1a",
    "TooLongPass@123",
  ]) {
    await request(app)
      .post("/api/register")
      .send({ ...account, credential: await protect(password, key) })
      .expect(400, /8.*14/);
  }
});

test("database constraints reject invalid readings even outside Express", async () => {
  const { id: userId } = await db.users.findOneByOrFail({
    email: account.email,
  });
  for (const invalid of [{ slot: 4 }, { value: 601 }]) {
    await assert.rejects(db.readings.insert({ ...r, userId, ...invalid }), {
      code: "23514",
    });
  }
});
test("reading DTO ignores ownership fields and rejects invalid pagination", async () => {
  const entry = { day: "2023-05-03", slot: 0, value: 105 };
  await a
    .post("/api/readings")
    .send({ ...entry, userId: 999, id: 999 })
    .expect(201);
  const result = await a.get("/api/reports?day=" + entry.day).expect(200);
  assert.equal(result.body.daily[0].value, 105);
  await a.get("/api/readings?limit=101").expect(400);
});
