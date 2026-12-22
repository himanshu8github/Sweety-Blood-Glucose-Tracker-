import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { createApp } from "./app.js";
import { connect } from "./db.js";
const db = await connect(true);
after(() => db.close());
const app = createApp(db);
const a = request.agent(app),
  b = request.agent(app);
const account = { name: "Test", email: "a@example.org", password: "abcdefghi" };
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
