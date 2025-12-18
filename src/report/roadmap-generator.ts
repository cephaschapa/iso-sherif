import { writeFile } from "fs/promises";
import type { ScanResult, ControlResult } from "../types.js";
import type { Control } from "../types.js";

export class RoadmapGenerator {
  private controls: Control[];

  constructor(controls: Control[]) {
    this.controls = controls;
  }

  async generate(scanResult: ScanResult, outputPath: string): Promise<void> {
    const roadmap = this.buildRoadmap(scanResult);
    await writeFile(outputPath, roadmap, "utf-8");
  }

  private buildRoadmap(scanResult: ScanResult): string {
    const failed = scanResult.controls.filter(c => c.status === "FAIL");
    const partial = scanResult.controls.filter(c => c.status === "PARTIAL");
    const passed = scanResult.controls.filter(c => c.status === "PASS");

    // Categorize tasks by timeline
    const quickWins: RoadmapItem[] = [];
    const mediumTerm: RoadmapItem[] = [];
    const longTerm: RoadmapItem[] = [];

    // Quick wins (30 days): CI security gates, headers, basic docs
    for (const result of [...failed, ...partial]) {
      const control = this.controls.find(c => c.controlId === result.controlId);
      if (!control) continue;

      const isQuickWin = this.isQuickWin(control);
      const item: RoadmapItem = {
        controlId: result.controlId,
        controlName: control.name,
        priority: control.severity,
        why: control.description,
        evidence: control.evidence,
        tasks: control.remediation.tasks,
        templates: control.remediation.templates || [],
        owner: this.suggestOwner(control),
      };

      if (isQuickWin) {
        quickWins.push(item);
      } else if (control.severity === "HIGH") {
        mediumTerm.push(item);
      } else {
        longTerm.push(item);
      }
    }

    return `# ISO 27001 Readiness Roadmap

Generated: ${new Date(scanResult.timestamp).toLocaleString()}
Overall Score: ${scanResult.overallScore}/100

## Summary

- **Total Controls**: ${scanResult.summary.totalControls}
- **Passed**: ${scanResult.summary.passed}
- **Partial**: ${scanResult.summary.partial}
- **Failed**: ${scanResult.summary.failed}

---

## 🚀 30 Days: Quick Wins

Focus on high-impact, low-effort improvements that can be implemented quickly.

${quickWins.length > 0 ? quickWins.map(item => this.renderRoadmapItem(item)).join("\n\n") : "No quick wins identified."}

---

## 📋 60 Days: Process & Evidence

Establish processes and gather required evidence for compliance.

${mediumTerm.length > 0 ? mediumTerm.map(item => this.renderRoadmapItem(item)).join("\n\n") : "No medium-term tasks identified."}

---

## 🎯 90 Days: Audit Readiness

Prepare for internal audit and management review.

${longTerm.length > 0 ? longTerm.map(item => this.renderRoadmapItem(item)).join("\n\n") : "No long-term tasks identified."}

---

## Notes

- **Evidence Type**: Tasks marked with "AUTO" can be automatically verified. "HUMAN" evidence requires manual review and documentation.
- **Owners**: Suggested owners are guidelines. Adjust based on your organization structure.
- **Templates**: Use the evidence pack generator to create starter templates for missing documentation.

## Next Steps

1. Review this roadmap with your security and development teams
2. Prioritize tasks based on your organization's risk profile
3. Assign owners and set deadlines
4. Use \`iso-sheriff scan --evidence-pack\` to generate starter templates
5. Schedule regular reviews to track progress
`;
  }

  private isQuickWin(control: Control): boolean {
    const quickWinControls = [
      "A.8.28", // Secure Coding Standard (can add SAST quickly)
      "A.14.1.2", // Secure Configuration (headers)
      "A.9.4.3", // Secure CI/CD (basic checks)
      "A.8.29", // Dependency Management (can add scanning quickly)
    ];
    return quickWinControls.includes(control.controlId);
  }

  private suggestOwner(control: Control): string {
    const name = control.name.toLowerCase();
    if (name.includes("code") || name.includes("coding")) return "Dev";
    if (name.includes("ci") || name.includes("cd") || name.includes("pipeline")) return "DevOps";
    if (name.includes("incident") || name.includes("security")) return "Security";
    if (name.includes("backup") || name.includes("disaster")) return "DevOps";
    if (name.includes("asset") || name.includes("inventory")) return "Management";
    return "Dev";
  }

  private renderRoadmapItem(item: RoadmapItem): string {
    const priorityEmoji = item.priority === "HIGH" ? "🔴" : item.priority === "MEDIUM" ? "🟡" : "🟢";
    
    return `### ${priorityEmoji} ${item.controlName} (${item.controlId})

**Why it matters**: ${item.why}

**Suggested Owner**: ${item.owner}

**Tasks**:
${item.tasks.map(t => `- ${t}`).join("\n")}

**Required Evidence**:
${item.evidence.map(e => `- ${e}`).join("\n")}

${item.templates.length > 0 ? `**Templates Available**: ${item.templates.join(", ")}` : ""}`;
  }
}

interface RoadmapItem {
  controlId: string;
  controlName: string;
  priority: string;
  why: string;
  evidence: string[];
  tasks: string[];
  templates: string[];
  owner: string;
}

