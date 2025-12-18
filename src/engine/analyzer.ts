import { readFile } from "fs/promises";
import { join } from "path";
import type { Control, ScanResult, ControlResult, Finding, Category } from "../types.js";
import { ControlMapper } from "./mapper.js";
import { FileScanner, PatternScanner, ToolScanner } from "../scanners/index.js";

export class Analyzer {
  private repoPath: string;
  private controls: Control[];
  private toolEnabled: boolean;

  constructor(repoPath: string, controls: Control[], toolEnabled: boolean = false) {
    this.repoPath = repoPath;
    this.controls = controls;
    this.toolEnabled = toolEnabled;
  }

  async analyze(): Promise<ScanResult> {
    // Run all scanners
    const fileScanner = new FileScanner(this.repoPath);
    const patternScanner = new PatternScanner(this.repoPath);
    const toolScanner = new ToolScanner(this.repoPath, this.toolEnabled);

    const [fileFindings, patternFindings, toolFindings] = await Promise.all([
      fileScanner.scan(),
      patternScanner.scan(),
      toolScanner.scan(),
    ]);

    const allRawFindings = [...fileFindings, ...patternFindings, ...toolFindings];

    // Map findings to controls
    const mapper = new ControlMapper(this.controls, allRawFindings, this.repoPath);
    const controlResults = await mapper.map();

    // Calculate scores
    const overallScore = this.calculateOverallScore(controlResults);
    const scoresByCategory = this.calculateScoresByCategory(controlResults);
    const topBlockers = this.getTopBlockers(controlResults);

    // Generate summary
    const summary = {
      totalControls: controlResults.length,
      passed: controlResults.filter(r => r.status === "PASS").length,
      partial: controlResults.filter(r => r.status === "PARTIAL").length,
      failed: controlResults.filter(r => r.status === "FAIL").length,
    };

    return {
      timestamp: new Date().toISOString(),
      path: this.repoPath,
      overallScore,
      scoresByCategory,
      controls: controlResults,
      topBlockers,
      summary,
    };
  }

  private calculateOverallScore(controlResults: ControlResult[]): number {
    if (controlResults.length === 0) return 0;
    const totalScore = controlResults.reduce((sum, result) => sum + result.score, 0);
    return Math.round((totalScore / controlResults.length) * 20); // Convert to 0-100 scale
  }

  private calculateScoresByCategory(controlResults: ControlResult[]): Record<Category, number> {
    const categoryScores: Record<string, { total: number; count: number }> = {};

    for (const result of controlResults) {
      for (const finding of result.findings) {
        const cat = finding.category;
        if (!categoryScores[cat]) {
          categoryScores[cat] = { total: 0, count: 0 };
        }
        categoryScores[cat].total += result.score;
        categoryScores[cat].count += 1;
      }
    }

    // Also include controls without findings
    for (const result of controlResults) {
      if (result.findings.length === 0) {
        // Try to infer category from control
        const control = this.controls.find(c => c.controlId === result.controlId);
        if (control) {
          const inferredCat = this.inferCategoryFromControl(control);
          if (!categoryScores[inferredCat]) {
            categoryScores[inferredCat] = { total: 0, count: 0 };
          }
          categoryScores[inferredCat].total += result.score;
          categoryScores[inferredCat].count += 1;
        }
      }
    }

    const scores: Record<Category, number> = {
      CODE: 0,
      CONFIG: 0,
      CI: 0,
      DOCS: 0,
      SECRETS: 0,
      DEPS: 0,
      OPS: 0,
    };

    for (const [cat, data] of Object.entries(categoryScores)) {
      if (cat in scores && data.count > 0) {
        scores[cat as Category] = Math.round((data.total / data.count) * 20);
      }
    }

    return scores;
  }

  private inferCategoryFromControl(control: Control): Category {
    // Infer from control name or signals
    const name = control.name.toLowerCase();
    if (name.includes("code") || name.includes("coding")) return "CODE";
    if (name.includes("dependency") || name.includes("vulnerability")) return "DEPS";
    if (name.includes("secret")) return "SECRETS";
    if (name.includes("ci") || name.includes("cd") || name.includes("pipeline")) return "CI";
    if (name.includes("log") || name.includes("monitor")) return "OPS";
    if (name.includes("backup") || name.includes("disaster")) return "OPS";
    return "CONFIG";
  }

  private getTopBlockers(controlResults: ControlResult[]): Finding[] {
    const blockers: Finding[] = [];

    for (const result of controlResults) {
      if (result.status === "FAIL") {
        blockers.push(...result.findings.filter(f => f.severity === "HIGH"));
      }
    }

    // Sort by severity and limit to top 10
    return blockers
      .sort((a, b) => {
        const severityOrder = { HIGH: 3, MEDIUM: 2, LOW: 1 };
        return severityOrder[b.severity] - severityOrder[a.severity];
      })
      .slice(0, 10);
  }
}

