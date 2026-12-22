import type { Database } from "./database/connection.ts";
import type { Profile, ReadingRecord, Summary, Reports } from "../shared.ts";
import type { Request, Response, NextFunction } from "express";
declare global {
  namespace Express {
    interface Request {
      token: string;
      user: Profile & { id: number };
    }
  }
}
function duplicate(e: unknown) {
  return e instanceof Error && "code" in e && e.code === "23505";
}
import { Between, MoreThan, In } from "typeorm";
import { readingDto, paginationDto } from "./dto.ts";
import express from "express";
import bcrypt from "bcryptjs";
import {
  randomBytes,
  createHash,
  generateKeyPairSync,
  privateDecrypt,
} from "node:crypto";
import { slots, validate, strong, passwordHint } from "../shared.ts";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
function stats(rows: ReadingRecord[]): Summary {
  const v = rows.map((r) => r.value);
  return v.length
    ? {
        count: v.length,
        high: Math.max(...v),
        low: Math.min(...v),
        average: (v.reduce((a, b) => a + b, 0) / v.length).toFixed(1),
      }
    : { count: 0 };
}
export function createApp({
  users,
  sessions,
  readings,
  assignments,
}: Database) {
  const app = express(),
    api = express.Router();
  app.use("/api", api);
  app.use(express.static("dist"));
  api.use(express.json({ limit: "8kb" }));
  api.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    req.token = hash(
      req.headers.cookie?.match(/(?:^|; )sweety=([a-f0-9]+)/)?.[1] || "",
    );
    next();
  });

  const { publicKey, privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  api.get("/key", (req, res) => res.json(publicKey.export({ format: "jwk" })));
  api.post(["/register", "/login"], async (req, res) => {
    const { name, credential, email } = req.body || {};
    let password;
    try {
      if (typeof credential !== "string") throw Error();
      const payload = privateDecrypt(
        { key: privateKey, oaepHash: "sha256" },
        Buffer.from(credential, "base64"),
      );
      password = payload.subarray(32).toString();
      if (hash(password) !== payload.subarray(0, 32).toString("hex"))
        throw Error();
    } catch {
      return res.status(400).send("Invalid credential. Please try again.");
    }
    const address = typeof email === "string" ? email.trim().toLowerCase() : "";
    if (
      !/^\S+@\S+\.\S+$/.test(address) ||
      typeof password !== "string" ||
      password.length < 8 ||
      Buffer.byteLength(password) > 72
    )
      return res
        .status(400)
        .send(
          "Enter a valid email and password. For signup use 8-14 characters including uppercase, lowercase, a number and a special character.",
        );
    let user;
    if (req.path === "/register") {
      if (!strong(password)) return res.status(400).send(passwordHint);
      if (typeof name !== "string" || !name.trim())
        return res.status(400).send("Enter your name.");
      try {
        const result = await users.insert({
          name: name.trim(),
          email: address,
          passwordHash: await bcrypt.hash(password, 12),
          role: "patient",
        });
        user = {
          id: result.identifiers[0].id,
          name: name.trim(),
          role: "patient",
        };
      } catch (e) {
        if (duplicate(e))
          return res.status(409).send("Email already registered.");
        throw e;
      }
    } else {
      user = await users.findOneBy({ email: address });
      if (!user || !(await bcrypt.compare(password, user.passwordHash)))
        return res.status(401).send("Incorrect email or password.");
    }
    const token = randomBytes(32).toString("hex");
    await sessions.insert({ tokenHash: hash(token), userId: user.id });
    res
      .cookie("sweety", token, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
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
    if (!user) return res.status(401).send("Please log in.");
    req.user = user;
    next();
  });
  api.get("/me", (req, res) =>
    res.json({ name: req.user.name, role: req.user.role }),
  );
  api.post("/logout", async (req, res) => {
    await sessions.delete({ tokenHash: req.token });
    res.clearCookie("sweety").sendStatus(204);
  });

  api.get("/patients", async (req, res) => {
    if (req.user.role !== "doctor") return res.sendStatus(403);
    const links = await assignments.findBy({ doctorId: req.user.id });
    res.json(
      await users.find({
        where: { id: In(links.map((l) => l.patientId)), role: "patient" },
        select: { id: true, name: true },
        order: { name: "ASC", id: "ASC" },
      }),
    );
  });
  api.use("/readings", (req, res, next) =>
    req.user.role === "patient" ? next() : res.sendStatus(403),
  );
  const readingFields = { id: true, day: true, slot: true, value: true };
  api.get("/readings", async (req, res) => {
    res.json(
      await readings.find({
        where: { userId: req.user.id },
        select: readingFields,
        order: { day: "DESC", slot: "ASC" },
        ...paginationDto(req.query),
      }),
    );
  });
  api.get("/reports", async (req, res) => {
    let patient = req.user.id;
    if (req.user.role === "doctor") {
      const selected = req.query.patient;
      if (typeof selected !== "string") return res.sendStatus(403);
      patient = Number(selected);
      if (
        !/^\d{1,9}$/.test(selected) ||
        !(await assignments.existsBy({
          doctorId: req.user.id,
          patientId: Number(patient),
          patient: { role: "patient" },
        }))
      )
        return res.sendStatus(403);
    } else if (req.query.patient !== undefined) return res.sendStatus(403);
    const day = req.query.day;
    if (typeof day !== "string")
      return res.status(400).send("Choose a valid date.");
    const error = validate({ day, slot: 0, value: 100 });
    if (error) return res.status(400).send(error);
    const first = day.slice(0, 7) + "-01";
    const start = new Date(first);
    start.setUTCMonth(start.getUTCMonth() - 1);
    const rows = await readings.find({
      where: {
        userId: Number(patient),
        day: Between(start.toISOString().slice(0, 10), day),
      },
      select: readingFields,
      order: { day: "ASC", slot: "ASC" },
    });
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
        return res.status(201).json(result.identifiers[0]);
      }
      const result = await readings
        .createQueryBuilder()
        .update()
        .set(reading)
        .where({ userId, id })
        .returning(["id"])
        .execute();
      if (!result.raw.length) return res.status(404).send("Reading not found.");
      res.json(result.raw[0]);
    } catch (e) {
      if (!duplicate(e)) throw e;
      const rows = await readings.findBy({ userId, day });
      res
        .status(409)
        .send(
          rows.length === 4 && !rows.some((r) => String(r.id) === id)
            ? "You can add only 4 readings per day."
            : "You already have a reading for " +
                slots[slot] +
                " on this date.",
        );
    }
  }
  api.post("/readings", save);
  api.put("/readings/:id", save);
  api.delete("/readings/:id", async (req, res) => {
    const result = await readings
      .createQueryBuilder()
      .delete()
      .where({ userId: req.user.id, id: req.params.id })
      .returning(["id"])
      .execute();
    res.sendStatus(result.raw.length ? 204 : 404);
  });
  api.use(
    (
      err: Error & { status?: number; type?: string; code?: string },
      req: Request,
      res: Response,
      next: NextFunction,
    ) => {
      if (err.status === 400)
        return res
          .status(400)
          .send(err.type ? "Invalid request." : err.message);
      if (["22P02", "22003"].includes(err.code ?? ""))
        return res.status(400).send("Invalid request.");
      console.error(err.message);
      res.status(500).send("Something went wrong. Please try again.");
    },
  );
  return app;
}
