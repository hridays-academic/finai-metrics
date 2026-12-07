// Mirrors backend/app/models.py -- keep in sync if those schemas change.

export type MetricStatus = "good" | "warning" | "bad" | "neutral";

// Which provider served a response. yfinance is the only data provider.
export type DataSourceName = "yfinance";

// A component shown inside a tile, e.g. the three DuPont factors.
export interface MetricPart {
  label: string;
  value: number | null;
  unit: string;
}

export interface Metric {
  key: string;
  label: string;
  value: number | null;
  unit: string;
  status: MetricStatus;
  benchmark_note: string;
  formula: string;
  definition: string;
  assessment: string;
  parts?: MetricPart[] | null;
  note?: string;
}

// One period of the Research page's history tables; all null when Yahoo has
// nothing for it. EBITDA = operating profit + depreciation.
export interface HistoryRow {
  period_end_date: string;
  revenue: number | null;
  ebitda: number | null;
  ebitda_margin_pct: number | null;
  net_income: number | null;
}

export interface HistoryTable {
  annual: HistoryRow[]; // five fiscal years, newest first
  quarterly: HistoryRow[]; // eight quarter-ends, newest first
}

export interface MetricGroup {
  key: string;
  label: string;
  metrics: Metric[];
}

export interface HealthSnapshot {
  verdict: string;
  explanation: string;
  good_count: number;
  warning_count: number;
  bad_count: number;
  total_count: number;
}

export interface RawFinancials {
  currency: string;
  revenue: number | null;
  gross_profit: number | null;
  operating_income: number | null;
  net_income: number | null;
  ebit: number | null;
  interest_expense: number | null;
  total_assets: number | null;
  total_liabilities: number | null;
  total_equity: number | null;
  current_assets: number | null;
  current_liabilities: number | null;
  cash_and_equivalents: number | null;
  inventory: number | null;
  receivables: number | null;
  total_debt: number | null;
  market_cap: number | null;
  current_price: number | null;
  shares_outstanding: number | null;
  eps: number | null;
  book_value_per_share: number | null;
  dividends_per_share: number | null;
}

export interface CompanyInfo {
  ticker: string;
  resolved_symbol: string;
  exchange: string;
  company_name: string;
  sector: string | null;
  industry: string | null;
}

export interface AnalystConsensus {
  buy: number;
  hold: number;
  sell: number;
  total: number;
  buy_pct: number;
  hold_pct: number;
  sell_pct: number;
  consensus_label: string;
  target_low: number | null;
  target_mean: number | null;
  target_high: number | null;
  target_period: string | null;
  target_date: string | null; // "YYYY-MM-DD"
}

export interface CompanyFinancialsResponse {
  info: CompanyInfo;
  raw: RawFinancials;
  metric_groups: MetricGroup[];
  health_snapshot: HealthSnapshot;
  analyst_consensus: AnalystConsensus | null;
  // Which source served analyst_consensus -- null if unavailable.
  consensus_source: DataSourceName | null;
  // Date of the share price behind raw.current_price/market_cap and the
  // valuation ratios: always at least 30 days old (backend price_lag.py).
  price_as_of: string | null;
  // When the statements were fetched from Yahoo; null means just now.
  fundamentals_as_of?: string | null;
  history?: HistoryTable | null;
  // The fiscal year-end the ratios are computed from.
  ratios_period_end?: string | null;
  profile?: CompanyProfile | null;
  analysis?: Analysis | null;
}

// Rule-based analysis (backend services/analysis.py, approved templates).
export interface AnalysisLine {
  id: string;
  text: string;
}

export interface Analysis {
  sections: { key: string; title: string; sentences: AnalysisLine[] }[];
  questions: AnalysisLine[];
  pe: number | null;
}

export interface CompanyProfile {
  description: string | null;
  description_source: string | null;
  headquarters: string | null;
  website: string | null;
  employees: number | null;
  next_results_date: string | null;
  single_business: boolean;
  segments: { label: string; revenue_cr: number; share_pct: number }[];
  segment_note: string | null;
  segment_period: string | null;
  segment_source_url: string | null;
  documents: { label: string; url: string; date: string | null; source: string }[];
  peers: string[];
}

export interface PeerSummary {
  symbol: string;
  name: string;
  revenue_growth: number | null;
  ebitda_margin: number | null;
  net_margin: number | null;
  roe: number | null;
  roce: number | null;
  debt_to_equity: number | null;
  pe_ratio: number | null;
  ev_to_ebitda: number | null;
  latest_quarter: string | null;
  reported_latest_quarter: boolean;
  fundamentals_as_of: string | null;
}

export interface PricePoint {
  date: string; // "YYYY-MM-DD"
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number | null;
}

export interface PriceHistoryResponse {
  symbol: string;
  currency: string;
  points: PricePoint[]; // ~5yr weekly
  recent_points: PricePoint[]; // ~6mo daily
  active_source: DataSourceName;
  // Date of the newest close; every point is at least 30 days old.
  price_as_of: string | null;
}

export interface UserPublic {
  id: number;
  email: string;
  name: string;
  created_at: string;
  // False for a Google-only account (see api.ts's loginWithGoogle).
  has_password: boolean;
  // Results League identity -- null until set on the first league action.
  handle: string | null;
  age_band: "under_18" | "18_plus" | null;
  guardian_consent_status: "not_required" | "pending" | "granted" | null;
  school_name: string | null;
  is_admin: boolean;
  // Agreement to the Terms/Privacy Policy; needs_terms until the current
  // version is accepted (App.tsx then shows TermsPrompt).
  terms_accepted_at: string | null;
  needs_terms: boolean;
  // The first-visit guide's spotlight was opened or skipped on this account.
  guide_seen?: boolean;
  // Phase 6: "Hide me from leaderboards"; a handle under review or blocked is hidden from boards.
  leaderboard_opt_out?: boolean;
  handle_status?: "ok" | "review" | "blocked";
  // Phase 8: given by an admin; can create classes.
  is_teacher?: boolean;
}

export interface AuthResponse {
  token: string;
  user: UserPublic;
}

// ---------- Paper Trading ----------
// All three of these are served by yfinance. `is_delayed`/`source` are read by
// the UI to render the "Delayed" badge -- always true/"yfinance" today,
// but a future real-time provider swap on the backend would flip these
// with no frontend change needed.

export interface LiveQuote {
  symbol: string;
  price: number;
  previous_close: number | null;
  change: number | null;
  change_pct: number | null;
  currency: string;
  is_delayed: boolean;
  source: string;
  as_of: string; // ISO 8601
}

export type TradingRange = "1D" | "1W" | "1M" | "3M" | "1Y" | "5Y";

export interface IntradayHistoryResponse {
  symbol: string;
  range: TradingRange;
  currency: string;
  points: PricePoint[];
  is_delayed: boolean;
  source: string;
}

export interface TradingSymbolInfo {
  ticker: string;
  resolved_symbol: string;
  exchange: string;
  company_name: string;
  currency: string;
}

export interface ActivityEntry {
  action: string; // "signed_up" | "logged_in" | "searched"
  detail: string | null; // e.g. the company name, for "searched"
  created_at: string;
}

export interface ActivityResponse {
  entries: ActivityEntry[];
}

// ---------- Results League (mirrors backend/app/league_models.py) ----------

export interface LeagueMetric {
  key: "revenue_growth_yoy" | "operating_margin" | "sector_kpi";
  definition_key: string;
  label: string;
  unit: string;
  definition: string;
  min_value: number;
  max_value: number;
}

export interface LeagueConfig {
  market: string;
  timezone: string;
  confidence: number;
  core_metrics: LeagueMetric[];
  kpi_templates: { sector: string; metric: LeagueMetric; source_hint: string; non_disclosing_tickers: string[] }[];
  reason_tags: { key: string; label: string }[];
  excluded_sectors: string[];
  note_max_chars: number;
  sector_explainers: SectorExplainer[];
  league_pass_required?: boolean; // 7 Dec: false while the live league is open to everyone
}

export interface EquationTerm {
  op: string; // "" for the first term, else "x", "-", "+" or "="
  label: string;
  note: string;
}

export interface SectorExplainer {
  sector: string;
  display_name: string;
  lead: string;
  sells: string;
  sales_drivers: string;
  cost_drivers: string;
  checklist: string[];
  equation: EquationTerm[];
  key_insight: string;
}

export interface LeagueCompany {
  id: number;
  market_code: string;
  exchange: string;
  ticker: string;
  name: string;
  sector: string;
  currency: string;
  provider_symbol: string | null;
  description: string | null;
}

export type EventStatus = "draft" | "open" | "locked" | "scored";

export interface EventSummary {
  id: number;
  company: LeagueCompany;
  fiscal_year_label: string;
  fiscal_quarter: number;
  period_end_date: string;
  season_label: string;
  results_date: string;
  lock_at: string; // ISO, UTC
  status: EventStatus;
  submitted: boolean;
  my_score: number | null; // the signed-in user's event score, once scored
}

export interface EventDetail extends EventSummary {
  metrics: LeagueMetric[];
  research_notes: string | null;
  server_now: string; // the database clock when the response was built
}

export interface ForecastValue {
  metric_key: string;
  low: number;
  high: number;
}

export interface Forecast {
  event_id: number;
  submitted_at: string;
  updated_at: string;
  reason_tags: string[];
  note: string | null;
  values: (ForecastValue & { confidence: number })[];
  locked: boolean;
}

export interface QuarterRow {
  period_end_date: string;
  revenue: number | null;
  operating_margin_pct: number | null;
  net_income: number | null;
}

export interface ActualRow {
  period_id: number;
  fiscal_year_label: string;
  fiscal_quarter: number;
  period_end_date: string;
  metric_key: string;
  definition_key: string;
  value: number;
  source_url: string;
  entered_at: string;
}

export interface ResearchHistory {
  provider_rows: QuarterRow[];
  provider_source: string;
  provider_definition: string;
  provider_as_of: string | null;
  actuals: ActualRow[];
}

export type BoardStatus =
  | "needs_last_year"
  | "hidden"
  | "open"
  | "results_due"
  | "ready_to_score"
  | "scored"
  | "rescore_needed";

// One event on the admin Companies list (backend AdminBoardRow).
export interface AdminBoardRow {
  id: number;
  company_id: number;
  company_name: string;
  ticker: string;
  sector: string;
  season_label: string;
  fiscal_year_label: string;
  fiscal_quarter: number;
  period_end_date: string;
  results_date: string;
  lock_at: string;
  lock_passed: boolean;
  forecasts: number;
  raw_status: EventStatus;
  status: BoardStatus;
  year_ago_label: string;
  metrics: LeagueMetric[];
  missing_last_year: string[];
  missing_results: string[];
  research_notes: string | null;
  // Lock passed, nothing saved yet, and a committed proposal matches: "Review results".
  has_proposal: boolean;
}

// A committed proposal for an event's results (backend ResultProposalOut).
export interface ProposalMetric {
  metric_key: string;
  definition_key: string;
  label: string;
  unit: string;
  value: number;
  last_year_value: number | null;
  source_url: string;
  page: string;
  working: string;
  flag: string | null;
  note: string | null;
}

export interface ResultProposal {
  event_id: number;
  file: string;
  prepared_on: string;
  metrics: ProposalMetric[];
}

// Older quarters for Practice, approved a company at a time (admin).
export interface OlderMetric {
  metric_key: string;
  definition_key: string;
  label: string;
  unit: string;
  value: number;
  saved: number | null;
  source_url: string;
  page: string;
  working: string;
  flag: string | null;
  note: string | null;
}

export interface OlderQuarter {
  fiscal_year_label: string;
  fiscal_quarter: number;
  use: "practice" | "last_year";
  results_date: string | null;
  file: string;
  status: "new" | "saved" | "differs";
  archive_event: boolean;
  metrics: OlderMetric[];
}

export interface OlderCompany {
  ticker: string;
  company: string;
  in_stackly: boolean;
  quarters: OlderQuarter[];
}

export interface AdminUser {
  id: number;
  email: string;
  name: string;
  handle: string | null;
  age_band: string | null;
  guardian_consent_status: string | null;
  school_name: string | null;
  guardian_consent_by: string | null;
  guardian_consent_method: "signed_form" | "parent_email" | null;
  guardian_consent_date: string | null;
  role?: "student" | "teacher" | "admin";
}

export interface AuditEntry {
  id: number;
  at: string;
  actor_user_id: number | null;
  action: string;
  entity: string;
  entity_id: string;
  details: Record<string, unknown> | null;
}


// ---------- Results (mirrors league_models.ResultOut / SeasonOut) ----------

export interface MetricResult {
  metric_key: string;
  label: string;
  unit: string;
  low: number;
  high: number;
  actual: number;
  lazy: number | null;
  crowd_median: number | null;
  interval_score: number;
  points: number;
  hit: boolean;
  beat_lazy: boolean | null;
  explanations: string[];
  note: string | null; // approved like-for-like note, if any
  contrarian_bonus?: number; // phase 16, live league only; already inside `points`
  rare_catch?: number | null; // phase 16: % of the other catching ranges that were wider
}

// How a scored company turned out, for everyone (backend EventOutcomeOut).
export interface OutcomeMetric {
  metric_key: string;
  label: string;
  unit: string;
  actual: number | null;
  lazy: number | null; // last year's value, the lazy guess
  source_url: string | null;
  crowd_median: number | null;
  note: string | null;
}

export interface EventOutcome {
  event: EventSummary;
  forecasters: number;
  crowd_shown: boolean;
  crowd_explanation: string;
  metrics: OutcomeMetric[];
}

export interface RecentResult {
  event: EventSummary;
  metrics: OutcomeMetric[];
  // S4: Yahoo's cached quarters, for the difficulty colour without another request.
  provider_rows?: QuarterRow[];
}

export interface EventResult {
  event: EventSummary;
  event_score: number;
  event_score_explanation: string;
  forecasters: number;
  crowd_shown: boolean;
  crowd_explanation: string;
  lock_at: string;
  metrics: MetricResult[];
}

export interface Season {
  events_scored: number;
  average_score: number | null;
  scored_metrics: number;
  hits: number;
  calibration: number | null;
  min_metrics_for_calibration: number;
}

// ---------- News, world events and macro context (2026-11) ----------

export type NewsView = "all" | "economy" | "cement" | "autos" | "fmcg" | "it";

export interface NewsItem {
  title: string;
  url: string;
  publisher: string;
  published_at: string;
  theme: string;
  theme_label: string;
  why: string;
  sector_label?: string | null;
  publisher_domain?: string | null;
  sectors?: string[];
  chain?: string | null;
  explanation?: string | null;
}

export interface NewsList {
  items: NewsItem[];
  has_more: boolean;
  updated_at: string | null;
}

export type WorldEventSector = "economy" | "cement" | "autos" | "fmcg" | "it";

export interface WorldEvent {
  id: number;
  title: string;
  event_date: string;
  sectors: WorldEventSector[];
  sector_labels: string[];
  why: string;
  why_long?: string | null;
  chain?: string | null;
  source_url: string | null;
  pinned: boolean;
  show_until: string | null;
}

export interface WorldEventIn {
  title: string;
  event_date: string;
  sectors: WorldEventSector[];
  why: string;
  why_long: string | null;
  chain: string | null;
  source_url: string | null;
  pinned: boolean;
  show_until: string | null;
}

export interface MacroSeries {
  key: string;
  label: string;
  unit: string;
  source: string;
  source_url: string;
  frequency: "monthly" | "daily";
  sectors: string[];
  status: "ok" | "coming_soon" | "unavailable";
  points: { date: string; value: number }[];
  data_to: string | null;
  fetched_at: string | null;
}

export interface Filing {
  url: string;
  subject: string;
  filed_at: string;
  type_label: string | null;
  why: string | null;
  chain?: string | null;
  explanation?: string | null;
}

export interface Video {
  video_id: string;
  title: string;
  channel: string;
  published_at: string;
  duration_seconds: number | null;
  theme: string;
  theme_label: string;
  why: string;
  chain?: string | null;
  explanation?: string | null;
  has_thumbnail?: boolean; // our stored copy, served from /api/videos/{id}/thumbnail
}

export interface CompanyNews {
  tracked: boolean;
  company_name: string | null;
  sector: string | null;
  sector_label: string;
  filings: Filing[];
  filings_since: string | null;
  nse_url: string;
  company_news: NewsItem[];
  sector_news: NewsItem[];
  world_events: WorldEvent[];
  macro: MacroSeries[];
  videos?: Video[];
  updated_at: string | null;
}

// ---------- Research workspace ----------

export interface WorksheetData {
  inputs: Record<string, number | null>;
  units?: { this_year: (number | null)[]; last_year: (number | null)[] } | null;
  base?: "last_year" | "last_quarter" | "own" | null;
  own_base?: number | null;
  unsure: Record<string, number | null>;
}

export interface WorkspaceState {
  notes: Record<string, string>;
  done: string[];
  worksheet: WorksheetData | null;
  updated_at: string | null;
}

export interface WorkspaceStep {
  key: string;
  title: string;
  why: string;
  items: { text: string; kind: "question" | "note" }[];
}

export interface BaseFigure {
  metric_key: string;
  value: number;
  source_url: string;
  fiscal_year_label: string;
  fiscal_quarter: number;
}

export interface Workspace {
  event_id: number;
  sector: string;
  locked: boolean;
  status: string;
  steps: WorkspaceStep[];
  glossary: { term: string; definition: string; source: "league" | "glossary" }[];
  last_year: BaseFigure[];
  last_quarter: BaseFigure[];
  news_since: string | null;
  save_blocked: "sign_in" | "terms_required" | "profile_required" | "guardian_consent_pending" | null;
  state: WorkspaceState | null;
}

// ---------- Practice (2026-11-18) ----------
// Everything comes cut to the moment forecasts for that quarter closed. In
// Mystery mode the server leaves out the name, ticker, season, results date,
// source links and research tip, and puts dates on a relative calendar (the
// quarter being forecast sits in year 100). Revenue and the share price are
// indexes (first = 100).

export interface PracticeCard {
  code: string;
  sector: string;
  sector_name: string;
  difficulty: "easy" | "medium" | "hard" | null;
  mystery_line: string | null;
  name: string | null;
  ticker: string | null;
  season_label: string | null;
  description: string | null;
  first_score: number | null;
  attempts: number;
  locked?: boolean; // phase 6: Hard quarters unlock at Level 2
}

export interface PracticeCase {
  code: string;
  mystery: boolean;
  sector: string;
  sector_name: string;
  description: string | null;
  name: string | null;
  ticker: string | null;
  season_label: string | null;
  results_date: string | null;
  period_end_date: string;
  metrics: LeagueMetric[];
  research_notes: string | null;
  quarters: { period_end_date: string; revenue_index: number | null; operating_margin_pct: number | null }[];
  actuals: { period_end_date: string; metric_key: string; value: number; source_url: string | null }[];
  provider_source: string;
  provider_definition: string;
  provider_as_of: string | null;
}

export interface PracticePrices {
  points: { date: string; index: number }[];
}

export interface PracticeAttempt {
  metrics: MetricResult[];
  event_score: number;
  event_score_explanation: string;
  reveal: { name: string; ticker: string; season_label: string; results_date: string; sources: Record<string, string> };
  saved: boolean;
  not_saved_reason: "signed_out" | "consent_pending" | "profile_required" | "terms_required" | null;
  is_replay: boolean;
  first_score: number | null;
}
