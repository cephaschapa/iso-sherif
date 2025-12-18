# Quick Start Guide

## Installation

```bash
# Install dependencies
npm install

# Build the project
npm run build
```

## First Scan

```bash
# Scan the current directory
npm run dev scan .

# Or scan a specific project
npm run dev scan /path/to/your/project
```

## Generate All Reports

```bash
# For local scans, flags work directly:
npm run dev scan . --html --json --roadmap --evidence-pack

# For GitHub scans, use -- to pass flags through npm:
npm run dev scan-github -- owner/repo --html --roadmap --evidence-pack
```

## After Building

Once built, you can use the CLI directly:

```bash
# Build first
npm run build

# Then use the CLI
./dist/cli.js scan . --html --roadmap

# Or install globally
npm install -g .
iso-sheriff scan . --html --roadmap
```

## Example Output

After running a scan, check `.iso-sheriff/` directory:

- `report.json` - Machine-readable results
- `report.html` - Open in browser for visual report
- `roadmap.md` - Prioritized action plan
- `evidence-pack/` - Starter templates for missing documentation

## Next Steps

1. Review the HTML report to see your current readiness score
2. Check the roadmap for prioritized tasks
3. Use evidence pack templates to create missing documentation
4. Re-scan periodically to track progress

