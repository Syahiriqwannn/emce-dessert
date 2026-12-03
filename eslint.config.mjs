import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

/** Next.js recommended rules (React, hooks, accessibility basics, TypeScript). Run: npm run lint */
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // React Compiler checks: this project doesn't use the compiler, and these flag patterns
    // that are fine here (reading localStorage after mount, Date.now() in server pages).
    // Kept as warnings so they're visible without blocking.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'node_modules/**', 'next-env.d.ts']),
]);
