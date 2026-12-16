/** @type {import('jest').Config} */
export default {
  // Test environment
  testEnvironment: 'node',

  // Transform ESM modules
  transform: {
    '^.+\\.(js|mjs|cjs)$': ['babel-jest', { configFile: './babel.config.json' }],
  },

  // Module resolution for ESM
  moduleFileExtensions: ['js', 'mjs', 'cjs', 'json'],

  // Test file patterns
  testMatch: [
    '**/tests/**/*.test.(js|mjs)',
    '**/__tests__/**/*.test.(js|mjs)',
    '**/*.test.(js|mjs)',
  ],

  // Files to collect coverage from
  collectCoverageFrom: [
    'src/**/*.js',
    '!src/**/*.test.js',
    '!src/**/*.spec.js',
    '!src/index.js', // entry point, no logic to test
    '!src/load-env.js', // env loader, no logic to test
  ],

  // Coverage thresholds
  coverageThreshold: {
    global: {
      lines: 85,
      branches: 85,
      functions: 85,
      statements: 85,
    },
  },

  // Coverage reporters
  coverageReporters: ['text', 'lcov', 'html', 'json-summary'],

  // Setup files that run before each test suite
  setupFilesAfterEnv: [
    '<rootDir>/jest.setup.js',
  ],

  // Test timeout (ms)
  testTimeout: 10000,

  // Ignore patterns (regex, not glob)
  testPathIgnorePatterns: [
    '/node_modules/',
    '/dist/',
    '/build/',
    '/coverage/',
    '/src/services/.*\\.test\\.js$',
    '/src/routes/.*\\.test\\.js$',
    '/src/index\\.test\\.js$',
  ],

  // Module name mapper for path aliases if needed
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },

  // Global setup/teardown (optional)
  // globalSetup: '<rootDir>/jest.global-setup.js',
  // globalTeardown: '<rootDir>/jest.global-teardown.js',

  // Verbose output
  verbose: true,

  // Force exit after tests complete
  forceExit: true,

  // Detect open handles
  detectOpenHandles: true,
};