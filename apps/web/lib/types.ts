/* Domain records persisted by the tenant store (Master PRD §4 lifecycle and invariants). All data is fictional. */

export type Role = "owner" | "admin" | "fleet_manager" | "engineer" | "survey_analyst" | "records_contributor" | "approver" | "viewer";
export type Privilege =
  | "read" | "create" | "update" | "submit" | "approve" | "publish" | "archive" | "export" | "administer" | "audit_read" | "safety_restricted";

export interface User { id: string; tenantId: string; name: string; title: string; roles: Role[]; active: boolean }

export type DocStatus = "draft" | "in_review" | "returned" | "approved" | "superseded";
export interface DocPage { n: number; heading: string; body: string }
export interface DocRevision {
  id: string; rev: number; status: DocStatus; authorId: string; createdAt: string; approvedBy?: string; approvedAt?: string;
  note: string; pages: DocPage[]; returnReason?: string;
}
export interface Doc {
  id: string; tenantId: string; number: string; title: string; kind: string; assetIds: string[]; componentIds: string[];
  tags: string[]; currentRevisionId: string | null; revisions: DocRevision[];
}
export interface Comment { id: string; tenantId: string; target: string; revisionId?: string; authorId: string; at: string; body: string; resolved: boolean }

export type RecordStatus = "draft" | "submitted" | "returned" | "accepted" | "closed";
export interface Decision { at: string; by: string; from: RecordStatus; to: RecordStatus; reason?: string }
export interface CorrectiveAction { id: string; title: string; assigneeId: string; due: string; done: boolean; doneAt?: string; evidence?: string }
export interface MaintRecord {
  id: string; tenantId: string; number: string; kind: "inspection" | "service" | "safety"; title: string; assetId: string;
  status: RecordStatus; authorId: string; createdAt: string; due: string; findings: string; severity?: "low" | "medium" | "high";
  restrictedAttachments?: string[]; actions: CorrectiveAction[]; history: Decision[]; evidenceDocIds: string[];
}

export type ImportPhase = "uploading" | "validating" | "quarantined" | "processing" | "ready" | "published" | "failed" | "canceled";
export interface ImportRun {
  id: string; tenantId: string; projectId: string; fileName: string; bytes: number; format: string; createdAt: string;
  crs: string | null; crsReviewed: boolean; checksumOk: boolean; canceled?: boolean; publishedAt?: string; failedDerivative?: boolean; reviewedAt?: string; authorId?: string; datasetId?: string;
  datasetName: string; captureDate: string; license: string;
}
export interface Dataset {
  id: string; tenantId: string; projectId: string; name: string; type: "imagery" | "dem" | "pointcloud" | "vector";
  version: number; captureDate: string; crs: string; vdatum?: string; resolution: string; license: string; source: string; status: "published" | "superseded";
}
export interface Measurement {
  id: string; tenantId: string; projectId: string; label: string; kind: "length"; inputs: [number, number][]; method: string;
  ellipsoid: string; value: number; units: "m"; uncertainty: string; createdAt: string; authorId: string;
}
export interface SurveyProject { id: string; tenantId: string; code: string; name: string; areaIds: string[]; ownerId: string; status: "active" | "archived" }

export interface ReportSection { id: string; heading: string; body: string; sourcePins: string[] }
export interface ReportEdition { id: string; n: number; publishedAt: string; publishedBy: string; sections: ReportSection[]; pins: Array<{ ref: string; label: string; revision: string }> }
export interface Schedule { id: string; cron: string; label: string; timezone: string; recipients: string[]; active: boolean }
export interface Delivery { id: string; scheduleId: string; intendedUtc: string; recipient: string; status: "delivered" | "skipped" | "failed"; reason?: string }
export interface Report { id: string; tenantId: string; title: string; template: string; draft: ReportSection[]; editions: ReportEdition[]; schedules: Schedule[]; deliveries: Delivery[] }

export interface ApiKey { id: string; tenantId: string; name: string; prefix: string; hash: string; scopes: string[]; createdAt: string; expiresAt: string; revokedAt?: string }
export interface AuditEvent { id: string; tenantId: string; at: string; actorId: string; role: string; action: string; object: string; result: "ok" | "denied"; detail?: string }

export interface Db {
  version: number;
  users: User[];
  docs: Doc[];
  comments: Comment[];
  records: MaintRecord[];
  projects: SurveyProject[];
  datasets: Dataset[];
  imports: ImportRun[];
  measurements: Measurement[];
  reports: Report[];
  apiKeys: ApiKey[];
  audit: AuditEvent[];
  answers?: SavedAnswer[];
  /** Operator responses in the simulated operations scenario (ADR 0004). */
  ops?: import("./ops").OpsCommand[];
  /** Aircraft registry (ADR 0007). Seeded from the fictional fixture fleet. */
  aircraft?: Aircraft[];
  /** Saved study-area comparisons from the map preview. */
  comparisons?: Comparison[];
  /** Idempotency keys of applied create requests (retry-safe forms). */
  idem?: string[];
}

/** Registry aircraft. Same shape as the fixture `Aircraft` (packages/fixtures), declared here so tests compile without the package. */
export type Tone = "success" | "alert" | "info" | "neutral" | "caution";
export type LifecycleStatus = "draft" | "active" | "inactive" | "retired" | "archived";
export interface Aircraft {
  id: string; assetId: string; modelRevisionId: string; tenantId: string; status: LifecycleStatus;
  statusLabel: string; tone: Tone; airframeHours: number; base: string;
  nextInspection: string; certificateExpiry: string; recordCompleteness: number; docCoverage: number;
}
export interface ModelRevision { id: string; family: string; revision: string; category: "fixed-wing" | "multirotor" | "vtol"; title: string }

export interface Comparison {
  id: string; tenantId: string; areaId: string; areaCode: string; from: string; to: string; point: [number, number];
  elevationM: number; slopeDeg: number; note: string; by: string; at: string;
}

/* ---------- Assistant (P11) ---------- */
export interface AssistantScope { asset?: string; component?: string; project?: string; report?: string; doc?: string; record?: string }
export interface AnswerCitation { n: number; source: string; title: string; quote: string; href?: string }
export type AnswerState = "answered" | "conflict" | "insufficient" | "clarify";
export interface SavedAnswer {
  id: string; tenantId: string; userId: string; at: string; question: string; scope: AssistantScope;
  state: AnswerState; text: string; citations: AnswerCitation[]; notes: string[]; clarify?: Array<{ label: string; scope: AssistantScope }>;
  engine: string; draftedTo?: string;
}
