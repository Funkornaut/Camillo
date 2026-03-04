---
name: code-review
description: Systematic code review for quality and correctness
user-invocable: true
allowed-tools: Read, Grep, Glob, Bash
argument-hint: "[file or folder]"
---

# Code Review

When invoked, perform a systematic code review of the specified file or folder.

## Review Checklist

### 1. Code Quality
- [ ] Is the code readable and well-organized?
- [ ] Are variable and function names descriptive?
- [ ] Is there unnecessary complexity?

### 2. Logic & Correctness
- [ ] Are edge cases handled?
- [ ] Are there potential off-by-one errors?
- [ ] Is error handling appropriate?

### 3. Best Practices
- [ ] Does it follow project conventions?
- [ ] Are there any code smells?
- [ ] Is there code duplication?

### 4. Testing
- [ ] Are there tests for this code?
- [ ] Are edge cases tested?
- [ ] Could test coverage be improved?

### 5. Documentation
- [ ] Is the code self-documenting?
- [ ] Are complex parts commented?
- [ ] Are public APIs documented?

## Output Format

For each issue found:
- **Severity**: High/Medium/Low/Info
- **Location**: File:Line
- **Issue**: Description
- **Recommendation**: How to fix
