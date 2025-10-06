# Playwright Test Suite

End-to-end tests for the Data Operations Tooling frontend.

## Setup

```bash
# Seed the database with default data (includes default users)
./ailab python -m cli.seeders default

# Install Playwright dependencies
cd tests/playwright
npm install
npx playwright install
```

## Running Tests

```bash
# Run all tests
npm test

# Run tests in headed mode
npm run test:headed

# Run specific test suite
npm run test:auth
npm run test:dataset

# Debug tests
npm run test:debug

# Open Playwright UI
npm run test:ui
```

## Test Structure

```
tests/
├── auth/              # Authentication tests
│   └── login.spec.ts
├── dataset/           # Dataset management tests
│   └── training-dataset.spec.ts
├── helpers/           # Test utilities
│   ├── auth.helper.ts
│   └── dataset.helper.ts
└── fixtures/          # Test data
    └── test-data.ts
```

## Writing Tests

1. Use descriptive test names
2. Follow AAA pattern (Arrange, Act, Assert)
3. Use page object pattern for complex interactions
4. Store test data in fixtures
5. Use helpers for common operations
