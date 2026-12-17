#!/usr/bin/env node
// Wraps the generated app so a JS-runner overlay is rendered on top of it.
// App.<ext> -> AppOriginal.<ext>; new App.js renders <AppOriginal /> + <JsRunner />.
// Also writes jsRunnerModules.js: lazy requires of the app's dependencies, so code typed
// into the runner can reach them (Metro only bundles statically written require calls).
// Needs `sucrase` installed in the app (build-app.sh does that).
// Usage: node inject-js-runner.js <appDir>
const fs = require('fs');
const path = require('path');

const appDir = process.argv[2];
const ext = ['tsx', 'ts', 'jsx', 'js'].find(e => fs.existsSync(path.join(appDir, `App.${e}`)));
if (!ext) {
  console.error('::error::inject-js-runner: no App.(tsx|ts|jsx|js) found in ' + appDir);
  process.exit(1);
}
fs.renameSync(path.join(appDir, `App.${ext}`), path.join(appDir, `AppOriginal.${ext}`));
for (const file of ['JsRunner.js', 'evalCode.js']) {
  fs.copyFileSync(path.join(__dirname, 'js-runner', file), path.join(appDir, file));
}

const deps = Object.keys(JSON.parse(fs.readFileSync(path.join(appDir, 'package.json'), 'utf8')).dependencies || {});
const names = [...new Set(['react', 'react-native', ...deps])].sort();
fs.writeFileSync(
  path.join(appDir, 'jsRunnerModules.js'),
  'module.exports = {\n' +
    names.map(n => `  ${JSON.stringify(n)}: () => require(${JSON.stringify(n)}),`).join('\n') +
    '\n};\n',
);

fs.writeFileSync(
  path.join(appDir, 'App.js'),
  `import React from 'react';
import {View} from 'react-native';
import AppOriginal from './AppOriginal';
import JsRunner from './JsRunner';

export default function App() {
  return (
    <View style={{flex: 1}}>
      <AppOriginal />
      <JsRunner />
    </View>
  );
}
`,
);
console.log(`JS runner injected (App.${ext} -> AppOriginal.${ext}, ${names.length} modules)`);
