---
name: review-feedback
description: Review annotated audit reports — debates your disagreements, re-evaluates severity, and explains findings using source code evidence
argument-hint: "[--interactive] [report-path]"
allowed-tools:
  - Read
  - Grep
  - Glob
  - Write
  - Edit
  - Bash
  - AskUserQuestion
---

# /feedback — Audit Report Feedback Review

**Arguments:** $ARGUMENTS

Process inline annotations on audit report files and launch an adversarial peer review.

## Annotation Syntax

Add annotations directly in any audit report markdown file. Lines starting with `-- ` (two dashes + space) are picked up:

```markdown
### [DR-01] Reentrancy in withdraw()
...original finding text...
-- disagree: there's a nonReentrant modifier on L45, this can't be exploited
-- downgrade: even if reachable, impact is dust amounts only
```

Supported tags: `disagree`, `downgrade`, `upgrade`, `question`, `confirm`, or plain text.

## Execution

Parse the arguments:
1. **`--interactive`** (optional flag): Run in interactive mode — debate each annotation one at a time with the user via back-and-forth dialogue.
2. **`report-path`** (optional): Path to a specific report file to review. If omitted, scan the output directory for all `.md` files containing `-- ` annotations.

Then:

1. **Find the audit output directory** using the standard protocol:
   - Check for `audit-scope.md` and read its `## Output Directory`
   - Or glob for `**/project-overview.md` or `**/architecture-map.md`
   - Fallback to the current working directory

2. **Identify report files to scan:**
   - If `report-path` was provided, use only that file
   - Otherwise, scan all `.md` files in the output directory for lines starting with `-- ` (two dashes + space)
   - If no annotations are found anywhere, tell the user and show the annotation syntax

3. **Launch the `feedback-reviewer` agent** with the identified report file(s) and mode:
   - Pass `--interactive` through if the user requested it
   - Pass the resolved output directory path
   - Pass the list of files containing annotations

4. **After the agent completes**, display the summary from `feedback-review.md`:
   - How many annotations were processed
   - How many the agent agreed with vs pushed back on
   - Any severity adjustments made
   - Remind the user to check `feedback-patterns.md` for calibration notes

## Notes

- You can annotate any report file: `deep-review.md`, `slither-report.md`, `aztec-deep-review.md`, etc.
- Annotations are non-destructive — the `-- ` lines can stay in the report or be removed after review.
- Run `/feedback` multiple times as you refine your annotations. Each run appends to `feedback-patterns.md`.
- In interactive mode, you can debate findings in real time. Use this when you want to dig deep on a specific disagreement.
