import { readFile, readdir, stat } from "fs/promises";
import { join, dirname } from "path";
import { existsSync } from "fs";
import type { RawFinding, Category, Severity, EvidenceType } from "../types.js";

export abstract class BaseScanner {
  protected repoPath: string;

  constructor(repoPath: string) {
    this.repoPath = repoPath;
  }

  abstract scan(): Promise<RawFinding[]>;

  protected async fileExists(relativePath: string): Promise<boolean> {
    const fullPath = join(this.repoPath, relativePath);
    try {
      const stats = await stat(fullPath);
      return stats.isFile() || stats.isDirectory();
    } catch {
      return false;
    }
  }

  protected async readFileContent(
    relativePath: string
  ): Promise<string | null> {
    const fullPath = join(this.repoPath, relativePath);
    try {
      return await readFile(fullPath, "utf-8");
    } catch {
      return null;
    }
  }

  protected async findFiles(
    pattern: RegExp,
    baseDir: string = "."
  ): Promise<string[]> {
    const results: string[] = [];
    const fullBaseDir = join(this.repoPath, baseDir);

    if (!existsSync(fullBaseDir)) {
      return results;
    }

    try {
      await this._findFilesRecursive(fullBaseDir, pattern, baseDir, results);
    } catch {
      // Ignore errors
    }

    return results;
  }

  private async _findFilesRecursive(
    currentDir: string,
    pattern: RegExp,
    relativeBase: string,
    results: string[]
  ): Promise<void> {
    try {
      const entries = await readdir(currentDir, { withFileTypes: true });

      for (const entry of entries) {
        const fullPath = join(currentDir, entry.name);
        const relativePath = join(relativeBase, entry.name);

        // Skip node_modules, .git, and other common ignore patterns
        if (
          entry.name.startsWith(".") &&
          entry.name !== ".github" &&
          entry.name !== ".gitlab"
        ) {
          continue;
        }
        if (
          entry.name === "node_modules" ||
          entry.name === "dist" ||
          entry.name === "build"
        ) {
          continue;
        }

        if (entry.isDirectory()) {
          await this._findFilesRecursive(
            fullPath,
            pattern,
            relativePath,
            results
          );
        } else if (entry.isFile() && pattern.test(entry.name)) {
          results.push(relativePath);
        }
      }
    } catch {
      // Ignore permission errors, etc.
    }
  }

  protected async readPackageJson(): Promise<any | null> {
    const content = await this.readFileContent("package.json");
    if (!content) return null;
    try {
      return JSON.parse(content);
    } catch {
      return null;
    }
  }
}
