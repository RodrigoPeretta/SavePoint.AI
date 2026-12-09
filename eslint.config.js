import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import prettier from 'eslint-config-prettier';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const ROOT = import.meta.dirname;

// check:commit lints test files without type-aware rules: a red test may import a
// module that does not exist yet (S10). check:fast and check lint everything.
const commitGate = process.env.npm_lifecycle_event === 'check:commit';

const TS = ['**/*.{ts,tsx,mts,cts}'];
const TESTS = ['**/*.test.{ts,tsx}', 'tests/**/*.ts'];
const CODE = ['src/**/*.{ts,tsx}', 'api/**/*.ts', 'shared/**/*.ts'];
const CONFIG_FILES = [
  '*.config.{js,mjs,cjs,ts,mts}',
  '.dependency-cruiser.cjs',
];

// S12 / G6: raw colors only in src/ui/theme.css (CSS is not linted).
const RAW_COLOR =
  '/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![0-9a-zA-Z_-])|\\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb)\\(/';
const RAW_COLOR_MESSAGE = 'Raw color: use a token from src/ui/theme.css (G6).';
const rawColor = [
  { selector: `Literal[value=${RAW_COLOR}]`, message: RAW_COLOR_MESSAGE },
  {
    selector: `TemplateElement[value.raw=${RAW_COLOR}]`,
    message: RAW_COLOR_MESSAGE,
  },
  { selector: `JSXText[value=${RAW_COLOR}]`, message: RAW_COLOR_MESSAGE },
];

// S12 / G5: no service_role key in src/ or api/.
const SERVICE_ROLE_MESSAGE =
  'service_role is forbidden in src/ and api/ (architecture/TD-13, G5).';
const serviceRole = [
  { selector: 'Literal[value=/service_role/i]', message: SERVICE_ROLE_MESSAGE },
  {
    selector: 'TemplateElement[value.raw=/service_role/i]',
    message: SERVICE_ROLE_MESSAGE,
  },
  {
    selector: 'Identifier[name=/service_role/i]',
    message: SERVICE_ROLE_MESSAGE,
  },
];

// Guideline: named exports only (Vercel accepts `export function GET`).
const DEFAULT_EXPORT_MESSAGE =
  'Use a named export; export default only in tool configuration files.';
const exportDefault = [
  { selector: 'ExportDefaultDeclaration', message: DEFAULT_EXPORT_MESSAGE },
  {
    selector: 'ExportSpecifier[exported.name="default"]',
    message: DEFAULT_EXPORT_MESSAGE,
  },
];

// E4 / R8: never mutate a received array.
const mutatingSort = [
  {
    selector:
      'CallExpression[arguments.length<=1] > MemberExpression.callee[property.name=/^(sort|reverse)$/]',
    message:
      'Use toSorted()/toReversed(): sort()/reverse() mutate the array (R8).',
  },
];

// Guideline: import.meta.env only in src/data/env.ts.
const importMetaEnv = [
  {
    selector:
      'MemberExpression[object.type="MetaProperty"][property.name="env"]',
    message: 'import.meta.env is read only in src/data/env.ts.',
  },
];

const processEnv = [
  'error',
  {
    object: 'process',
    property: 'env',
    message: 'process.env is read only in api/_lib/env.ts (N5).',
  },
];

const restricted = (...groups) => ['error', ...groups.flat()];

export default defineConfig(
  {
    ignores: [
      'dist/',
      'node_modules/',
      '.local/',
      'test-results/',
      'playwright-report/',
      'supabase/',
      'src/data/database.types.ts',
      '.claude/',
      'stack/',
      'docs/',
    ],
  },
  js.configs.recommended,
  {
    files: TS,
    extends: [
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: ROOT },
    },
    rules: {
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': [
        'error',
        { allowNumber: true },
      ],
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
    },
  },
  // N9: production code returns promises only from async functions.
  {
    files: CODE,
    ignores: TESTS,
    rules: { '@typescript-eslint/promise-function-async': 'error' },
  },
  // Tests read untyped driver results (pg rows, untyped Supabase clients) and assert
  // them with expect(): the unsafe-any family is relaxed there, never in production code.
  {
    files: TESTS,
    rules: {
      '@typescript-eslint/no-unsafe-assignment': 'off',
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-unsafe-member-access': 'off',
      '@typescript-eslint/no-unsafe-argument': 'off',
      '@typescript-eslint/no-unsafe-call': 'off',
      '@typescript-eslint/require-await': 'off',
      '@typescript-eslint/no-unnecessary-type-parameters': 'off',
    },
  },
  {
    files: ['src/**/*.tsx'],
    extends: [
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
    ],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },
  {
    files: ['tools/**', 'tests/**', ...CONFIG_FILES],
    languageOptions: { globals: globals.node },
  },
  // Project rules per folder (S12). A later block replaces no-restricted-syntax, so
  // each block lists every group that applies to its files.
  {
    files: ['**/*.{ts,tsx,js,mjs,cjs}'],
    rules: { 'no-restricted-syntax': restricted(exportDefault) },
  },
  {
    files: CODE,
    rules: {
      'no-restricted-syntax': restricted(
        rawColor,
        serviceRole,
        exportDefault,
        mutatingSort,
        importMetaEnv,
      ),
      'no-restricted-properties': processEnv,
    },
  },
  {
    files: ['src/data/env.ts'],
    rules: {
      'no-restricted-syntax': restricted(
        rawColor,
        serviceRole,
        exportDefault,
        mutatingSort,
      ),
    },
  },
  { files: ['api/_lib/env.ts'], rules: { 'no-restricted-properties': 'off' } },
  { files: ['src/**/*.{ts,tsx}'], rules: { 'no-console': 'error' } },
  {
    files: ['api/**/*.ts'],
    rules: { 'no-console': ['error', { allow: ['warn', 'error'] }] },
  },
  { files: CONFIG_FILES, rules: { 'no-restricted-syntax': 'off' } },
  ...(commitGate
    ? [{ files: TESTS, extends: [tseslint.configs.disableTypeChecked] }]
    : []),
  prettier,
);
