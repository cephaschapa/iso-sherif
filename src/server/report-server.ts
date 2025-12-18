import { createServer } from "http";
import { readFile, readdir, stat } from "fs/promises";
import { join, extname, basename, resolve, sep } from "path";
import { existsSync } from "fs";
import chalk from "chalk";
import type { ScanResult } from "../types.js";

export class ReportServer {
  private port: number;
  private reportDir: string;
  private evidencePackDir: string;
  private scanResult: ScanResult | null = null;

  constructor(reportDir: string, port: number = 27001) {
    this.reportDir = reportDir;
    // Evidence pack is in the same directory as the report
    this.evidencePackDir = join(reportDir, "evidence-pack");
    this.port = port;
  }

  async start(): Promise<void> {
    // Try to load the scan result
    const reportJsonPath = join(this.reportDir, "report.json");
    if (existsSync(reportJsonPath)) {
      try {
        const content = await readFile(reportJsonPath, "utf-8");
        this.scanResult = JSON.parse(content);
      } catch (error) {
        console.log(chalk.yellow("Warning: Could not load report.json"));
      }
    }

    const server = createServer(async (req, res) => {
      try {
        await this.handleRequest(req, res);
      } catch (error: any) {
        console.error(chalk.red(`Server error: ${error.message}`));
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("Internal Server Error");
      }
    });

    // Try to find an available port
    const actualPort = await this.findAvailablePort(this.port);
    
    server.listen(actualPort, () => {
      const url = `http://localhost:${actualPort}`;
      console.log(chalk.green(`\n✓ Report server started`));
      console.log(chalk.blue(`  ${url}`));
      console.log(chalk.gray(`  Press Ctrl+C to stop the server\n`));
    });

    server.on("error", (error: any) => {
      if (error.code === "EADDRINUSE") {
        console.error(chalk.red(`Port ${this.port} is already in use. Try a different port.`));
      } else {
        console.error(chalk.red(`Server error: ${error.message}`));
      }
      process.exit(1);
    });
  }

  private async findAvailablePort(startPort: number): Promise<number> {
    return new Promise((resolve, reject) => {
      const server = createServer();
      server.listen(startPort, () => {
        const port = (server.address() as any)?.port;
        server.close(() => resolve(port || startPort));
      });
      server.on("error", (err: any) => {
        if (err.code === "EADDRINUSE") {
          // Try next port
          this.findAvailablePort(startPort + 1).then(resolve).catch(reject);
        } else {
          reject(err);
        }
      });
    });
  }

  private async handleRequest(req: any, res: any): Promise<void> {
    const url = new URL(req.url || "/", `http://localhost:${this.port}`);
    const pathname = url.pathname;

    console.log(chalk.gray(`Request: ${pathname}`));
    console.log(chalk.gray(`Report dir: ${this.reportDir}`));
    console.log(chalk.gray(`Evidence pack dir: ${this.evidencePackDir}`));
    console.log(chalk.gray(`Evidence pack exists: ${existsSync(this.evidencePackDir)}`));

    // Serve main HTML report
    if (pathname === "/" || pathname === "/report.html") {
      const htmlPath = join(this.reportDir, "report.html");
      console.log(chalk.gray(`Looking for HTML at: ${htmlPath}, exists: ${existsSync(htmlPath)}`));
      if (existsSync(htmlPath)) {
        let html = await readFile(htmlPath, "utf-8");
        // Inject evidence pack links and server enhancements
        html = this.enhanceHtml(html);
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return;
      } else {
        console.log(chalk.yellow(`HTML report not found at: ${htmlPath}`));
      }
    }

    // Serve evidence pack files
    if (pathname.startsWith("/evidence-pack/")) {
      // Extract the file path from URL, decode it, and normalize path separators
      const urlPath = decodeURIComponent(pathname.replace("/evidence-pack/", ""));
      // Replace URL separators with OS-specific separators
      const normalizedPath = urlPath.split("/").join(sep);
      const filePath = join(this.evidencePackDir, normalizedPath);
      
      // Security check: ensure the file is within the evidence pack directory
      const resolvedPath = resolve(filePath);
      const resolvedEvidenceDir = resolve(this.evidencePackDir);
      if (!resolvedPath.startsWith(resolvedEvidenceDir)) {
        res.writeHead(403, { "Content-Type": "text/plain" });
        res.end("Forbidden: Path outside evidence pack directory");
        return;
      }

      if (existsSync(filePath)) {
        const stats = await stat(filePath);
        if (stats.isFile()) {
          const content = await readFile(filePath, "utf-8");
          const ext = extname(filePath);
          const contentType = this.getContentType(ext);
          
          // For markdown files, render as HTML
          if (ext === ".md") {
            const html = this.markdownToHtml(content, basename(filePath, ext));
            res.writeHead(200, { "Content-Type": "text/html" });
            res.end(html);
          } else {
            res.writeHead(200, { "Content-Type": contentType });
            res.end(content);
          }
          return;
        }
      } else {
        // Debug: log what we're looking for
        console.log(chalk.gray(`Debug: File not found: ${filePath}`));
        console.log(chalk.gray(`Debug: Evidence pack dir: ${this.evidencePackDir}`));
        console.log(chalk.gray(`Debug: URL path: ${urlPath}`));
      }
    }

    // Serve JSON report
    if (pathname === "/report.json") {
      const jsonPath = join(this.reportDir, "report.json");
      if (existsSync(jsonPath)) {
        const content = await readFile(jsonPath, "utf-8");
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(content);
        return;
      }
    }

    // Serve roadmap
    if (pathname === "/roadmap.md" || pathname === "/roadmap") {
      const roadmapPath = join(this.reportDir, "roadmap.md");
      if (existsSync(roadmapPath)) {
        const content = await readFile(roadmapPath, "utf-8");
        // Convert markdown to HTML (simple conversion)
        const html = this.markdownToHtml(content);
        res.writeHead(200, { "Content-Type": "text/html" });
        res.end(html);
        return;
      }
    }

    // List evidence pack files
    if (pathname === "/evidence-pack") {
      console.log(chalk.gray(`Listing evidence pack files from: ${this.evidencePackDir}`));
      const listing = await this.getEvidencePackListing();
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(listing);
      return;
    }

    // 404
    res.writeHead(404, { "Content-Type": "text/html" });
    res.end(`
      <html>
        <head><title>404 - Not Found</title></head>
        <body>
          <h1>404 - Not Found</h1>
          <p>The requested resource was not found.</p>
          <p><a href="/">Back to Report</a></p>
        </body>
      </html>
    `);
  }

  private enhanceHtml(html: string): string {
    // Add evidence pack section to the HTML
    const evidencePackSection = this.generateEvidencePackSection();
    
    // Insert before closing body tag
    const bodyCloseIndex = html.lastIndexOf("</body>");
    if (bodyCloseIndex !== -1) {
      html = html.slice(0, bodyCloseIndex) + evidencePackSection + html.slice(bodyCloseIndex);
    }

    // Add navigation/links at the top
    const navSection = `
      <div style="background: #1f2937; color: white; padding: 1rem; margin-bottom: 2rem; border-radius: 8px;">
        <div style="max-width: 1200px; margin: 0 auto; display: flex; gap: 1rem; align-items: center;">
          <h2 style="margin: 0; flex: 1;">ISO 27001 Readiness Report</h2>
          <nav style="display: flex; gap: 1rem;">
            <a href="/" style="color: white; text-decoration: none; padding: 0.5rem 1rem; background: rgba(255,255,255,0.1); border-radius: 4px;">Report</a>
            <a href="/roadmap" style="color: white; text-decoration: none; padding: 0.5rem 1rem; background: rgba(255,255,255,0.1); border-radius: 4px;">Roadmap</a>
            <a href="/evidence-pack" style="color: white; text-decoration: none; padding: 0.5rem 1rem; background: rgba(255,255,255,0.1); border-radius: 4px;">Evidence Pack</a>
          </nav>
        </div>
      </div>
    `;

    const bodyOpenIndex = html.indexOf("<body>");
    if (bodyOpenIndex !== -1) {
      const bodyTagEnd = html.indexOf(">", bodyOpenIndex) + 1;
      html = html.slice(0, bodyTagEnd) + navSection + html.slice(bodyTagEnd);
    }

    return html;
  }

  private generateEvidencePackSection(): string {
    if (!existsSync(this.evidencePackDir)) {
      return "";
    }

    return `
      <div class="controls-section" style="margin-top: 2rem;">
        <h2>📁 Evidence Pack</h2>
        <p style="color: #6b7280; margin-bottom: 1rem;">
          Access evidence pack templates and documentation below. Click on any file to view its contents.
        </p>
        <div id="evidence-pack-listing" style="display: grid; gap: 1rem;">
          ${this.getEvidencePackHtmlListing()}
        </div>
      </div>
    `;
  }

  private getEvidencePackHtmlListing(): string {
    if (!existsSync(this.evidencePackDir)) {
      return "<p style='color: #6b7280;'>No evidence pack found.</p>";
    }

    // This will be populated by the /evidence-pack endpoint
    return "<p>Loading evidence pack files...</p>";
  }

  private async getEvidencePackListing(): Promise<string> {
    if (!existsSync(this.evidencePackDir)) {
      return "<html><body><h1>Evidence Pack</h1><p>No evidence pack found.</p><a href='/'>Back to Report</a></body></html>";
    }

    const files: string[] = [];
    await this.listFilesRecursive(this.evidencePackDir, "", files);

    const fileList = files.map(file => {
      // Get relative path, handling both Windows and Unix separators
      let relativePath = file.replace(this.evidencePackDir + sep, "");
      relativePath = relativePath.replace(/\\/g, "/"); // Normalize to forward slashes for URLs
      const ext = extname(file);
      const icon = this.getFileIcon(ext);
      // URL encode the path
      const encodedPath = encodeURIComponent(relativePath).replace(/%2F/g, "/");
      return `
        <div style="padding: 1rem; border: 1px solid #e5e7eb; border-radius: 6px; margin-bottom: 0.5rem;">
          <a href="/evidence-pack/${encodedPath}" style="text-decoration: none; color: #111827; display: flex; align-items: center; gap: 0.5rem;">
            <span style="font-size: 1.2rem;">${icon}</span>
            <span style="font-weight: 600;">${basename(file)}</span>
            <span style="color: #6b7280; font-size: 0.9rem; margin-left: auto;">${relativePath}</span>
          </a>
        </div>
      `;
    }).join("");

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Evidence Pack - ISO Sheriff</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #1f2937;
            background: #f9fafb;
            padding: 2rem;
            max-width: 1200px;
            margin: 0 auto;
          }
          h1 { color: #111827; margin-bottom: 0.5rem; }
          .back-link { display: inline-block; margin-bottom: 1rem; color: #3b82f6; text-decoration: none; }
          .back-link:hover { text-decoration: underline; }
        </style>
      </head>
      <body>
        <a href="/" class="back-link">← Back to Report</a>
        <h1>📁 Evidence Pack</h1>
        <p style="color: #6b7280; margin-bottom: 1.5rem;">
          Templates and documentation for ISO 27001 compliance evidence.
        </p>
        ${fileList}
      </body>
      </html>
    `;
  }

  private async listFilesRecursive(dir: string, base: string, files: string[]): Promise<void> {
    try {
      const entries = await readdir(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = join(dir, entry.name);
        const relativePath = join(base, entry.name);
        if (entry.isDirectory()) {
          await this.listFilesRecursive(fullPath, relativePath, files);
        } else {
          files.push(fullPath);
        }
      }
    } catch {
      // Ignore errors
    }
  }

  private getFileIcon(ext: string): string {
    const icons: Record<string, string> = {
      ".md": "📄",
      ".csv": "📊",
      ".json": "📋",
      ".yaml": "⚙️",
      ".yml": "⚙️",
      ".txt": "📝",
    };
    return icons[ext.toLowerCase()] || "📄";
  }

  private getContentType(ext: string): string {
    const types: Record<string, string> = {
      ".md": "text/markdown",
      ".csv": "text/csv",
      ".json": "application/json",
      ".yaml": "text/yaml",
      ".yml": "text/yaml",
      ".txt": "text/plain",
      ".html": "text/html",
    };
    return types[ext.toLowerCase()] || "text/plain";
  }

  private markdownToHtml(markdown: string, title?: string): string {
    const docTitle = title || "Document";
    // Simple markdown to HTML conversion
    let html = markdown
      .replace(/^# (.*$)/gim, "<h1>$1</h1>")
      .replace(/^## (.*$)/gim, "<h2>$1</h2>")
      .replace(/^### (.*$)/gim, "<h3>$1</h3>")
      .replace(/^\* (.*$)/gim, "<li>$1</li>")
      .replace(/^- (.*$)/gim, "<li>$1</li>")
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/\n\n/g, "</p><p>")
      .replace(/\n/g, "<br>");

    // Wrap lists
    html = html.replace(/(<li>.*<\/li>)/s, "<ul>$1</ul>");

    return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${docTitle} - ISO Sheriff</title>
        <style>
          body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            line-height: 1.6;
            color: #1f2937;
            background: #f9fafb;
            padding: 2rem;
            max-width: 1200px;
            margin: 0 auto;
          }
          h1, h2, h3 { color: #111827; }
          ul { margin: 1rem 0; padding-left: 2rem; }
          li { margin: 0.5rem 0; }
          code { background: #f3f4f6; padding: 0.2rem 0.4rem; border-radius: 3px; font-family: monospace; }
          pre { background: #f3f4f6; padding: 1rem; border-radius: 6px; overflow-x: auto; }
          .back-link { display: inline-block; margin-bottom: 1rem; color: #3b82f6; text-decoration: none; }
          .back-link:hover { text-decoration: underline; }
        </style>
      </head>
      <body>
        <a href="/" class="back-link">← Back to Report</a>
        <div>${html}</div>
      </body>
      </html>
    `;
  }
}

