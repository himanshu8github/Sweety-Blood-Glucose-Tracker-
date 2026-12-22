import type { Profile, ReadingRecord, Reports } from "./shared.ts";
type Login = (profile: Profile | null) => void;
type Patient = { id: number; name: string };
type Draft = Pick<ReadingRecord, "day" | "slot"> &
  Partial<ReadingRecord> & { remove?: boolean };
import { strong, protect, passwordHint } from "./shared.ts";
import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Droplet,
  Plus,
  Eye,
  EyeOff,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  X,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  Activity,
  CalendarDays,
  CalendarRange,
} from "lucide-react";
import { slots, today, validate } from "./shared.ts";
import "./style.css";

async function api<T = void>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw Error(await res.text());
  return res.status === 204 ? (undefined as T) : res.json();
}
function Brand() {
  return (
    <strong className="brand">
      <Droplet fill="currentColor" size={30} />
      Sweety
    </strong>
  );
}
function Auth({ login }: { login: Login }) {
  const [visible, show] = useState(false);
  const [signup, set] = useState(false),
    [error, fail] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const { password: raw, ...fields } = Object.fromEntries(
        new FormData(e.currentTarget),
      );
      const password = String(raw);
      if (signup && !strong(password)) return fail(passwordHint);
      fields.credential = await protect(password, await api<JsonWebKey>("key"));
      login(await api<Profile>(signup ? "register" : "login", "POST", fields));
    } catch (e) {
      fail(e instanceof Error ? e.message : "Request failed.");
    }
  }
  return (
    <main className="auth">
      <form onSubmit={submit}>
        <Brand />
        <h1>{signup ? "Create an account" : "Welcome back"}</h1>
        <p>
          {signup
            ? "Start tracking your glucose."
            : "Log in to your glucose tracker."}
        </p>
        {signup && (
          <label>
            Name
            <input required name="name" />
          </label>
        )}
        <label>
          Email
          <input required type="email" name="email" />
        </label>
        <label htmlFor="pass">Password</label>
        <div className="password">
          <input
            id="pass"
            required
            type={visible ? "text" : "password"}
            name="password"
            autoComplete={signup ? "new-password" : "current-password"}
            placeholder="Enter password"
          />
          <button
            type="button"
            aria-label={visible ? "Hide password" : "Show password"}
            onClick={() => show(!visible)}
          >
            {visible ? <EyeOff /> : <Eye />}
          </button>
        </div>
        {signup && <p>{passwordHint}</p>}
        <div role="alert">{error}</div>
        <button className="primary">{signup ? "Sign up" : "Log in"}</button>
        <button
          type="button"
          onClick={() => {
            show(false);
            set(!signup);
            fail("");
          }}
        >
          {signup ? "Already registered? Log in" : "New to Sweety? Sign up"}
        </button>
      </form>
    </main>
  );
}
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
const fmt = (day: string) =>
  new Date(day).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
function Editor({
  reading,
  close,
  saved,
  remove,
}: {
  reading: Draft;
  close: () => void;
  saved: (day: string) => void;
  remove?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [error, fail] = useState("");
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const value = form.get("value");
    const data = {
      day: String(form.get("day")),
      slot: Number(form.get("slot")),
      value: value ? Number(value) : null,
    };
    const error = validate(data);
    if (!remove && error) return fail(error);
    try {
      await api(
        "readings" + (reading.id ? "/" + reading.id : ""),
        remove ? "DELETE" : reading.id ? "PUT" : "POST",
        remove ? undefined : data,
      );
      saved(remove ? reading.day : data.day);
    } catch (e) {
      fail(e instanceof Error ? e.message : "Request failed.");
    }
  }
  return (
    <dialog ref={dialog} onCancel={close}>
      <form onSubmit={submit} noValidate>
        <div className="row">
          <h2>
            {remove
              ? "Delete reading?"
              : reading.id
                ? "Edit reading"
                : "Add reading"}
          </h2>
          <button type="button" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {remove ? (
          <p>
            Remove {reading.value} mg/dl for {slots[reading.slot]} on{" "}
            {fmt(reading.day)}?
          </p>
        ) : (
          <>
            <label>
              Date
              <input
                type="date"
                name="day"
                max={today()}
                defaultValue={reading.day}
              />
            </label>
            <label>
              Time slot
              <select name="slot" defaultValue={reading.slot}>
                {slots.map((s, i) => (
                  <option key={s} value={i}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Glucose (mg/dl)
              <input
                name="value"
                inputMode="numeric"
                defaultValue={reading.value}
                placeholder="Enter value"
              />
            </label>
          </>
        )}
        <div role="alert">{error}</div>
        <button className="primary">
          {remove ? "Delete" : "Save reading"}
        </button>
      </form>
    </dialog>
  );
}
function Trend({ rows, day }: { rows: ReadingRecord[]; day: string }) {
  const days = Array.from({ length: Number(day.slice(-2)) }, (_, i) => i + 1);
  const points = days.flatMap((d) => {
    const values = rows.filter((r) => Number(r.day.slice(-2)) === d);
    return values.length
      ? [[d, values.reduce((s, r) => s + r.value, 0) / values.length]]
      : [];
  });
  if (!points.length) return <p>No readings yet this month.</p>;
  const vals = points.map((p) => p[1]);
  const min = Math.floor((Math.min(...vals) - 5) / 10) * 10;
  const step = Math.ceil((Math.max(...vals) - min + 5) / 40) * 10;
  const x = (d: number) => 42 + (465 * (d - 1)) / Math.max(1, days.length - 1),
    y = (v: number) => 186 - (40 * (v - min)) / step;
  const path = points.map(([d, v]) => x(d) + "," + y(v)).join(" ");
  return (
    <svg
      viewBox="0 0 525 220"
      role="img"
      aria-label="Month-to-date daily average glucose in mg/dl"
    >
      <defs>
        <linearGradient id="shade" x2="0" y2="1">
          <stop stopColor="#222222" stopOpacity=".28" />
          <stop offset="1" stopColor="#222222" stopOpacity="0" />
        </linearGradient>
      </defs>
      {[0, 1, 2, 3, 4].map((i) => (
        <g key={i}>
          <text x="0" y={190 - i * 40}>
            {min + i * step}
          </text>
          <path
            stroke="#eeeeee"
            strokeDasharray="4 4"
            d={"M42 " + (186 - i * 40) + "h465"}
          />
        </g>
      ))}
      {days
        .filter((d, i) => i % Math.ceil(days.length / 7) === 0)
        .map((d) => (
          <text key={d} x={x(d)} y="212" textAnchor="middle">
            {d}
          </text>
        ))}
      <polygon
        fill="url(#shade)"
        points={
          x(points[0][0]) +
          ",186 " +
          path +
          " " +
          x(points[points.length - 1][0]) +
          ",186"
        }
      />
      <polyline
        points={path}
        fill="none"
        stroke="#222222"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {points.map(([d, v]) => (
        <circle
          key={d}
          cx={x(d)}
          cy={y(v)}
          r="4"
          fill="white"
          stroke="#222222"
          strokeWidth="2"
        >
          <title>
            Day {d} · {v.toFixed(1)} mg/dl
          </title>
        </circle>
      ))}
    </svg>
  );
}
function Dashboard({ user, login }: { user: Profile; login: Login }) {
  const doctor = user.role === "doctor";
  const [patients, list] = useState<Patient[] | null>(null),
    [patient, choose] = useState("");
  useEffect(() => {
    if (doctor)
      api<Patient[]>("patients")
        .then((rows) => {
          list(rows);
          choose(String(rows[0]?.id || ""));
        })
        .catch((e) => fail(e instanceof Error ? e.message : "Request failed."));
  }, [doctor]);
  const [day, select] = useState(today),
    [data, set] = useState<Reports | null>(null),
    [edit, open] = useState<Draft | null>(null),
    [version, reload] = useState(0),
    [error, fail] = useState("");
  useEffect(() => {
    let live = true;
    set(null);
    fail("");
    if (doctor && !patient) return;
    api<Reports>("reports?day=" + day + (doctor ? "&patient=" + patient : ""))
      .then((r) => {
        if (live) set(r);
      })
      .catch((e) => {
        if (live) fail(e instanceof Error ? e.message : "Request failed.");
      });
    return () => {
      live = false;
    };
  }, [day, version, patient, doctor]);
  const first = day.slice(0, 7) + "-01",
    prev = shift(first, -1);
  const dates = [fmt(day), "1 – " + fmt(day), "1 – " + fmt(prev)];
  const missing = slots.findIndex(
    (s, i) => !data?.daily.some((r) => r.slot === i),
  );
  return (
    <>
      <header>
        <nav className="row">
          <Brand />
          <div className="row">
            <b className="avatar">{user.name[0].toUpperCase()}</b>
            {user.name}
            <button
              title="Log out"
              onClick={async () => {
                await api("logout", "POST");
                login(null);
              }}
            >
              <LogOut />
            </button>
          </div>
        </nav>
      </header>
      <main>
        <div className="row top">
          <div>
            <h1>{doctor ? "Doctor dashboard" : "Glucose overview"}</h1>
            {doctor ? (
              patients?.length ? (
                <label>
                  Assigned patient (read only)
                  <select
                    value={patient}
                    onChange={(e) => {
                      set(null);
                      choose(e.target.value);
                    }}
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p>
                  {patients
                    ? "No patients assigned yet."
                    : "Loading patients..."}
                </p>
              )
            ) : (
              <p>Track your readings and daily averages in mg/dl.</p>
            )}
          </div>
          <div className="row controls">
            <div className="row picker">
              <button
                aria-label="Previous day"
                onClick={() => select(shift(day, -1))}
              >
                <ChevronLeft />
              </button>
              <input
                type="date"
                aria-label="Report date"
                value={day}
                max={today()}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid)
                    select(e.target.value);
                }}
              />
              <button
                aria-label="Next day"
                disabled={day >= today()}
                onClick={() => select(shift(day, 1))}
              >
                <ChevronRight />
              </button>
            </div>
            {!doctor && (
              <button
                className="primary"
                onClick={() => open({ day, slot: Math.max(0, missing) })}
              >
                <Plus />
                Add reading
              </button>
            )}
          </div>
        </div>
        <div role="alert">{error}</div>
        {data && (
          <>
            <section>
              {data.stats.map((s, i) => {
                const Icon = [Activity, CalendarDays, CalendarRange][i];
                return (
                  <article key={i}>
                    <div className="row">
                      <h2>
                        <Icon />
                        {["Daily", "Month to date", "Previous month"][i]}
                      </h2>
                      <small>
                        {s.count} reading{s.count === 1 ? "" : "s"}
                      </small>
                    </div>
                    <p>{dates[i]}</p>
                    {s.count ? (
                      <div className="metrics">
                        {(["average", "low", "high"] as const).map((k, j) => (
                          <div key={k}>
                            {["Average", "Lowest", "Highest"][j]}
                            <b>{s[k]}</b>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="empty">No readings for this period yet.</p>
                    )}
                  </article>
                );
              })}
            </section>
            <section className="bottom">
              <article>
                <h2>Daily readings</h2>
                <p>
                  {fmt(day)} · {data.daily.length} of 4 recorded
                </p>
                {slots.map((s, i) => {
                  const r = data.daily.find((r) => r.slot === i),
                    Icon = [Sunrise, Coffee, Sun, Moon][i];
                  return (
                    <div key={s} className={"row slot s" + i}>
                      <span>
                        <Icon />
                        {s}
                      </span>
                      {doctor ? (
                        <b>{r?.value ?? "-"}</b>
                      ) : r ? (
                        <>
                          <b>{r.value}</b>
                          <button title={"Edit " + s} onClick={() => open(r)}>
                            <Pencil />
                          </button>
                          <button
                            title={"Delete " + s}
                            onClick={() => open({ ...r, remove: true })}
                          >
                            <Trash2 />
                          </button>
                        </>
                      ) : (
                        <button onClick={() => open({ day, slot: i })}>
                          <Plus />
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </article>
              <article>
                <h2>Glucose trend</h2>
                <p>Daily average · {dates[1]}</p>
                <Trend rows={data.month} day={day} />
              </article>
            </section>
          </>
        )}
        {edit && (
          <Editor
            reading={edit}
            remove={edit.remove}
            close={() => open(null)}
            saved={(d) => {
              open(null);
              select(d);
              reload((v) => v + 1);
            }}
          />
        )}
      </main>
    </>
  );
}
function App() {
  const [user, login] = useState<Profile | null>();
  useEffect(() => {
    api<Profile>("me")
      .then(login)
      .catch(() => login(null));
  }, []);
  return user === undefined ? null : user ? (
    <Dashboard user={user} login={login} />
  ) : (
    <Auth login={login} />
  );
}
createRoot(document.getElementById("root")!).render(<App />);
