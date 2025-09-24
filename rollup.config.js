import typescript from '@rollup/plugin-typescript';
import resolve from '@rollup/plugin-node-resolve';
import commonjs from '@rollup/plugin-commonjs';
import json from '@rollup/plugin-json';
import terser from '@rollup/plugin-terser';
import dts from 'rollup-plugin-dts';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const external = [
  '@notionhq/client',
  'dotenv',
  'js-yaml',
  'marked',
  'fs',
  'path',
  'url',
  'crypto',
  'util',
  'stream',
  'buffer',
  'os',
  'events'
];

const commonPlugins = [
  resolve({
    preferBuiltins: true,
    exportConditions: ['node'],
    extensions: ['.ts', '.js', '.json']
  }),
  commonjs({
    include: ['node_modules/**']
  }),
  json(),
  typescript({
    tsconfig: './tsconfig.build.json',
    declaration: false,
    sourceMap: true,
    moduleResolution: 'bundler'
  })
];

export default [
  // ESM build
  {
    input: 'build/index.ts',
    output: {
      file: 'dist/index.esm.mjs',
      format: 'esm',
      sourcemap: true
    },
    external,
    plugins: commonPlugins
  },

  // CommonJS build
  {
    input: 'build/index.ts',
    output: {
      file: 'dist/index.cjs',
      format: 'cjs',
      sourcemap: true,
      exports: 'named',
      interop: 'compat'
    },
    external,
    plugins: commonPlugins
  },

  // Minified ESM build
  {
    input: 'build/index.ts',
    output: {
      file: 'dist/index.esm.min.mjs',
      format: 'esm',
      sourcemap: true
    },
    external,
    plugins: [
      ...commonPlugins,
      terser({
        compress: {
          drop_console: true,
          drop_debugger: true
        }
      })
    ]
  },

  // CLI build
  {
    input: 'lib/notion-markdown/cli/index.ts',
    output: {
      file: 'dist/cli.js',
      format: 'esm',
      sourcemap: true,
      banner: '#!/usr/bin/env node'
    },
    external,
    plugins: commonPlugins
  },

  // Type definitions
  {
    input: 'build/index.ts',
    output: {
      file: 'dist/index.d.ts',
      format: 'esm'
    },
    external,
    plugins: [
      dts({
        tsconfig: './tsconfig.build.json'
      })
    ]
  }
];