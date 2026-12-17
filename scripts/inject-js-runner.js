#!/usr/bin/env node
// Wraps the generated app so a JS-runner overlay is rendered on top of it.
// App.<ext> -> AppOriginal.<ext>; new App.js renders <AppOriginal /> + <JsRunner />.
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
fs.copyFileSync(path.join(__dirname, 'js-runner', 'JsRunner.js'), path.join(appDir, 'JsRunner.js'));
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
console.log(`JS runner injected (App.${ext} -> AppOriginal.${ext})`);
