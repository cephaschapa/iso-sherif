import { writeFile } from "fs/promises";
import { join } from "path";
import type { ScanResult } from "../types.js";

export class JsonReporter {
  async generate(scanResult: ScanResult, outputPath: string): Promise<void> {
    const jsonContent = JSON.stringify(scanResult, null, 2);
    await writeFile(outputPath, jsonContent, "utf-8");
  }
}

