import { exec } from "child_process";
import { promisify } from "util";
import { BaseScanner } from "./base.js";
import type { RawFinding, Category, Severity, EvidenceType } from "../types.js";

const execAsync = promisify(exec);

export class ToolScanner extends BaseScanner {
  private toolEnabled: boolean;

  constructor(repoPath: string, toolEnabled: boolean = false) {
    super(repoPath);
    this.toolEnabled = toolEnabled;
  }

  async scan(): Promise<RawFinding[]> {
    const findings: RawFinding[] = [];

    if (!this.toolEnabled) {
      return findings;
    }

    // Try gitleaks
    try {
      const { stdout } = await execAsync(`gitleaks detect --source "${this.repoPath}" --report-format json --no-git`, {
        timeout: 30000,
      });
      
      try {
        const results = JSON.parse(stdout);
        if (Array.isArray(results) && results.length > 0) {
          findings.push({
            id: "gitleaks-secrets-found",
            title: "Secrets detected by gitleaks",
            severity: "HIGH" as Severity,
            category: "SECRETS" as Category,
            evidenceType: "AUTO" as EvidenceType,
            details: `gitleaks detected ${results.length} potential secret(s) in the repository. Review and remove any committed secrets.`,
            signalMatches: ["tool_output:gitleaks"],
          });
        }
      } catch {
        // Invalid JSON, ignore
      }
    } catch (error: any) {
      if (error.code !== "ENOENT") {
        // Tool exists but failed, add warning
        findings.push({
          id: "gitleaks-scan-failed",
          title: "gitleaks scan failed",
          severity: "LOW" as Severity,
          category: "SECRETS" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "gitleaks scan encountered an error. This is optional but recommended for secrets detection.",
          signalMatches: [],
        });
      }
    }

    // Try semgrep
    try {
      const { stdout } = await execAsync(`semgrep --config auto --json "${this.repoPath}"`, {
        timeout: 60000,
      });
      
      try {
        const results = JSON.parse(stdout);
        if (results.results && Array.isArray(results.results) && results.results.length > 0) {
          const highSeverity = results.results.filter((r: any) => 
            r.extra?.severity === "ERROR" || r.check_id?.includes("security")
          );
          
          if (highSeverity.length > 0) {
            findings.push({
              id: "semgrep-issues-found",
              title: "Security issues detected by semgrep",
              severity: "HIGH" as Severity,
              category: "CODE" as Category,
              evidenceType: "AUTO" as EvidenceType,
              details: `semgrep detected ${highSeverity.length} high-severity security issue(s). Review findings and remediate.`,
              signalMatches: ["tool_output:semgrep"],
            });
          }
        }
      } catch {
        // Invalid JSON, ignore
      }
    } catch (error: any) {
      if (error.code !== "ENOENT") {
        // Tool exists but failed
        findings.push({
          id: "semgrep-scan-failed",
          title: "semgrep scan failed",
          severity: "LOW" as Severity,
          category: "CODE" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "semgrep scan encountered an error. This is optional but recommended for code security analysis.",
          signalMatches: [],
        });
      }
    }

    // Try osv-scanner
    try {
      const { stdout } = await execAsync(`osv-scanner --format json "${this.repoPath}"`, {
        timeout: 60000,
      });
      
      try {
        const results = JSON.parse(stdout);
        if (results.results && Object.keys(results.results).length > 0) {
          let totalVulns = 0;
          for (const result of Object.values(results.results) as any[]) {
            if (result.vulnerabilities) {
              totalVulns += result.vulnerabilities.length;
            }
          }
          
          if (totalVulns > 0) {
            findings.push({
              id: "osv-vulnerabilities-found",
              title: "Vulnerabilities detected by osv-scanner",
              severity: "HIGH" as Severity,
              category: "DEPS" as Category,
              evidenceType: "AUTO" as EvidenceType,
              details: `osv-scanner detected ${totalVulns} known vulnerability/vulnerabilities in dependencies. Review and update affected packages.`,
              signalMatches: ["tool_output:osv-scanner"],
            });
          }
        }
      } catch {
        // Invalid JSON, ignore
      }
    } catch (error: any) {
      if (error.code !== "ENOENT") {
        // Tool exists but failed
        findings.push({
          id: "osv-scan-failed",
          title: "osv-scanner scan failed",
          severity: "LOW" as Severity,
          category: "DEPS" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "osv-scanner scan encountered an error. This is optional but recommended for dependency vulnerability scanning.",
          signalMatches: [],
        });
      }
    }

    return findings;
  }
}

