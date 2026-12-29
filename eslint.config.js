import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Impide que una capa importe otra que no le corresponde. */
const forbidLayers = (layer, forbidden) => ({
  files: [`src/${layer}/**/*.{ts,tsx}`],
  rules: {
    'no-restricted-imports': [
      'error',
      { patterns: forbidden.map((name) => ({ group: [`**/${name}/**`], message: `${layer} no puede depender de ${name}.` })) },
    ],
  },
});

export default tseslint.config(
  { ignores: ['dist', 'prototype', 'node_modules'] },
  ...tseslint.configs.recommended,
  {
    files: ['src/ui/**/*.{ts,tsx}'],
    plugins: { 'react-hooks': reactHooks },
    rules: { 'react-hooks/rules-of-hooks': 'error', 'react-hooks/exhaustive-deps': 'error' },
  },
  forbidLayers('domain', ['application', 'infrastructure', 'ui']),
  forbidLayers('application', ['infrastructure', 'ui']),
  forbidLayers('infrastructure', ['ui']),
  forbidLayers('ui', ['infrastructure']),
);
