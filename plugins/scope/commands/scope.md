---
name: scope
description: Set the audit scope by specifying files/directories and review type. Creates an audit-scope.md file that all agents read before starting work. Supports templates for internal reviews, audit competitions, and bug bounties.
argument-hint: "[--template internal|competition|bounty] <file-or-dir> [file-or-dir...]"
allowed-tools:
  - Read
  - Glob
  - Bash
  - Write
  - Edit
---

# Set Audit Scope

**Arguments:** $ARGUMENTS

Create an `audit-scope.md` file in the current working directory that all review agents will read before starting work.

## Steps

1. **Parse arguments.** Check if `$ARGUMENTS` starts with `--template`:
   - `--template internal` — Use the internal review template
   - `--template competition` — Use the audit competition template
   - `--template bounty` — Use the bug bounty template
   - No `--template` flag — Use the default minimal scope format

   The remaining arguments are files and/or directories. Examples:
   - Single file: `src/staking/StakingRewards.sol`
   - Multiple files: `src/staking/StakingRewards.sol src/staking/RewardDistributor.sol`
   - Directory: `src/staking/`
   - Mix: `src/staking/StakingRewards.sol src/lib/Math.sol`
   - With template: `--template bounty src/amm/`

2. **Resolve files.** For each file/directory argument:
   - If it's a file, verify it exists and note its path
   - If it's a directory, use Glob to find all `.sol` files in it (exclude `test/`, `script/`, `mock/` subdirectories)

3. **Read contract info.** For each in-scope file, read the first few lines to get the contract name and a one-line summary.

4. **Determine output directory.** Derive a project name from the repository root directory name or the most common parent directory of in-scope files. The output directory is `audit-output/<project-name>/`. Create it:
   ```bash
   mkdir -p audit-output/<project-name>/
   ```

5. **Write `audit-scope.md`.** Based on whether a template was specified:

### If `--template` was specified:

Read the matching template from the plugin's `templates/` directory:
- `templates/scope-internal-review.md`
- `templates/scope-audit-competition.md`
- `templates/scope-bug-bounty.md`

Copy the template contents, then fill in:
- The `## In-Scope Files` table with the resolved files
- The `## Output Directory` with the resolved path
- The `## Project Info` / `## Competition Info` / `## Bounty Program Info` project name
- The date

Leave all other template fields as placeholders for the user to fill in. Write to `audit-scope.md` in the current working directory.

After writing, tell the user: "Scope file created from **[template-type]** template. Please fill in the remaining fields (marked with `[brackets]`) — especially Token Interactions, Known Issues, and any program-specific rules. These help agents filter false positives and focus on what matters."

### If no template was specified (default):

Write `audit-scope.md` with this format:

```markdown
# Audit Scope

## Output Directory
`audit-output/<project-name>/`

## In-Scope Files

| File | Contract(s) | nSLOC |
|------|------------|-------|
| `path/to/File.sol` | ContractName | ~XX |

**Total in-scope files:** X
**Total nSLOC:** ~X

## Out of Scope

Everything not listed above is out of scope. Agents should NOT review, flag findings in, or run static analysis on files outside this scope.

## Notes
- [any user-provided context about the review focus]
```

6. **Update project CLAUDE.md with audit config.** After writing `audit-scope.md` and creating the output directory:

   a. Check if `CLAUDE.md` exists in the current working directory (the project being audited).
   b. If it exists, read it and check for `<!-- BEGIN: security-audit-config -->`.
      - If the marker exists, replace everything between `<!-- BEGIN: security-audit-config -->` and `<!-- END: security-audit-config -->` (inclusive) with the updated block below.
      - If the marker does NOT exist, append the block below to the end of the file.
   c. If `CLAUDE.md` does not exist, create it with just the block below.

   **Block to write:**
   ```markdown

   <!-- BEGIN: security-audit-config -->
   ## Active Audit
   - **Scope:** see `audit-scope.md` for in-scope files and review context
   - **Output directory:** `audit-output/<project-name>/`
   - **Agents** write reports to the output directory, read `audit-scope.md` first, then prior reports
   - **Do not** modify source files (.sol) during the audit — agents create new files only
   <!-- END: security-audit-config -->
   ```

7. After writing both files, confirm: "Scope set. Output: `audit-output/<project-name>/`. Audit config added to CLAUDE.md. All agents will read scope and write to the output directory."
