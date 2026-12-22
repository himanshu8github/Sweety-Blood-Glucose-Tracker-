import express from "express";
import bcrypt from "bcryptjs";
import {
  randomBytes,
  createHash,
  generateKeyPairSync,
  privateDecrypt,
} from "node:crypto";
import { slots, validate, strong, passwordHint } from "../shared.js";
const hash = (s) => createHash("sha256").update(s).digest("hex");
function stats(rows) {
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
export function createApp({ query }) {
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
      user = (
        await query(
          "INSERT INTO users(name,email,password_hash) VALUES($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id,name,role",
          [name.trim(), address, await bcrypt.hash(password, 12)],
        )
      ).rows[0];
      if (!user) return res.status(409).send("Email already registered.");
    } else {
      user = (await query("SELECT * FROM users WHERE email=$1", [address]))
        .rows[0];
      if (!user || !(await bcrypt.compare(password, user.password_hash)))
        return res.status(401).send("Incorrect email or password.");
    }
    const token = randomBytes(32).toString("hex");
    await query("INSERT INTO sessions(token_hash,user_id) VALUES($1,$2)", [
      hash(token),
      user.id,
    ]);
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
    const user = (
      await query(
        "SELECT id,name,role FROM users JOIN sessions ON id=user_id WHERE token_hash=$1 AND expires>now()",
        [req.token],
      )
    ).rows[0];
    if (!user) return res.status(401).send("Please log in.");
    req.user = user;
    next();
  });
  api.get("/me", (req, res) =>
    res.json({ name: req.user.name, role: req.user.role }),
  );
  api.post("/logout", async (req, res) => {
    await query("DELETE FROM sessions WHERE token_hash=$1", [req.token]);
    res.clearCookie("sweety").sendStatus(204);
  });

  api.get("/patients", async (req, res) => {
    if (req.user.role !== "doctor") return res.sendStatus(403);
    res.json(
      (
        await query(
          "SELECT id,name FROM users JOIN assignments ON patient_id=id WHERE doctor_id=$1 AND role='patient' ORDER BY name,id",
          [req.user.id],
        )
      ).rows,
    );
  });
  api.use("/readings", (req, res, next) =>
    req.user.role === "patient" ? next() : res.sendStatus(403),
  );
  api.get("/readings", async (req, res) => {
    const { page = "1", limit = "20" } = req.query;
    if (
      ![page, limit].every(
        (n) => typeof n === "string" && /^[1-9]\d{0,7}$/.test(n),
      ) ||
      +limit > 100
    )
      return res
        .status(400)
        .send("Enter a positive page and limit (maximum 100 per page).");
    res.json(
      (
        await query(
          "SELECT id,day::text,slot,value FROM readings WHERE user_id=$1 ORDER BY day DESC,slot LIMIT $2 OFFSET $3",
          [req.user.id, +limit, (page - 1) * limit],
        )
      ).rows,
    );
  });
  api.get("/reports", async (req, res) => {
    let patient = req.user.id;
    if (req.user.role === "doctor") {
      patient = req.query.patient;
      if (
        typeof patient !== "string" ||
        !/^\d{1,9}$/.test(patient) ||
        !(
          await query(
            "SELECT 1 FROM assignments JOIN users ON id=patient_id WHERE doctor_id=$1 AND patient_id=$2 AND role='patient'",
            [req.user.id, patient],
          )
        ).rows.length
      )
        return res.sendStatus(403);
    } else if (req.query.patient !== undefined) return res.sendStatus(403);
    const day = req.query.day;
    const error = validate({ day, slot: 0, value: 100 });
    if (error) return res.status(400).send(error);
    const first = day.slice(0, 7) + "-01";
    const rows = (
      await query(
        "SELECT id,day::text,slot,value FROM readings WHERE user_id=$1 AND day BETWEEN ($2::date - interval '1 month')::date AND $3::date ORDER BY day,slot",
        [patient, first, day],
      )
    ).rows;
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
    });
  });
  async function save(req, res) {
    const error = validate(req.body || {});
    if (error) return res.status(400).send(error);
    const { day, slot, value } = req.body;
    const args = [req.user.id, day, slot, value];
    const id = req.params.id;
    try {
      const result = id
        ? await query(
            "UPDATE readings SET day=$2,slot=$3,value=$4 WHERE user_id=$1 AND id=$5 RETURNING id",
            [...args, id],
          )
        : await query(
            "INSERT INTO readings(user_id,day,slot,value) VALUES($1,$2,$3,$4) RETURNING id",
            args,
          );
      if (!result.rows.length)
        return res.status(404).send("Reading not found.");
      res.status(id ? 200 : 201).json(result.rows[0]);
    } catch (e) {
      if (e.code !== "23505") throw e;
      const { rows } = await query(
        "SELECT id FROM readings WHERE user_id=$1 AND day=$2",
        [req.user.id, day],
      );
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
    const { rows } = await query(
      "DELETE FROM readings WHERE user_id=$1 AND id=$2 RETURNING id",
      [req.user.id, req.params.id],
    );
    res.sendStatus(rows.length ? 204 : 404);
  });
  api.use((err, req, res, next) => {
    if (err.status === 400 || ["22P02", "22003"].includes(err.code))
      return res.status(400).send("Invalid request.");
    console.error(err.message);
    res.status(500).send("Something went wrong. Please try again.");
  });
  return app;
}
