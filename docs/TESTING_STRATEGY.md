# 7. Testing Strategy

## 7.1 Testing Pyramid

The testing strategy follows a testing pyramid: strong unit coverage, focused integration coverage, and critical-path E2E coverage.

| Level             | Coverage Target | Tools                          | Focus                              |
| ----------------- | --------------- | ------------------------------ | ---------------------------------- |
| Unit Tests        | 70% of total    | Vitest + React Testing Library | Functions, hooks, stores, UI logic |
| Integration Tests | 20% of total    | Vitest + Firestore Emulator    | Repositories, sync engine          |
| E2E Tests         | 10% of total    | Playwright                     | Critical user journeys             |

## 7.2 Unit Testing

### Test Organization

Unit tests are co-located with implementation files where practical:

```text
components/
  widgets/
    QuestBoard.tsx
    QuestBoard.unit.test.tsx
    hooks/
      useQuestSections.ts
      useQuestSections.unit.test.ts
```

Naming pattern:

```ts
describe('QuestBoard', () => {
  describe('rendering', () => {
    it('should render empty state when no quests', () => {});
    it('should render quest list', () => {});
  });

  describe('interactions', () => {
    it('should call onComplete when quest checked', () => {});
  });
});
```

### Testing Utilities

Shared test setup and helpers:

- `apps/web/src/test/setup.ts`
- `apps/web/src/test/renderWithProviders.tsx`
- `apps/web/src/test/test-helpers.ts`

`test-helpers.ts` includes emulator cleanup via Firestore emulator admin endpoint to keep tests deterministic.

## 7.3 Integration Testing

Integration tests are split into:

- fast integration (`*.integration.test.ts`) for sync/store interaction boundaries
- emulator integration (`*.emulator.integration.test.ts`) for Firestore-backed repositories

Example implemented:

- `apps/web/src/lib/repositories/taskRepository.emulator.integration.test.ts`
- `apps/web/src/lib/sync/syncEngine.integration.test.ts`

Run emulator-backed integration tests:

```bash
pnpm test:integration:emulator
```

## 7.4 E2E Testing

Playwright is configured in `playwright.config.ts` with:

- desktop Chromium
- desktop Firefox
- mobile Chrome (Pixel 5)

Critical-path smoke tests live in:

- `apps/web/e2e/auth-smoke.spec.ts`

Commands:

```bash
pnpm test:e2e        # chromium critical path
pnpm test:e2e:full   # all configured browsers/devices
```

## 7.5 Test Coverage

Global coverage gate in `vitest.config.ts`:

- lines >= 80
- functions >= 80
- branches >= 80
- statements >= 80

Target component priorities:

| Component     | Target Coverage | Priority |
| ------------- | --------------- | -------- |
| Auth system   | 95%             | Critical |
| Repositories  | 90%             | Critical |
| XP Engine     | 90%             | High     |
| AI Validators | 95%             | Critical |
| UI Components | 70%             | Medium   |
| Hooks         | 80%             | High     |
| Stores        | 85%             | High     |
