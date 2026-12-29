import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

/**
 * Code that runs on the phone's UI thread (worklets) may only call other worklets. React Compiler
 * moves a function written inside a component worklet out into a plain function, which iOS then
 * refuses to call: Expo Go closed a few seconds after the globe drew its first dots. Helpers belong
 * in their own 'worklet' function in a utils file instead.
 */
const ROOT = new URL('../src/', import.meta.url);
const WORKLET_HOOKS = new Set(['useAnimatedProps', 'useAnimatedStyle', 'useDerivedValue', 'useFrameCallback', 'useAnimatedReaction', 'useAnimatedScrollHandler']);

async function sourceFiles(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = await Promise.all(entries.map((entry) => {
    const url = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir);
    if (entry.isDirectory()) return sourceFiles(url);
    return /\.tsx?$/.test(entry.name) ? [url] : [];
  }));
  return files.flat();
}

const isFunction = (node) => ts.isArrowFunction(node) || ts.isFunctionExpression(node) || ts.isFunctionDeclaration(node);

function isWorklet(node) {
  if (!isFunction(node)) return false;
  const first = node.body && ts.isBlock(node.body) ? node.body.statements[0] : undefined;
  if (first && ts.isExpressionStatement(first) && ts.isStringLiteral(first.expression) && first.expression.text === 'worklet') return true;
  const call = node.parent;
  return ts.isCallExpression(call) && call.arguments[0] === node && ts.isIdentifier(call.expression) && WORKLET_HOOKS.has(call.expression.text);
}

test('worklets in components define no functions inside them', async () => {
  const problems = [];
  for (const url of await sourceFiles(ROOT)) {
    // Utils files are not compiled by React Compiler, so their worklets may keep inner helpers.
    if (!url.pathname.endsWith('.tsx')) continue;
    const file = ts.createSourceFile(url.pathname, await readFile(url, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const visit = (node) => {
      if (isWorklet(node)) {
        const inner = (child) => {
          if (isFunction(child)) {
            const { line } = file.getLineAndCharacterOfPosition(child.getStart());
            problems.push(`${url.pathname.split('/src/')[1]}:${line + 1}`);
          }
          ts.forEachChild(child, inner);
        };
        ts.forEachChild(node.body, inner);
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  assert.deepEqual(problems, [], `Functions written inside a worklet: ${problems.join(', ')}`);
});
