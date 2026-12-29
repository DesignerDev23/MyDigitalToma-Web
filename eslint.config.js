import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

const literalColour = '/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\\b|\\b(?:rgba?|hsla?|oklch)\\(/';
const arbitraryValue = '/\\b[a-z-]+-\\[(?!var\\()[^\\]]*\\d(?:px|rem|em|ms)\\]/';

export default tseslint.config(
  { ignores: ['**/dist/**', '**/.next/**', '**/out/**', '**/node_modules/**', '**/*.d.ts', '.cache/**', '.vercel/**'] },
  { files: ['scripts/**/*.mjs'], languageOptions: { globals: globals.node } },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]',
          message: 'Do not render raw HTML.',
        },
      ],
    },
  },
  {
    files: ['packages/ui/src/components/**/*.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        { selector: 'JSXAttribute[name.name="dangerouslySetInnerHTML"]', message: 'Do not render raw HTML.' },
        { selector: `Literal[value=${literalColour}]`, message: 'Use a semantic colour token.' },
        { selector: `TemplateElement[value.raw=${literalColour}]`, message: 'Use a semantic colour token.' },
        { selector: `Literal[value=${arbitraryValue}]`, message: 'Use a design token instead of an arbitrary value.' },
      ],
    },
  },
);
