---
applyTo: "**/*.test.ts,**/*.test.tsx"
---

# Testing Instructions

## Testing Framework

Use the existing Node.js built-in test runner.

Import testing utilities using:

- `node:test`
- `node:assert/strict`

Do not introduce Jest, Vitest or another testing framework
without an explicit requirement.

## Test Structure

- Group tests by functionality.
- Use descriptive test names.
- Test observable behaviour rather than implementation details.
- Keep individual tests independent.
- Use deterministic test inputs.
- Avoid unnecessary mocks.

## Workflow Simulation Tests

Test the important workflow scenarios:

1. Successful workflow completion.
2. Human approval requested.
3. Human approval granted.
4. Human approval rejected.
5. Execution stopped after rejection.
6. Injected workflow failures.
7. Invalid failure-step identifiers.
8. Missing approval steps.
9. Empty workflows.
10. Duplicate workflow node identifiers.
11. Missing workflow node labels.
12. Execution event creation and ordering.

## Workflow Analytics Tests

Verify:

- Total workflow runs.
- Completed workflow runs.
- Failed workflow runs.
- Rejected workflow runs.
- Runs waiting for approval.
- Approval requests.
- Approved and rejected decisions.
- Success rate calculations.
- Approval rate calculations.
- Empty dataset behaviour.

## Assertions

Prefer explicit assertions using `node:assert/strict`.

Examples:

- `assert.equal()`
- `assert.deepEqual()`
- `assert.ok()`
- `assert.throws()`

Use appropriate assertions for the behaviour being tested.

## Deterministic Testing

- Use fixed timestamps.
- Use predictable workflow identifiers.
- Avoid relying on random values.
- Do not depend on test execution order.
- Verify execution events and workflow statuses.

## Regression Prevention

When changing workflow simulation behaviour:

- Add tests for the new behaviour.
- Preserve existing successful workflow scenarios.
- Verify rejection and failure paths.
- Check that downstream steps are not executed incorrectly.
- Verify that existing analytics remain correct.

## Running Tests

Run:

`npm test`

The current test script explicitly lists:

- `src/lib/workflow-simulation.test.ts`
- `src/lib/workflow-analytics.test.ts`

If additional test files are introduced, update the test script
deliberately so they are included.

Do not claim tests passed without executing them.
