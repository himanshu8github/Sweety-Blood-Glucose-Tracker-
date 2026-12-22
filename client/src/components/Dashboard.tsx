import { useEffect, useState } from 'react';
import {
  Plus,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Trash2,
  Sunrise,
  Coffee,
  Sun,
  Moon,
  Activity,
  CalendarDays,
  CalendarRange,
  AlertCircle,
  ClipboardList,
  UserRound,
} from 'lucide-react';
import type { Profile, Reports } from '../../../shared.ts';
import { slots, today } from '../../../shared.ts';
import { api } from '../api.ts';
import { formatDate, formatShortDate, shiftDay } from '../utils.ts';
import { Brand } from './Brand.tsx';
import { Editor, type ReadingDraft } from './Editor.tsx';
import { TrendChart } from './TrendChart.tsx';

interface Patient {
  id: string;
  name: string;
}

interface DashboardProps {
  user: Profile;
  onLogout: () => void;
}

const slotIcons = [Sunrise, Coffee, Sun, Moon];
const reportIcons = [Activity, CalendarDays, CalendarRange];
const reportTitles = ['Daily', 'Month to date', 'Previous month'];

export function Dashboard({ user, onLogout }: DashboardProps) {
  const isDoctor = user.role === 'doctor';
  const [patients, setPatients] = useState<Patient[] | null>(null);
  const [patientId, setPatientId] = useState('');
  const [day, setDay] = useState(today);
  const [data, setData] = useState<Reports | null>(null);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<ReadingDraft | null>(null);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isDoctor) return;
    api<Patient[]>('patients')
      .then((rows) => {
        setPatients(rows);
        setPatientId(rows[0]?.id ?? '');
        if (!rows.length) setLoading(false);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Request failed.');
        setLoading(false);
      });
  }, [isDoctor]);

  useEffect(() => {
    let active = true;
    setError('');
    if (isDoctor && !patientId) {
      setData(null);
      return;
    }

    setLoading(true);
    const query = `reports?day=${day}${isDoctor ? `&patient=${patientId}` : ''}`;
    api<Reports>(query)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'Request failed.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [day, version, patientId, isDoctor]);

  const firstOfMonth = `${day.slice(0, 7)}-01`;
  const lastOfPrevMonth = shiftDay(firstOfMonth, -1);
  const firstOfPrevMonth = `${lastOfPrevMonth.slice(0, 7)}-01`;

  const ranges = [
    formatDate(day),
    `${formatShortDate(firstOfMonth)} – ${formatDate(day)}`,
    `${formatShortDate(firstOfPrevMonth)} – ${formatDate(lastOfPrevMonth)}`,
  ];

  const firstMissingSlot = slots.findIndex(
    (_s, i) => !data?.daily.some((r) => r.slot === i),
  );
  const isToday = day === today();
  const recordedCount = data?.daily.length ?? 0;

  async function handleLogout() {
    try {
      await api('logout', 'POST');
    } finally {
      onLogout();
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="container topbar-inner">
          <Brand />
          <div className="topbar-right">
            <span className="role-badge">
              {isDoctor ? 'Doctor' : 'Patient'}
            </span>
            <div className="user-chip">
              <span className="avatar" aria-hidden="true">
                {user.name.trim()[0]?.toUpperCase() || 'U'}
              </span>
              <span className="user-name">{user.name}</span>
            </div>
            <button
              type="button"
              className="btn-ghost"
              title="Log out"
              aria-label="Log out"
              onClick={handleLogout}
            >
              <LogOut size={17} />
              <span className="hide-sm">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="container main-content">
        <section className="page-header">
          <div>
            <h1>{isDoctor ? 'Doctor dashboard' : 'Glucose overview'}</h1>
            {isDoctor ? (
              patients?.length ? (
                <div className="patient-selector">
                  <UserRound size={15} />
                  <label htmlFor="patient-select">Patient</label>
                  <select
                    id="patient-select"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
                  >
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                  <span className="readonly-tag">Read only</span>
                </div>
              ) : (
                <p className="subtitle">
                  {patients
                    ? 'No patients are assigned to your account yet.'
                    : 'Loading assigned patients...'}
                </p>
              )
            ) : (
              <p className="subtitle">
                Record up to 4 readings a day and track your averages in mg/dl.
              </p>
            )}
          </div>

          <div className="toolbar">
            <div className="date-picker">
              <button
                type="button"
                className="icon-btn"
                aria-label="Previous day"
                onClick={() => setDay((d) => shiftDay(d, -1))}
              >
                <ChevronLeft size={18} />
              </button>
              <input
                type="date"
                aria-label="Report date"
                value={day}
                max={today()}
                onChange={(e) => {
                  if (e.target.value && e.target.validity.valid) {
                    setDay(e.target.value);
                  }
                }}
              />
              <button
                type="button"
                className="icon-btn"
                aria-label="Next day"
                disabled={day >= today()}
                onClick={() => setDay((d) => shiftDay(d, 1))}
              >
                <ChevronRight size={18} />
              </button>
            </div>

            {!isToday && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setDay(today())}
              >
                Today
              </button>
            )}

            {!isDoctor && (
              <button
                type="button"
                className="btn-primary"
                onClick={() =>
                  setDraft({ day, slot: Math.max(0, firstMissingSlot) })
                }
              >
                <Plus size={17} />
                <span>Add reading</span>
              </button>
            )}
          </div>
        </section>

        {error && (
          <div className="alert page-alert" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}

        {loading && !data ? (
          <div className="skeleton-grid" aria-busy="true">
            <div className="card skeleton-card" />
            <div className="card skeleton-card" />
            <div className="card skeleton-card" />
          </div>
        ) : (
          data && (
            <>
              <section className="stats-grid" aria-label="Glucose reports">
                {data.stats.map((summary, i) => {
                  const Icon = reportIcons[i];
                  const featured = i === 0;
                  return (
                    <article
                      key={reportTitles[i]}
                      className={
                        featured ? 'card stat-card stat-featured' : 'card stat-card'
                      }
                    >
                      <div className="stat-head">
                        <div className="stat-title">
                          <span className="stat-icon">
                            <Icon size={17} />
                          </span>
                          <h2>{reportTitles[i]}</h2>
                        </div>
                        <span className="count-pill">
                          {summary.count} reading{summary.count === 1 ? '' : 's'}
                        </span>
                      </div>

                      <p className="stat-range">{ranges[i]}</p>

                      {summary.count ? (
                        <div className="metrics">
                          <div className="metric metric-main">
                            <span className="metric-label">Average</span>
                            <div className="metric-val">
                              <strong>{summary.average}</strong>
                              <span className="unit">mg/dl</span>
                            </div>
                          </div>
                          <div className="metric-pair">
                            <div className="metric">
                              <span className="metric-label">Lowest</span>
                              <strong>{summary.low}</strong>
                            </div>
                            <div className="metric">
                              <span className="metric-label">Highest</span>
                              <strong>{summary.high}</strong>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <div className="stat-empty">
                          <ClipboardList size={18} />
                          <span>No readings recorded for this period.</span>
                        </div>
                      )}
                    </article>
                  );
                })}
              </section>

              <section className="detail-grid">
                <article className="card panel-card">
                  <div className="panel-head">
                    <div>
                      <h2>Daily readings</h2>
                      <p className="muted">
                        {formatDate(day)} · {recordedCount} of 4 recorded
                      </p>
                    </div>
                    <span className="progress-label">
                      {Math.round((recordedCount / 4) * 100)}%
                    </span>
                  </div>

                  <div className="progress-track" aria-hidden="true">
                    <div
                      className="progress-fill"
                      style={{ width: `${(recordedCount / 4) * 100}%` }}
                    />
                  </div>

                  <div className="slot-list">
                    {slots.map((label, i) => {
                      const reading = data.daily.find((r) => r.slot === i);
                      const Icon = slotIcons[i];
                      return (
                        <div
                          key={label}
                          className={
                            reading ? 'slot-row slot-filled' : 'slot-row'
                          }
                        >
                          <div className="slot-info">
                            <span className="slot-icon">
                              <Icon size={17} />
                            </span>
                            <div>
                              <strong>{label}</strong>
                              <span className="slot-status">
                                {reading ? 'Recorded' : 'Not logged yet'}
                              </span>
                            </div>
                          </div>

                          <div className="slot-actions">
                            {reading ? (
                              <>
                                <span className="value-pill">
                                  <strong>{reading.value}</strong>
                                  <span>mg/dl</span>
                                </span>
                                {!isDoctor && (
                                  <>
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      title={`Edit ${label}`}
                                      aria-label={`Edit ${label}`}
                                      onClick={() => setDraft(reading)}
                                    >
                                      <Pencil size={16} />
                                    </button>
                                    <button
                                      type="button"
                                      className="icon-btn"
                                      title={`Delete ${label}`}
                                      aria-label={`Delete ${label}`}
                                      onClick={() =>
                                        setDraft({ ...reading, remove: true })
                                      }
                                    >
                                      <Trash2 size={16} />
                                    </button>
                                  </>
                                )}
                              </>
                            ) : isDoctor ? (
                              <span className="dash">—</span>
                            ) : (
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => setDraft({ day, slot: i })}
                              >
                                <Plus size={15} />
                                <span>Add</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </article>

                <article className="card panel-card">
                  <div className="panel-head">
                    <div>
                      <h2>Monthly trend</h2>
                      <p className="muted">Daily average · {ranges[1]}</p>
                    </div>
                  </div>
                  <TrendChart rows={data.month} day={day} />
                </article>
              </section>
            </>
          )
        )}

        {draft && (
          <Editor
            draft={draft}
            onClose={() => setDraft(null)}
            onSaved={(savedDay) => {
              setDraft(null);
              setDay(savedDay);
              setVersion((v) => v + 1);
            }}
          />
        )}
      </main>
    </div>
  );
}
