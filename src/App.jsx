import { useState, useMemo, useEffect, useRef } from "react";
import { RefreshCw, ChevronDown, AlertCircle, Info, ExternalLink, Play, Pause, Cloud, CloudOff } from "lucide-react";
import { INITIAL_PROJECTS } from "./projects";

const BEAM_DURATION = 9; // seconds per full sweep
const SEA_SIZE = 320;
const SEA_CENTER = SEA_SIZE / 2;
const TIME_STORAGE_KEY = "fa:times"; // localStorage — real browser API, works on any host

function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return h;
}
function seededRandom(seed) {
  const x = Math.sin(seed) * 10000;
  return x - Math.floor(x);
}
function islandPath(cx, cy, baseR, seed) {
  const points = 9;
  const pts = [];
  for (let i = 0; i < points; i++) {
    const a = (i / points) * Math.PI * 2;
    const jitter = 0.72 + 0.5 * seededRandom(seed + i * 12.9);
    const r = baseR * jitter;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  let d = `M ${(pts[0][0] + pts[points - 1][0]) / 2} ${(pts[0][1] + pts[points - 1][1]) / 2} `;
  for (let i = 0; i < points; i++) {
    const next = pts[(i + 1) % points];
    const mid = [(pts[i][0] + next[0]) / 2, (pts[i][1] + next[1]) / 2];
    d += `Q ${pts[i][0]} ${pts[i][1]} ${mid[0]} ${mid[1]} `;
  }
  return d + "Z";
}

const TOKENS = {
  void: "#0B0E14",
  panel: "#12161F",
  panelBorder: "#1E2430",
  textPrimary: "#E8E6E0",
  textMuted: "#6B7280",
  signal: "#4ADE80",
  shipped: "#38BDF8",
  alert: "#F5A623",
  closed: "#52525B",
  amber: "#FFB000",
  amberDim: "#7A5400",
  mono: "'JetBrains Mono', ui-monospace, monospace",
  display: "'Space Grotesk', 'Inter', sans-serif",
  body: "'Inter', -apple-system, sans-serif",
};

const STATUS_RANK = { shipped: 0, active: 1, open: 2, tracked: 3, closed: 4 };

const ISLAND_POSITIONS = (() => {
  const placed = [];
  const result = {};
  INITIAL_PROJECTS.forEach((p) => {
    const seed = hashSeed(p.id);
    let x, y, tries = 0;
    do {
      const a = seededRandom(seed + tries * 7.1) * Math.PI * 2;
      const r = 58 + seededRandom(seed + tries * 3.3 + 1) * 90;
      x = SEA_CENTER + r * Math.cos(a);
      y = SEA_CENTER + r * Math.sin(a);
      tries++;
    } while (placed.some((q) => Math.hypot(q.x - x, q.y - y) < 40) && tries < 15);
    placed.push({ x, y });
    result[p.id] = { x, y };
  });
  return result;
})();

const MDL_HISTORY = [
  { v: "14", date: "Jul 21, 2026", note: "Discovered Custom Instructions were never actually reaching projects (only Feed notes were); fixed portfolio-wide. Guarida's real Vercel deployment saga; a chat-session-overclaiming incident resolved fairly" },
  { v: "13", date: "Jul 18, 2026", note: "Guarida found structurally invisible for 11 days (wrong Drive location), fixed and fully integrated; Fable 5 certification scoped to HDYD?'s pose-detection milestone" },
  { v: "12", date: "Jul 18, 2026", note: "known-issues.md system + full historical sweep; Direct-Instructions-for-CC mechanism replicated portfolio-wide" },
  { v: "11", date: "Jul 14, 2026", note: "Chain/Koreko infrastructure-vs-product boundary resolved as standing principle; Koreko bilingual launch + real trademark collision" },
  { v: "10", date: "Jul 12, 2026", note: "Board expanded (Sandel, Beard, Tufekci); Deprog activated and confirmed worthy; HDYD? pose-detection proof-of-concept complete" },
  { v: "09", date: "Jul 8, 2026", note: "Session-end auto-reporting clause added; all onboarding custom instructions consolidated into one canonical template" },
  { v: "08", date: "Jul 8, 2026", note: "OR/F/W architecture formalized; FA restyled (Faro icon, amber-terminal info panels); timer removed" },
  { v: "07", date: "Jul 8, 2026", note: "News sweep: D_words shipped, Consejero + AfterParty pivots, Menu Learning discovered live, 6 ventures onboarded, 2 misfiling bugs fixed" },
  { v: "06", date: "Jul 8, 2026", note: "First portfolio-wide Board/Antiboard review; HDYD? naming fixed; systemic Claude-dependency fragility flagged" },
  { v: "05", date: "Jul 7, 2026", note: "Fable 5 milestone certification added, routed via future Routine" },
  { v: "04", date: "Jul 6, 2026", note: "Reactive-building rule confirmed; AI-visibility checklist flagged premature" },
  { v: "03", date: "Jul 6, 2026", note: "Antiboard built (Taleb, Newport, Turkle, Regulatory lens)" },
  { v: "02", date: "Jul 5, 2026", note: "Reconnector closed; D_words made top priority" },
  { v: "01", date: "Jul 4, 2026", note: "First full snapshot across all active ventures" },
  { v: "15", date: "Aug 13, 2026", note: "Deployed to GitHub/Vercel as a real standalone site — Anthropic-API-based Drive refresh/timer-sync replaced with a Google service account doing direct file I/O (no LLM, no credit card in this path)" },
];

const STATUS_COLOR = {
  active: TOKENS.signal,
  shipped: TOKENS.shipped,
  open: TOKENS.alert,
  tracked: TOKENS.textMuted,
  closed: TOKENS.closed,
};

function clockPosOf(id) {
  const { x, y } = ISLAND_POSITIONS[id];
  const angle = (Math.atan2(y - SEA_CENTER, x - SEA_CENTER) * 180) / Math.PI;
  return (((angle + 90) % 360) + 360) % 360;
}

function formatHM(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0 && m === 0) return "0m";
  if (h === 0) return `${m}m`;
  return `${h}h ${m}m`;
}

function FaroIcon({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40">
      <circle cx="20" cy="20" r="19" fill="#171008" stroke={TOKENS.amberDim} strokeWidth="1" />
      <path d="M16 30 L18 12 L22 12 L24 30 Z" fill={TOKENS.textPrimary} />
      <rect x="16.6" y="16" width="6.8" height="2.6" fill={TOKENS.amber} />
      <rect x="16.9" y="21" width="6.2" height="2.6" fill={TOKENS.amber} />
      <rect x="17.2" y="26" width="5.6" height="2.6" fill={TOKENS.amber} />
      <rect x="17.3" y="8" width="5.4" height="4.2" fill={TOKENS.amber} />
      <path d="M16.5 8 L23.5 8 L21.7 4.5 L18.3 4.5 Z" fill={TOKENS.textPrimary} />
      <path d="M23.5 9.6 L33.5 5.8" stroke={TOKENS.amber} strokeWidth="1.8" opacity="0.9" strokeLinecap="round" />
      <path d="M23.3 11 L32 9.8" stroke={TOKENS.amber} strokeWidth="1.3" opacity="0.55" strokeLinecap="round" />
      <path d="M16.5 9.6 L6.5 5.8" stroke={TOKENS.amber} strokeWidth="1.8" opacity="0.9" strokeLinecap="round" />
      <path d="M16.7 11 L8 9.8" stroke={TOKENS.amber} strokeWidth="1.3" opacity="0.55" strokeLinecap="round" />
      <path d="M14 30 L26 30 L28.5 33.5 L11.5 33.5 Z" fill={TOKENS.textMuted} />
    </svg>
  );
}

function IslandNode({ project, isLit }) {
  const { x, y } = ISLAND_POSITIONS[project.id];
  const color = STATUS_COLOR[project.status];
  const isActive = project.status === "active" || project.status === "shipped";
  const angle = (Math.atan2(y - SEA_CENTER, x - SEA_CENTER) * 180) / Math.PI;
  const seed = hashSeed(project.id);
  const d = islandPath(x, y, project.size, seed);
  const labelBelow = angle > -45 && angle < 135;

  return (
    <g style={{ opacity: isLit ? 1 : 0.18, transition: "opacity 0.5s ease" }}>
      <circle
        cx={x} cy={y} r={project.size * 1.9} fill={color} filter="url(#islandGlow)"
        style={{ opacity: isLit ? 0.32 : 0, transition: "opacity 0.6s ease" }}
      />
      {isActive && (
        <path d={d} fill={color} opacity="0.2">
          <animateTransform attributeName="transform" type="scale" values="1;1.12;1" dur="2.8s" repeatCount="indefinite" additive="sum" />
        </path>
      )}
      {project.status === "closed" ? (
        <path d={d} fill="none" stroke={color} strokeWidth="1.5" />
      ) : (
        <path d={d} fill={color} />
      )}
      <text
        x={x} y={y + (labelBelow ? project.size + 16 : -project.size - 8)} textAnchor="middle"
        fill={TOKENS.textPrimary} style={{ fontFamily: TOKENS.mono, fontSize: "11px", letterSpacing: "0.02em" }}
      >
        {project.name}
      </text>
    </g>
  );
}

// Amber CRT-terminal style "further info" panel
function TerminalInfoPanel({ project, onClose, secs, isRunning, onToggleTimer, timesLoaded, sync }) {
  const driveUrl = project.folderId ? `https://drive.google.com/drive/folders/${project.folderId}` : null;
  return (
    <div
      style={{
        marginTop: 10, borderRadius: 8, padding: "14px 16px", position: "relative", overflow: "hidden",
        background: "radial-gradient(ellipse at center, #1a1206 0%, #0d0a04 100%)",
        border: `1px solid ${TOKENS.amberDim}`,
        boxShadow: `inset 0 0 24px rgba(255,176,0,0.08)`,
        fontFamily: TOKENS.mono,
      }}
    >
      <div
        aria-hidden="true"
        style={{
          position: "absolute", inset: 0, pointerEvents: "none", opacity: 0.06,
          backgroundImage: "repeating-linear-gradient(0deg, #fff 0px, #fff 1px, transparent 1px, transparent 3px)",
        }}
      />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <span style={{ color: TOKENS.amber, fontSize: 11, letterSpacing: "0.12em", textShadow: "0 0 6px rgba(255,176,0,0.6)" }}>
          &gt; {project.name.toUpperCase()}_INFO
        </span>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", color: TOKENS.amberDim, fontFamily: TOKENS.mono, fontSize: 12, cursor: "pointer" }}
        >
          [x]
        </button>
      </div>
      <div style={{ color: TOKENS.amber, fontSize: 12, marginBottom: 6, textShadow: "0 0 4px rgba(255,176,0,0.4)" }}>
        STATUS: {project.verdict}
      </div>
      <div style={{ color: TOKENS.amberDim, fontSize: 10, marginBottom: 4, letterSpacing: "0.08em" }}>
        ADVANCEMENT_LOG:
      </div>
      <div style={{ color: "#E8C88A", fontSize: 12.5, lineHeight: 1.6, marginBottom: 10 }}>
        {project.advancement}
      </div>

      {project.lastLog && (
        <div style={{ borderTop: `1px dashed ${TOKENS.amberDim}`, paddingTop: 10, marginBottom: 10 }}>
          <div style={{ color: TOKENS.amberDim, fontSize: 10, marginBottom: 4, letterSpacing: "0.08em" }}>
            LATEST_LOG_ENTRY (raw, unread by AI):
          </div>
          <div style={{ color: "#E8C88A", fontSize: 11.5, marginBottom: 2 }}>{project.lastLog.title}</div>
          <div style={{ color: TOKENS.amberDim, fontSize: 10, marginBottom: 6 }}>
            {new Date(project.lastLog.createdTime).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}
          </div>
          {project.lastLog.snippet && (
            <div style={{ color: TOKENS.textMuted, fontSize: 11, lineHeight: 1.5 }}>
              {project.lastLog.snippet}…
            </div>
          )}
        </div>
      )}

      {driveUrl ? (
        <a
          href={driveUrl} target="_blank" rel="noreferrer"
          style={{ display: "inline-flex", alignItems: "center", gap: 6, color: TOKENS.amber, fontSize: 11, textDecoration: "none", borderBottom: `1px dotted ${TOKENS.amberDim}`, marginBottom: 12 }}
        >
          <ExternalLink size={11} /> open_drive_folder --{project.id}
        </a>
      ) : (
        <div style={{ color: TOKENS.amberDim, fontSize: 11, marginBottom: 12 }}>drive_folder: not_indexed</div>
      )}

      <div style={{ borderTop: `1px dashed ${TOKENS.amberDim}`, paddingTop: 10 }}>
        <div style={{ color: TOKENS.amberDim, fontSize: 10, marginBottom: 6, letterSpacing: "0.08em" }}>
          HOURS_WORKED:
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            onClick={onToggleTimer}
            disabled={!timesLoaded}
            style={{
              display: "flex", alignItems: "center", gap: 6,
              background: isRunning ? "rgba(244,114,182,0.12)" : "transparent",
              border: `1px solid ${isRunning ? "#F472B6" : TOKENS.amberDim}`,
              color: isRunning ? "#F472B6" : TOKENS.amber,
              borderRadius: 6, padding: "5px 10px", fontFamily: TOKENS.mono, fontSize: 11,
              cursor: timesLoaded ? "pointer" : "default", opacity: timesLoaded ? 1 : 0.5,
            }}
          >
            {isRunning ? <Pause size={11} /> : <Play size={11} />}
            {isRunning ? "pause" : "start"}
          </button>
          <span style={{ color: "#E8C88A", fontSize: 12 }}>{formatHM(secs)} logged</span>
          {sync === "syncing" && (
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: TOKENS.amberDim }}>
              <Cloud size={11} className="animate-spin" /> writing to Log…
            </span>
          )}
          {sync === "synced" && (
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: "#4ADE80" }}>
              <Cloud size={11} /> reported to project's Log
            </span>
          )}
          {sync === "error" && (
            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 10, color: TOKENS.alert }}>
              <CloudOff size={11} /> Drive write failed — kept locally only
            </span>
          )}
        </div>
      </div>

      <div style={{ color: TOKENS.amberDim, fontSize: 10, marginTop: 10 }}>
        &gt; _<span style={{ opacity: 0.7 }}>{"█"}</span>
      </div>
    </div>
  );
}

export default function FA() {
  const [projects, setProjects] = useState(INITIAL_PROJECTS);
  const [lastUpdated, setLastUpdated] = useState("Jul 21, 2026 · from MDL-14");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [infoId, setInfoId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [startTime] = useState(() => Date.now());
  const [elapsedMs, setElapsedMs] = useState(0);

  // --- Time-tracking (hours invested per project) ---
  const [times, setTimes] = useState({}); // { [id]: accumulatedSeconds } — local cache, via localStorage
  const [runningId, setRunningId] = useState(null);
  const [runStart, setRunStart] = useState(null);
  const [timesLoaded, setTimesLoaded] = useState(false);
  const [syncStatus, setSyncStatus] = useState({}); // { [id]: 'idle'|'syncing'|'synced'|'error' }
  const [now, setNow] = useState(Date.now());
  const runningIdRef = useRef(null);
  const runStartRef = useRef(null);
  const timesRef = useRef({});

  useEffect(() => { runningIdRef.current = runningId; }, [runningId]);
  useEffect(() => { runStartRef.current = runStart; }, [runStart]);
  useEffect(() => { timesRef.current = times; }, [times]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Local cache load — real localStorage, works on any host. The Drive write
  // in reportSessionToDrive() below is the durable record; this is just a
  // same-browser convenience cache.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(TIME_STORAGE_KEY);
      setTimes(raw ? JSON.parse(raw) : {});
    } catch (e) {
      setTimes({});
    } finally {
      setTimesLoaded(true);
    }
  }, []);

  function persistTimeLocal(id, seconds) {
    try {
      const next = { ...timesRef.current, [id]: seconds };
      window.localStorage.setItem(TIME_STORAGE_KEY, JSON.stringify(next));
    } catch (e) {
      // best-effort cache only; Drive write below is unaffected
    }
  }

  // Writes this session's length into the project's OWN Drive Log folder via
  // /api/log-time (a Vercel function using a Google service account — direct
  // Drive file I/O, no AI, no Anthropic billing in this path).
  async function reportSessionToDrive(id, deltaSeconds, cumulativeSeconds) {
    if (deltaSeconds < 30) return; // skip trivial blips
    setSyncStatus((prev) => ({ ...prev, [id]: "syncing" }));
    try {
      const response = await fetch("/api/log-time", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: id, deltaSeconds, cumulativeSeconds }),
      });
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      setSyncStatus((prev) => ({ ...prev, [id]: "synced" }));
    } catch (e) {
      setSyncStatus((prev) => ({ ...prev, [id]: "error" }));
    }
  }

  function toggleTimer(id) {
    const curRunning = runningIdRef.current;
    const curStart = runStartRef.current;
    if (curRunning) {
      const elapsed = (Date.now() - curStart) / 1000;
      const newTotal = (timesRef.current[curRunning] || 0) + elapsed;
      setTimes((prev) => ({ ...prev, [curRunning]: newTotal }));
      persistTimeLocal(curRunning, newTotal);
      reportSessionToDrive(curRunning, elapsed, newTotal);
      if (curRunning === id) {
        setRunningId(null);
        setRunStart(null);
        return;
      }
    }
    setRunningId(id);
    setRunStart(Date.now());
    setSyncStatus((prev) => ({ ...prev, [id]: "idle" }));
  }

  function liveSeconds(id) {
    const base = times[id] || 0;
    if (runningId === id && runStart) {
      return base + (now - runStart) / 1000;
    }
    return base;
  }

  useEffect(() => {
    const tick = setInterval(() => {
      setElapsedMs((Date.now() - startTime) % (BEAM_DURATION * 1000));
    }, 100);
    return () => clearInterval(tick);
  }, [startTime]);

  const LIT_WINDOW_MS = 700;
  function isIslandLit(id) {
    const targetMs = (clockPosOf(id) / 360) * BEAM_DURATION * 1000;
    const period = BEAM_DURATION * 1000;
    const diff = Math.abs(elapsedMs - targetMs);
    const circularDist = Math.min(diff, period - diff);
    return circularDist <= LIT_WINDOW_MS / 2;
  }

  const size = SEA_SIZE;
  const center = SEA_CENTER;

  const activeCount = useMemo(() => projects.filter((p) => p.status === "active" || p.status === "shipped").length, [projects]);
  const totalHoursAll = useMemo(() => {
    const totalSeconds = projects.reduce((sum, p) => sum + liveSeconds(p.id), 0);
    return formatHM(totalSeconds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projects, times, runningId, now]);

  const sortedProjects = useMemo(
    () => [...projects].sort((a, b) => (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9)),
    [projects]
  );

  // Pulls each project's latest Log entry via /api/refresh-status (Google
  // service account, direct Drive read, no AI). Attaches it as `lastLog` —
  // status/verdict/advancement stay founder/Faro-set, since classifying
  // that from raw Log text is a reasoning step this endpoint doesn't do.
  async function handleRefresh() {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/refresh-status");
      if (!response.ok) throw new Error(`Request failed (${response.status})`);
      const data = await response.json();
      const byId = Object.fromEntries((data.projects || []).map((r) => [r.id, r.lastLog]));

      setProjects((prev) => prev.map((p) => (byId[p.id] !== undefined ? { ...p, lastLog: byId[p.id] } : p)));
      setLastUpdated(
        new Date().toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " · live from Drive"
      );
    } catch (err) {
      setError(err.message || "Refresh failed — showing last known state");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{ minHeight: "100vh", background: TOKENS.void, color: TOKENS.textPrimary, fontFamily: TOKENS.body, padding: "44px 24px 72px" }}>
      <div style={{ maxWidth: 480, margin: "0 auto" }}>
        <div style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10 }}>
            <FaroIcon size={40} />
            <h1 style={{ fontFamily: TOKENS.display, fontSize: 42, fontWeight: 600, margin: 0, letterSpacing: "-0.02em", lineHeight: 1 }}>
              Faro
            </h1>
          </div>
          <div style={{ fontFamily: TOKENS.mono, fontSize: 12, color: TOKENS.textMuted }}>
            {lastUpdated} · {activeCount} active/shipped · {totalHoursAll} logged
          </div>
        </div>

        <div style={{ display: "flex", justifyContent: "center", margin: "20px 0 8px", position: "relative" }}>
          <div
            style={{
              position: "absolute", width: size, height: size, borderRadius: "50%",
              background: "conic-gradient(from 0deg, rgba(232,230,224,0.45) 0deg, rgba(232,230,224,0) 25deg, rgba(232,230,224,0) 335deg, rgba(232,230,224,0.45) 360deg)",
              transform: `rotate(${(elapsedMs / (BEAM_DURATION * 1000)) * 360}deg)`,
              filter: "blur(16px)", pointerEvents: "none",
            }}
          />
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <defs>
              <filter id="seaMist" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>
              <filter id="islandGlow" x="-150%" y="-150%" width="400%" height="400%"><feGaussianBlur stdDeviation="10"/></filter>
            </defs>
            <ellipse cx={center - 30} cy={center + 40} rx="90" ry="40" fill="#E8E6E0" opacity="0.035" filter="url(#seaMist)"/>
            <ellipse cx={center + 50} cy={center - 20} rx="80" ry="36" fill="#E8E6E0" opacity="0.03" filter="url(#seaMist)"/>
            <circle cx={center} cy={center} r="5" fill={TOKENS.textMuted} />
            <text x={center} y={center + 20} textAnchor="middle" fill={TOKENS.textMuted} style={{ fontFamily: TOKENS.mono, fontSize: "10px", letterSpacing: "0.06em" }}>
              FARO
            </text>
            {projects.map((p) => (<IslandNode key={p.id} project={p} isLit={isIslandLit(p.id)} />))}
          </svg>
        </div>

        <div style={{ fontSize: 11, color: TOKENS.textMuted, textAlign: "center", marginBottom: 16 }}>
          Island size reflects known priority/stage, not a measured completion % — ask if you'd like real numbers wired in.
        </div>

        <button
          onClick={handleRefresh} disabled={loading}
          style={{
            width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            background: "transparent", border: `1px solid ${TOKENS.panelBorder}`, color: loading ? TOKENS.textMuted : TOKENS.textPrimary,
            borderRadius: 10, padding: "10px 16px", fontFamily: TOKENS.body, fontSize: 14, cursor: loading ? "default" : "pointer", marginBottom: 20,
          }}
        >
          <RefreshCw size={15} className={loading ? "animate-spin" : ""} />
          {loading ? "Checking Drive…" : "Pull latest Log entries"}
        </button>

        {error && (
          <div style={{ display: "flex", gap: 8, alignItems: "flex-start", background: "rgba(245,166,35,0.08)", border: `1px solid rgba(245,166,35,0.25)`, borderRadius: 10, padding: "10px 12px", marginBottom: 16, fontSize: 13, color: TOKENS.alert }}>
            <AlertCircle size={15} style={{ marginTop: 2, flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        <div style={{ fontFamily: TOKENS.mono, fontSize: 11, letterSpacing: "0.1em", color: TOKENS.textMuted, textTransform: "uppercase", margin: "36px 0 12px" }}>
          Ventures
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {sortedProjects.map((p) => {
            const isOpen = expandedId === p.id;
            const isInfo = infoId === p.id;
            return (
              <div key={p.id} style={{ background: TOKENS.panel, border: `1px solid ${TOKENS.panelBorder}`, borderRadius: 12, padding: "12px 14px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <button
                    onClick={() => setExpandedId(isOpen ? null : p.id)}
                    style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, background: "none", border: "none", color: "inherit", cursor: "pointer", padding: 0, fontFamily: TOKENS.body, textAlign: "left" }}
                  >
                    <span style={{ width: 8, height: 8, borderRadius: "50%", background: STATUS_COLOR[p.status], flexShrink: 0 }} />
                    <span style={{ fontSize: 15, fontWeight: 500 }}>{p.name}</span>
                    {(liveSeconds(p.id) > 0 || runningId === p.id) && (
                      <span style={{ fontFamily: TOKENS.mono, fontSize: 11, color: runningId === p.id ? "#F472B6" : TOKENS.textMuted }}>
                        {formatHM(liveSeconds(p.id))}{runningId === p.id ? " ●" : ""}
                      </span>
                    )}
                  </button>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <button
                      onClick={() => setInfoId(isInfo ? null : p.id)}
                      title="More info"
                      style={{ background: "none", border: `1px solid ${isInfo ? TOKENS.amber : TOKENS.panelBorder}`, borderRadius: 6, color: isInfo ? TOKENS.amber : TOKENS.textMuted, cursor: "pointer", padding: 4, display: "flex" }}
                    >
                      <Info size={13} />
                    </button>
                    <button
                      onClick={() => setExpandedId(isOpen ? null : p.id)}
                      style={{ background: "none", border: "none", cursor: "pointer", padding: 4, display: "flex" }}
                    >
                      <ChevronDown size={16} style={{ color: TOKENS.textMuted, transform: isOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div style={{ marginTop: 10, paddingLeft: 18 }}>
                    <div style={{ fontFamily: TOKENS.mono, fontSize: 11, color: STATUS_COLOR[p.status], marginBottom: 4 }}>{p.verdict}</div>
                    <div style={{ fontSize: 13, color: TOKENS.textMuted, lineHeight: 1.5 }}>{p.description}</div>
                  </div>
                )}
                {isInfo && (
                  <TerminalInfoPanel
                    project={p}
                    onClose={() => setInfoId(null)}
                    secs={liveSeconds(p.id)}
                    isRunning={runningId === p.id}
                    onToggleTimer={() => toggleTimer(p.id)}
                    timesLoaded={timesLoaded}
                    sync={syncStatus[p.id] || "idle"}
                  />
                )}
              </div>
            );
          })}
        </div>

        <div style={{ marginTop: 36 }}>
          <button
            onClick={() => setHistoryOpen(!historyOpen)}
            style={{ width: "100%", display: "flex", alignItems: "center", justifyContent: "space-between", background: "none", border: "none", color: TOKENS.textMuted, cursor: "pointer", padding: "8px 0", fontFamily: TOKENS.mono, fontSize: 12, letterSpacing: "0.04em", textTransform: "uppercase" }}
          >
            <span>MDL history ({MDL_HISTORY.length})</span>
            <ChevronDown size={14} style={{ transform: historyOpen ? "rotate(180deg)" : "none", transition: "transform 0.15s" }} />
          </button>
          {historyOpen && (
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8 }}>
              {MDL_HISTORY.map((m) => (
                <div key={m.v} style={{ display: "flex", gap: 12, fontSize: 13 }}>
                  <span style={{ fontFamily: TOKENS.mono, color: TOKENS.textMuted, flexShrink: 0, width: 32 }}>{m.v}</span>
                  <div>
                    <div style={{ color: TOKENS.textPrimary }}>{m.note}</div>
                    <div style={{ fontFamily: TOKENS.mono, fontSize: 11, color: TOKENS.textMuted }}>{m.date}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
