import { describe, it, expect } from "vitest";
import { ControlMapper } from "./mapper.js";
import type { Control, RawFinding } from "../types.js";
import { mkdtemp, writeFile, rm } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";

describe("ControlMapper", () => {
  let testDir: string;

  beforeEach(async () => {
    testDir = await mkdtemp(join(tmpdir(), "iso-sheriff-test-"));
  });

  afterEach(async () => {
    await rm(testDir, { recursive: true, force: true });
  });

  it("should map controls with file_exists signals", async () => {
    // Create test files
    await writeFile(join(testDir, "SECURITY.md"), "# Security Policy");
    await writeFile(join(testDir, "package.json"), JSON.stringify({ name: "test" }));

    const controls: Control[] = [
      {
        controlId: "A.8.28",
        name: "Secure Coding Standard",
        description: "Test control",
        signals: [
          {
            type: "file_exists",
            value: "SECURITY.md",
            description: "Security policy exists",
          },
        ],
        evidence: ["Security policy document"],
        severity: "HIGH",
        remediation: {
          tasks: ["Create SECURITY.md"],
          templates: [],
        },
      },
    ];

    const rawFindings: RawFinding[] = [];
    const mapper = new ControlMapper(controls, rawFindings, testDir);
    const results = await mapper.map();

    expect(results).toHaveLength(1);
    expect(results[0].controlId).toBe("A.8.28");
    expect(results[0].status).toBe("PASS");
    expect(results[0].score).toBeGreaterThan(0);
  });

  it("should fail when required file is missing", async () => {
    const controls: Control[] = [
      {
        controlId: "A.8.28",
        name: "Secure Coding Standard",
        description: "Test control",
        signals: [
          {
            type: "file_exists",
            value: "SECURITY.md",
            description: "Security policy exists",
          },
        ],
        evidence: ["Security policy document"],
        severity: "HIGH",
        remediation: {
          tasks: ["Create SECURITY.md"],
          templates: [],
        },
      },
    ];

    const rawFindings: RawFinding[] = [];
    const mapper = new ControlMapper(controls, rawFindings, testDir);
    const results = await mapper.map();

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("FAIL");
    expect(results[0].findings.length).toBeGreaterThan(0);
  });

  it("should handle optional signals", async () => {
    const controls: Control[] = [
      {
        controlId: "A.8.28",
        name: "Secure Coding Standard",
        description: "Test control",
        signals: [
          {
            type: "file_exists",
            value: "SECURITY.md",
            description: "Security policy exists",
          },
          {
            type: "file_exists",
            value: "CONTRIBUTING.md",
            description: "Contributing guide exists",
            optional: true,
          },
        ],
        evidence: ["Security policy document"],
        severity: "HIGH",
        remediation: {
          tasks: ["Create SECURITY.md"],
          templates: [],
        },
      },
    ];

    await writeFile(join(testDir, "SECURITY.md"), "# Security Policy");

    const rawFindings: RawFinding[] = [];
    const mapper = new ControlMapper(controls, rawFindings, testDir);
    const results = await mapper.map();

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("PASS");
  });

  it("should map raw findings to controls", async () => {
    const controls: Control[] = [
      {
        controlId: "A.9.4.2",
        name: "Secrets Management",
        description: "Test control",
        signals: [
          {
            type: "pattern_match",
            value: "\\.env",
            description: ".env files are gitignored",
          },
        ],
        evidence: ["No secrets in version control"],
        severity: "HIGH",
        remediation: {
          tasks: ["Ensure .env files are gitignored"],
          templates: [],
        },
      },
    ];

    const rawFindings: RawFinding[] = [
      {
        id: "env-file-not-ignored",
        title: ".env file may not be gitignored",
        severity: "HIGH",
        category: "SECRETS",
        evidenceType: "AUTO",
        location: { file: ".env" },
        details: ".env file found",
        signalMatches: ["pattern_match:.env"],
      },
    ];

    const mapper = new ControlMapper(controls, rawFindings, testDir);
    const results = await mapper.map();

    expect(results).toHaveLength(1);
    expect(results[0].findings.length).toBeGreaterThan(0);
    expect(results[0].findings.some(f => f.id === "env-file-not-ignored")).toBe(true);
  });

  it("should calculate partial status correctly", async () => {
    const controls: Control[] = [
      {
        controlId: "A.8.28",
        name: "Secure Coding Standard",
        description: "Test control",
        signals: [
          {
            type: "file_exists",
            value: "SECURITY.md",
            description: "Security policy exists",
          },
          {
            type: "file_exists",
            value: "CONTRIBUTING.md",
            description: "Contributing guide exists",
          },
        ],
        evidence: ["Security policy document"],
        severity: "HIGH",
        remediation: {
          tasks: ["Create SECURITY.md"],
          templates: [],
        },
      },
    ];

    // Only create one of the required files
    await writeFile(join(testDir, "SECURITY.md"), "# Security Policy");

    const rawFindings: RawFinding[] = [];
    const mapper = new ControlMapper(controls, rawFindings, testDir);
    const results = await mapper.map();

    expect(results).toHaveLength(1);
    expect(results[0].status).toBe("PARTIAL");
  });
});

