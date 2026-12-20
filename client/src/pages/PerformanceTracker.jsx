import { useEffect, useState } from 'react';
import { Trophy, Users, CalendarDays, CheckCircle2, Award, RefreshCw, BarChart3 } from 'lucide-react';
import api from '../services/api';

export default function PerformanceTracker() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    setError('');
    api.get('/events/performance-tracker')
      .then(r => setData(r.data))
      .catch(e => setError(e.response?.data?.message || 'Could not load performance stats'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (loading) return <div className="empty-state">Loading student performance stats…</div>;
  if (error) return <div className="error message-box">{error}</div>;

  const { summary, topPerformers, students, eventStats, departmentBreakdown = [] } = data;
  const maxDept = Math.max(1, ...departmentBreakdown.map(d => d.count || 0));
  const donutRadius = 42;
  const donutCirc = 2 * Math.PI * donutRadius;
  const maxPoints = Math.max(1, ...topPerformers.map(s => s.eventPoints || 0));
  const overallRate = summary.totalRegistrations ? Math.round((summary.totalAttended / summary.totalRegistrations) * 100) : 0;

  return (
    <div className="tracker-page">
      <div className="organizer-head">
        <div>
          <span className="eyebrow">FACULTY & ORGANIZER ANALYTICS</span>
          <h2>Student Performance Tracker</h2>
          <p>Visual analytics for top performers, attendance rates, wins, and student-level stats across your events.</p>
        </div>
        <button className="outline-btn" onClick={load}><RefreshCw size={15} /> Refresh</button>
      </div>

      <div className="organizer-overview-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))' }}>
        <div className="metric-card">
          <div className="metric-icon violet"><CalendarDays /></div>
          <div><span>TOTAL EVENTS</span><b>{summary.totalEvents}</b><small>Tracked events</small></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon orange"><Users /></div>
          <div><span>UNIQUE STUDENTS</span><b>{summary.uniqueStudents}</b><small>{summary.totalRegistrations} total regs</small></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon green"><CheckCircle2 /></div>
          <div><span>TOTAL ATTENDED</span><b>{summary.totalAttended}</b><small>{overallRate}% attendance rate</small></div>
        </div>
        <div className="metric-card">
          <div className="metric-icon violet"><Trophy /></div>
          <div><span>PODIUM WINS</span><b>{summary.totalWins}</b><small>1st, 2nd & 3rd places</small></div>
        </div>
      </div>

      {/* Visual Analytics Section */}
      <div className="analytics-grid">
        <div className="table-panel analytics-card">
          <div className="panel-title">
            <div>
              <span className="eyebrow"><BarChart3 size={13} style={{ verticalAlign: 'middle' }} /> VISUAL CHART</span>
              <h3>Attendance Rate by Event</h3>
            </div>
          </div>
          {eventStats.length ? (
            <div className="bar-chart">
              {eventStats.map(ev => (
                <div className="bar-row" key={ev._id}>
                  <div className="bar-label">
                    <b>{ev.title}</b>
                    <span>{ev.attended}/{ev.registered} ({ev.attendanceRate}%)</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill accent" style={{ width: `${ev.attendanceRate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="muted pad">No event data to visualize yet.</p>}
        </div>

        <div className="table-panel analytics-card">
          <div className="panel-title">
            <div>
              <span className="eyebrow"><Trophy size={13} style={{ verticalAlign: 'middle' }} /> VISUAL CHART</span>
              <h3>Top Performers Points</h3>
            </div>
          </div>
          {topPerformers.length ? (
            <div className="bar-chart">
              {topPerformers.map((s, idx) => (
                <div className="bar-row" key={s._id}>
                  <div className="bar-label">
                    <b>#{idx + 1} {s.name}</b>
                    <span>{s.eventPoints} pts · {s.wins} wins</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill green" style={{ width: `${Math.round((s.eventPoints / maxPoints) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="muted pad">Publish event results to populate performer charts.</p>}
        </div>

        <div className="table-panel analytics-card">
          <div className="panel-title">
            <div>
              <span className="eyebrow">VISUAL CHART · ATTENDANCE DONUT</span>
              <h3>Overall Attendance Split</h3>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 22, padding: '12px 6px' }}>
            <svg width="112" height="112" viewBox="0 0 112 112" aria-label={`Overall attendance ${overallRate}%`}>
              <circle cx="56" cy="56" r={donutRadius} fill="none" stroke="rgba(148,163,184,0.25)" strokeWidth="14" />
              <circle
                cx="56" cy="56" r={donutRadius} fill="none" stroke="#7c3aed" strokeWidth="14"
                strokeDasharray={donutCirc}
                strokeDashoffset={donutCirc * (1 - overallRate / 100)}
                strokeLinecap="round"
                transform="rotate(-90 56 56)"
              />
              <text x="56" y="61" textAnchor="middle" fontSize="18" fontWeight="800" fill="currentColor">{overallRate}%</text>
            </svg>
            <div>
              <div style={{ marginBottom: 6 }}><b>{summary.totalAttended}</b> Attended</div>
              <div style={{ color: 'var(--cc-muted)' }}><b>{Math.max(0, summary.totalRegistrations - summary.totalAttended)}</b> Absent / Pending</div>
            </div>
          </div>
        </div>

        <div className="table-panel analytics-card">
          <div className="panel-title">
            <div>
              <span className="eyebrow">VISUAL CHART · DEPARTMENTS</span>
              <h3>Students by Department</h3>
            </div>
          </div>
          {departmentBreakdown.length ? (
            <div className="bar-chart">
              {departmentBreakdown.map(d => (
                <div className="bar-row" key={d.department}>
                  <div className="bar-label">
                    <b>{d.department}</b>
                    <span>{d.count} students</span>
                  </div>
                  <div className="bar-track">
                    <div className="bar-fill accent" style={{ width: `${Math.round((d.count / maxDept) * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          ) : <p className="muted pad">No department data yet.</p>}
        </div>
      </div>

      <div className="table-panel" style={{ marginTop: 22 }}>
        <div className="panel-title">
          <div>
            <span className="eyebrow">LEADERBOARD</span>
            <h3>Top Performers</h3>
          </div>
        </div>
        {topPerformers.length ? topPerformers.map((s, idx) => (
          <div className="manage-event" key={s._id}>
            <div className="avatar small" style={{ background: idx === 0 ? '#c8f169' : 'var(--cc-soft)', color: idx === 0 ? '#14200d' : 'var(--cc-text)', fontWeight: 800 }}>
              #{idx + 1}
            </div>
            <div className="manage-event-info">
              <b>{s.name} ({s.studentId})</b>
              <span>{s.department} · {s.attendedEvents}/{s.registeredEvents} attended · {s.wins} wins</span>
            </div>
            <span className="status-pill verified-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <Award size={14} /> {s.eventPoints} pts
            </span>
          </div>
        )) : <p className="muted pad">No student performance records yet. Publish event results to populate the leaderboard.</p>}
      </div>

      <div className="table-panel" style={{ marginTop: 22 }}>
        <div className="panel-title">
          <div>
            <span className="eyebrow">ALL PARTICIPANTS</span>
            <h3>Student Stats</h3>
          </div>
        </div>
        {students.length ? (
          <div style={{ overflowX: 'auto' }}>
            <table className="stats-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>ID</th>
                  <th>Dept</th>
                  <th>Registered</th>
                  <th>Attended</th>
                  <th>Wins</th>
                  <th>Event Points</th>
                </tr>
              </thead>
              <tbody>
                {students.map(s => (
                  <tr key={s._id}>
                    <td><b>{s.name}</b></td>
                    <td>{s.studentId}</td>
                    <td>{s.department}</td>
                    <td>{s.registeredEvents}</td>
                    <td>{s.attendedEvents}</td>
                    <td>{s.wins}</td>
                    <td><b>{s.eventPoints}</b></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="muted pad">No students registered for your events yet.</p>}
      </div>
    </div>
  );
}
