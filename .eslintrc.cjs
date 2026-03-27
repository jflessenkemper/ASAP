module.exports = {
  root: true,
  extends: ['expo', 'prettier'],
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint', 'react', 'react-hooks', 'react-native', 'security', 'import'],
  env: {
    es2022: true,
    node: true,
  },
  ignorePatterns: ['node_modules/', 'dist/', '.expo/', 'server/', 'web-build/'],
  rules: {
    'react/react-in-jsx-scope': 'off',
    '@typescript-eslint/no-explicit-any': 'off',
    'react-native/no-inline-styles': 'off',
    'import/order': ['warn', { 'newlines-between': 'always', alphabetize: { order: 'asc', caseInsensitive: true } }],
    'security/detect-object-injection': 'off',
    'security/detect-non-literal-fs-filename': 'warn',
  },
};
