/**
 * Seed fixtures (Master PRD §5 "Geospatial fidelity and corpus").
 * All organizations, aircraft, people and records are fictional.
 * Study-area coordinates sit over public USGS imagery; no real facility is represented.
 */

export type Tone = "success" | "alert" | "info" | "neutral" | "caution";
export type LifecycleStatus = "draft" | "active" | "inactive" | "retired" | "archived";

export interface Organization { id: string; slug: string; name: string; fleet: string }
export interface ModelRevision { id: string; family: string; revision: string; category: "fixed-wing" | "multirotor" | "vtol"; title: string }
export interface Aircraft {
  id: string; assetId: string; modelRevisionId: string; tenantId: string; status: LifecycleStatus;
  statusLabel: string; tone: Tone; airframeHours: number; base: string;
  nextInspection: string; certificateExpiry: string; recordCompleteness: number; docCoverage: number;
}
export interface StudyArea {
  id: string; code: string; name: string; tenantId: string; center: [number, number]; radiusM: number;
  state: "review" | "published" | "selected"; findings: number; acquisitions: string[]; chip: string;
}
export interface ActivityEvent { id: string; kind: "ALERT" | "RECORD" | "INFO" | "SURVEY"; at: string; assetId: string; text: string; tone: Tone }

export const organizations: Organization[] = [
  { id: "org_nw", slug: "northwind", name: "Northwind Aero Survey", fleet: "Coastal Fleet" },
  { id: "org_hl", slug: "highline", name: "Highline Mapping Co.", fleet: "Inland Fleet" },
];

export const modelRevisions: ModelRevision[] = [
  { id: "mr_px210_c", family: "PX-210 Kestrel", revision: "Rev C", category: "fixed-wing", title: "Fixed-wing survey platform" },
  { id: "mr_qx4_b", family: "QX-4 Lark", revision: "Rev B", category: "multirotor", title: "Quad multirotor inspection platform" },
  { id: "mr_tv9_a", family: "TV-9 Heron", revision: "Rev A", category: "vtol", title: "Tilt-rotor VTOL mapping platform" },
];

export const aircraft: Aircraft[] = [
  { id: "ac_1024", assetId: "PX-1024", modelRevisionId: "mr_px210_c", tenantId: "org_nw", status: "active", statusLabel: "In service", tone: "success", airframeHours: 1284.6, base: "Hangar 2", nextInspection: "2026-12-11", certificateExpiry: "2027-04-30", recordCompleteness: 78, docCoverage: 4 },
  { id: "ac_1023", assetId: "QX-1023", modelRevisionId: "mr_qx4_b", tenantId: "org_nw", status: "active", statusLabel: "In service", tone: "success", airframeHours: 412.3, base: "Hangar 1", nextInspection: "2026-12-19", certificateExpiry: "2027-08-14", recordCompleteness: 91, docCoverage: 4 },
  { id: "ac_1022", assetId: "TV-1022", modelRevisionId: "mr_tv9_a", tenantId: "org_nw", status: "active", statusLabel: "In review", tone: "info", airframeHours: 688.0, base: "Hangar 2", nextInspection: "2026-12-05", certificateExpiry: "2027-01-09", recordCompleteness: 60, docCoverage: 3 },
  { id: "ac_1021", assetId: "PX-1021", modelRevisionId: "mr_px210_c", tenantId: "org_nw", status: "inactive", statusLabel: "Inspection due", tone: "alert", airframeHours: 1902.1, base: "Hangar 3", nextInspection: "2026-11-28", certificateExpiry: "2026-12-20", recordCompleteness: 52, docCoverage: 2 },
  { id: "ac_2001", assetId: "QX-2001", modelRevisionId: "mr_qx4_b", tenantId: "org_hl", status: "active", statusLabel: "In service", tone: "success", airframeHours: 98.4, base: "Depot A", nextInspection: "2027-01-15", certificateExpiry: "2027-09-01", recordCompleteness: 88, docCoverage: 4 },
];

export const studyAreas: StudyArea[] = [
  { id: "sa_104", code: "SA-104", name: "Canyon drainage", tenantId: "org_nw", center: [-117.78666, 33.54750], radiusM: 240, state: "review", findings: 3, acquisitions: ["NAIP 2018", "NAIP 2022"], chip: "F1" },
  { id: "sa_102", code: "SA-102", name: "Bluff erosion", tenantId: "org_nw", center: [-117.78956, 33.54444], radiusM: 220, state: "review", findings: 0, acquisitions: ["NAIP 2016", "NAIP 2022"], chip: "F4" },
  { id: "sa_103", code: "SA-103", name: "Ridge vegetation", tenantId: "org_nw", center: [-117.77847, 33.54660], radiusM: 230, state: "published", findings: 0, acquisitions: ["NAIP 2020", "NAIP 2022"], chip: "F3" },
  { id: "sa_101", code: "SA-101", name: "Hangar survey base", tenantId: "org_nw", center: [-117.78353, 33.54183], radiusM: 230, state: "selected", findings: 0, acquisitions: ["NAIP 2022"], chip: "" },
];

export const comparisonLinks: Array<{ from: string; to: [number, number]; tone: "orange" | "teal" | "green" }> = [
  { from: "sa_104", to: [-117.78094, 33.54534], tone: "orange" },
  { from: "sa_101", to: [-117.78041, 33.54444], tone: "teal" },
  { from: "sa_103", to: [-117.77944, 33.54246], tone: "green" },
];

export const activity: ActivityEvent[] = [
  { id: "ev1", kind: "ALERT", at: "2026-12-03T00:49:29Z", assetId: "PX-1021", text: "Certificate expires in 17 days", tone: "alert" },
  { id: "ev2", kind: "RECORD", at: "2026-12-02T14:39:52Z", assetId: "TV-1022", text: "Inspection INS-332 returned for correction", tone: "success" },
  { id: "ev3", kind: "SURVEY", at: "2026-12-02T09:34:21Z", assetId: "SA-104", text: "NAIP 2022 layer approved", tone: "success" },
  { id: "ev4", kind: "INFO", at: "2026-12-01T21:45:53Z", assetId: "PX-1024", text: "Manual rev. 7 published", tone: "neutral" },
  { id: "ev5", kind: "ALERT", at: "2026-12-01T08:12:10Z", assetId: "TV-1022", text: "Annual inspection due in 2 days", tone: "alert" },
];

export const recordHealth = [
  { id: "inspections", label: "Inspections", value: "9/10", tone: "success" as Tone },
  { id: "documents", label: "Documents", value: "10/10", tone: "success" as Tone },
  { id: "certificates", label: "Certificates", value: "5/10", tone: "alert" as Tone },
  { id: "surveys", label: "Surveys", value: "8/10", tone: "success" as Tone },
];

/** Twin fixture: component tree with stable IDs bound to scene nodes (P03). */
export interface ComponentNode { id: string; name: string; node: string; system: string; status: "Nominal" | "Warn"; children?: ComponentNode[] }
export const px210Components: ComponentNode[] = [
  { id: "cmp_fus", name: "Fuselage", node: "fuselage", system: "Structure", status: "Nominal", children: [
    { id: "cmp_bat", name: "Battery module BT-01", node: "battery", system: "Power", status: "Nominal" },
    { id: "cmp_avx", name: "Avionics bay", node: "avionics", system: "Avionics", status: "Nominal" },
    { id: "cmp_pit", name: "Pitot head", node: "pitot", system: "Air data", status: "Warn" },
  ] },
  { id: "cmp_wing", name: "Main wing", node: "wing", system: "Structure", status: "Nominal", children: [
    { id: "cmp_ail_l", name: "Aileron, left", node: "aileron_l", system: "Flight surfaces", status: "Nominal" },
    { id: "cmp_ail_r", name: "Aileron, right", node: "aileron_r", system: "Flight surfaces", status: "Nominal" },
  ] },
  { id: "cmp_emp", name: "Empennage", node: "tail", system: "Structure", status: "Nominal" },
  { id: "cmp_prop", name: "Propulsion unit PU-2", node: "propeller", system: "Propulsion", status: "Nominal" },
  { id: "cmp_cam", name: "Survey camera mount", node: "camera", system: "Sensors", status: "Warn" },
];

export const findOrg = (slug: string) => organizations.find((o) => o.slug === slug);
export const aircraftFor = (tenantId: string) => aircraft.filter((a) => a.tenantId === tenantId);
export const findAircraft = (tenantId: string, assetId: string) => aircraft.find((a) => a.tenantId === tenantId && a.assetId === assetId);
export const modelFor = (a: Aircraft) => modelRevisions.find((m) => m.id === a.modelRevisionId);
export const studyAreasFor = (tenantId: string) => studyAreas.filter((s) => s.tenantId === tenantId);
