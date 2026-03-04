---
name: aderyn
description: Runs Aderyn static analysis on Solidity projects via the CLI. Aderyn generates a markdown report of findings organized by severity. Use when you need fast Rust-based static analysis, want a second opinion alongside Slither, or need to generate a structured findings report.
allowed-tools:
  - Bash
  - Read
  - Glob
---

# Aderyn Static Analysis

Run Aderyn static analysis on Solidity contracts via the local CLI installation.

## When to Use

- Fast automated vulnerability scanning of Solidity contracts
- Generating a structured markdown report of findings
- Complementing Slither with a second static analysis tool (different detector set)
- Checking for centralization risks, unsafe casting, missing checks

## When NOT to Use

- Aderyn is not installed (`which aderyn` returns nothing)
- The project doesn't compile (Aderyn needs Foundry or Hardhat compilation)
- You need deep business logic review (Aderyn finds patterns, not logic bugs)

## Prerequisites Check

Before running Aderyn, verify:

```bash
which aderyn && aderyn --version
```

If not installed, inform the user:
> Aderyn is not installed. Install with one of:
> - `curl --proto '=https' --tlsv1.2 -LsSf https://github.com/cyfrin/aderyn/releases/latest/download/aderyn-installer.sh | bash`
> - `brew install cyfrin/tap/aderyn`
> - `npm install @cyfrin/aderyn -g`

## Core Commands

### Default Report (Markdown)
```bash
aderyn .
```
Generates `report.md` in the project root with all findings by severity.

### Custom Output Path
```bash
aderyn . -o aderyn-report.md
```

### JSON Output
```bash
aderyn . -o report.json
```

### SARIF Output (for CI integration)
```bash
aderyn . -o report.sarif
```

### High Severity Only
```bash
aderyn . --highs-only
```

### Scope to Specific Paths
```bash
aderyn . -i src/core,src/vaults
```

### Exclude Paths
```bash
aderyn . -x test,script,mock
```

### No Code Snippets (shorter report)
```bash
aderyn . --no-snippets
```

### Auditor Mode (manual audit helpers only)
```bash
aderyn . --auditor-mode
```

### Combine Options
```bash
aderyn . -o aderyn-report.md -x test,script,mock -i src/
```

## Useful Subcommands

### List All Detectors
```bash
aderyn registry
```
Shows every available detector with its severity level and description.

### View a Specific Detector
```bash
aderyn registry <detector-name>
```

### Generate Config File
```bash
aderyn init
```
Creates `aderyn.toml` for customizing which detectors to run.

## Output Format

Aderyn generates a markdown report structured as:

```markdown
# Aderyn Analysis Report

## Summary
| Key | Value |
|-----|-------|
| .sol Files | X |
| Total nSLOC | X |
| ... | ... |

## High Issues
### H-1: Finding Title
[description + code snippets + locations]

## Low Issues
### L-1: Finding Title
[description + code snippets + locations]
```

## Interpreting Results

After Aderyn runs and generates its report:
1. Read the generated report file
2. Present the findings organized by severity
3. Note which detectors fired and on which contracts
4. Cross-reference against the project architecture if known

## Complementary to Slither

Aderyn and Slither have overlapping but different detector sets:
- Run both for maximum coverage
- Aderyn is faster (Rust-based) and Foundry-native
- Slither has more detectors and better data-flow analysis
- Findings from both should be deduplicated

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `aderyn: command not found` | Install via curl, brew, or npm (see above) |
| Compilation fails | Run `forge build` first; fix errors |
| Too many results | Use `-x test,script,mock` to exclude non-core files |
| Want only critical issues | Use `--highs-only` flag |
| Need custom detector config | Run `aderyn init` to generate `aderyn.toml` |
