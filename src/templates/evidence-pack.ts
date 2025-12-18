import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { existsSync } from "fs";
import type { Control } from "../types.js";

export class EvidencePackGenerator {
  private repoPath: string;
  private outputPath: string;

  constructor(repoPath: string) {
    this.repoPath = repoPath;
    this.outputPath = join(repoPath, ".iso-sheriff", "evidence-pack");
  }

  async generate(controls: Control[]): Promise<void> {
    // Create directory structure
    await this.ensureDirectory(this.outputPath);
    await this.ensureDirectory(join(this.outputPath, "policies"));
    await this.ensureDirectory(join(this.outputPath, "runbooks"));
    await this.ensureDirectory(join(this.outputPath, "records"));
    await this.ensureDirectory(join(this.outputPath, "audit"));

    // Generate templates based on control requirements
    const templates = new Set<string>();
    for (const control of controls) {
      if (control.remediation.templates) {
        for (const template of control.remediation.templates) {
          templates.add(template);
        }
      }
    }

    // Generate each template
    for (const template of templates) {
      await this.generateTemplate(template);
    }

    // Generate additional common templates
    await this.generateCommonTemplates();
  }

  private async ensureDirectory(path: string): Promise<void> {
    if (!existsSync(path)) {
      await mkdir(path, { recursive: true });
    }
  }

  private async generateTemplate(templatePath: string): Promise<void> {
    const fullPath = join(this.outputPath, templatePath);
    
    // Check if already exists
    if (existsSync(fullPath)) {
      return; // Don't overwrite existing files
    }

    // Ensure parent directory exists
    const parentDir = join(fullPath, "..");
    await this.ensureDirectory(parentDir);

    let content = "";

    if (templatePath.includes("secure-coding-standard")) {
      content = this.getSecureCodingStandardTemplate();
    } else if (templatePath.includes("incident-response")) {
      content = this.getIncidentResponseTemplate();
    } else if (templatePath.includes("backup-plan")) {
      content = this.getBackupPlanTemplate();
    } else if (templatePath.includes("asset-inventory")) {
      content = this.getAssetInventoryTemplate();
    } else if (templatePath.includes("risk-register")) {
      content = this.getRiskRegisterTemplate();
    } else if (templatePath.includes("internal-audit-checklist")) {
      content = this.getInternalAuditChecklistTemplate();
    }

    if (content) {
      await writeFile(fullPath, content, "utf-8");
    }
  }

  private async generateCommonTemplates(): Promise<void> {
    // Generate risk register if not already generated
    const riskRegisterPath = join(this.outputPath, "records", "risk-register.csv");
    if (!existsSync(riskRegisterPath)) {
      await writeFile(riskRegisterPath, this.getRiskRegisterTemplate(), "utf-8");
    }

    // Generate asset inventory if not already generated
    const assetInventoryPath = join(this.outputPath, "records", "asset-inventory.csv");
    if (!existsSync(assetInventoryPath)) {
      await writeFile(assetInventoryPath, this.getAssetInventoryTemplate(), "utf-8");
    }
  }

  private getSecureCodingStandardTemplate(): string {
    return `# Secure Coding Standards

## Purpose
This document defines secure coding standards and practices for our development team.

## General Principles

1. **Input Validation**: All user input must be validated and sanitized
2. **Output Encoding**: Encode output to prevent XSS attacks
3. **Authentication**: Use strong authentication mechanisms
4. **Authorization**: Implement proper access controls
5. **Cryptography**: Use established cryptographic libraries
6. **Error Handling**: Don't expose sensitive information in error messages
7. **Logging**: Log security-relevant events without exposing secrets
8. **Dependencies**: Keep dependencies up to date and scan for vulnerabilities

## Language-Specific Guidelines

### JavaScript/TypeScript
- Use parameterized queries for database operations
- Avoid \`eval()\` and dangerous functions
- Use Content Security Policy (CSP) headers
- Validate and sanitize all inputs
- Use HTTPS for all external communications

### Node.js
- Use \`helmet\` middleware for Express applications
- Implement rate limiting
- Use secure session management
- Validate environment variables
- Never commit secrets to version control

## Code Review Checklist

- [ ] Input validation implemented
- [ ] Output encoding applied
- [ ] Authentication/authorization checks present
- [ ] No hardcoded secrets
- [ ] Error handling doesn't expose sensitive data
- [ ] Security logging implemented where appropriate
- [ ] Dependencies are up to date
- [ ] SAST tool scan passed

## References

- OWASP Top 10
- OWASP Secure Coding Practices
- CWE Top 25

## Review Schedule

This document should be reviewed and updated annually or when significant changes occur.
`;
  }

  private getIncidentResponseTemplate(): string {
    return `# Incident Response Runbook

## Purpose
This runbook provides procedures for responding to security incidents.

## Incident Response Team

**Primary Contacts:**
- Security Lead: [Name] - [Email] - [Phone]
- DevOps Lead: [Name] - [Email] - [Phone]
- Management: [Name] - [Email] - [Phone]

**Escalation Path:**
1. Security Lead
2. CTO/VP Engineering
3. Executive Team

## Incident Classification

### Severity Levels

**Critical (P0)**: Active breach, data exfiltration, service disruption
- Response Time: Immediate
- Escalation: Immediate to executive team

**High (P1)**: Potential breach, suspicious activity, vulnerability exploitation
- Response Time: Within 1 hour
- Escalation: Within 2 hours

**Medium (P2)**: Security misconfiguration, policy violation
- Response Time: Within 4 hours
- Escalation: Within 24 hours

**Low (P3)**: Informational findings, false positives
- Response Time: Within 24 hours
- Escalation: Weekly review

## Response Procedures

### 1. Detection and Reporting

- Document the incident
- Record timestamp
- Capture evidence (logs, screenshots, etc.)
- Notify incident response team

### 2. Containment

- Isolate affected systems if necessary
- Preserve evidence
- Document containment actions

### 3. Eradication

- Remove threat
- Patch vulnerabilities
- Update security controls

### 4. Recovery

- Restore systems from clean backups
- Verify system integrity
- Monitor for recurrence

### 5. Post-Incident Review

- Conduct post-mortem within 48 hours
- Document lessons learned
- Update procedures as needed
- Update risk register

## Incident Log Template

| Date/Time | Severity | Description | Actions Taken | Owner | Status |
|-----------|----------|-------------|---------------|-------|--------|
|           |          |             |               |       |        |

## Communication Plan

- Internal: [Communication channels]
- External: [When and how to communicate externally]
- Regulatory: [Compliance requirements for notification]

## References

- Incident Response Policy
- Business Continuity Plan
- Disaster Recovery Plan
`;
  }

  private getBackupPlanTemplate(): string {
    return `# Backup and Recovery Plan

## Purpose
This document outlines backup procedures and disaster recovery plans.

## Backup Scope

### Data to Backup
- Application code (version control)
- Database backups
- Configuration files
- Secrets (encrypted, in secure storage)
- Documentation

### Backup Frequency

| Data Type | Frequency | Retention | Location |
|-----------|-----------|-----------|----------|
| Code | Continuous (Git) | Permanent | Git Repository |
| Database | Daily | 30 days | [Location] |
| Configuration | Weekly | 90 days | [Location] |
| Secrets | On change | 1 year | [Secure Storage] |

## Backup Procedures

### Automated Backups
- [ ] Database backups automated
- [ ] Configuration backups automated
- [ ] Backup verification automated

### Manual Backups
- [ ] Procedures documented
- [ ] Schedule defined
- [ ] Responsible party assigned

## Recovery Procedures

### Recovery Time Objectives (RTO)
- Critical systems: [Time]
- Non-critical systems: [Time]

### Recovery Point Objectives (RPO)
- Critical data: [Time]
- Non-critical data: [Time]

## Testing

### Backup Testing Schedule
- Monthly: Verify backup integrity
- Quarterly: Test restore procedures
- Annually: Full disaster recovery drill

### Last Test Date: [Date]
### Next Test Date: [Date]

## Responsibilities

- Backup Administrator: [Name]
- Recovery Team: [Names]
- Management Review: [Schedule]

## References

- Disaster Recovery Plan
- Business Continuity Plan
`;
  }

  private getAssetInventoryTemplate(): string {
    return `Asset ID,Asset Name,Type,Owner,Classification,Location,Last Review,Status
ASSET-001,Production Database,Data,DevOps Lead,High,Cloud Provider,YYYY-MM-DD,Active
ASSET-002,API Keys,Secrets,Security Lead,Critical,Secrets Manager,YYYY-MM-DD,Active
ASSET-003,Source Code,Code,Dev Lead,High,Git Repository,YYYY-MM-DD,Active
`;
  }

  private getRiskRegisterTemplate(): string {
    return `Risk ID,Risk Description,Category,Probability,Impact,Severity,Controls,Owner,Status,Last Review
RISK-001,Unauthorized access to production systems,Security,Medium,High,High,Access controls, RBAC,Security Lead,Open,YYYY-MM-DD
RISK-002,Data breach due to vulnerable dependencies,Security,High,High,Critical,Dependency scanning, automated updates,Dev Lead,Open,YYYY-MM-DD
RISK-003,Secrets committed to version control,Security,Medium,Critical,High,Secrets scanning, pre-commit hooks,Security Lead,Open,YYYY-MM-DD
`;
  }

  private getInternalAuditChecklistTemplate(): string {
    return `# Internal Audit Checklist

## Audit Information
- **Audit Date**: [Date]
- **Auditor**: [Name]
- **Scope**: [Scope of audit]
- **Standards**: ISO 27001

## Control Assessment

### A.8.28 - Secure Coding Standard
- [ ] Secure coding standards documented
- [ ] SAST tool configured and running
- [ ] Code review process documented
- [ ] Training records available

### A.8.29 - Dependency Vulnerability Management
- [ ] Lockfiles present and committed
- [ ] Automated dependency scanning configured
- [ ] Vulnerability remediation process documented
- [ ] Update policy documented

### A.9.4.2 - Secrets Management
- [ ] No secrets in version control (verified)
- [ ] Secrets management policy documented
- [ ] Secrets rotation procedures documented
- [ ] Access control for secrets implemented

### A.9.2.1 - Access Control / RBAC
- [ ] Access control model documented
- [ ] RBAC implemented
- [ ] CODEOWNERS file present
- [ ] Access review records available

### A.12.4.1 - Logging & Monitoring
- [ ] Structured logging implemented
- [ ] Audit logging configured
- [ ] Log retention policy documented
- [ ] Monitoring and alerting configured

### A.12.1.2 - Change Management
- [ ] PR template present
- [ ] Branch protection rules configured
- [ ] Change management process documented
- [ ] Approval workflows defined

### A.16.1.1 - Incident Response Readiness
- [ ] Incident response plan documented
- [ ] Incident response team defined
- [ ] Escalation procedures documented
- [ ] Post-incident review process defined

### A.12.3.1 - Backups & Disaster Recovery
- [ ] Backup plan documented
- [ ] Backup procedures implemented
- [ ] Disaster recovery plan documented
- [ ] Backup testing records available

### A.8.1.1 - Asset Inventory
- [ ] Asset inventory maintained
- [ ] Assets classified by sensitivity
- [ ] Asset owners assigned
- [ ] Asset review schedule defined

### A.8.30 - SBOM Generation
- [ ] SBOM generation procedures documented
- [ ] SBOM files generated for releases
- [ ] SBOM review process defined
- [ ] SBOM distribution policy documented

### A.14.1.2 - Secure Configuration
- [ ] Security headers configured
- [ ] CSP implemented
- [ ] Secure configuration baseline documented
- [ ] Configuration review records available

### A.9.4.3 - Secure CI/CD
- [ ] CI/CD security policy documented
- [ ] Pipeline security reviewed
- [ ] Secrets management in CI secured
- [ ] Security gates in pipeline implemented

## Findings

### Non-Conformities
[List any non-conformities found]

### Observations
[List any observations]

### Recommendations
[List recommendations for improvement]

## Management Review

- **Review Date**: [Date]
- **Reviewed By**: [Name/Title]
- **Actions Agreed**: [List actions]
- **Next Review Date**: [Date]

## Sign-Off

- **Auditor**: _________________ Date: _______
- **Management**: _________________ Date: _______
`;
  }
}

