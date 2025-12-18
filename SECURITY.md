# Security Policy

## Supported Versions

We actively support security updates for the following versions:

| Version | Supported          |
| ------- | ------------------ |
| 0.1.x   | :white_check_mark: |
| < 0.1.0 | :x:                |

## Reporting a Vulnerability

We take security vulnerabilities seriously. If you discover a security vulnerability in ISO Sheriff, please follow these steps:

### 1. **Do NOT** open a public issue

Please do not report security vulnerabilities through public GitHub issues, discussions, or pull requests.

### 2. Report privately

Email security details to: **[cephaschapa@gmail.com]**

Include the following information:

- Type of vulnerability
- Full paths of source file(s) related to the vulnerability
- The location of the affected source code (tag/branch/commit or direct URL)
- Step-by-step instructions to reproduce the issue
- Proof-of-concept or exploit code (if possible)
- Impact of the vulnerability

### 3. What to expect

- **Acknowledgment**: You will receive an acknowledgment within 48 hours
- **Updates**: We will keep you informed of our progress every 7-10 days
- **Resolution**: We will work to resolve the issue as quickly as possible
- **Disclosure**: After the vulnerability is patched, we will coordinate with you on public disclosure

## Security Best Practices

When using ISO Sheriff:

1. **Keep it updated**: Always use the latest version to receive security patches
2. **Review scan results**: Carefully review all findings before taking action
3. **Secure your reports**: Generated reports may contain sensitive information - store them securely
4. **Tool dependencies**: If using `--tools` flag, ensure gitleaks, semgrep, and osv-scanner are from trusted sources
5. **Network security**: The `--serve` option starts a local web server - only use on trusted networks

## Known Limitations

ISO Sheriff performs local file system analysis and does not:

- Connect to external services (except when cloning GitHub repos)
- Execute untrusted code from scanned repositories
- Store or transmit scan results to external servers

However, please report any security concerns related to:

- Path traversal vulnerabilities
- Command injection risks
- File system access issues
- Information disclosure in reports

## Scope

### In Scope

- Security vulnerabilities in the ISO Sheriff codebase
- Issues with report generation that could expose sensitive data
- Problems with file system access controls
- Command injection or code execution vulnerabilities

### Out of Scope

- Issues in scanned repositories (these are findings, not vulnerabilities)
- False positives in scan results
- Feature requests
- Issues requiring physical access to your machine

## Recognition

We appreciate responsible disclosure. With your permission, we would like to:

- Credit you in our security advisories
- List you in our acknowledgments (if desired)

Thank you for helping keep ISO Sheriff secure!
