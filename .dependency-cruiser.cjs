// Layer rules of the repository (project-base/TD-01, TD-05; proposal item 1).
// Test files are exempt from the "npm package" restrictions (they import vitest)
// and may reach tests/support/; production code never imports api/ from src/ nor tests/.
const TEST = '\\.test\\.tsx?$';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: 'No import cycles.',
      from: {},
      to: { circular: true },
    },
    {
      name: 'domain-is-pure',
      severity: 'error',
      comment:
        'src/domain imports only src/domain: no React, Supabase, fetch wrappers or other layers (G1).',
      from: { path: '^src/domain/', pathNot: TEST },
      to: { pathNot: '^src/domain/' },
    },
    {
      name: 'lib-is-generic',
      severity: 'error',
      comment: 'src/lib imports only src/lib.',
      from: { path: '^src/lib/', pathNot: TEST },
      to: { path: '^(src/(?!lib/)|api/|shared/|tests/)' },
    },
    {
      name: 'ui-imports-ui-and-lib',
      severity: 'error',
      comment: 'src/ui imports only src/ui and src/lib (plus npm packages).',
      from: { path: '^src/ui/', pathNot: TEST },
      to: { path: '^(src/(?!ui/|lib/)|api/|shared/|tests/)' },
    },
    {
      name: 'data-layer-imports',
      severity: 'error',
      comment: 'src/data imports src/data, src/domain, src/lib and shared.',
      from: { path: '^src/data/', pathNot: TEST },
      to: { path: '^(src/(app|pages|ui)/|api/|tests/)' },
    },
    {
      name: 'pages-layer-imports',
      severity: 'error',
      comment:
        'src/pages imports ui, data, domain, lib and shared; never src/app.',
      from: { path: '^src/pages/', pathNot: TEST },
      to: { path: '^(src/app/|api/|tests/)' },
    },
    {
      name: 'page-not-to-other-page',
      severity: 'error',
      comment: 'A page never imports another page.',
      from: { path: '^src/pages/([^/]+)/' },
      to: { path: '^src/pages/', pathNot: '^src/pages/$1/' },
    },
    {
      name: 'src-not-to-api-or-tests',
      severity: 'error',
      comment:
        'src/ never imports api/ nor tests/ (tests next to the code may use tests/support/).',
      from: { path: '^src/', pathNot: TEST },
      to: { path: '^(api|tests)/' },
    },
    {
      name: 'api-layer-imports',
      severity: 'error',
      comment:
        'api/ imports api/, shared/ and src/domain only (architecture/TD-02).',
      from: { path: '^api/', pathNot: TEST },
      to: { path: '^(src/(?!domain/)|tests/)' },
    },
    {
      name: 'api-supabase-only-health',
      severity: 'error',
      comment:
        '@supabase/supabase-js in api/ only in api/health.ts and api/keepalive.ts (architecture/TD-02, TD-17).',
      from: { path: '^api/', pathNot: '^api/(health|keepalive)\\.ts$' },
      to: { path: '(^|/)node_modules/@supabase/supabase-js/' },
    },
    {
      name: 'shared-is-standalone',
      severity: 'error',
      comment:
        'shared/ (app <-> api contracts) imports nothing from the project.',
      from: { path: '^shared/' },
      to: { path: '^(src|api|tests|tools)/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    exclude: { path: '^(dist|\\.local)/' },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: 'tsconfig.base.json' },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'],
    },
  },
};
