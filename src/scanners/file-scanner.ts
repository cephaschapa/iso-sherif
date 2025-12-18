import { BaseScanner } from "./base.js";
import type { RawFinding, Category, Severity, EvidenceType } from "../types.js";

export class FileScanner extends BaseScanner {
  async scan(): Promise<RawFinding[]> {
    const findings: RawFinding[] = [];
    const checks = [
      { path: "SECURITY.md", category: "DOCS" as Category, severity: "HIGH" as Severity },
      { path: "CONTRIBUTING.md", category: "DOCS" as Category, severity: "MEDIUM" as Severity },
      { path: "CODEOWNERS", category: "CONFIG" as Category, severity: "MEDIUM" as Severity },
      { path: ".github/workflows", category: "CI" as Category, severity: "HIGH" as Severity },
      { path: ".gitlab-ci.yml", category: "CI" as Category, severity: "HIGH" as Severity },
      { path: "package.json", category: "CONFIG" as Category, severity: "HIGH" as Severity },
      { path: "package-lock.json", category: "DEPS" as Category, severity: "HIGH" as Severity },
      { path: "yarn.lock", category: "DEPS" as Category, severity: "MEDIUM" as Severity },
      { path: "pnpm-lock.yaml", category: "DEPS" as Category, severity: "MEDIUM" as Severity },
      { path: "Dockerfile", category: "OPS" as Category, severity: "MEDIUM" as Severity },
      { path: "docker-compose.yml", category: "OPS" as Category, severity: "LOW" as Severity },
      { path: ".env.example", category: "SECRETS" as Category, severity: "MEDIUM" as Severity },
      { path: ".gitignore", category: "CONFIG" as Category, severity: "HIGH" as Severity },
      { path: "docs/security", category: "DOCS" as Category, severity: "MEDIUM" as Severity },
      { path: "policies", category: "DOCS" as Category, severity: "MEDIUM" as Severity },
      { path: "runbooks", category: "DOCS" as Category, severity: "MEDIUM" as Severity },
    ];

    for (const check of checks) {
      const exists = await this.fileExists(check.path);
      if (!exists) {
        findings.push({
          id: `file-missing-${check.path.replace(/[^a-zA-Z0-9]/g, "-")}`,
          title: `Missing: ${check.path}`,
          severity: check.severity,
          category: check.category,
          evidenceType: "AUTO" as EvidenceType,
          location: { file: check.path },
          details: `Expected file or directory "${check.path}" not found in repository.`,
          signalMatches: [`file_exists:${check.path}`],
        });
      }
    }

    // Check for committed .env files (security issue)
    const envFiles = await this.findFiles(/^\.env$/);
    const gitignore = await this.readFileContent(".gitignore");
    const envIgnored = gitignore?.includes(".env") || gitignore?.includes(".env*");
    
    for (const envFile of envFiles) {
      if (!envIgnored) {
        findings.push({
          id: "env-file-not-ignored",
          title: ".env file may not be gitignored",
          severity: "HIGH" as Severity,
          category: "SECRETS" as Category,
          evidenceType: "AUTO" as EvidenceType,
          location: { file: envFile },
          details: `.env file found at ${envFile}. Ensure .env files are listed in .gitignore to prevent committing secrets.`,
          signalMatches: ["pattern_match:.env"],
        });
      }
    }

    return findings;
  }
}

