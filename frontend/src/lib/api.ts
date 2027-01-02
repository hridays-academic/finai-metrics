import type {
  Video,
  PeerSummary,
  PracticeAttempt,
  PracticeCard,
  PracticeCase,
  PracticePrices,
  CompanyNews,
  MacroSeries,
  NewsList,
  NewsView,
  WorldEvent,
  WorldEventIn,
  AdminBoardRow,
  OlderCompany,
  ResultProposal,
  AdminUser,
  AuditEntry,
  EventDetail,
  EventResult,
  EventOutcome,
  RecentResult,
  EventSummary,
  Forecast,
  ForecastValue,
  LeagueConfig,
  ResearchHistory,
  Season,
  ActivityResponse,
  AuthResponse,
  CompanyFinancialsResponse,
  IntradayHistoryResponse,
  LiveQuote,
  PriceHistoryResponse,
  TradingRange,
  TradingSymbolInfo,
  UserPublic,
  Workspace,
  WorkspaceState,
  WorksheetData,
} from "./types";
import { getAuthToken } from "./auth";

// Vite's dev server proxies /api to the FastAPI backend (see vite.config.ts),
// and in production this should be served behind the same origin/reverse
// proxy as the backend -- so a bare relative path is intentional here.
const BASE_URL = "/api";

// Attached whenever a token is present in localStorage -- every endpoint
// that reads it (see main.py's _current_user) treats it as optional, so
// this is safe to send unconditionally rather than threading "is the user
// signed in" through every call site.
function authHeaders(): HeadersInit {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export class ApiError extends Error {
  // `code` is set by the Results League endpoints (e.g. "forecast_locked",
  // "profile_required") so the UI can react to a specific rule.
  constructor(message: string, public status: number, public code: string | null = null) {
    super(message);
  }
}

async function parseErrorDetail(res: Response): Promise<{ message: string; code: string | null }> {
  try {
    const body = await res.json();
    if (typeof body.detail === "string") return { message: body.detail, code: null };
    if (body.detail && typeof body.detail.message === "string") {
      return { message: body.detail.message, code: body.detail.code ?? null };
    }
    // FastAPI validation errors: a list of {loc, msg}
    if (Array.isArray(body.detail) && body.detail[0]?.msg) {
      return { message: String(body.detail[0].msg).replace(/^Value error, /, ""), code: "validation" };
    }
  } catch {
    // response wasn't JSON -- fall through to generic message
  }
  return { message: "Something went wrong. Please try again.", code: null };
}

export async function fetchCompany(query: string): Promise<CompanyFinancialsResponse> {
  const res = await fetch(`${BASE_URL}/company/${encodeURIComponent(query)}`, {
    headers: authHeaders(),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// Dedupes concurrent requests for the same symbol into one real fetch --
// this is the one call fired from a useEffect (PriceChart.tsx) rather than
// an event handler, so React StrictMode's dev-mode mount->cleanup->remount
// double-invokes it on every mount. AbortController looked like the fix
// but isn't reliable here: on a fast/local connection, the first (soon-to-
// be-discarded) request can already be fully sent to -- and started
// processing on -- the server before the abort signal has any chance to
// stop it, since the two invocations happen synchronously, back-to-back,
// while a real network round-trip takes at least a few ms, and each request
// that does get through costs an upstream fetch on a cache miss. Deduping by
// symbol is deterministic instead: the
// second caller just awaits the first's already-in-flight promise, so
// exactly one real request goes out no matter how many times this fires
// for the same symbol in quick succession.
const _inFlightPriceHistory = new Map<string, Promise<PriceHistoryResponse>>();

export async function fetchPriceHistory(symbol: string): Promise<PriceHistoryResponse> {
  const existing = _inFlightPriceHistory.get(symbol);
  if (existing) return existing;

  const promise = (async () => {
    const res = await fetch(`${BASE_URL}/price-history/${encodeURIComponent(symbol)}`);
    if (!res.ok) {
      const { message } = await parseErrorDetail(res);
      throw new ApiError(message, res.status);
    }
    return res.json();
  })();

  _inFlightPriceHistory.set(symbol, promise);
  try {
    return await promise;
  } finally {
    _inFlightPriceHistory.delete(symbol);
  }
}

// ---------- Paper Trading ----------
// No authHeaders() on any of these -- see CLAUDE.md's "Paper Trading"
// section: these three endpoints are entirely yfinance-backed and don't need
// a signed-in session (portfolio state itself never touches the backend at
// all, see lib/portfolio.ts).

export async function searchTradingSymbol(query: string): Promise<TradingSymbolInfo> {
  const res = await fetch(`${BASE_URL}/trading/search/${encodeURIComponent(query)}`);
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

export async function fetchLiveQuote(symbol: string): Promise<LiveQuote> {
  const res = await fetch(`${BASE_URL}/trading/quote/${encodeURIComponent(symbol)}`);
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

export async function fetchTradingHistory(
  symbol: string,
  range: TradingRange
): Promise<IntradayHistoryResponse> {
  const res = await fetch(
    `${BASE_URL}/trading/history/${encodeURIComponent(symbol)}?range=${range}`
  );
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

export async function signUp(
  email: string,
  name: string,
  password: string,
  acceptTerms: boolean
): Promise<AuthResponse> {
  const res = await fetch(`${BASE_URL}/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, name, password, accept_terms: acceptTerms }),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

export async function logIn(email: string, password: string): Promise<AuthResponse> {
  const res = await fetch(`${BASE_URL}/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// Always resolves (never throws for "no such account") -- the backend
// deliberately returns the same generic response regardless of whether the
// email has an account, to avoid leaking which addresses are registered.
export async function forgotPassword(email: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/auth/forgot-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
}

// Called from ResetPasswordPanel.tsx with the token from the
// "?reset_token=" URL param a reset email links to.
export async function resetPassword(token: string, newPassword: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/auth/reset-password`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ token, new_password: newPassword }),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
}

// Called with the raw ID token JWT from Google Identity Services'
// credential callback (see lib/googleAuth.ts) -- main.py's /api/auth/google
// verifies it server-side before ever trusting it. Same response shape as
// signUp/logIn, so callers treat all three interchangeably.
// A brand-new Google account needs acceptTerms (the sign-up checkbox);
// without it the backend creates nothing and answers code "terms_required".
export async function loginWithGoogle(credential: string, acceptTerms: boolean): Promise<AuthResponse> {
  const res = await fetch(`${BASE_URL}/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential, accept_terms: acceptTerms }),
  });
  if (!res.ok) {
    const { message, code } = await parseErrorDetail(res);
    throw new ApiError(message, res.status, code);
  }
  return res.json();
}

export async function acceptTerms(): Promise<UserPublic> {
  const res = await fetch(`${BASE_URL}/auth/accept-terms`, { method: "POST", headers: authHeaders() });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// The first-visit spotlight was opened or skipped: remember it on the account.
export async function markGuideSeen(): Promise<UserPublic> {
  const res = await fetch(`${BASE_URL}/league/me/guide-seen`, { method: "POST", headers: authHeaders() });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// Settings -> Delete my account. `confirm` must be the typed word "DELETE".
export async function deleteAccount(confirm: string): Promise<void> {
  const res = await fetch(`${BASE_URL}/auth/delete-account`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ confirm }),
  });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
}

export async function logOut(): Promise<void> {
  await fetch(`${BASE_URL}/auth/logout`, { method: "POST", headers: authHeaders() });
}

export async function fetchMe(): Promise<UserPublic | null> {
  const res = await fetch(`${BASE_URL}/auth/me`, { headers: authHeaders() });
  if (!res.ok) return null;
  return res.json();
}

export async function fetchActivity(): Promise<ActivityResponse> {
  const res = await fetch(`${BASE_URL}/activity`, { headers: authHeaders() });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// ---------- First-party visit counter (replaces Google Analytics) ----------
// Sends only a fixed page name -- never the URL, query string or anything
// about the visitor. See backend/app/services/visits.py.
export type VisitPage =
  | "home"
  | "play"
  | "daily"
  | "ripple"
  | "skyline"
  | "shop"
  | "me"
  | "boards"
  | "schools"
  | "classes"
  | "live"
  | "consent"
  | "consentform"
  | "search"
  | "trading"
  | "reset_password"
  | "admin"
  | "league"
  | "learn"
  | "practice"
  | "workspace"
  | "event"
  | "results"
  | "privacy"
  | "terms";

export function recordVisit(page: VisitPage): void {
  fetch(`${BASE_URL}/visit`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ page }),
    keepalive: true,
  }).catch(() => {
    // Counting is best-effort; never surface an error for it.
  });
}

// Launch numbers (phase 19): a daily total of a few actions. Only the event
// name is sent. See backend/app/services/launch_numbers.py.
export type CountedEvent =
  | "ripple_start" | "ripple_finish" | "share_ripple" | "share_results"
  | "skyline_start" | "skyline_finish" | "share_skyline";
export function countEvent(event: CountedEvent): void {
  fetch(`${BASE_URL}/count`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event }),
    keepalive: true,
  }).catch(() => {});
}

export interface DailyVisits {
  day: string; // YYYY-MM-DD, India time
  page: string;
  count: number;
}

export async function fetchAdminVisits(days: number): Promise<{ days: number; rows: DailyVisits[] }> {
  const res = await fetch(`${BASE_URL}/admin/visits?days=${days}`, { headers: authHeaders() });
  if (!res.ok) {
    const { message } = await parseErrorDetail(res);
    throw new ApiError(message, res.status);
  }
  return res.json();
}

// ---------- Results League ----------

// Phase 20 (pre-load on hover, focus or touch): a GET started early is kept
// for 10 seconds and used once by the page that asks for it. Any write
// empties it, so nothing older than the last action is ever shown.
const warm = new Map<string, { at: number; p: Promise<unknown> }>();
const WARM_MS = 10_000;

export function warmGet(path: string): void {
  const key = `${getAuthToken() ? "a" : "-"}${path}`;
  const hit = warm.get(key);
  if (hit && Date.now() - hit.at < WARM_MS) return;
  const p = leagueRequest<unknown>("GET", path, undefined, true);
  p.catch(() => warm.delete(key));
  warm.set(key, { at: Date.now(), p });
}

async function leagueRequest<T>(method: string, path: string, body?: unknown, skipWarm = false, signal?: AbortSignal): Promise<T> {
  if (method !== "GET") warm.clear();
  else if (!skipWarm) {
    const key = `${getAuthToken() ? "a" : "-"}${path}`;
    const hit = warm.get(key);
    warm.delete(key);
    if (hit && Date.now() - hit.at < WARM_MS) return hit.p as Promise<T>;
  }
  // S2: signed-in GETs never share an edge-cache entry with anonymous ones.
  if (method === "GET" && getAuthToken()) path += `${path.includes("?") ? "&" : "?"}a=1`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: { ...(body !== undefined ? { "Content-Type": "application/json" } : {}), ...authHeaders() },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });
  if (!res.ok) {
    const { message, code } = await parseErrorDetail(res);
    throw new ApiError(message, res.status, code);
  }
  return (res.status === 204 ? undefined : await res.json()) as T;
}

export const fetchLeagueConfig = () => leagueRequest<LeagueConfig>("GET", "/league/config");
export const fetchLeagueEvents = (scope: "upcoming" | "scored") =>
  leagueRequest<EventSummary[]>("GET", `/league/events?scope=${scope}`);
export const fetchLeagueEvent = (id: number) => leagueRequest<EventDetail>("GET", `/league/events/${id}`);
export const fetchMyForecast = (id: number) => leagueRequest<Forecast | null>("GET", `/league/events/${id}/my-forecast`);
export const saveForecast = (id: number, body: { values: ForecastValue[]; reason_tags: string[]; note: string | null }) =>
  leagueRequest<Forecast>("PUT", `/league/events/${id}/forecast`, body);
export const fetchMyResult = (id: number) => leagueRequest<EventResult>("GET", `/league/events/${id}/my-result`);
// Public once a company is scored: actual numbers for everyone, forecast or not.
export const fetchOutcome = (id: number) => leagueRequest<EventOutcome>("GET", `/league/events/${id}/outcome`);
// A22 (7 Dec audit): Home's "What's next".
export interface NextUp {
  season_opens: string | null;
  results: { company: string; results_date: string }[];
}
export const fetchNext = () => leagueRequest<NextUp>("GET", "/league/next");
export const fetchRecentResults = () => leagueRequest<RecentResult[]>("GET", "/league/recent-results");
export const fetchMySeason = () => leagueRequest<Season>("GET", "/league/me/season");

// ---------- Practice (2026-11-18) ----------
const mysteryQuery = (mystery: boolean) => `mystery=${mystery ? "true" : "false"}`;
// A2 (7 Dec audit): whether Mystery mode can hide anything (every sector in
// the pool has 3 or more companies).
export const fetchMysteryAvailable = () =>
  leagueRequest<{ available: boolean; min_companies: number }>("GET", "/practice/mystery");
export const fetchPracticeCases = (mystery: boolean) =>
  leagueRequest<PracticeCard[]>("GET", `/practice/cases?${mysteryQuery(mystery)}`);
export const fetchPracticeCase = (code: string, mystery: boolean) =>
  leagueRequest<PracticeCase>("GET", `/practice/cases/${code}?${mysteryQuery(mystery)}`);
export const fetchPracticePrices = (code: string, mystery: boolean) =>
  leagueRequest<PracticePrices>("GET", `/practice/cases/${code}/prices?${mysteryQuery(mystery)}`);
export const submitPracticeAttempt = (code: string, ranges: ForecastValue[], mystery: boolean) =>
  leagueRequest<PracticeAttempt>("POST", `/practice/cases/${code}/attempt`, { ranges, mystery });
export const fetchResearchHistory = (companyId: number) =>
  leagueRequest<ResearchHistory>("GET", `/league/companies/${companyId}/history`);
// Research workspace: steps for anyone, saved notes/ticks/worksheet for the student.
export const fetchWorkspace = (eventId: number) => leagueRequest<Workspace>("GET", `/workspace/${eventId}`);
export const saveWorkspace = (
  eventId: number,
  body: { notes?: Record<string, string>; done?: string[]; worksheet?: WorksheetData | null },
) => leagueRequest<WorkspaceState>("PUT", `/workspace/${eventId}`, body);
export const clearWorkspace = (eventId: number) => leagueRequest<void>("DELETE", `/workspace/${eventId}`);
export const updateLeagueProfile = (body: { handle: string; age_band: string; school_name: string | null }) =>
  leagueRequest<UserPublic>("PATCH", "/league/me", body);

// Admin (ADMIN_EMAILS only)
export const adminListEvents = () => leagueRequest<AdminBoardRow[]>("GET", "/admin/events");
export const adminQuickEvent = (body: Record<string, unknown>) => leagueRequest<{ id: number }>("POST", "/admin/events/quick", body);
export const adminPatchEvent = (id: number, body: Record<string, unknown>) =>
  leagueRequest<void>("PATCH", `/admin/events/${id}`, body);
export type ActualInput = { metric_key: string; definition_key: string; value: number; source_url: string };
export const adminPutLastYear = (eventId: number, items: ActualInput[]) =>
  leagueRequest<{ opened: boolean }>("PUT", `/admin/events/${eventId}/last-year`, items);
export const adminScoreEvent = (eventId: number) =>
  leagueRequest<{ scored: number }>("POST", `/admin/events/${eventId}/score`);
// fromProposal: approving a committed proposal. Same endpoint and checks; the
// backend also logs each saved value against the proposed one.
export const adminPutResults = (eventId: number, items: ActualInput[], fromProposal = false) =>
  leagueRequest<void>("PUT", `/admin/events/${eventId}/results${fromProposal ? "?from_proposal=true" : ""}`, items);
export const adminGetProposal = (eventId: number) =>
  leagueRequest<ResultProposal>("GET", `/admin/events/${eventId}/proposal`);
export const adminListOlderResults = () => leagueRequest<OlderCompany[]>("GET", "/admin/older-results");
export type OlderApproveInput = {
  quarters: { fiscal_year_label: string; fiscal_quarter: number; metrics: { metric_key: string; definition_key: string; value: number }[] }[];
};
export const adminApproveOlderResults = (ticker: string, body: OlderApproveInput) =>
  leagueRequest<{ quarters_saved: number; archive_events_created: number }>(
    "POST",
    `/admin/older-results/${encodeURIComponent(ticker)}/approve`,
    body
  );
export const adminFindUsers = (q: string) => leagueRequest<AdminUser[]>("GET", `/admin/users?q=${encodeURIComponent(q)}`);
export interface ConsentDetails {
  parent_name: string;
  method: "signed_form" | "parent_email";
  consent_date: string; // YYYY-MM-DD
}
export const adminSetConsent = (userId: number, status: "pending" | "granted", details?: ConsentDetails) =>
  leagueRequest<void>("PUT", `/admin/users/${userId}/guardian-consent`, { status, ...details });
export const adminAudit = (limit = 100) => leagueRequest<AuditEntry[]>("GET", `/admin/audit?limit=${limit}`);

// ---------- News, world events and macro context ----------

export const fetchNews = (view: NewsView, offset = 0, limit = 20) =>
  leagueRequest<NewsList>("GET", `/news?view=${view}&offset=${offset}&limit=${limit}`);
export const fetchWorldEvents = () => leagueRequest<WorldEvent[]>("GET", "/world-events");
export const fetchMacro = () => leagueRequest<MacroSeries[]>("GET", "/macro");
export const fetchCompanyNews = (symbol: string) =>
  leagueRequest<CompanyNews>("GET", `/news/company/${encodeURIComponent(symbol)}`);
export const adminListWorldEvents = () => leagueRequest<WorldEvent[]>("GET", "/admin/world-events");
export const adminCreateWorldEvent = (body: WorldEventIn) => leagueRequest<WorldEvent>("POST", "/admin/world-events", body);
export const adminUpdateWorldEvent = (id: number, body: WorldEventIn) =>
  leagueRequest<WorldEvent>("PUT", `/admin/world-events/${id}`, body);
export const adminDeleteWorldEvent = (id: number) => leagueRequest<void>("DELETE", `/admin/world-events/${id}`);
export interface JobRun {
  job: string;
  last_run_at: string | null;
  last_ok_at: string | null;
  last_error: string | null;
  last_items: number | null;
  stored: number;
}
export const adminJobs = () => leagueRequest<JobRun[]>("GET", "/admin/jobs");

// Phase 2: weekly numbers, error reports and feedback (admin only).
export interface WeekNumbers {
  week: string;
  visits: number;
  guide_started: number;
  guide_completion_pct: number | null;
  rounds_submitted: number;
  rounds_per_visit: number | null;
  results_viewed: number;
  signups: number;
  returning_students: number;
  forecasts_submitted: number;
  students_improved: number;
}
export interface ErrorReport { created_at: string; source: string; page: string; build: string; message: string }
export interface FeedbackItem { created_at: string; page: string; message: string; email: string | null }
export const adminNumbers = () => leagueRequest<WeekNumbers[]>("GET", "/admin/numbers");
export const adminErrors = () => leagueRequest<ErrorReport[]>("GET", "/admin/errors");
export const adminFeedback = () => leagueRequest<FeedbackItem[]>("GET", "/admin/feedback");

export const fetchPeer = (symbol: string) => leagueRequest<PeerSummary>("GET", `/peer/${encodeURIComponent(symbol)}`);
export const fetchVideos = (view: NewsView) => leagueRequest<Video[]>("GET", `/videos?view=${view}`);

// Quick rounds (master plan phase 5).
export interface PlayCard {
  id: string;
  sector: string;
  sector_name: string;
  difficulty: "easy" | "medium" | "hard" | null;
  name: string | null;
  mystery_line: string | null;
  quarter: string | null;
  metric_key: string;
  label: string;
  unit: string;
  last_year: number | null;
  last_quarter: number | null;
  min_value: number;
  max_value: number;
}
export interface PlayReveal {
  actual: number;
  hit: boolean;
  points: number;
  beat_lazy: boolean | null;
  missed_by: number;
  lazy: number | null;
  note: string | null;
  name: string;
  quarter: string;
  // Phase 16: % of the other ranges that caught it and were wider (5+ players).
  rare_catch?: number | null;
}
export const fetchPlayCards = (mystery: boolean) => leagueRequest<PlayCard[]>("GET", `/play/cards?mystery=${mystery ? "true" : "false"}`);
export const revealPlayCard = (id: string, low: number, high: number, daily = false) =>
  leagueRequest<PlayReveal>("POST", `/play/cards/${encodeURIComponent(id)}/reveal`, { low, high, daily });

// Phase 6: whole rounds are re-scored and saved on the server; the daily
// challenge; progress; boards (services/play.py, progress.py, boards.py).
export interface RoundResult {
  score: number;
  hits: number;
  cards: number;
  saved: boolean;
  not_saved_reason: string | null;
  xp_gained: number;
  xp: number | null;
  level: number | null;
  best: number | null;
  new_badges: string[];
}
export const submitRound = (body: {
  kind: "quick" | "daily";
  answers: { card_id: string; low: number; high: number }[];
  gold_index?: number | null;
}) => leagueRequest<RoundResult>("POST", "/play/rounds", body);
export interface DailyChallenge {
  day: string;
  cards: PlayCard[];
  played: boolean;
  my_score: number | null;
  average: number | null;
}
export const fetchDaily = (mystery: boolean) =>
  leagueRequest<DailyChallenge>("GET", `/play/daily?mystery=${mystery ? "true" : "false"}`);

export interface Progress {
  saving: boolean;
  not_saved_reason: string | null;
  xp: number;
  level: number;
  level_start: number;
  next_level: number;
  xp_today_capped: number;
  daily_cap: number;
  days_played_this_term: number;
  ranges: number;
  ranges_inside: number;
  weeks: { week_start: string; cards: number; hits: number }[];
  badges: { key: string; name: string; description: string; earned_at: string | null }[];
  bests: { quick_round: number | null; daily_challenge: number | null; league: number | null; practice: number | null };
  unlocks: { level: number; key: string; name: string; unlocked: boolean }[];
  forecasts: { event_id: number; company: string; season_label: string; status: string; score: number | null; results_date: string }[];
}
export const fetchProgress = () => leagueRequest<Progress>("GET", "/me/progress");
// Phase 16: the League pass (Level 2), its two one-time steps, the unlock
// moment, and the season map (services/progress.py).
export interface LeaguePass {
  has_pass: boolean;
  level: number;
  xp: number;
  pass_level: number;
  from_class: boolean;
  steps: { key: "guide_finished" | "first_practice"; done: boolean; xp: number }[];
  moment: boolean;
  saving: boolean;
  open_to_all?: boolean; // 7 Dec: the server's switch is off, so nobody needs the pass
}
export const fetchLeaguePass = () => leagueRequest<LeaguePass>("GET", "/me/pass");
export const markPassSeen = () => leagueRequest<void>("POST", "/me/pass/seen");
export const finishGuideStep = () => leagueRequest<LeaguePass>("POST", "/me/steps/guide");
export interface SeasonMap {
  term_start: string;
  term_end: string;
  steps: number;
  total: number;
  today_steps: number;
  today_cap: number;
  landmarks: { company: string; results_date: string; step: number }[];
  sample: boolean;
}
export const fetchSeasonMap = () => leagueRequest<SeasonMap>("GET", "/me/season-map");
export const setLeaderboardHidden = (hidden: boolean) => leagueRequest<void>("PUT", "/me/leaderboard", { hidden });

export type BoardKind = "week" | "season" | "improved";
export interface BoardRow {
  rank: number;
  handle: string;
  value: number;
  count: number;
  you: boolean;
}
export interface Board {
  board: BoardKind;
  title: string;
  season_label: string | null;
  minimum: number;
  rows: BoardRow[];
  you: BoardRow | null;
  your_status: string | null;
  // A10 (7 Dec audit): fewer than min_players qualify, so no rows are shown.
  not_enough_players?: boolean;
  min_players?: number;
}
export const fetchBoard = (kind: BoardKind) => leagueRequest<Board>("GET", `/boards/${kind}`);
export const adminHandlesForReview = () =>
  leagueRequest<{ user_id: number; handle: string; handle_status: string }[]>("GET", "/admin/handles");
export const adminSetHandleStatus = (userId: number, status: "ok" | "review" | "blocked") =>
  leagueRequest<void>("PUT", `/admin/users/${userId}/handle-status`, { status });

// RW1 (phase 7): league and practice companies for Research's tiles.
export interface ResearchCompany {
  id: number;
  name: string;
  ticker: string;
  symbol: string;
  sector: string;
  sector_name: string;
}
export const fetchResearchCompanies = () => leagueRequest<ResearchCompany[]>("GET", "/league/companies");

// Phase 8: schools (services/schools.py).
export interface ClassInfo {
  id: number;
  code: string;
  name: string;
  teaching: boolean;
  members: number;
  show_names: boolean;
  league_pass?: boolean; // phase 16
}
export interface ClassStudent {
  user_id: number;
  display: string;
  started: boolean;
  rounds: number;
  cards: number;
  average: number | null;
  caught: number | null;
  forecasts: number;
  companies: string[];
  consent: "not_needed" | "granted" | "pending" | "paper_received";
  guide?: "not_needed" | "granted" | "form_received" | "not_yet";
}
export interface ClassSession {
  id: number;
  class_id: number;
  index: number;
  total: number;
  card: PlayCard | null;
  revealed: boolean;
  answered: number;
  members: number;
  class_range: [number, number] | null;
  actual: number | null;
  class_hit: boolean | null;
  my_range: [number, number] | null;
  my_hit: boolean | null;
  ended: boolean;
  teaching: boolean;
}
export const fetchClasses = () => leagueRequest<ClassInfo[]>("GET", "/classes");
export const createClass = (name: string) => leagueRequest<ClassInfo>("POST", "/classes", { name });
export const joinClass = (code: string) => leagueRequest<ClassInfo>("POST", "/classes/join", { code });
export const leaveClass = (id: number) => leagueRequest<void>("DELETE", `/classes/${id}/membership`);
export const fetchClassStudents = (id: number) =>
  leagueRequest<{ class: ClassInfo; students: ClassStudent[] }>("GET", `/classes/${id}/students`);
export const markPaperForm = (classId: number, studentId: number) =>
  leagueRequest<void>("PUT", `/classes/${classId}/students/${studentId}/paper-form`);
export const fetchClassBoard = (classId: number, kind: BoardKind) => leagueRequest<Board>("GET", `/classes/${classId}/boards/${kind}`);
export const setClassLeaguePass = (classId: number, on: boolean) =>
  leagueRequest<ClassInfo>("PUT", `/classes/${classId}/league-pass`, { on });
export const startSession = (classId: number) => leagueRequest<ClassSession>("POST", `/classes/${classId}/sessions`);
export const fetchCurrentSession = (classId: number) =>
  leagueRequest<{ session_id: number | null }>("GET", `/classes/${classId}/sessions/current`);
export const fetchSession = (id: number) => leagueRequest<ClassSession>("GET", `/sessions/${id}`);
export const answerSession = (id: number, low: number, high: number) =>
  leagueRequest<ClassSession>("POST", `/sessions/${id}/answer`, { low, high });
export const stepSession = (id: number, action: "reveal" | "next" | "end") =>
  leagueRequest<ClassSession>("POST", `/sessions/${id}/step`, { action });
export const requestConsent = (parentEmail: string) =>
  leagueRequest<void>("POST", "/me/consent-request", { parent_email: parentEmail });
export const fetchConsentPage = (token: string) =>
  leagueRequest<{ handle: string; expires_at: string }>("GET", `/consent/${encodeURIComponent(token)}`);
export const answerConsent = (token: string, approve: boolean, parentName: string, guide = false) =>
  leagueRequest<void>("POST", `/consent/${encodeURIComponent(token)}`, { approve, parent_name: parentName, guide });
export const adminSetRole = (userId: number, role: "student" | "teacher") =>
  leagueRequest<void>("PUT", `/admin/users/${userId}/role`, { role });
export const adminPaperForms = () =>
  leagueRequest<{ user_id: number; handle: string | null; class_name: string; received_at: string; kind?: "approval" | "guide" }[]>(
    "GET",
    "/admin/paper-forms",
  );
export const fetchConsentOptions = () =>
  leagueRequest<{ email: boolean; guide?: boolean; guide_live?: boolean }>("GET", "/consent-options");

// Phase 12: the AI guide (services/guide.py). Off unless switched on.
export const markGuideForm = (classId: number, studentId: number) =>
  leagueRequest<void>("PUT", `/classes/${classId}/students/${studentId}/guide-form`);
export const adminSetGuideConsent = (userId: number, granted: boolean) =>
  leagueRequest<void>("PUT", `/admin/users/${userId}/guide-consent`, { granted });
export type GuideMode = "off" | "staff" | "on";
export interface AdminGuide {
  mode: GuideMode;
  env_enabled: boolean;
  engine: "answers" | "fake" | "model";
  model: string;
  key_set: boolean;
  today_usd: number;
  today_calls: number;
  spend_cap_usd: number;
}
export const fetchAdminGuide = () => leagueRequest<AdminGuide>("GET", "/admin/guide");
export const setAdminGuideMode = (mode: GuideMode) => leagueRequest<AdminGuide>("PUT", "/admin/guide", { mode });

export type GuidePageKind = "home" | "learn" | "practice" | "round" | "practice_case" | "results" | "research";
export interface GuidePage {
  kind: GuidePageKind;
  card_id?: string;
  code?: string;
  event_id?: number;
  symbol?: string;
  mystery?: boolean;
}
export interface GuideStatus {
  available: boolean;
  // "answers": approved text, no AI (the January default); "fake" and "model" are AI-shaped.
  engine?: "answers" | "fake" | "model";
  reason: string | null;
  message: string | null;
  left: number | null;
}
export interface GuideTurn {
  role: "user" | "assistant";
  content: string;
}
export type GuideEvent =
  | { type: "text"; text: string }
  | { type: "replace"; text: string; outcome: string }
  | { type: "done"; outcome: string; left: number | null };

export const fetchGuideStatus = () => leagueRequest<GuideStatus>("GET", "/guide/status");

// Streams the reply as NDJSON events (services/guide.py `stream`).
export async function askGuide(
  page: GuidePage,
  question: string,
  history: GuideTurn[],
  onEvent: (e: GuideEvent) => void,
): Promise<void> {
  const res = await fetch(`${BASE_URL}/guide/ask`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...authHeaders() },
    body: JSON.stringify({ page, question, history }),
  });
  if (!res.ok) {
    const { message, code } = await parseErrorDetail(res);
    throw new ApiError(message, res.status, code);
  }
  const reader = res.body?.getReader();
  if (!reader) {
    for (const line of (await res.text()).split("\n")) if (line.trim()) onEvent(JSON.parse(line) as GuideEvent);
    return;
  }
  const decoder = new TextDecoder();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buffer += decoder.decode(value, { stream: !done });
    let at = buffer.indexOf("\n");
    while (at >= 0) {
      const line = buffer.slice(0, at).trim();
      buffer = buffer.slice(at + 1);
      if (line) onEvent(JSON.parse(line) as GuideEvent);
      at = buffer.indexOf("\n");
    }
    if (done) break;
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer.trim()) as GuideEvent);
}

// ---------- Ripple (phase 18) ----------
export interface RippleClue { country: string | null; country_name: string | null; text: string; source: string }
export interface RippleForwardQ { kind: "map" | "updown" | "range"; question: string; unit: string | null; min: number | null; max: number | null }
export interface RipplePlay {
  n: number; clues_shown: number; wrong_cards: number; detective: number; forward: number[]; total: number;
  saved: boolean; archive?: boolean; not_saved_reason: string | null; points_balance: number | null;
}
export interface RippleDay {
  n: number; number: number | null; date: string | null; approved: boolean; archive: boolean; preview: boolean;
  event_where: string; event_lat: number; event_lon: number;
  clues: RippleClue[]; cards: string[]; forward: RippleForwardQ[]; played: RipplePlay | null;
}
export interface RippleGuess { right: boolean; event: string | null; reveal: string | null; event_source: string | null }
export interface RippleForwardIn { index: number; country?: string | null; direction?: "up" | "down" | null; low?: number | null; high?: number | null }
export interface RippleForwardResult { index: number; points: number; answer: string; explain: string; source: string; km: number | null }
export interface RippleStats { players: number; average: number; found_on_clue: number[] }
export interface RipplePastDay { n: number; number: number | null; date: string; played: boolean }
export interface RippleToday { n: number | null; number?: number | null; preview_n?: number | null; archive?: RipplePastDay[] }
export interface RippleAdminDay {
  n: number; number: number | null; date: string | null; locked: boolean; origin: string; event: string; approved: boolean; answer_card: number; reveal: string; event_source: string;
  clues: { country: string | null; text: string; source: string }[]; cards: string[];
  forward: { kind: string; question: string; answer: string | number; explain: string; source: string }[];
}
export interface RippleAdminState { start: string | null; today: string; days: RippleAdminDay[] }
export const fetchRippleToday = () => leagueRequest<RippleToday>("GET", "/ripple/today");
export const fetchRippleDay = (n: number) => leagueRequest<RippleDay>("GET", `/ripple/days/${n}`);
export const rippleGuess = (n: number, card: number) => leagueRequest<RippleGuess>("POST", `/ripple/days/${n}/guess`, { card });
export const rippleForward = (n: number, body: RippleForwardIn) => leagueRequest<RippleForwardResult>("POST", `/ripple/days/${n}/forward`, body);
export const rippleFinish = (n: number, body: { clues_shown: number; wrong_cards: number[]; found_card: number; answers: RippleForwardIn[] }) =>
  leagueRequest<RipplePlay>("POST", `/ripple/days/${n}/finish`, body);
export const fetchRippleStats = (n: number) => leagueRequest<RippleStats | null>("GET", `/ripple/days/${n}/stats`);
export interface PointsRow { source: "ripple" | "league" | "practice" | "shop" | "skyline"; ref: string; points: number; day: string; ripple_number: number | null; item: string | null }
export interface MePoints {
  points: number; history: PointsRow[]; ripple_days_this_month: number;
  collection: { company: string; ripple_number: number | null; day_n: number }[];
}
export const fetchMyPoints = () => leagueRequest<MePoints>("GET", "/me/points");

// ---------- The shop (phase 19) ----------
export type ShopSlot = "ball" | "slab" | "theme" | "splash";
export interface ShopItem { id: string; slot: ShopSlot; name: string; price: number; owned: boolean; equipped: boolean }
export interface ShopState {
  items: ShopItem[]; balance: number | null; can_buy: boolean; not_saved_reason: string | null;
  equipped: Record<ShopSlot, string>;
}
export const fetchShop = () => leagueRequest<ShopState>("GET", "/shop");
export const shopBuy = (item: string) => leagueRequest<ShopState>("POST", "/shop/buy", { item });
export const shopEquip = (item: string) => leagueRequest<ShopState>("PUT", "/shop/equip", { item });

// ---------- Launch numbers (Admin, phase 19) ----------
export interface LaunchDay {
  day: string; visits: number; ripple_started: number; ripple_finished: number; forecasts: number;
  practice_rounds: number; shop_purchases: number; shares: number;
}
export interface LaunchWeek {
  week: string; ripple_players: number | null; league_players: number | null; both: number | null;
  ripple_returned: number | null; league_returned: number | null;
}
export const fetchLaunchNumbers = () => leagueRequest<{ days: LaunchDay[]; weeks: LaunchWeek[]; min_group: number }>("GET", "/admin/launch-numbers");
export const adminRippleDays = () => leagueRequest<RippleAdminState>("GET", "/admin/ripple");
export const adminSetRippleStart = (date: string) => leagueRequest<void>("PUT", "/admin/ripple/start", { date });
export const adminMoveRippleDay = (n: number, date: string) => leagueRequest<void>("PUT", `/admin/ripple/${n}/date`, { date });
export const adminSwapRippleDays = (a: number, b: number) => leagueRequest<void>("POST", "/admin/ripple/swap", { a, b });
export const adminSetRippleApproved = (n: number, approved: boolean) => leagueRequest<void>("PUT", `/admin/ripple/${n}`, { approved });

// ---------- Skyline (phase 22) ----------
export type SkylineTrade = "shop" | "factory" | "tech";
/** Phase 33: one idea from economics or business. It comes with a finished question, never before. */
export interface SkylineIdea { id: string; family: string; name: string; meaning: string; example: string | null; source: string | null }
export interface SkylinePlay {
  n: number; trade: SkylineTrade; tiers: number[]; points: number[]; total: number;
  company: string; became: string; background?: string[]; sources: string[]; turn_sources?: string[][]; levels?: number[]; building?: string | null; league_text: string | null; league_href: string | null;
  saved: boolean; archive: boolean; not_saved_reason: string | null; points_balance: number | null;
  best?: SkylineBest[];
  ideas?: SkylineIdea[];
}
/** One question after the day: every answer, best first, and your answer's place (phase 30). */
export interface SkylineBest {
  t: number; title: string; question: string; answers: { text: string; tier: number; why: string }[]; mine: number | null; idea?: SkylineIdea | null;
  real: { text: string; source?: string | null; also?: string[] };
}
/** Where a day happens (phase 36): "the fishing harbour". Only the scenery changes. */
export interface SkylinePlace { id: string; name: string }
export interface SkylineDay {
  n: number; number: number | null; date: string | null; approved: boolean; archive: boolean; preview: boolean;
  format?: "company" | "ideas"; trade: SkylineTrade; start_year: number; scene: string; turns: number; kinds: SkylineKind[]; place?: SkylinePlace;
  played: SkylinePlay | null;
}
export type SkylineKind = "move" | "call" | "typed";
export interface SkylineBrief {
  t: number; kind: SkylineKind; year: number; title: string; situation: string | null; have: string | null; question: string | null;
  story?: string | null; hint?: string | null; stage?: number | null;
}
export interface SkylinePiece { id: string; text: string }
export interface SkylineReady {
  t: number; clock: string | null; game?: string | null; seconds: number; what: SkylinePiece[]; how: SkylinePiece[];
  unit: string | null; prefix: string | null; suffix: string | null; min: number | null; max: number | null; step: number | null;
}
export interface SkylineAnswerIn { clock?: string | null; game?: string | null; what?: string | null; how?: string | null; low?: number | null; high?: number | null; text?: string | null; pick?: string | null }
export interface SkylineResult {
  t: number; kind: SkylineKind; tier: number; points: number; why: string; plan: string | null; rare: boolean | null;
  answer: string | null; real: { plan: string | null; text: string; source?: string | null; also?: string[] };
  level_move?: number;
  idea?: SkylineIdea | null;
  /** One line from the question to its idea, the idea's name between stars (phase 38). */
  link?: string | null;
  /** True once the level comes from what players really answered. */
  counted?: boolean;
}
export interface SkylineToday { n: number | null; number?: number | null; preview_n?: number | null; preview_days?: number[]; archive?: RipplePastDay[]; test_tools?: boolean; places?: SkylinePlace[] }
export interface SkylineHouse { n: number; number: number | null; date: string; trade: SkylineTrade; tiers: number[]; total: number; company: string; building?: string | null }
export interface SkylineFinishIn {
  answers: (SkylineAnswerIn & { t: number; timed_out?: boolean })[];
}
// Phase 22: whether any practice quarter is approved (the Practice tab shows only then).
export const fetchPracticeOpen = () => leagueRequest<{ open: boolean }>("GET", "/practice/open");
export const fetchSkylineToday = () => leagueRequest<SkylineToday>("GET", "/skyline/today");
export interface SkylinePreviewDay { n: number; label: string; place?: SkylinePlace }
/** Every day by its first question or company. Previews only: anywhere else this is a 404. */
export const fetchSkylinePreviewDays = () => leagueRequest<SkylinePreviewDay[]>("GET", "/skyline/preview-days");
/** Every place that is made. Previews only. */
export const fetchSkylinePreviewPlaces = () => leagueRequest<SkylinePlace[]>("GET", "/skyline/preview-places");
/** A phone's line can hang without ever failing, and the page would say "Checking" for ever: after this long the request is given
 *  up, so the player sees "Try again" (pilot check, 30 Dec). A question or the day is asked for once more by itself first. */
export const SKY_WAIT = 12_000;
async function skyRequest<T>(method: string, path: string, body?: unknown): Promise<T> {
  for (let go = 0; ; go++) {
    const stop = new AbortController();
    const id = setTimeout(() => stop.abort(), SKY_WAIT);
    try {
      return await leagueRequest<T>(method, path, body, false, stop.signal);
    } catch (e) {
      if (method !== "GET" || go > 0 || e instanceof ApiError) throw e;
    } finally {
      clearTimeout(id);
    }
  }
}
export const fetchSkylineDay = (n: number) => skyRequest<SkylineDay>("GET", `/skyline/days/${n}`);
export const fetchSkylineTurn = (n: number, t: number) => skyRequest<SkylineBrief>("GET", `/skyline/days/${n}/turns/${t}`);
/** `wait`: the seconds left of the Ready button's countdown; the server's clock starts when they end. */
export const skylineReady = (n: number, t: number, clocked: boolean, wait = 0) =>
  skyRequest<SkylineReady>("POST", `/skyline/days/${n}/turns/${t}/ready`, { clocked, wait });
/** Ready was tapped before the countdown ended: the server's clock starts now too. */
export const skylineBegin = (n: number, t: number, clock: string) => skyRequest<void>("POST", `/skyline/days/${n}/turns/${t}/begin`, { clock });
export const skylineAnswer = (n: number, t: number, body: SkylineAnswerIn) =>
  skyRequest<SkylineResult>("POST", `/skyline/days/${n}/turns/${t}/answer`, body);
// Phase 25: one typed try. "scored" ends the turn; "unsure" offers up to two choices; "unknown" means try again.
export interface SkylineTry { status: "scored" | "unsure" | "unknown" | "real" | "blocked"; reason?: "rude" | "people" | null; corrected: string | null; why?: string | null; choices: { id: string; text: string }[]; result: SkylineResult | null }
export const skylineTry = (n: number, t: number, body: SkylineAnswerIn) =>
  skyRequest<SkylineTry>("POST", `/skyline/days/${n}/turns/${t}/try`, body);
/** "Too low?": asks for a second look at an answer's score. Says nothing about who asked; today's score stays. */
export const skylineTooLow = (n: number, t: number, text: string) => leagueRequest<void>("POST", `/skyline/days/${n}/turns/${t}/too-low`, { text });
export const skylineFinish = (n: number, body: SkylineFinishIn) => skyRequest<SkylinePlay>("POST", `/skyline/days/${n}/finish`, body);
export const fetchSkylineStats = (n: number) => leagueRequest<{ players: number; average: number } | null>("GET", `/skyline/days/${n}/stats`);
export const fetchSkylineStreet = () => leagueRequest<SkylineHouse[]>("GET", "/skyline/street");
export const fetchMyIdeas = (sample = false) => leagueRequest<(SkylineIdea & { date: string })[]>("GET", `/skyline/ideas${sample ? "?sample=true" : ""}`);
/** Every place you have finished a day in, in the order you met them. */
export const fetchMyPlaces = (sample = false) => leagueRequest<(SkylinePlace & { date: string })[]>("GET", `/skyline/places${sample ? "?sample=true" : ""}`);
export interface SkylineAdminDay { n: number; number: number | null; date: string | null; locked: boolean; origin: string; company: string; approved: boolean; scene: string; place: string; place_changed: boolean }
export interface SkylineAdminState { start: string | null; today: string; places: SkylinePlace[]; days: SkylineAdminDay[] }
export const adminSkylineDays = () => leagueRequest<SkylineAdminState>("GET", "/admin/skyline");
export interface SkylineReviewRow { n: number; t: number; question: string; typed: string; times: number; kind: string | null; points: number | null }
export interface SkylineReview { too_low: SkylineReviewRow[]; unknown: SkylineReviewRow[]; looked_up: SkylineReviewRow[] }
export const adminSkylineReview = () => leagueRequest<SkylineReview>("GET", "/admin/skyline/review");
export const adminSetSkylineStart = (date: string) => leagueRequest<void>("PUT", "/admin/skyline/start", { date });
export const adminMoveSkylineDay = (n: number, date: string) => leagueRequest<void>("PUT", `/admin/skyline/${n}/date`, { date });
export const adminSwapSkylineDays = (a: number, b: number) => leagueRequest<void>("POST", "/admin/skyline/swap", { a, b });
export const adminSetSkylinePlace = (n: number, place: string | null) => leagueRequest<void>("PUT", `/admin/skyline/${n}/place`, { place });
export const adminSetSkylineApproved = (n: number, approved: boolean) => leagueRequest<void>("PUT", `/admin/skyline/${n}`, { approved });
