import { writeFile } from "fs/promises";
import type { ScanResult, ControlResult, Finding, Severity } from "../types.js";

export class HtmlReporter {
  async generate(scanResult: ScanResult, outputPath: string): Promise<void> {
    const html = this.renderHtml(scanResult);
    await writeFile(outputPath, html, "utf-8");
  }

  private renderHtml(scanResult: ScanResult): string {
    const severityColors: Record<Severity, string> = {
      LOW: "#6b7280",
      MEDIUM: "#f59e0b",
      HIGH: "#ef4444",
    };

    const statusColors: Record<string, string> = {
      PASS: "#10b981",
      PARTIAL: "#f59e0b",
      FAIL: "#ef4444",
    };

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>ISO 27001 Readiness Report</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      line-height: 1.6;
      color: #1f2937;
      background: #f9fafb;
      padding: 2rem;
    }
    .container { max-width: 1200px; margin: 0 auto; }
    header {
      background: white;
      padding: 2rem;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      margin-bottom: 2rem;
    }
    h1 { color: #111827; margin-bottom: 0.5rem; }
    .meta { color: #6b7280; font-size: 0.9rem; }
    .score-card {
      background: white;
      padding: 1.5rem;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      margin-bottom: 2rem;
    }
    .score-large {
      font-size: 3rem;
      font-weight: bold;
      color: ${this.getScoreColor(scanResult.overallScore)};
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 1rem;
      margin-top: 1rem;
    }
    .summary-item {
      text-align: center;
      padding: 1rem;
      background: #f9fafb;
      border-radius: 4px;
    }
    .summary-value {
      font-size: 2rem;
      font-weight: bold;
      color: #111827;
    }
    .summary-label {
      color: #6b7280;
      font-size: 0.9rem;
      margin-top: 0.5rem;
    }
    .controls-section {
      background: white;
      padding: 2rem;
      border-radius: 8px;
      box-shadow: 0 1px 3px rgba(0,0,0,0.1);
      margin-bottom: 2rem;
    }
    .control-item {
      border: 1px solid #e5e7eb;
      border-radius: 6px;
      padding: 1.5rem;
      margin-bottom: 1rem;
    }
    .control-header {
      display: flex;
      justify-content: space-between;
      align-items: start;
      margin-bottom: 1rem;
    }
    .control-id {
      font-family: monospace;
      color: #6b7280;
      font-size: 0.9rem;
    }
    .control-name {
      font-size: 1.2rem;
      font-weight: 600;
      margin: 0.5rem 0;
    }
    .status-badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 4px;
      font-size: 0.85rem;
      font-weight: 600;
      background: #e5e7eb;
      color: white;
    }
    .score-badge {
      display: inline-block;
      padding: 0.25rem 0.75rem;
      border-radius: 4px;
      font-size: 0.85rem;
      font-weight: 600;
      background: #e5e7eb;
      color: #111827;
    }
    .finding {
      padding: 1rem;
      margin: 0.5rem 0;
      border-left: 4px solid ${severityColors.HIGH};
      background: #fef2f2;
      border-radius: 4px;
    }
    .finding-medium {
      border-left-color: ${severityColors.MEDIUM};
      background: #fffbeb;
    }
    .finding-low {
      border-left-color: ${severityColors.LOW};
      background: #f9fafb;
    }
    .finding-title {
      font-weight: 600;
      margin-bottom: 0.5rem;
    }
    .finding-details {
      color: #6b7280;
      font-size: 0.9rem;
    }
    .severity-badge {
      display: inline-block;
      padding: 0.2rem 0.6rem;
      border-radius: 4px;
      font-size: 0.8rem;
      font-weight: 600;
      margin-right: 0.5rem;
    }
    .severity-high { background: ${severityColors.HIGH}; color: white; }
    .severity-medium { background: ${severityColors.MEDIUM}; color: white; }
    .severity-low { background: ${severityColors.LOW}; color: white; }
    .blockers-section {
      background: #fef2f2;
      border: 2px solid #ef4444;
      border-radius: 8px;
      padding: 2rem;
      margin-bottom: 2rem;
    }
    .blockers-title {
      color: #991b1b;
      font-size: 1.5rem;
      font-weight: 600;
      margin-bottom: 1rem;
    }
    .missing-evidence {
      margin-top: 1rem;
      padding-top: 1rem;
      border-top: 1px solid #e5e7eb;
    }
    .missing-evidence-title {
      font-weight: 600;
      color: #6b7280;
      margin-bottom: 0.5rem;
    }
    .missing-evidence-item {
      color: #6b7280;
      font-size: 0.9rem;
      margin: 0.25rem 0;
      padding-left: 1rem;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <h1>ISO 27001 Readiness Report</h1>
      <div class="meta">
        <p>Path: ${this.escapeHtml(scanResult.path)}</p>
        <p>Generated: ${new Date(scanResult.timestamp).toLocaleString()}</p>
      </div>
    </header>

    <div class="score-card">
      <div class="score-large">${scanResult.overallScore}/100</div>
      <p style="color: #6b7280; margin-top: 0.5rem;">Overall Readiness Score</p>
      <div class="summary-grid">
        <div class="summary-item">
          <div class="summary-value">${scanResult.summary.passed}</div>
          <div class="summary-label">Passed</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">${scanResult.summary.partial}</div>
          <div class="summary-label">Partial</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">${scanResult.summary.failed}</div>
          <div class="summary-label">Failed</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">${scanResult.summary.totalControls}</div>
          <div class="summary-label">Total Controls</div>
        </div>
      </div>
    </div>

    ${scanResult.topBlockers.length > 0 ? `
    <div class="blockers-section">
      <div class="blockers-title">🚨 Top Blockers</div>
      ${scanResult.topBlockers.map(f => this.renderFinding(f)).join("")}
    </div>
    ` : ""}

    <div class="controls-section">
      <h2 style="margin-bottom: 1.5rem;">Control Assessment</h2>
      ${scanResult.controls.map(c => this.renderControl(c)).join("")}
    </div>
  </div>
</body>
</html>`;
  }

  private renderControl(control: ControlResult): string {
    const statusColor = control.status === "PASS" ? "#10b981" : control.status === "PARTIAL" ? "#f59e0b" : "#ef4444";
    
    return `
      <div class="control-item">
        <div class="control-header">
          <div>
            <div class="control-id">${control.controlId}</div>
            <div class="control-name">${this.getControlName(control.controlId)}</div>
          </div>
          <div>
            <span class="status-badge" style="background: ${statusColor}">${control.status}</span>
            <span class="score-badge">Score: ${control.score.toFixed(1)}/5</span>
          </div>
        </div>
        ${control.findings.length > 0 ? `
          <div style="margin-top: 1rem;">
            ${control.findings.map(f => this.renderFinding(f)).join("")}
          </div>
        ` : ""}
        ${control.missingEvidence.length > 0 ? `
          <div class="missing-evidence">
            <div class="missing-evidence-title">Missing Evidence:</div>
            ${control.missingEvidence.map(e => `
              <div class="missing-evidence-item">• ${this.escapeHtml(e)}</div>
            `).join("")}
          </div>
        ` : ""}
      </div>
    `;
  }

  private renderFinding(finding: Finding): string {
    const severityClass = finding.severity.toLowerCase();
    return `
      <div class="finding finding-${severityClass}">
        <div class="finding-title">
          <span class="severity-badge severity-${severityClass}">${finding.severity}</span>
          ${this.escapeHtml(finding.title)}
        </div>
        <div class="finding-details">${this.escapeHtml(finding.details)}</div>
        ${finding.location ? `
          <div class="finding-details" style="margin-top: 0.5rem;">
            <strong>Location:</strong> ${this.escapeHtml(finding.location.file)}${finding.location.line ? `:${finding.location.line}` : ""}
          </div>
        ` : ""}
      </div>
    `;
  }

  private getControlName(controlId: string): string {
    // This would ideally come from the control data, but for HTML we'll use a simple lookup
    const names: Record<string, string> = {
      "A.8.28": "Secure Coding Standard",
      "A.8.29": "Dependency Vulnerability Management",
      "A.9.4.2": "Secrets Management",
      "A.9.2.1": "Access Control / RBAC",
      "A.12.4.1": "Logging & Monitoring",
      "A.12.1.2": "Change Management",
      "A.16.1.1": "Incident Response Readiness",
      "A.12.3.1": "Backups & Disaster Recovery",
      "A.8.1.1": "Asset Inventory",
      "A.8.30": "SBOM Generation",
      "A.14.1.2": "Secure Configuration",
      "A.9.4.3": "Secure CI/CD",
    };
    return names[controlId] || controlId;
  }

  private getScoreColor(score: number): string {
    if (score >= 80) return "#10b981";
    if (score >= 60) return "#f59e0b";
    return "#ef4444";
  }

  private escapeHtml(text: string): string {
    const map: Record<string, string> = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return text.replace(/[&<>"']/g, m => map[m]);
  }
}

