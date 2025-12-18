#!/usr/bin/env node

import { Command } from "commander";
import { readFile, mkdir, rm } from "fs/promises";
import { join, resolve, dirname } from "path";
import { existsSync } from "fs";
import { fileURLToPath } from "url";
import { exec } from "child_process";
import { promisify } from "util";
import chalk from "chalk";

const execAsync = promisify(exec);
import { Analyzer } from "./engine/index.js";
import {
  JsonReporter,
  HtmlReporter,
  RoadmapGenerator,
} from "./report/index.js";
import { EvidencePackGenerator } from "./templates/index.js";
import { ReportServer } from "./server/index.js";
import type { Control } from "./types.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const program = new Command();

program
  .name("iso-sheriff")
  .description("ISO 27001 readiness analyzer for codebases")
  .version("0.1.0");

program
  .command("scan")
  .description("Scan a codebase for ISO 27001 readiness")
  .argument("<path>", "Path to the codebase to scan")
  .option("--html", "Generate HTML report", false)
  .option("--json", "Generate JSON report", false)
  .option("--roadmap", "Generate roadmap markdown", false)
  .option("--evidence-pack", "Generate evidence pack templates", false)
  .option(
    "--serve [port]",
    "Start a web server to view reports (default port: 27001)",
    "27001"
  )
  .option(
    "--tools",
    "Enable optional tool integrations (gitleaks, semgrep, osv-scanner)",
    false
  )
  .action(
    async (
      path: string,
      options: {
        html?: boolean;
        json?: boolean;
        roadmap?: boolean;
        evidencePack?: boolean;
        tools?: boolean;
        serve?: string | boolean;
      }
    ) => {
      const repoPath = resolve(path);

      if (!existsSync(repoPath)) {
        console.error(chalk.red(`Error: Path "${repoPath}" does not exist`));
        process.exit(1);
      }

      console.log(chalk.blue(`Scanning: ${repoPath}`));
      console.log(chalk.gray("Loading ISO controls..."));

      // Load controls
      const controlsPath = join(__dirname, "iso", "controls.json");
      let controls: Control[];
      try {
        const controlsContent = await readFile(controlsPath, "utf-8");
        controls = JSON.parse(controlsContent);
      } catch (error) {
        console.error(chalk.red("Error: Could not load controls.json"));
        console.error(chalk.red(`Tried: ${controlsPath}`));
        console.error(error);
        process.exit(1);
        return; // TypeScript doesn't know process.exit stops execution
      }

      console.log(chalk.gray(`Loaded ${controls.length} controls`));
      console.log(chalk.gray("Running scanners..."));

      // Run analysis
      const analyzer = new Analyzer(repoPath, controls, options.tools);
      const scanResult = await analyzer.analyze();

      console.log(
        chalk.green(
          `\nScan complete! Overall score: ${scanResult.overallScore}/100`
        )
      );
      console.log(chalk.gray(`  Passed: ${scanResult.summary.passed}`));
      console.log(chalk.gray(`  Partial: ${scanResult.summary.partial}`));
      console.log(chalk.gray(`  Failed: ${scanResult.summary.failed}`));

      // Create output directory
      const outputDir = join(repoPath, ".iso-sheriff");
      if (!existsSync(outputDir)) {
        await mkdir(outputDir, { recursive: true });
      }

      // Generate reports
      const reports: string[] = [];

      if (
        options.json ||
        (!options.html && !options.roadmap && !options.evidencePack)
      ) {
        // Default to JSON if no specific output requested
        const jsonPath = join(outputDir, "report.json");
        const jsonReporter = new JsonReporter();
        await jsonReporter.generate(scanResult, jsonPath);
        reports.push(jsonPath);
        console.log(chalk.green(`✓ JSON report: ${jsonPath}`));
      }

      if (options.html) {
        const htmlPath = join(outputDir, "report.html");
        const htmlReporter = new HtmlReporter();
        await htmlReporter.generate(scanResult, htmlPath);
        reports.push(htmlPath);
        console.log(chalk.green(`✓ HTML report: ${htmlPath}`));
      }

      if (options.roadmap) {
        const roadmapPath = join(outputDir, "roadmap.md");
        const roadmapGenerator = new RoadmapGenerator(controls);
        await roadmapGenerator.generate(scanResult, roadmapPath);
        reports.push(roadmapPath);
        console.log(chalk.green(`✓ Roadmap: ${roadmapPath}`));
      }

      if (options.evidencePack) {
        console.log(chalk.gray("Generating evidence pack templates..."));
        const evidenceGenerator = new EvidencePackGenerator(repoPath);
        await evidenceGenerator.generate(controls);
        console.log(
          chalk.green(
            `✓ Evidence pack: ${join(
              repoPath,
              ".iso-sheriff",
              "evidence-pack"
            )}`
          )
        );
      }

      if (reports.length > 0) {
        console.log(chalk.blue(`\nReports saved to: ${outputDir}`));
      }

      // Show top blockers
      if (scanResult.topBlockers.length > 0) {
        console.log(chalk.yellow("\n🚨 Top Blockers:"));
        scanResult.topBlockers.slice(0, 5).forEach((finding) => {
          console.log(chalk.red(`  • ${finding.title}`));
        });
      }

      // Start server if requested
      if (options.serve) {
        const port =
          typeof options.serve === "string"
            ? parseInt(options.serve, 10)
            : 27001;
        const server = new ReportServer(outputDir, port);
        await server.start();
        // Server runs indefinitely, so we don't return
      }
    }
  );

const scanGithubCommand = program
  .command("scan-github")
  .description("Clone and scan a public GitHub repository")
  .argument("<repo>", "GitHub repository (e.g., owner/repo or full URL)")
  .option("--html", "Generate HTML report")
  .option("--json", "Generate JSON report")
  .option("--roadmap", "Generate roadmap markdown")
  .option("--evidence-pack", "Generate evidence pack templates")
  .option(
    "--serve [port]",
    "Start a web server to view reports (default port: 27001)",
    "27001"
  )
  .option(
    "--tools",
    "Enable optional tool integrations (gitleaks, semgrep, osv-scanner)"
  )
  .option("--keep", "Keep cloned repository after scanning")
  .option(
    "--output-dir <dir>",
    "Directory to clone repository into (default: .iso-sheriff-scans/)",
    ".iso-sheriff-scans"
  )
  .action(async function (this: any, repo: string) {
    // Access options via this.opts() in regular function context
    const options = this.opts();
    try {
      // Parse repository URL or owner/repo format
      let repoUrl: string;
      let repoName: string;

      if (
        repo.startsWith("http://") ||
        repo.startsWith("https://") ||
        repo.startsWith("git@")
      ) {
        repoUrl = repo;
        repoName = repo.split("/").pop()?.replace(".git", "") || "repo";
      } else if (repo.includes("/")) {
        repoUrl = `https://github.com/${repo}.git`;
        repoName = repo.split("/")[1];
      } else {
        console.error(
          chalk.red(
            `Error: Invalid repository format. Use "owner/repo" or full URL`
          )
        );
        process.exit(1);
        return;
      }

      const cloneDir = join(
        process.cwd(),
        options.outputDir || ".iso-sheriff-scans",
        repoName
      );
      const shouldClone = !existsSync(cloneDir);

      if (shouldClone) {
        console.log(chalk.blue(`Cloning repository: ${repoUrl}`));
        console.log(chalk.gray(`Destination: ${cloneDir}`));

        try {
          await execAsync(`git clone --depth 1 ${repoUrl} "${cloneDir}"`, {
            timeout: 60000, // 60 second timeout
          });
          console.log(chalk.green("✓ Repository cloned successfully"));
        } catch (error: any) {
          console.error(
            chalk.red(`Error cloning repository: ${error.message}`)
          );
          process.exit(1);
          return;
        }
      } else {
        console.log(chalk.blue(`Using existing clone: ${cloneDir}`));
      }

      // Now run the scan on the cloned repository
      console.log(chalk.blue(`\nScanning repository...`));

      // Load controls (reuse the same logic)
      const controlsPath = join(__dirname, "iso", "controls.json");
      let controls: Control[];
      try {
        const controlsContent = await readFile(controlsPath, "utf-8");
        controls = JSON.parse(controlsContent);
      } catch (error) {
        console.error(chalk.red("Error: Could not load controls.json"));
        console.error(chalk.red(`Tried: ${controlsPath}`));
        console.error(error);
        process.exit(1);
        return;
      }

      // Run analysis
      const analyzer = new Analyzer(cloneDir, controls, options.tools);
      const scanResult = await analyzer.analyze();

      console.log(
        chalk.green(
          `\nScan complete! Overall score: ${scanResult.overallScore}/100`
        )
      );
      console.log(chalk.gray(`  Passed: ${scanResult.summary.passed}`));
      console.log(chalk.gray(`  Partial: ${scanResult.summary.partial}`));
      console.log(chalk.gray(`  Failed: ${scanResult.summary.failed}`));

      // Create output directory
      const outputDir = join(cloneDir, ".iso-sheriff");
      if (!existsSync(outputDir)) {
        await mkdir(outputDir, { recursive: true });
      }

      // Generate reports
      const reports: string[] = [];

      if (
        options.json ||
        (!options.html && !options.roadmap && !options.evidencePack)
      ) {
        const jsonPath = join(outputDir, "report.json");
        const jsonReporter = new JsonReporter();
        await jsonReporter.generate(scanResult, jsonPath);
        reports.push(jsonPath);
        console.log(chalk.green(`✓ JSON report: ${jsonPath}`));
      }

      // Check for boolean flags - in Commander, they're true when present, undefined when not
      if (options.html === true) {
        const htmlPath = join(outputDir, "report.html");
        const htmlReporter = new HtmlReporter();
        await htmlReporter.generate(scanResult, htmlPath);
        reports.push(htmlPath);
        console.log(chalk.green(`✓ HTML report: ${htmlPath}`));
      }

      if (options.roadmap === true) {
        const roadmapPath = join(outputDir, "roadmap.md");
        const roadmapGenerator = new RoadmapGenerator(controls);
        await roadmapGenerator.generate(scanResult, roadmapPath);
        reports.push(roadmapPath);
        console.log(chalk.green(`✓ Roadmap: ${roadmapPath}`));
      }

      if (options.evidencePack === true) {
        console.log(chalk.gray("Generating evidence pack templates..."));
        const evidenceGenerator = new EvidencePackGenerator(cloneDir);
        await evidenceGenerator.generate(controls);
        console.log(
          chalk.green(
            `✓ Evidence pack: ${join(
              cloneDir,
              ".iso-sheriff",
              "evidence-pack"
            )}`
          )
        );
      }

      if (reports.length > 0) {
        console.log(chalk.blue(`\nReports saved to: ${outputDir}`));
      }

      // Show top blockers
      if (scanResult.topBlockers.length > 0) {
        console.log(chalk.yellow("\n🚨 Top Blockers:"));
        scanResult.topBlockers.slice(0, 5).forEach((finding) => {
          console.log(chalk.red(`  • ${finding.title}`));
        });
      }

      // Clean up cloned repository if --keep not specified
      if (!options.keep && shouldClone) {
        console.log(chalk.gray("\nCleaning up cloned repository..."));
        try {
          await rm(cloneDir, { recursive: true, force: true });
          console.log(chalk.green("✓ Cleanup complete"));
        } catch (error) {
          console.log(
            chalk.yellow(
              `⚠ Could not remove ${cloneDir}. You may need to delete it manually.`
            )
          );
        }
      } else if (options.keep) {
        console.log(chalk.blue(`\nRepository kept at: ${cloneDir}`));
      }

      // Start server if requested
      if (options.serve) {
        const port =
          typeof options.serve === "string"
            ? parseInt(options.serve, 10)
            : 27001;
        const server = new ReportServer(outputDir, port);
        await server.start();
        // Server runs indefinitely, so we don't return
      }
    } catch (error: any) {
      console.error(chalk.red(`Error: ${error.message}`));
      process.exit(1);
    }
  });

program.parse();
