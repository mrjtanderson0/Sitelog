import { useState, useEffect, useMemo } from 'react';
import {
  Play, Square, Plus, Trash2, Edit3, Check, X, Calendar, Download,
  Hammer, Tag, Users, History as HistoryIcon, FileText, ChevronLeft,
  ChevronRight, AlertCircle, Settings as SettingsIcon, ClipboardList,
} from 'lucide-react';

// ---------- Constants ----------
const STORAGE_KEY = 'sitelog_data_v2';

const DEFAULT_COST_CODES = [
  { id: 'cc_cable_inst', code: 'CABLE-INST', description: 'Cable installation' },
  { id: 'cc_cable_term', code: 'CABLE-TERM', description: 'Cable termination' },
  { id: 'cc_tray', code: 'TRAY-INST', description: 'Cable tray install' },
  { id: 'cc_earth', code: 'EARTH', description: 'Earthing' },
  { id: 'cc_equip', code: 'EQUIP-INST', description: 'Equipment install' },
  { id: 'cc_test', code: 'TEST-COMM', description: 'Testing & commissioning' },
  { id: 'cc_civil', code: 'CIVIL', description: 'Civil works' },
  { id: 'cc_toolbox', code: 'TOOLBOX', description: 'Toolbox / safety' },
  { id: 'cc_travel', code: 'TRAVEL', description: 'Travel' },
  { id: 'cc_standby', code: 'STANDBY', description: 'Standby / idle' },
];

const DEFAULT_DATA = {
  workers: [],
  costCodes: DEFAULT_COST_CODES,
  entries: [],
};

const QUICK_DURATIONS = [15, 30, 60, 120, 240, 480];

// ---------- Helpers ----------
const SANS = "'IBM Plex Sans', system-ui, -apple-system, sans-serif";
const MONO = "'IBM Plex Mono', ui-monospace, 'SF Mono', Menlo, monospace";

function genId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function fmtMins(m) {
  if (m == null || isNaN(m)) return '—';
  const total = Math.max(0, Math.round(m));
  const h = Math.floor(total / 60);
  const min = total % 60;
  if (h === 0) return `${min}m`;
  if (min === 0) return `${h}h`;
  return `${h}h ${min}m`;
}

function fmtHours(m) {
  if (m == null || isNaN(m)) return '0.00';
  return (m / 60).toFixed(2);
}

function fmtTime(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function fmtDateLong(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'short' });
}

function fmtDateShort(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T00:00:00');
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

function shiftDate(isoDate, days) {
  const d = new Date(isoDate + 'T00:00:00');
  d.setDate(d.getDate() + days);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

function parseDuration(input) {
  if (!input) return null;
  const s = String(input).trim().toLowerCase();
  if (!s) return null;
  if (/^\d+(\.\d+)?h?$/.test(s)) {
    return Math.round(parseFloat(s) * 60);
  }
  if (/^\d+m$/.test(s)) {
    return parseInt(s, 10);
  }
  let total = 0;
  const hMatch = s.match(/(\d+(?:\.\d+)?)\s*h/);
  const mMatch = s.match(/(\d+)\s*m/);
  const colon = s.match(/^(\d+):(\d+)$/);
  if (colon) return parseInt(colon[1], 10) * 60 + parseInt(colon[2], 10);
  if (hMatch) total += parseFloat(hMatch[1]) * 60;
  if (mMatch) total += parseInt(mMatch[1], 10);
  return total > 0 ? Math.round(total) : null;
}

function csvEscape(v) {
  if (v == null) return '';
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function workerInitials(name) {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_DATA;
    const p = JSON.parse(raw);
    return {
      workers: Array.isArray(p.workers) ? p.workers : [],
      costCodes: (Array.isArray(p.costCodes) && p.costCodes.length) ? p.costCodes : DEFAULT_COST_CODES,
      entries: Array.isArray(p.entries) ? p.entries : [],
    };
  } catch {
    return DEFAULT_DATA;
  }
}

function saveData(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('Save failed', e);
    return false;
  }
}

// ---------- Main App ----------
export default function App() {
  const [data, setData] = useState(loadData);
  const [tab, setTab] = useState('log');
  const [now, setNow] = useState(Date.now());
  const [editingEntry, setEditingEntry] = useState(null);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30 * 1000);
    return () => clearInterval(id);
  }, []);

  function persist(next) {
    setData(next);
    if (!saveData(next)) flash('Save failed — try again');
  }

  function flash(msg) {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  }

  // ---- Mutations ----
  function addWorker(name, rate) {
    const w = { id: genId('w'), name: name.trim(), rate: rate || '' };
    persist({ ...data, workers: [...data.workers, w] });
  }
  function updateWorker(id, patch) {
    persist({ ...data, workers: data.workers.map(w => w.id === id ? { ...w, ...patch } : w) });
  }
  function deleteWorker(id) {
    persist({ ...data, workers: data.workers.filter(w => w.id !== id) });
  }
  function addCostCode(code, description) {
    const c = { id: genId('cc'), code: code.trim().toUpperCase(), description: description.trim() };
    persist({ ...data, costCodes: [...data.costCodes, c] });
  }
  function updateCostCode(id, patch) {
    persist({ ...data, costCodes: data.costCodes.map(c => c.id === id ? { ...c, ...patch } : c) });
  }
  function deleteCostCode(id) {
    persist({ ...data, costCodes: data.costCodes.filter(c => c.id !== id) });
  }
  function addEntry(entry) {
    const e = { id: genId('e'), ...entry };
    persist({ ...data, entries: [...data.entries, e] });
    flash('Logged');
  }
  function updateEntry(id, patch) {
    persist({ ...data, entries: data.entries.map(e => e.id === id ? { ...e, ...patch } : e) });
  }
  function deleteEntry(id) {
    persist({ ...data, entries: data.entries.filter(e => e.id !== id) });
    flash('Deleted');
  }
  function startTimer(workerId, costCodeId) {
    const e = {
      id: genId('e'),
      date: todayISO(),
      workerId, costCodeId,
      startTime: new Date().toISOString(),
      endTime: null,
      durationMinutes: null,
      notes: '',
    };
    persist({ ...data, entries: [...data.entries, e] });
    flash('Timer started');
  }
  function stopTimer(id) {
    const entry = data.entries.find(e => e.id === id);
    if (!entry || !entry.startTime) return;
    const endTime = new Date().toISOString();
    const mins = Math.max(1, Math.round((new Date(endTime) - new Date(entry.startTime)) / 60000));
    persist({
      ...data,
      entries: data.entries.map(e => e.id === id ? { ...e, endTime, durationMinutes: mins } : e),
    });
    flash(`Stopped — ${fmtMins(mins)}`);
  }

  const activeTimers = useMemo(
    () => data.entries.filter(e => e.startTime && !e.endTime),
    [data.entries]
  );

  const todayEntries = useMemo(
    () => data.entries.filter(e => e.date === todayISO()),
    [data.entries]
  );

  const todayTotalMins = useMemo(() => {
    return todayEntries.reduce((sum, e) => {
      if (e.durationMinutes) return sum + e.durationMinutes;
      if (e.startTime && !e.endTime) {
        return sum + Math.round((now - new Date(e.startTime)) / 60000);
      }
      return sum;
    }, 0);
  }, [todayEntries, now]);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-50 flex flex-col" style={{ fontFamily: SANS }}>
      <header className="sticky top-0 z-20 bg-zinc-950/95 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-amber-400 flex items-center justify-center" style={{ clipPath: 'polygon(0 0, 100% 0, 100% 70%, 70% 100%, 0 100%)' }}>
              <Hammer size={16} className="text-zinc-950" strokeWidth={2.5} />
            </div>
            <div>
              <div className="font-bold tracking-tight text-base leading-none">SITELOG</div>
              <div className="text-[10px] text-zinc-500 tracking-[0.2em] uppercase mt-0.5">Crew Time Tracker</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Today</div>
            <div className="font-semibold tabular-nums" style={{ fontFamily: MONO }}>
              {fmtMins(todayTotalMins)}
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 pb-24">
        {tab === 'log' && (
          <LogTab
            data={data}
            now={now}
            activeTimers={activeTimers}
            onStart={startTimer}
            onStop={stopTimer}
            onAdd={addEntry}
            onGoSetup={() => setTab('setup')}
          />
        )}
        {tab === 'history' && (
          <HistoryTab
            data={data}
            now={now}
            onEdit={setEditingEntry}
            onDelete={deleteEntry}
            onStop={stopTimer}
          />
        )}
        {tab === 'setup' && (
          <SetupTab
            data={data}
            onAddWorker={addWorker}
            onUpdateWorker={updateWorker}
            onDeleteWorker={deleteWorker}
            onAddCostCode={addCostCode}
            onUpdateCostCode={updateCostCode}
            onDeleteCostCode={deleteCostCode}
          />
        )}
        {tab === 'export' && (
          <ExportTab data={data} />
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 z-20 bg-zinc-950 border-t border-zinc-800">
        <div className="grid grid-cols-4">
          <NavBtn active={tab === 'log'} onClick={() => setTab('log')} icon={ClipboardList} label="Log" badge={activeTimers.length} />
          <NavBtn active={tab === 'history'} onClick={() => setTab('history')} icon={HistoryIcon} label="History" />
          <NavBtn active={tab === 'setup'} onClick={() => setTab('setup')} icon={SettingsIcon} label="Setup" />
          <NavBtn active={tab === 'export'} onClick={() => setTab('export')} icon={Download} label="Export" />
        </div>
      </nav>

      {editingEntry && (
        <EditEntryModal
          entry={editingEntry}
          data={data}
          onClose={() => setEditingEntry(null)}
          onSave={(patch) => { updateEntry(editingEntry.id, patch); setEditingEntry(null); }}
          onDelete={() => { deleteEntry(editingEntry.id); setEditingEntry(null); }}
        />
      )}

      {toast && (
        <div className="fixed bottom-24 left-1/2 -translate-x-1/2 z-30 bg-amber-400 text-zinc-950 px-4 py-2 rounded-full text-sm font-semibold shadow-lg shadow-amber-400/20">
          {toast}
        </div>
      )}
    </div>
  );
}

// ---------- Bottom Nav Button ----------
function NavBtn({ active, onClick, icon: Icon, label, badge }) {
  return (
    <button
      onClick={onClick}
      className={`relative flex flex-col items-center justify-center gap-1 py-3 transition-colors ${
        active ? 'text-amber-400' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {active && <div className="absolute top-0 left-1/2 -translate-x-1/2 w-12 h-0.5 bg-amber-400" />}
      <Icon size={20} strokeWidth={active ? 2.5 : 2} />
      <span className="text-[10px] tracking-wider uppercase font-semibold">{label}</span>
      {badge > 0 && (
        <span className="absolute top-2 right-1/2 translate-x-5 bg-emerald-500 text-zinc-950 text-[9px] font-bold rounded-full w-4 h-4 flex items-center justify-center">
          {badge}
        </span>
      )}
    </button>
  );
}

// ---------- Log Tab ----------
function LogTab({ data, now, activeTimers, onStart, onStop, onAdd, onGoSetup }) {
  const [mode, setMode] = useState('timer');
  const [workerId, setWorkerId] = useState(null);
  const [costCodeId, setCostCodeId] = useState(null);
  const [duration, setDuration] = useState(60);
  const [customDuration, setCustomDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [date, setDate] = useState(todayISO());

  const canSubmit = workerId && costCodeId && (mode === 'timer' || (duration > 0 || parseDuration(customDuration) > 0));

  function reset() {
    setWorkerId(null);
    setCostCodeId(null);
    setDuration(60);
    setCustomDuration('');
    setNotes('');
    setDate(todayISO());
  }

  function handleSubmit() {
    if (!canSubmit) return;
    if (mode === 'timer') {
      onStart(workerId, costCodeId);
    } else {
      const mins = parseDuration(customDuration) || duration;
      onAdd({
        date,
        workerId,
        costCodeId,
        startTime: null,
        endTime: null,
        durationMinutes: mins,
        notes: notes.trim(),
      });
    }
    reset();
  }

  if (data.workers.length === 0) {
    return (
      <div className="px-4 py-8">
        <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-6 text-center">
          <div className="w-14 h-14 mx-auto mb-4 bg-zinc-800 rounded-full flex items-center justify-center">
            <Users className="text-amber-400" size={26} />
          </div>
          <h2 className="text-lg font-semibold mb-2">Add your crew first</h2>
          <p className="text-sm text-zinc-400 mb-5">
            Add the workers you want to track. You can edit or remove them anytime.
          </p>
          <button
            onClick={onGoSetup}
            className="bg-amber-400 text-zinc-950 font-semibold px-5 py-2.5 rounded-md hover:bg-amber-300 transition-colors"
          >
            Set up crew
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 space-y-4">
      {activeTimers.length > 0 && (
        <section>
          <SectionLabel icon={Play} label="Running" />
          <div className="space-y-2">
            {activeTimers.map(e => {
              const w = data.workers.find(x => x.id === e.workerId);
              const c = data.costCodes.find(x => x.id === e.costCodeId);
              const elapsed = Math.round((now - new Date(e.startTime)) / 60000);
              return (
                <div key={e.id} className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 flex items-center gap-3">
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{w?.name || 'Unknown'}</div>
                    <div className="text-xs text-zinc-400 truncate" style={{ fontFamily: MONO }}>
                      {c?.code || '—'} · started {fmtTime(e.startTime)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-semibold tabular-nums" style={{ fontFamily: MONO }}>
                      {fmtMins(elapsed)}
                    </div>
                  </div>
                  <button
                    onClick={() => onStop(e.id)}
                    className="bg-red-500 hover:bg-red-400 text-white font-semibold px-3 py-2 rounded-md flex items-center gap-1.5 text-sm shrink-0"
                  >
                    <Square size={14} fill="currentColor" />
                    STOP
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <SectionLabel icon={Plus} label="New entry" />
        <div className="grid grid-cols-2 bg-zinc-900 border border-zinc-800 rounded-lg p-1 gap-1">
          <button
            onClick={() => setMode('timer')}
            className={`py-2.5 rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${
              mode === 'timer' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Play size={14} fill="currentColor" /> Start timer
          </button>
          <button
            onClick={() => setMode('duration')}
            className={`py-2.5 rounded-md text-sm font-semibold transition-colors flex items-center justify-center gap-1.5 ${
              mode === 'duration' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Check size={16} /> Log duration
          </button>
        </div>
      </section>

      <section>
        <SectionLabel icon={Users} label="Worker" />
        <div className="grid grid-cols-3 gap-2">
          {data.workers.map(w => {
            const isActive = activeTimers.some(t => t.workerId === w.id);
            const sel = workerId === w.id;
            return (
              <button
                key={w.id}
                onClick={() => setWorkerId(w.id)}
                className={`relative aspect-[1.4] rounded-lg border-2 transition-all p-2 flex flex-col items-center justify-center gap-1 ${
                  sel
                    ? 'border-amber-400 bg-amber-400/10'
                    : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                }`}
              >
                {isActive && (
                  <div className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                )}
                <div
                  className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm ${
                    sel ? 'bg-amber-400 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
                  }`}
                  style={{ fontFamily: MONO }}
                >
                  {workerInitials(w.name)}
                </div>
                <div className="text-[11px] font-medium text-center leading-tight line-clamp-2">
                  {w.name}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <SectionLabel icon={Tag} label="Cost code" />
        <div className="grid grid-cols-2 gap-2">
          {data.costCodes.map(c => {
            const sel = costCodeId === c.id;
            return (
              <button
                key={c.id}
                onClick={() => setCostCodeId(c.id)}
                className={`text-left rounded-lg border-2 transition-all p-3 ${
                  sel
                    ? 'border-amber-400 bg-amber-400/10'
                    : 'border-zinc-800 bg-zinc-900 hover:border-zinc-700'
                }`}
              >
                <div
                  className={`text-xs font-bold tracking-wider ${sel ? 'text-amber-400' : 'text-zinc-300'}`}
                  style={{ fontFamily: MONO }}
                >
                  {c.code}
                </div>
                <div className="text-[11px] text-zinc-500 mt-0.5 leading-tight line-clamp-2">
                  {c.description}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {mode === 'duration' && (
        <>
          <section>
            <SectionLabel icon={Calendar} label="Date" />
            <div className="flex items-center gap-2">
              <button
                onClick={() => setDate(shiftDate(date, -1))}
                className="w-10 h-10 rounded-md bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-zinc-800"
              >
                <ChevronLeft size={18} />
              </button>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="flex-1 bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
                style={{ fontFamily: MONO, colorScheme: 'dark' }}
              />
              <button
                onClick={() => setDate(shiftDate(date, 1))}
                className="w-10 h-10 rounded-md bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-zinc-800"
              >
                <ChevronRight size={18} />
              </button>
            </div>
            {date !== todayISO() && (
              <button
                onClick={() => setDate(todayISO())}
                className="text-xs text-amber-400 mt-1.5 hover:underline"
              >
                Reset to today
              </button>
            )}
          </section>

          <section>
            <SectionLabel icon={ClipboardList} label="Duration" />
            <div className="grid grid-cols-3 gap-2 mb-2">
              {QUICK_DURATIONS.map(m => {
                const sel = !customDuration && duration === m;
                return (
                  <button
                    key={m}
                    onClick={() => { setDuration(m); setCustomDuration(''); }}
                    className={`py-3 rounded-md font-semibold transition-colors ${
                      sel
                        ? 'bg-amber-400 text-zinc-950'
                        : 'bg-zinc-900 border border-zinc-800 text-zinc-300 hover:border-zinc-700'
                    }`}
                    style={{ fontFamily: MONO }}
                  >
                    {fmtMins(m)}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              placeholder='Custom: "1h 30m", "1.5", "90m"'
              value={customDuration}
              onChange={(e) => setCustomDuration(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
              style={{ fontFamily: MONO }}
            />
            {customDuration && parseDuration(customDuration) && (
              <div className="text-xs text-amber-400 mt-1.5" style={{ fontFamily: MONO }}>
                = {fmtMins(parseDuration(customDuration))}
              </div>
            )}
          </section>
        </>
      )}

      <section>
        <SectionLabel icon={FileText} label="Notes" optional />
        <textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="e.g. Bay 4 ground work, weather delay, etc."
          rows={2}
          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600 resize-none"
        />
      </section>

      <button
        onClick={handleSubmit}
        disabled={!canSubmit}
        className={`w-full py-4 rounded-lg font-bold tracking-wide transition-all flex items-center justify-center gap-2 ${
          canSubmit
            ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300 active:scale-[0.99]'
            : 'bg-zinc-900 text-zinc-600 cursor-not-allowed border border-zinc-800'
        }`}
      >
        {mode === 'timer' ? (
          <>
            <Play size={18} fill="currentColor" /> START TIMER
          </>
        ) : (
          <>
            <Check size={20} /> SAVE ENTRY
          </>
        )}
      </button>
    </div>
  );
}

// ---------- History Tab ----------
function HistoryTab({ data, now, onEdit, onDelete, onStop }) {
  const [date, setDate] = useState(todayISO());
  const [view, setView] = useState('day');

  const dayEntries = useMemo(
    () => data.entries
      .filter(e => e.date === date)
      .sort((a, b) => (b.startTime || '').localeCompare(a.startTime || '')),
    [data.entries, date]
  );

  const daySummary = useMemo(() => {
    const map = new Map();
    let total = 0;
    for (const e of dayEntries) {
      const mins = e.durationMinutes ?? (e.startTime && !e.endTime ? Math.round((now - new Date(e.startTime)) / 60000) : 0);
      total += mins;
      const c = data.costCodes.find(x => x.id === e.costCodeId);
      const key = c?.code || '?';
      map.set(key, (map.get(key) || 0) + mins);
    }
    return { total, byCode: Array.from(map.entries()).sort((a, b) => b[1] - a[1]) };
  }, [dayEntries, data.costCodes, now]);

  const allByDate = useMemo(() => {
    const map = new Map();
    for (const e of data.entries) {
      const mins = e.durationMinutes ?? (e.startTime && !e.endTime ? Math.round((now - new Date(e.startTime)) / 60000) : 0);
      map.set(e.date, (map.get(e.date) || 0) + mins);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [data.entries, now]);

  return (
    <div className="px-4 py-4 space-y-4">
      <div className="grid grid-cols-2 bg-zinc-900 border border-zinc-800 rounded-lg p-1 gap-1">
        <button
          onClick={() => setView('day')}
          className={`py-2 rounded-md text-sm font-semibold transition-colors ${
            view === 'day' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          By day
        </button>
        <button
          onClick={() => setView('all')}
          className={`py-2 rounded-md text-sm font-semibold transition-colors ${
            view === 'all' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          All dates
        </button>
      </div>

      {view === 'day' && (
        <>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setDate(shiftDate(date, -1))}
              className="w-10 h-10 rounded-md bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-zinc-800"
            >
              <ChevronLeft size={18} />
            </button>
            <div className="flex-1 text-center">
              <div className="font-semibold">{fmtDateLong(date)}</div>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="text-xs text-zinc-500 bg-transparent border-none focus:outline-none"
                style={{ fontFamily: MONO, colorScheme: 'dark' }}
              />
            </div>
            <button
              onClick={() => setDate(shiftDate(date, 1))}
              className="w-10 h-10 rounded-md bg-zinc-900 border border-zinc-800 flex items-center justify-center hover:bg-zinc-800"
            >
              <ChevronRight size={18} />
            </button>
          </div>

          {dayEntries.length > 0 && (
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
              <div className="flex items-baseline justify-between mb-3">
                <div className="text-[10px] text-zinc-500 uppercase tracking-widest">Total</div>
                <div className="text-2xl font-bold tabular-nums" style={{ fontFamily: MONO }}>
                  {fmtMins(daySummary.total)}
                </div>
              </div>
              <div className="space-y-1.5">
                {daySummary.byCode.map(([code, mins]) => {
                  const pct = daySummary.total > 0 ? (mins / daySummary.total) * 100 : 0;
                  return (
                    <div key={code}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span style={{ fontFamily: MONO }} className="text-zinc-300">{code}</span>
                        <span className="tabular-nums text-zinc-400" style={{ fontFamily: MONO }}>
                          {fmtMins(mins)}
                        </span>
                      </div>
                      <div className="h-1 bg-zinc-800 rounded-full overflow-hidden">
                        <div className="h-full bg-amber-400" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {dayEntries.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No entries" subtitle={`Nothing logged for ${fmtDateShort(date)}.`} />
          ) : (
            <div className="space-y-2">
              {dayEntries.map(e => (
                <EntryRow key={e.id} entry={e} data={data} now={now} onEdit={onEdit} onDelete={onDelete} onStop={onStop} />
              ))}
            </div>
          )}
        </>
      )}

      {view === 'all' && (
        <div className="space-y-2">
          {allByDate.length === 0 ? (
            <EmptyState icon={ClipboardList} title="No entries yet" subtitle="Start logging on the Log tab." />
          ) : (
            allByDate.map(([d, mins]) => (
              <button
                key={d}
                onClick={() => { setDate(d); setView('day'); }}
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg p-3 hover:border-zinc-700 flex items-center justify-between text-left"
              >
                <div>
                  <div className="font-semibold">{fmtDateLong(d)}</div>
                  <div className="text-xs text-zinc-500" style={{ fontFamily: MONO }}>
                    {data.entries.filter(e => e.date === d).length} entries
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="font-semibold tabular-nums" style={{ fontFamily: MONO }}>
                    {fmtMins(mins)}
                  </div>
                  <ChevronRight size={16} className="text-zinc-600" />
                </div>
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

function EntryRow({ entry, data, now, onEdit, onDelete, onStop }) {
  const [confirmDel, setConfirmDel] = useState(false);
  const w = data.workers.find(x => x.id === entry.workerId);
  const c = data.costCodes.find(x => x.id === entry.costCodeId);
  const isActive = entry.startTime && !entry.endTime;
  const mins = entry.durationMinutes ?? (isActive ? Math.round((now - new Date(entry.startTime)) / 60000) : 0);

  return (
    <div className={`rounded-lg border p-3 ${isActive ? 'bg-emerald-500/10 border-emerald-500/30' : 'bg-zinc-900 border-zinc-800'}`}>
      <div className="flex items-start gap-3">
        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
          isActive ? 'bg-emerald-500 text-zinc-950' : 'bg-zinc-800 text-zinc-300'
        }`} style={{ fontFamily: MONO }}>
          {workerInitials(w?.name || '?')}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline justify-between gap-2">
            <div className="font-semibold truncate">{w?.name || 'Unknown worker'}</div>
            <div className="font-semibold tabular-nums shrink-0" style={{ fontFamily: MONO }}>
              {fmtMins(mins)}
            </div>
          </div>
          <div className="text-xs text-zinc-400 mt-0.5 flex items-center gap-1.5 flex-wrap">
            <span style={{ fontFamily: MONO }} className="text-amber-400">{c?.code || '—'}</span>
            <span className="text-zinc-600">·</span>
            <span className="truncate">{c?.description || '—'}</span>
          </div>
          {entry.startTime && (
            <div className="text-xs text-zinc-500 mt-0.5" style={{ fontFamily: MONO }}>
              {fmtTime(entry.startTime)}{entry.endTime ? ` → ${fmtTime(entry.endTime)}` : isActive ? ' → running…' : ''}
            </div>
          )}
          {entry.notes && (
            <div className="text-xs text-zinc-300 mt-1.5 bg-zinc-950/50 rounded px-2 py-1.5 border border-zinc-800/50">
              {entry.notes}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-3 pt-3 border-t border-zinc-800/50">
        {isActive && (
          <button
            onClick={() => onStop(entry.id)}
            className="bg-red-500 hover:bg-red-400 text-white text-xs font-semibold px-3 py-1.5 rounded flex items-center gap-1.5"
          >
            <Square size={11} fill="currentColor" /> Stop
          </button>
        )}
        <button
          onClick={() => onEdit(entry)}
          className="text-xs text-zinc-400 hover:text-zinc-200 flex items-center gap-1.5 px-2 py-1.5"
        >
          <Edit3 size={12} /> Edit
        </button>
        <div className="ml-auto">
          {confirmDel ? (
            <div className="flex gap-1.5">
              <button
                onClick={() => onDelete(entry.id)}
                className="text-xs bg-red-500 text-white px-2 py-1.5 rounded font-semibold"
              >
                Confirm
              </button>
              <button
                onClick={() => setConfirmDel(false)}
                className="text-xs text-zinc-400 px-2 py-1.5"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              onClick={() => setConfirmDel(true)}
              className="text-xs text-zinc-500 hover:text-red-400 flex items-center gap-1.5 px-2 py-1.5"
            >
              <Trash2 size={12} /> Delete
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------- Setup Tab ----------
function SetupTab({
  data,
  onAddWorker, onUpdateWorker, onDeleteWorker,
  onAddCostCode, onUpdateCostCode, onDeleteCostCode,
}) {
  const [section, setSection] = useState('workers');

  return (
    <div className="px-4 py-4 space-y-4">
      <div className="grid grid-cols-2 bg-zinc-900 border border-zinc-800 rounded-lg p-1 gap-1">
        <button
          onClick={() => setSection('workers')}
          className={`py-2 rounded-md text-sm font-semibold transition-colors ${
            section === 'workers' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Workers ({data.workers.length})
        </button>
        <button
          onClick={() => setSection('codes')}
          className={`py-2 rounded-md text-sm font-semibold transition-colors ${
            section === 'codes' ? 'bg-amber-400 text-zinc-950' : 'text-zinc-400'
          }`}
        >
          Cost codes ({data.costCodes.length})
        </button>
      </div>

      {section === 'workers' ? (
        <WorkersSection workers={data.workers} onAdd={onAddWorker} onUpdate={onUpdateWorker} onDelete={onDeleteWorker} />
      ) : (
        <CostCodesSection codes={data.costCodes} onAdd={onAddCostCode} onUpdate={onUpdateCostCode} onDelete={onDeleteCostCode} />
      )}
    </div>
  );
}

function WorkersSection({ workers, onAdd, onUpdate, onDelete }) {
  const [name, setName] = useState('');
  const [rate, setRate] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [confirmDelId, setConfirmDelId] = useState(null);

  function handleAdd() {
    if (!name.trim()) return;
    onAdd(name, rate);
    setName('');
    setRate('');
  }

  return (
    <div className="space-y-3">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2">
        <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Add worker</div>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
        />
        <div className="flex gap-2">
          <input
            type="number"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            placeholder="Hourly rate (optional)"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
            style={{ fontFamily: MONO }}
          />
          <button
            onClick={handleAdd}
            disabled={!name.trim()}
            className="bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-600 text-zinc-950 font-semibold px-4 rounded-md flex items-center gap-1.5"
          >
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      {workers.length === 0 ? (
        <EmptyState icon={Users} title="No workers yet" subtitle="Add your crew above." />
      ) : (
        <div className="space-y-2">
          {workers.map(w => (
            <div key={w.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
              {editingId === w.id ? (
                <EditWorkerInline worker={w} onSave={(patch) => { onUpdate(w.id, patch); setEditingId(null); }} onCancel={() => setEditingId(null)} />
              ) : (
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-zinc-800 rounded-full flex items-center justify-center font-bold text-xs" style={{ fontFamily: MONO }}>
                    {workerInitials(w.name)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold truncate">{w.name}</div>
                    {w.rate && (
                      <div className="text-xs text-zinc-500" style={{ fontFamily: MONO }}>
                        ${w.rate}/hr
                      </div>
                    )}
                  </div>
                  {confirmDelId === w.id ? (
                    <div className="flex gap-1.5">
                      <button onClick={() => { onDelete(w.id); setConfirmDelId(null); }} className="text-xs bg-red-500 text-white px-2 py-1.5 rounded font-semibold">Delete</button>
                      <button onClick={() => setConfirmDelId(null)} className="text-xs text-zinc-400 px-2 py-1.5">Cancel</button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => setEditingId(w.id)} className="p-2 text-zinc-400 hover:text-zinc-200">
                        <Edit3 size={15} />
                      </button>
                      <button onClick={() => setConfirmDelId(w.id)} className="p-2 text-zinc-500 hover:text-red-400">
                        <Trash2 size={15} />
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EditWorkerInline({ worker, onSave, onCancel }) {
  const [name, setName] = useState(worker.name);
  const [rate, setRate] = useState(worker.rate || '');
  return (
    <div className="space-y-2">
      <input
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
      />
      <input
        type="number"
        inputMode="decimal"
        value={rate}
        onChange={(e) => setRate(e.target.value)}
        placeholder="Hourly rate (optional)"
        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
        style={{ fontFamily: MONO }}
      />
      <div className="flex gap-2">
        <button onClick={() => name.trim() && onSave({ name: name.trim(), rate })} className="flex-1 bg-amber-400 text-zinc-950 font-semibold py-2 rounded-md text-sm">Save</button>
        <button onClick={onCancel} className="px-4 text-zinc-400 text-sm">Cancel</button>
      </div>
    </div>
  );
}

function CostCodesSection({ codes, onAdd, onUpdate, onDelete }) {
  const [code, setCode] = useState('');
  const [desc, setDesc] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [confirmDelId, setConfirmDelId] = useState(null);

  function handleAdd() {
    if (!code.trim() || !desc.trim()) return;
    onAdd(code, desc);
    setCode('');
    setDesc('');
  }

  return (
    <div className="space-y-3">
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 space-y-2">
        <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Add cost code</div>
        <input
          type="text"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="CODE"
          className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
          style={{ fontFamily: MONO }}
        />
        <div className="flex gap-2">
          <input
            type="text"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
            placeholder="Description"
            className="flex-1 bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
          />
          <button
            onClick={handleAdd}
            disabled={!code.trim() || !desc.trim()}
            className="bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-600 text-zinc-950 font-semibold px-4 rounded-md flex items-center gap-1.5"
          >
            <Plus size={16} /> Add
          </button>
        </div>
      </div>

      <div className="space-y-2">
        {codes.map(c => (
          <div key={c.id} className="bg-zinc-900 border border-zinc-800 rounded-lg p-3">
            {editingId === c.id ? (
              <EditCodeInline cc={c} onSave={(patch) => { onUpdate(c.id, patch); setEditingId(null); }} onCancel={() => setEditingId(null)} />
            ) : (
              <div className="flex items-center gap-3">
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-amber-400 text-sm" style={{ fontFamily: MONO }}>
                    {c.code}
                  </div>
                  <div className="text-xs text-zinc-400 truncate">{c.description}</div>
                </div>
                {confirmDelId === c.id ? (
                  <div className="flex gap-1.5">
                    <button onClick={() => { onDelete(c.id); setConfirmDelId(null); }} className="text-xs bg-red-500 text-white px-2 py-1.5 rounded font-semibold">Delete</button>
                    <button onClick={() => setConfirmDelId(null)} className="text-xs text-zinc-400 px-2 py-1.5">Cancel</button>
                  </div>
                ) : (
                  <>
                    <button onClick={() => setEditingId(c.id)} className="p-2 text-zinc-400 hover:text-zinc-200">
                      <Edit3 size={15} />
                    </button>
                    <button onClick={() => setConfirmDelId(c.id)} className="p-2 text-zinc-500 hover:text-red-400">
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function EditCodeInline({ cc, onSave, onCancel }) {
  const [code, setCode] = useState(cc.code);
  const [desc, setDesc] = useState(cc.description);
  return (
    <div className="space-y-2">
      <input
        type="text"
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
        style={{ fontFamily: MONO }}
      />
      <input
        type="text"
        value={desc}
        onChange={(e) => setDesc(e.target.value)}
        className="w-full bg-zinc-950 border border-zinc-800 rounded-md px-3 py-2 text-sm focus:outline-none focus:border-amber-400"
      />
      <div className="flex gap-2">
        <button onClick={() => code.trim() && desc.trim() && onSave({ code: code.trim().toUpperCase(), description: desc.trim() })} className="flex-1 bg-amber-400 text-zinc-950 font-semibold py-2 rounded-md text-sm">Save</button>
        <button onClick={onCancel} className="px-4 text-zinc-400 text-sm">Cancel</button>
      </div>
    </div>
  );
}

// ---------- Export Tab ----------
function ExportTab({ data }) {
  const [from, setFrom] = useState(() => shiftDate(todayISO(), -13));
  const [to, setTo] = useState(todayISO());

  const filtered = useMemo(() => {
    return data.entries.filter(e => e.date >= from && e.date <= to && e.durationMinutes != null);
  }, [data.entries, from, to]);

  const stats = useMemo(() => {
    let totalMins = 0;
    let totalCost = 0;
    let hasRates = false;
    for (const e of filtered) {
      totalMins += e.durationMinutes || 0;
      const w = data.workers.find(x => x.id === e.workerId);
      const rate = w?.rate ? parseFloat(w.rate) : null;
      if (rate) {
        hasRates = true;
        totalCost += (e.durationMinutes / 60) * rate;
      }
    }
    return { count: filtered.length, totalMins, totalCost, hasRates };
  }, [filtered, data.workers]);

  function buildCSV() {
    const headers = ['Date', 'Worker', 'Hourly Rate', 'Cost Code', 'Description', 'Hours', 'Wage Cost', 'Start', 'End', 'Notes'];
    const rows = [headers];
    const sorted = [...filtered].sort((a, b) => (a.date + (a.startTime || '')).localeCompare(b.date + (b.startTime || '')));
    for (const e of sorted) {
      const w = data.workers.find(x => x.id === e.workerId);
      const c = data.costCodes.find(x => x.id === e.costCodeId);
      const rate = w?.rate ? parseFloat(w.rate) : null;
      const hours = (e.durationMinutes / 60).toFixed(2);
      const cost = rate ? (parseFloat(hours) * rate).toFixed(2) : '';
      rows.push([
        e.date,
        w?.name || '',
        rate || '',
        c?.code || '',
        c?.description || '',
        hours,
        cost,
        e.startTime ? fmtTime(e.startTime) : '',
        e.endTime ? fmtTime(e.endTime) : '',
        e.notes || '',
      ]);
    }
    return rows.map(r => r.map(csvEscape).join(',')).join('\n');
  }

  function downloadCSV() {
    const csv = buildCSV();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sitelog_${from}_to_${to}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function setRange(days) {
    setTo(todayISO());
    setFrom(shiftDate(todayISO(), -days + 1));
  }

  return (
    <div className="px-4 py-4 space-y-4">
      <SectionLabel icon={Calendar} label="Date range" />
      <div className="grid grid-cols-3 gap-2">
        <button onClick={() => setRange(7)} className="bg-zinc-900 border border-zinc-800 rounded-md py-2 text-sm font-semibold hover:border-zinc-700">Last 7d</button>
        <button onClick={() => setRange(14)} className="bg-zinc-900 border border-zinc-800 rounded-md py-2 text-sm font-semibold hover:border-zinc-700">Last 14d</button>
        <button onClick={() => setRange(30)} className="bg-zinc-900 border border-zinc-800 rounded-md py-2 text-sm font-semibold hover:border-zinc-700">Last 30d</button>
      </div>
      <div className="space-y-2">
        <label className="text-xs text-zinc-500 uppercase tracking-widest">From</label>
        <input
          type="date"
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
          style={{ fontFamily: MONO, colorScheme: 'dark' }}
        />
        <label className="text-xs text-zinc-500 uppercase tracking-widest">To</label>
        <input
          type="date"
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
          style={{ fontFamily: MONO, colorScheme: 'dark' }}
        />
      </div>

      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 space-y-3">
        <div className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">Preview</div>
        <div className="grid grid-cols-3 gap-3">
          <Stat label="Entries" value={stats.count} />
          <Stat label="Hours" value={fmtHours(stats.totalMins)} />
          <Stat label="Wages" value={stats.hasRates ? `$${stats.totalCost.toFixed(0)}` : '—'} />
        </div>
        {!stats.hasRates && stats.count > 0 && (
          <div className="text-xs text-zinc-500 flex items-start gap-1.5 pt-2 border-t border-zinc-800">
            <AlertCircle size={12} className="mt-0.5 shrink-0" />
            <span>Add hourly rates to workers in Setup to compute wage cost.</span>
          </div>
        )}
      </div>

      <button
        onClick={downloadCSV}
        disabled={stats.count === 0}
        className={`w-full py-4 rounded-lg font-bold tracking-wide transition-all flex items-center justify-center gap-2 ${
          stats.count > 0
            ? 'bg-amber-400 text-zinc-950 hover:bg-amber-300'
            : 'bg-zinc-900 text-zinc-600 border border-zinc-800 cursor-not-allowed'
        }`}
      >
        <Download size={18} /> EXPORT CSV
      </button>

      <div className="text-xs text-zinc-500 text-center pt-2">
        Open the CSV in Excel for budget &amp; payroll workflows.
      </div>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div>
      <div className="text-[10px] text-zinc-500 uppercase tracking-widest">{label}</div>
      <div className="text-xl font-bold tabular-nums" style={{ fontFamily: MONO }}>
        {value}
      </div>
    </div>
  );
}

// ---------- Edit Entry Modal ----------
function EditEntryModal({ entry, data, onClose, onSave, onDelete }) {
  const [workerId, setWorkerId] = useState(entry.workerId);
  const [costCodeId, setCostCodeId] = useState(entry.costCodeId);
  const [date, setDate] = useState(entry.date);
  const [duration, setDuration] = useState(entry.durationMinutes != null ? String(entry.durationMinutes) : '');
  const [notes, setNotes] = useState(entry.notes || '');
  const isActive = entry.startTime && !entry.endTime;

  function handleSave() {
    if (!workerId || !costCodeId) return;
    const mins = parseDuration(duration) || parseInt(duration, 10) || entry.durationMinutes;
    onSave({
      workerId,
      costCodeId,
      date,
      durationMinutes: isActive ? null : mins,
      notes: notes.trim(),
    });
  }

  return (
    <div className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="bg-zinc-950 border-t sm:border border-zinc-800 sm:rounded-lg w-full max-w-lg max-h-[92vh] overflow-y-auto">
        <div className="sticky top-0 bg-zinc-950 border-b border-zinc-800 px-4 py-3 flex items-center justify-between">
          <h2 className="font-bold tracking-tight">Edit entry</h2>
          <button onClick={onClose} className="p-1 text-zinc-400 hover:text-zinc-100">
            <X size={20} />
          </button>
        </div>
        <div className="p-4 space-y-4">
          <div>
            <SectionLabel icon={Users} label="Worker" />
            <select
              value={workerId}
              onChange={(e) => setWorkerId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
            >
              {data.workers.map(w => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
          </div>
          <div>
            <SectionLabel icon={Tag} label="Cost code" />
            <select
              value={costCodeId}
              onChange={(e) => setCostCodeId(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
              style={{ fontFamily: MONO }}
            >
              {data.costCodes.map(c => (
                <option key={c.id} value={c.id}>{c.code} — {c.description}</option>
              ))}
            </select>
          </div>
          <div>
            <SectionLabel icon={Calendar} label="Date" />
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400"
              style={{ fontFamily: MONO, colorScheme: 'dark' }}
            />
          </div>
          {!isActive && (
            <div>
              <SectionLabel icon={ClipboardList} label="Duration (minutes)" />
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="e.g. 90 or 1h 30m"
                className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600"
                style={{ fontFamily: MONO }}
              />
              {parseDuration(duration) && (
                <div className="text-xs text-amber-400 mt-1.5" style={{ fontFamily: MONO }}>
                  = {fmtMins(parseDuration(duration))}
                </div>
              )}
            </div>
          )}
          {isActive && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 rounded-lg p-3 text-xs text-emerald-300 flex items-start gap-2">
              <AlertCircle size={14} className="mt-0.5 shrink-0" />
              <span>This timer is still running. Stop it from the History or Log tab to set a duration.</span>
            </div>
          )}
          <div>
            <SectionLabel icon={FileText} label="Notes" optional />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              className="w-full bg-zinc-900 border border-zinc-800 rounded-md px-3 py-2.5 text-sm focus:outline-none focus:border-amber-400 placeholder-zinc-600 resize-none"
            />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              onClick={handleSave}
              className="flex-1 bg-amber-400 text-zinc-950 font-bold py-3 rounded-md flex items-center justify-center gap-2"
            >
              <Check size={18} /> SAVE
            </button>
            <button
              onClick={onDelete}
              className="bg-red-500/10 text-red-400 border border-red-500/30 font-semibold px-4 rounded-md flex items-center gap-1.5 hover:bg-red-500/20"
            >
              <Trash2 size={15} /> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------- Shared bits ----------
function SectionLabel({ icon: Icon, label, optional }) {
  return (
    <div className="flex items-center gap-1.5 mb-2">
      <Icon size={12} className="text-zinc-500" />
      <span className="text-[10px] text-zinc-500 uppercase tracking-widest font-semibold">
        {label}
      </span>
      {optional && <span className="text-[10px] text-zinc-600 lowercase">(optional)</span>}
    </div>
  );
}

function EmptyState({ icon: Icon, title, subtitle }) {
  return (
    <div className="text-center py-12">
      <div className="w-12 h-12 mx-auto mb-3 bg-zinc-900 rounded-full flex items-center justify-center">
        <Icon className="text-zinc-600" size={20} />
      </div>
      <div className="font-semibold text-zinc-300">{title}</div>
      <div className="text-sm text-zinc-500 mt-1">{subtitle}</div>
    </div>
  );
}
