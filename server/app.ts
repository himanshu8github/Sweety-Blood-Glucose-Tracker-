import type { Database } from './database/connection.ts';
import type { Profile, ReadingRecord, Summary, Reports } from '../shared.ts';
import type { Request, Response, NextFunction } from 'express';
import { Between, MoreThan, In } from 'typeorm';
import { readingDto, paginationDto } from './dto.ts';
import express from 'express';
import bcrypt from 'bcryptjs';
import {
  randomBytes,
  createHash,
  generateKeyPairSync,
  privateDecrypt,
} from 'node:crypto';
import path from 'node:path';
import { slots, validate, strong, passwordHint } from '../shared.ts';

declare global {
  namespace Express {
    interface Request {
      token: string;
      user: Profile & { id: string };
    }
  }
}

function duplicate(e: unknown) {
  return e instanceof Error && 'code' in e && e.code === '23505';
}

const hash = (s: string) => createHash('sha256').update(s).digest('hex');

function stats(rows: ReadingRecord[]): Summary {
  const values = rows.map((r) => r.value);
  return values.length
    ? {
        count: values.length,
        high: Math.max(...values),
        low: Math.min(...values),
        average: (values.reduce((a, b) => a + b, 0) / values.length).toFixed(1),
      }
    : { count: 0 };
}

export function createApp({
  users,
  sessions,
  readings,
  assignments,
}: Database) {
  const app = express();
  const api = express.Router();
  const clientDist = path.resolve(process.cwd(), 'dist');

  app.use('/api', api);
  app.use(express.static(clientDist));

  api.use(express.json({ limit: '8kb' }));
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    req.token = hash(
      req.headers.cookie?.match(/(?:^|; )sweety=([a-f0-9]+)/)?.[1] || '',
    );
    next();
  });

  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });

  api.get('/key', (_req, res) => res.json(publicKey.export({ format: 'jwk' })));

  api.post(['/register', '/login'], async (req, res) => {
    const { name, credential, email } = req.body || {};
    let password: string;
    try {
      if (typeof credential !== 'string') throw Error();
      const payload = privateDecrypt(
        { key: privateKey, oaepHash: 'sha256' },
        Buffer.from(credential, 'base64'),
      );
      password = payload.subarray(32).toString();
      if (hash(password) !== payload.subarray(0, 32).toString('hex')) {
        throw Error();
      }
    } catch {
      return res.status(400).send('Invalid credential. Please try again.');
    }

    const address = typeof email === 'string' ? email.trim().toLowerCase() : '';
    if (
      !/^\S+@\S+\.\S+$/.test(address) ||
      typeof password !== 'string' ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    ) {
      return res
        .status(400)
        .send(
          'Enter a valid email and password. For signup use 8-14 characters including uppercase, lowercase, a number and a special character.',
        );
    }

    let user: { id: string; name: string; role: 'patient' | 'doctor' };
    if (req.path === '/register') {
      if (!strong(password)) return res.status(400).send(passwordHint);
      if (typeof name !== 'string' || !name.trim()) {
        return res.status(400).send('Enter your name.');
      }
      try {
        const result = await users.insert({
          name: name.trim(),
          email: address,
          passwordHash: await bcrypt.hash(password, 12),
          role: 'patient',
        });
        user = {
          id: String(result.identifiers[0].id),
          name: name.trim(),
          role: 'patient',
        };
      } catch (e) {
        if (duplicate(e)) {
          return res.status(409).send('Email already registered.');
        }
        throw e;
      }
    } else {
      const found = await users.findOneBy({ email: address });
      if (!found || !(await bcrypt.compare(password, found.passwordHash))) {
        return res.status(401).send('Incorrect email or password.');
      }
      user = { id: String(found.id), name: found.name, role: found.role };
    }

    const token = randomBytes(32).toString('hex');
    await sessions.insert({ tokenHash: hash(token), userId: user.id });

    res
      .cookie('sweety', token, {
        httpOnly: true,
        sameSite: 'strict',
        secure:
          process.env.NODE_ENV === 'production' &&
          (req.secure || req.headers['x-forwarded-proto'] === 'https'),
        maxAge: 604800000,
      })
      .json({ name: user.name, role: user.role });
  });

  api.use(async (req, res, next) => {
    const session = await sessions.findOne({
      where: { tokenHash: req.token, expires: MoreThan(new Date()) },
      relations: { user: true },
    });
    const user = session?.user;
    if (!user) return res.status(401).send('Please log in.');
    req.user = { id: String(user.id), name: user.name, role: user.role };
    next();
  });

  api.get('/me', (req, res) =>
    res.json({ name: req.user.name, role: req.user.role }),
  );

  api.post('/logout', async (req, res) => {
    await sessions.delete({ tokenHash: req.token });
    res.clearCookie('sweety').sendStatus(204);
  });

  api.get('/patients', async (req, res) => {
    if (req.user.role !== 'doctor') return res.sendStatus(403);
    const links = await assignments.findBy({ doctorId: req.user.id });
    if (!links.length) return res.json([]);
    const rows = await users.find({
      where: {
        id: In(links.map((l) => String(l.patientId))),
        role: 'patient',
      },
      select: { id: true, name: true },
      order: { name: 'ASC', id: 'ASC' },
    });
    res.json(rows.map((r) => ({ id: String(r.id), name: r.name })));
  });

  api.use('/readings', (req, res, next) =>
    req.user.role === 'patient' ? next() : res.sendStatus(403),
  );

  const readingFields = { id: true, day: true, slot: true, value: true };

  api.get('/readings', async (req, res) => {
    const rows = await readings.find({
      where: { userId: req.user.id },
      select: readingFields,
      order: { day: 'DESC', slot: 'ASC' },
      ...paginationDto(req.query),
    });
    res.json(rows.map((r) => ({ ...r, id: String(r.id) })));
  });

  api.get('/reports', async (req, res) => {
    let patientId = req.user.id;
    if (req.user.role === 'doctor') {
      const selected = req.query.patient;
      if (typeof selected !== 'string' || !/^\d{1,18}$/.test(selected)) {
        return res.sendStatus(403);
      }
      const allowed = await assignments.existsBy({
        doctorId: req.user.id,
        patientId: selected,
        patient: { role: 'patient' },
      });
      if (!allowed) return res.sendStatus(403);
      patientId = selected;
    } else if (req.query.patient !== undefined) {
      return res.sendStatus(403);
    }

    const day = req.query.day;
    if (typeof day !== 'string') {
      return res.status(400).send('Choose a valid date.');
    }
    const error = validate({ day, slot: 0, value: 100 });
    if (error) return res.status(400).send(error);

    const first = `${day.slice(0, 7)}-01`;
    const start = new Date(first);
    start.setUTCMonth(start.getUTCMonth() - 1);

    const rawRows = await readings.find({
      where: {
        userId: patientId,
        day: Between(start.toISOString().slice(0, 10), day),
      },
      select: readingFields,
      order: { day: 'ASC', slot: 'ASC' },
    });

    const rows: ReadingRecord[] = rawRows.map((r) => ({
      id: String(r.id),
      day: r.day,
      slot: r.slot,
      value: r.value,
    }));

    const daily = rows.filter((r) => r.day === day);
    const month = rows.filter((r) => r.day >= first);

    res.json({
      daily,
      month,
      stats: [
        stats(daily),
        stats(month),
        stats(rows.filter((r) => r.day < first)),
      ],
    } satisfies Reports);
  });

  async function save(req: Request, res: Response) {
    const reading = readingDto(req.body);
    const { day, slot } = reading;
    const userId = req.user.id;
    const id = req.params.id;
    try {
      if (!id) {
        const result = await readings.insert({ ...reading, userId });
        return res.status(201).json({ id: String(result.identifiers[0].id) });
      }
      const result = await readings
        .createQueryBuilder()
        .update()
        .set(reading)
        .where({ userId, id })
        .returning(['id'])
        .execute();
      if (!result.raw.length) return res.status(404).send('Reading not found.');
      res.json({ id: String(result.raw[0].id) });
    } catch (e) {
      if (!duplicate(e)) throw e;
      const rows = await readings.findBy({ userId, day });
      res
        .status(409)
        .send(
          rows.length === 4 && !rows.some((r) => String(r.id) === String(id))
            ? 'You can add only 4 readings per day.'
            : `You already have ${/^[aeiou]/i.test(slots[slot]) ? 'an' : 'a'} ${slots[slot]} reading for this date.`,
        );
    }
  }

  api.post('/readings', save);
  api.put('/readings/:id', save);

  api.delete('/readings/:id', async (req, res) => {
    const result = await readings
      .createQueryBuilder()
      .delete()
      .where({ userId: req.user.id, id: req.params.id })
      .returning(['id'])
      .execute();
    res.sendStatus(result.raw.length ? 204 : 404);
  });

  api.use(
    (
      err: Error & { status?: number; type?: string; code?: string },
      _req: Request,
      res: Response,
      _next: NextFunction,
    ) => {
      if (err.status === 400) {
        return res
          .status(400)
          .send(err.type ? 'Invalid request.' : err.message);
      }
      if (['22P02', '22003'].includes(err.code ?? '')) {
        return res.status(400).send('Invalid request.');
      }
      console.error(err.message);
      res.status(500).send('Something went wrong. Please try again.');
    },
  );

  // SPA fallback for client routes
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDist, 'index.html'), (err) => {
      if (err) next();
    });
  });

  return app;
}
