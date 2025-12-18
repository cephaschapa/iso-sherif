# Publishing ISO Sheriff to npm

## Prerequisites

1. **npm account**: Create an account at https://www.npmjs.com/signup
2. **Login**: Run `npm login` in your terminal
3. **Verify**: Check you're logged in with `npm whoami`

## Pre-Publishing Checklist

- [ ] Update version in `package.json` (use semantic versioning: 0.1.0 → 0.1.1 for patches, 0.2.0 for minor, 1.0.0 for major)
- [ ] Update repository URL in `package.json` (replace `yourusername` with your GitHub username)
- [ ] Add author information in `package.json`
- [ ] Ensure `dist/iso/controls.json` exists (it's copied during build)
- [ ] Test the build: `npm run build`
- [ ] Test installation locally: `npm install -g .`
- [ ] Test the CLI: `iso-sheriff scan . --html`

## Publishing Steps

### 1. Build the project
```bash
npm run build
```

### 2. Verify what will be published
```bash
npm pack --dry-run
```

This shows what files will be included in the package.

### 3. Publish to npm
```bash
npm publish
```

For the first time, you might want to publish as a scoped package or check if the name is available:
```bash
npm search iso-sheriff
```

If the name is taken, you can:
- Use a scoped package: Change name to `@yourusername/iso-sheriff`
- Choose a different name

### 4. Verify publication
Check your package at: `https://www.npmjs.com/package/iso-sheriff`

## Installing After Publishing

Users can install globally with:
```bash
npm install -g iso-sheriff
```

Then use it:
```bash
iso-sheriff scan . --html --roadmap
iso-sheriff scan-github owner/repo --html --serve
```

## Updating the Package

1. Make your changes
2. Update version in `package.json`:
   - Patch: `npm version patch` (0.1.0 → 0.1.1)
   - Minor: `npm version minor` (0.1.0 → 0.2.0)
   - Major: `npm version major` (0.1.0 → 1.0.0)
3. Build: `npm run build`
4. Publish: `npm publish`

## Troubleshooting

### "Package name already taken"
- Use a scoped package: `@yourusername/iso-sheriff`
- Or choose a different name

### "You must verify your email"
- Check your email and verify your npm account

### "Missing controls.json"
- Ensure the file is copied during build
- Check `dist/iso/controls.json` exists after building

### Testing before publishing
```bash
# Install locally
npm install -g .

# Test it works
iso-sheriff --version
iso-sheriff scan . --html
```

## Notes

- The `prepublishOnly` script automatically builds before publishing
- The `files` field in package.json controls what gets published
- Source maps (`.map` files) are excluded to reduce package size
- The `dist/iso/controls.json` file must be included for the tool to work

