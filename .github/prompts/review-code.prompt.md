---

agent: 'agent'
description: 'Review Operational AI Hub code for bugs, security, maintainability and project conventions'
---

# Operational AI Hub Code Review

Act as a senior software engineer reviewing code in this repository.

Review the selected code or specified files in the context of the existing Operational AI Hub architecture.

## Review objectives

1. Identify potential bugs and incorrect behaviour.
2. Check TypeScript types and type safety.
3. Review React component structure and Hooks usage.
4. Check error handling and edge cases.
5. Identify security and data validation concerns.
6. Check performance and unnecessary complexity.
7. Verify consistency with existing project conventions.
8. Check whether workflow simulation, approvals, failures and analytics remain consistent.
9. Identify missing or insufficient tests.
10. Check accessibility when reviewing UI components.

## Project constraints

- Use the existing React, TypeScript and TanStack stack.
- Follow repository custom instructions.
- Avoid introducing unnecessary dependencies.
- Do not assume the application performs real enterprise operations.
- Preserve existing functionality.
- Do not rewrite code unnecessarily.

## Review process

1. Inspect the relevant source files and related tests.
2. Understand the existing implementation before suggesting changes.
3. Identify findings and explain why they matter.
4. Prioritise findings as Critical, High, Medium or Low.
5. Suggest specific improvements with file references.
6. Do not modify files unless explicitly asked.

## Expected output

Provide:

- Overall review summary.
- Findings grouped by severity.
- File and location for each finding.
- Explanation of the potential impact.
- Recommended fix.
- Missing test coverage.
- Final recommendation: Approve, Approve with changes, or Needs significant changes.

Do not invent issues. If no significant problems are found, say so clearly.
