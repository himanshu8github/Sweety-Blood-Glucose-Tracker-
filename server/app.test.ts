import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import { protect } from '../shared.ts';
import { createApp } from './app.ts';
import { connect } from './database/connection.ts';

test('Sweety API', async (t) => {
  const db = await connect({ inMemory: true });
  const server = createApp(db).listen(0, '127.0.0.1');
  t.after(async () => {
    server.close();
    await db.close();
  });
  await once(server, 'listening');
  const address = server.address();
  assert(address && typeof address !== 'string');
  const base = 'http://127.0.0.1:' + address.port + '/api/';
  const key = await (await fetch(base + 'key')).json();
  async function account(email: string, path = 'register') {
    const credential = await protect('Example@123', key);
    const response = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', email, credential }),
    });
    assert.equal(response.status, 200);
    const cookie = response.headers.get('set-cookie')!.split(';')[0];
    return async (
      path: string,
      status = 200,
      body?: unknown,
      method = body ? 'POST' : 'GET',
    ) => {
      const response = await fetch(base + path, {
        method,
        headers: { cookie, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      assert.equal(response.status, status, method + ' ' + path);
      return response;
    };
  }

  const day = '2025-01-15';
  const report = 'reports?day=' + day;
  const reading = { day, slot: 0, value: 100 };
  const patient = await account('patient@example.com');

  await t.test('login, logout and session revocation', async () => {
    assert.equal((await fetch(base + 'readings')).status, 401);
    const session = await account('patient@example.com', 'login');
    await session('me');
    await session('logout', 204, {});
    await session('me', 401);
  });

  await t.test('invalid dates, slots and values are rejected', async () => {
    for (const invalid of [
      { day: '2999-01-01' },
      { day: '2025-02-29' },
      { slot: 4 },
      { value: undefined },
      { value: 39 },
      { value: 601 },
      { value: 50.5 },
    ]) {
      await patient('readings', 400, { ...reading, ...invalid });
    }
  });

  await t.test(
    'report periods span New Year and exclude later dates',
    async () => {
      for (const [date, value] of [
        ['2024-11-30', 50],
        ['2024-12-01', 40],
        ['2024-12-31', 600],
        ['2025-01-01', 101],
        [day, 100],
        ['2025-01-16', 500],
      ]) {
        await patient('readings', 201, { ...reading, day: date, value });
      }
      const data = await (await patient(report)).json();
      assert.deepEqual(data.stats, [
        { count: 1, high: 100, low: 100, average: '100.0' },
        { count: 2, high: 101, low: 100, average: '100.5' },
        { count: 2, high: 600, low: 40, average: '320.0' },
      ]);
      assert.equal(data.daily[0].slot, 0);
    },
  );

  await t.test(
    'duplicate slots and fifth readings return distinct messages',
    async () => {
      assert.match(
        await (await patient('readings', 409, reading)).text(),
        /already/,
      );
      for (const slot of [1, 2, 3]) {
        await patient('readings', 201, { ...reading, slot });
      }
      assert.match(
        await (await patient('readings', 409, reading)).text(),
        /only 4/,
      );
    },
  );

  await t.test(
    'only the owner can view, edit and delete a reading',
    async () => {
      const other = await account('other@example.com');
      const { daily } = await (await patient(report)).json();
      const url = 'readings/' + daily[0].id;
      assert.deepEqual((await (await other(report)).json()).stats, [
        { count: 0 },
        { count: 0 },
        { count: 0 },
      ]);
      assert.deepEqual(await (await other('readings')).json(), []);
      await other(url, 404, reading, 'PUT');
      await other(url, 404, undefined, 'DELETE');
      await patient(url, 200, { ...reading, value: 145 }, 'PUT');
      assert.equal((await (await patient(report)).json()).daily[0].value, 145);
      await patient(url, 204, undefined, 'DELETE');
      assert.equal((await (await patient(report)).json()).daily.length, 3);
    },
  );
});
