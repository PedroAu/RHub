# Testing Guide

## Setup

Tests are configured with Jest and React Testing Library. All necessary dependencies are included in `package.json`.

## Running Tests

### Unit & Integration Tests
```bash
# Run all tests once
npm test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage report
npm run test:coverage
```

## Test Structure

### Unit Tests
- **API Client** (`app/utils/__tests__/api.test.ts`) — Tests for fetch wrapper, error handling, and API endpoints
- **Auth Utils** (`app/utils/__tests__/auth.test.ts`) — Tests for token/user management and auth flows
- **Hooks** (`app/hooks/__tests__/`) — Tests for useApi, useMutation, useDashboard

### Component Tests
- **Button** (`app/components/__tests__/Button.test.tsx`) — Button variants, disabled state, click handlers
- **ProtectedRoute** (`app/components/__tests__/ProtectedRoute.test.tsx`) — Auth checks, RBAC, loading states
- **AuthContext** (`app/contexts/__tests__/AuthContext.test.tsx`) — Login/logout flows, context usage

### Integration Tests
- **Home Page** (`app/__tests__/page.test.tsx`) — Full page flows with auth

## E2E Tests

E2E tests are in `/e2e` directory (requires Playwright setup):

```bash
# Install Playwright
npm install -D @playwright/test

# Run E2E tests
npx playwright test

# Run E2E tests in UI mode
npx playwright test --ui
```

### E2E Test Scenarios
- Login with demo credentials
- Invalid login error handling
- Logout flow
- Protected route access
- Unauthenticated access prevention

## Coverage Report

```bash
npm run test:coverage
```

This generates a coverage report in `coverage/` directory showing:
- Line coverage
- Branch coverage
- Function coverage
- Statement coverage

Target: **80%+ coverage** for all features

## CI/CD Integration

Add to your CI/CD pipeline:

```yaml
# Example GitHub Actions
- name: Run tests
  run: npm test -- --coverage

- name: Upload coverage
  uses: codecov/codecov-action@v3
```

## Writing Tests

### Unit Test Template
```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

describe('MyComponent', () => {
  it('should render correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('text')).toBeInTheDocument();
  });

  it('should handle events', () => {
    const handleClick = jest.fn();
    render(<MyComponent onClick={handleClick} />);
    fireEvent.click(screen.getByRole('button'));
    expect(handleClick).toHaveBeenCalled();
  });

  it('should load async data', async () => {
    render(<MyComponent />);
    await waitFor(() => {
      expect(screen.getByText('loaded')).toBeInTheDocument();
    });
  });
});
```

### Mocking

#### Mock Fetch
```typescript
global.fetch = jest.fn();
(global.fetch as jest.Mock).mockResolvedValueOnce({
  ok: true,
  json: async () => ({ data: 'test' }),
});
```

#### Mock Next Router
```typescript
jest.mock('next/navigation', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));
```

#### Mock Context
```typescript
jest.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: '1', name: 'Test' },
    isAuthenticated: true,
  }),
}));
```

## Common Issues

### Tests fail with "window is not defined"
- Use `jest-environment-jsdom` in `jest.config.js` (already configured)

### localStorage errors
- localStorage is mocked in `jest.setup.js`

### React hook errors
- Always wrap test components in providers if needed
- Example: AuthProvider, ContextProvider, etc.

## Best Practices

1. **Test behavior, not implementation**
   - Good: "Button should be disabled when loading"
   - Bad: "Button should have class 'disabled'"

2. **Use semantic queries**
   - `getByRole('button')` → Best
   - `getByTestId()` → Acceptable
   - `getByClassName()` → Avoid

3. **Test user workflows**
   - Login → Dashboard → Logout
   - Create form → Submit → Success message

4. **Mock external dependencies**
   - API calls
   - Router navigation
   - LocalStorage/SessionStorage

5. **Keep tests focused**
   - One concept per test
   - Clear test names
   - Arrange-Act-Assert pattern
