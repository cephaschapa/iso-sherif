export type Severity = "LOW" | "MEDIUM" | "HIGH";
export type EvidenceType = "AUTO" | "HUMAN";
export type Category = "CODE" | "CONFIG" | "CI" | "DOCS" | "SECRETS" | "DEPS" | "OPS";
export type ControlStatus = "PASS" | "PARTIAL" | "FAIL";

export interface Finding {
  id: string;
  title: string;
  severity: Severity;
  category: Category;
  evidenceType: EvidenceType;
  location?: {
    file: string;
    line?: number;
  };
  details: string;
  relatedControls: string[];
  remediation: {
    action: string;
    filesToCreate?: string[];
  }[];
}

export interface ControlSignal {
  type: "file_exists" | "pattern_match" | "tool_output" | "config_present";
  value: string;
  description: string;
  optional?: boolean;
}

export interface Control {
  controlId: string;
  name: string;
  description: string;
  signals: ControlSignal[];
  evidence: string[];
  severity: Severity;
  remediation: {
    tasks: string[];
    templates?: string[];
  };
}

export interface ControlResult {
  controlId: string;
  status: ControlStatus;
  score: number; // 0-5
  missingEvidence: string[];
  findings: Finding[];
}

export interface ScanResult {
  timestamp: string;
  path: string;
  overallScore: number;
  scoresByCategory: Record<Category, number>;
  controls: ControlResult[];
  topBlockers: Finding[];
  summary: {
    totalControls: number;
    passed: number;
    partial: number;
    failed: number;
  };
}

export interface RawFinding {
  id: string;
  title: string;
  severity: Severity;
  category: Category;
  evidenceType: EvidenceType;
  location?: {
    file: string;
    line?: number;
  };
  details: string;
  signalMatches: string[];
}

