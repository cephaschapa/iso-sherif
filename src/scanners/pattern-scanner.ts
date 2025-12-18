import { BaseScanner } from "./base.js";
import type { RawFinding, Category, Severity, EvidenceType } from "../types.js";

export class PatternScanner extends BaseScanner {
  async scan(): Promise<RawFinding[]> {
    const findings: RawFinding[] = [];
    const pkg = await this.readPackageJson();
    
    if (!pkg) {
      return findings;
    }

    const deps = {
      ...(pkg.dependencies || {}),
      ...(pkg.devDependencies || {}),
    };

    // Security headers (Next.js)
    const nextConfigFiles = await this.findFiles(/^next\.config\.(js|ts|mjs)$/);
    for (const configFile of nextConfigFiles) {
      const content = await this.readFileContent(configFile);
      if (content) {
        const hasHeaders = /headers\s*\(|securityHeaders|Content-Security-Policy|CSP/i.test(content);
        if (!hasHeaders) {
          findings.push({
            id: "nextjs-no-security-headers",
            title: "Next.js security headers not configured",
            severity: "MEDIUM" as Severity,
            category: "CONFIG" as Category,
            evidenceType: "AUTO" as EvidenceType,
            location: { file: configFile },
            details: `Security headers (CSP, X-Frame-Options, etc.) not found in ${configFile}.`,
            signalMatches: ["pattern_match:headers()|securityHeaders|CSP"],
          });
        }
      }
    }

    // Express security middleware
    if (deps.express) {
      const hasHelmet = deps.helmet || deps["express-helmet"];
      const hasRateLimit = deps["express-rate-limit"] || deps["rate-limiter-flexible"];
      
      if (!hasHelmet) {
        findings.push({
          id: "express-no-helmet",
          title: "Express app missing helmet middleware",
          severity: "MEDIUM" as Severity,
          category: "CONFIG" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "Express application detected but helmet security middleware not found in dependencies.",
          signalMatches: ["pattern_match:helmet"],
        });
      }
    }

    // Authentication libraries
    const authLibs = ["jsonwebtoken", "next-auth", "passport", "@auth0/nextjs-auth0"];
    const hasAuth = authLibs.some(lib => deps[lib]);
    if (!hasAuth && (deps.next || deps.express)) {
      findings.push({
        id: "no-auth-library",
        title: "No authentication library detected",
        severity: "MEDIUM" as Severity,
        category: "CODE" as Category,
        evidenceType: "AUTO" as EvidenceType,
        details: "Web application detected but no common authentication library found. Ensure authentication is properly implemented.",
        signalMatches: ["pattern_match:jsonwebtoken|next-auth|passport"],
      });
    }

    // Logging libraries
    const loggingLibs = ["pino", "winston", "bunyan", "log4js"];
    const hasLogging = loggingLibs.some(lib => deps[lib]);
    if (!hasLogging) {
      findings.push({
        id: "no-structured-logging",
        title: "No structured logging library detected",
        severity: "LOW" as Severity,
        category: "CODE" as Category,
        evidenceType: "AUTO" as EvidenceType,
        details: "Consider using a structured logging library (pino, winston, bunyan) for better observability and audit trails.",
        signalMatches: ["pattern_match:pino|winston|bunyan"],
      });
    }

    // SAST tools in dependencies
    const sastTools = ["semgrep", "@snyk/cli", "sonarqube-scanner"];
    const hasSast = sastTools.some(tool => deps[tool]);
    if (!hasSast) {
      // Check for GitHub Actions workflows
      const workflows = await this.findFiles(/\.github\/workflows\/.*\.ya?ml$/);
      let sastInCi = false;
      for (const workflow of workflows) {
        const content = await this.readFileContent(workflow);
        if (content && /semgrep|snyk|sonarqube|codeql/i.test(content)) {
          sastInCi = true;
          break;
        }
      }
      
      if (!sastInCi) {
        findings.push({
          id: "no-sast-tool",
          title: "No SAST tool configured",
          severity: "HIGH" as Severity,
          category: "CI" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "No static application security testing (SAST) tool detected in dependencies or CI configuration.",
          signalMatches: ["pattern_match:semgrep|snyk|sonarqube|codeql"],
        });
      }
    }

    // Dependency scanning
    const depScanTools = ["npm", "yarn", "pnpm"];
    const hasLockfile = await this.fileExists("package-lock.json") || 
                       await this.fileExists("yarn.lock") || 
                       await this.fileExists("pnpm-lock.yaml");
    
    if (hasLockfile) {
      const workflows = await this.findFiles(/\.github\/workflows\/.*\.ya?ml$/);
      let depScanInCi = false;
      for (const workflow of workflows) {
        const content = await this.readFileContent(workflow);
        if (content && /npm audit|yarn audit|osv-scanner|dependabot|renovate/i.test(content)) {
          depScanInCi = true;
          break;
        }
      }
      
      if (!depScanInCi) {
        findings.push({
          id: "no-dependency-scanning",
          title: "No automated dependency vulnerability scanning",
          severity: "HIGH" as Severity,
          category: "CI" as Category,
          evidenceType: "AUTO" as EvidenceType,
          details: "Lockfile found but no automated dependency scanning detected in CI. Consider adding npm audit, Dependabot, or OSV Scanner.",
          signalMatches: ["pattern_match:npm audit|yarn audit|osv-scanner|dependabot"],
        });
      }
    }

    // Check for PR template
    const prTemplate = await this.fileExists(".github/pull_request_template.md") ||
                       await this.fileExists(".github/PULL_REQUEST_TEMPLATE.md");
    if (!prTemplate) {
      findings.push({
        id: "no-pr-template",
        title: "No pull request template found",
        severity: "LOW" as Severity,
        category: "CI" as Category,
        evidenceType: "AUTO" as EvidenceType,
        details: "PR template helps ensure consistent change management and documentation.",
        signalMatches: ["file_exists:.github/pull_request_template.md"],
      });
    }

    return findings;
  }
}

