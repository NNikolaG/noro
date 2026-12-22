// @ts-check
const { defineConfig } = require('eslint/config');
const angular = require('angular-eslint');
const tseslint = require('typescript-eslint');

/** Granice slojeva iz CLAUDE.md: feature vidi `core/` i `ui/`, `core/` ne vidi feature, a `ui/` ne vidi nijedan od njih. */
const forbid = (group, message) => ({
  '@typescript-eslint/no-restricted-imports': ['error', { patterns: [{ group, message }] }],
});

module.exports = defineConfig([
  { ignores: ['dist/', '.angular/', 'public/', 'src/app/core/api/schema.ts'] },
  {
    files: ['src/**/*.ts'],
    extends: [tseslint.configs.recommended, tseslint.configs.stylistic, angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/component-selector': ['error', [
        { type: 'element', prefix: 'noro', style: 'kebab-case' },
        { type: 'attribute', prefix: 'noro', style: 'camelCase' },
      ]],
      '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'noro', style: 'camelCase' }],
      '@angular-eslint/prefer-signals': 'error',
      '@typescript-eslint/no-empty-function': ['error', { allow: ['arrowFunctions'] }],
    },
  },
  {
    files: ['src/**/*.html'],
    extends: [angular.configs.templateRecommended, angular.configs.templateAccessibility],
    rules: {
      // Dugme je polje koje `label` sme da imenuje.
      '@angular-eslint/template/label-has-associated-control': ['error', { controlComponents: ['button'] }],
    },
  },
  { files: ['src/app/ui/**/*.ts'], rules: forbid(['../**/core/**', '../**/features/**'], 'ui/ ne uvozi iz core/ ni features/.') },
  { files: ['src/app/core/**/*.ts'], rules: forbid(['../**/features/**'], 'core/ ne uvozi iz features/.') },
  {
    files: ['src/app/features/**/*.ts'],
    rules: forbid(
      ['account', 'admin', 'alerts', 'legal', 'parcels'].flatMap(name => [`../${name}/**`, `../../${name}/**`, `**/features/${name}/**`]),
      'Feature ne uvozi drugi feature; zajedničko ide u core/ ili ui/.',
    ),
  },
]);
