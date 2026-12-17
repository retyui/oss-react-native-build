// Compiles (JSX + import/export) and runs user code. Plain CommonJS and free of
// react-native imports, so it can be tested in Node.
const {transform} = require('sucrase');

const compile = src =>
  transform(src, {
    transforms: ['jsx', 'imports'],
    jsxRuntime: 'classic', // React.createElement / React.Fragment
    production: true, // no __source / __self debug props on elements
    disableESTransforms: true, // keep modern syntax, the JS engine handles it
  }).code;

// `scope` entries (e.g. View, Text) become variables of the code. The compiled code runs in
// an inner function, so the code can still declare its own `const View = ...`.
const instantiate = (out, names) =>
  new Function(
    'require',
    'React',
    'console',
    'exports',
    ...names,
    '"use strict";\nreturn (function () {\n' + out + '\nreturn __r;\n}).call(this);',
  );

// Returns the value of the code:
//   - module code (has import/export): `export default` (a function is returned as an element)
//   - an expression: its value, e.g. `<View />`, `require('react-native').View`
//   - statements: whatever they `return`
function runCode(code, {require, React, console, scope = {}}) {
  const exports = {};
  const names = Object.keys(scope);
  const args = [require, React, console, exports, ...names.map(n => scope[n])];
  if (/^\s*(import|export)\s/m.test(code)) {
    instantiate('var __r;\n' + compile(code), names)(...args);
    const def = exports.default;
    return typeof def === 'function' ? React.createElement(def) : def;
  }
  const wrappers = [
    c => 'var __r = (' + c + '\n);',
    c => 'var __r = (function () {\n' + c + '\n})();',
  ];
  let run;
  let error;
  for (const wrap of wrappers) {
    try {
      run = instantiate(compile(wrap(code)), names);
      break;
    } catch (e) {
      error = e;
    }
  }
  if (!run) {
    throw error;
  }
  return run(...args);
}

module.exports = {runCode};
