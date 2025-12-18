import { readFile } from "fs/promises";
import { join } from "path";
import type {
  Control,
  ControlResult,
  ControlSignal,
  Finding,
  RawFinding,
  ControlStatus,
} from "../types.js";
import { FileScanner, PatternScanner } from "../scanners/index.js";

export class ControlMapper {
  private controls: Control[];
  private rawFindings: RawFinding[];
  private repoPath: string;

  constructor(controls: Control[], rawFindings: RawFinding[], repoPath: string) {
    this.controls = controls;
    this.rawFindings = rawFindings;
    this.repoPath = repoPath;
  }

  async map(): Promise<ControlResult[]> {
    const results: ControlResult[] = [];

    for (const control of this.controls) {
      const result = await this.evaluateControl(control);
      results.push(result);
    }

    return results;
  }

  private async evaluateControl(control: Control): Promise<ControlResult> {
    const signalResults: boolean[] = [];
    const findings: Finding[] = [];
    const missingEvidence: string[] = [];

    // Evaluate each signal
    for (const signal of control.signals) {
      const matches = await this.evaluateSignal(signal, control.controlId);
      signalResults.push(matches);
      
      if (!matches && !signal.optional) {
        // Create finding for missing required signal
        findings.push({
          id: `${control.controlId}-signal-${signal.type}-${signal.value.replace(/[^a-zA-Z0-9]/g, "-")}`,
          title: `Missing: ${signal.description}`,
          severity: control.severity,
          category: this.inferCategory(signal.type),
          evidenceType: "AUTO",
          details: signal.description,
          relatedControls: [control.controlId],
          remediation: control.remediation.tasks.map(task => ({ action: task })),
        });
      }
    }

    // Match raw findings to this control
    const relatedFindings = this.rawFindings.filter(finding =>
      this.isFindingRelated(finding, control)
    );

    for (const rawFinding of relatedFindings) {
      findings.push({
        id: rawFinding.id,
        title: rawFinding.title,
        severity: rawFinding.severity,
        category: rawFinding.category,
        evidenceType: rawFinding.evidenceType,
        location: rawFinding.location,
        details: rawFinding.details,
        relatedControls: [control.controlId],
        remediation: [],
      });
    }

    // Calculate status and score
    const requiredSignals = control.signals.filter(s => !s.optional);
    const passedRequired = signalResults.filter((result, idx) => 
      !control.signals[idx].optional && result
    ).length;
    
    const status: ControlStatus = 
      passedRequired === requiredSignals.length && findings.filter(f => f.severity === "HIGH").length === 0
        ? "PASS"
        : passedRequired === 0
        ? "FAIL"
        : "PARTIAL";

    // Score: 0-5 based on signals passed and findings
    const signalScore = requiredSignals.length > 0 
      ? (passedRequired / requiredSignals.length) * 3 
      : 0;
    const findingPenalty = Math.min(findings.length * 0.5, 2);
    const score = Math.max(0, Math.min(5, signalScore - findingPenalty));

    // Determine missing evidence
    const evidenceFound = signalResults.some(r => r);
    if (!evidenceFound) {
      missingEvidence.push(...control.evidence);
    } else {
      // Partial evidence - mark some as missing
      const evidenceCount = Math.floor(control.evidence.length * (1 - score / 5));
      missingEvidence.push(...control.evidence.slice(0, evidenceCount));
    }

    return {
      controlId: control.controlId,
      status,
      score,
      missingEvidence,
      findings,
    };
  }

  private async evaluateSignal(signal: ControlSignal, controlId: string): Promise<boolean> {
    switch (signal.type) {
      case "file_exists":
        const fileScanner = new FileScanner(this.repoPath);
        return await fileScanner["fileExists"](signal.value);
      
      case "pattern_match":
        return await this.checkPattern(signal.value);
      
      case "tool_output":
        // Tool outputs are handled separately via ToolScanner
        // Check if we have a related finding that indicates the tool ran
        return this.rawFindings.some(f => 
          f.signalMatches.includes(`tool_output:${signal.value}`) &&
          f.severity !== "HIGH" // Tool ran successfully (no high-severity issues)
        );
      
      case "config_present":
        return await this.checkConfig(signal.value);
      
      default:
        return false;
    }
  }

  private async checkPattern(pattern: string): Promise<boolean> {
    const patternScanner = new PatternScanner(this.repoPath);
    const pkg = await patternScanner["readPackageJson"]();
    
    if (pkg) {
      const deps = {
        ...(pkg.dependencies || {}),
        ...(pkg.devDependencies || {}),
      };
      
      // Check dependencies
      const regex = new RegExp(pattern, "i");
      if (Object.keys(deps).some(dep => regex.test(dep))) {
        return true;
      }
    }

    // Check file contents
    const files = await patternScanner["findFiles"](/\.(js|ts|json|yml|yaml|md)$/);
    for (const file of files.slice(0, 50)) { // Limit to avoid performance issues
      const content = await patternScanner["readFileContent"](file);
      if (content && new RegExp(pattern, "i").test(content)) {
        return true;
      }
    }

    return false;
  }

  private async checkConfig(configKey: string): Promise<boolean> {
    // For now, treat config_present similar to pattern_match
    return await this.checkPattern(configKey);
  }

  private isFindingRelated(finding: RawFinding, control: Control): boolean {
    // Check if finding's signal matches match any of the control's signals
    for (const signal of control.signals) {
      const signalKey = `${signal.type}:${signal.value}`;
      if (finding.signalMatches.includes(signalKey)) {
        return true;
      }
    }
    return false;
  }

  private inferCategory(signalType: string): Finding["category"] {
    switch (signalType) {
      case "file_exists":
        return "CONFIG";
      case "pattern_match":
        return "CODE";
      case "tool_output":
        return "CODE";
      case "config_present":
        return "CONFIG";
      default:
        return "CONFIG";
    }
  }
}

