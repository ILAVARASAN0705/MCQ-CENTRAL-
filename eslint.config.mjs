import { flatRecommended } from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'server.ts', '*.ts', '*.tsx', '*.js', '*.mjs'],
  },
  {
    ...flatRecommended,
    files: ['**/*.rules'],
  },
];
