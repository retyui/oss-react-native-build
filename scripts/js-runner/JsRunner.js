// Floating "JS" button + modal to run JavaScript / JSX inside the built app.
// Injected by scripts/inject-js-runner.js. Uses only react-native core + React.
import React, {useEffect, useRef, useState} from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {runCode} from './evalCode';
import modules from './jsRunnerModules';

const appRequire = name => {
  const load = modules[name];
  if (!load) {
    throw new Error(
      `Cannot find module '${name}'. Available: ${Object.keys(modules).join(', ')}`,
    );
  }
  return load();
};

// Available in typed code without importing, e.g. `<View><Text>hi</Text></View>`
const SCOPE_NAMES = [
  'View', 'Text', 'Image', 'ScrollView', 'TextInput', 'TouchableOpacity', 'Pressable',
  'FlatList', 'Button', 'Switch', 'ActivityIndicator', 'StyleSheet', 'Platform', 'Alert',
  'Animated', 'Dimensions',
];
const getScope = () => {
  const rn = appRequire('react-native');
  const scope = {};
  SCOPE_NAMES.forEach(n => {
    scope[n] = rn[n]; // undefined when this RN version lacks it (e.g. Pressable < 0.63)
  });
  return scope;
};

const replacer = (k, v) =>
  typeof v === 'function'
    ? `[Function ${v.name || 'anonymous'}]`
    : typeof v === 'symbol'
    ? String(v)
    : v;

const stringify = v => {
  if (typeof v === 'string') return v;
  if (v === undefined) return 'undefined';
  if (React.isValidElement(v)) return '<element: rendered below>';
  if (typeof v === 'function') return `[Function ${v.name || 'anonymous'}]`;
  try {
    const s = JSON.stringify(v, replacer, 2);
    return s === undefined ? String(v) : s;
  } catch (e) {
    // circular structure or throwing getters (e.g. the react-native module)
    return v && typeof v === 'object' ? `{ ${Object.keys(v).join(', ')} }` : String(v);
  }
};

const errText = e => (e && e.message ? e.message : String(e));

// A broken component in the preview must not take the whole app down
class Boundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {error: null};
  }
  static getDerivedStateFromError(error) {
    return {error};
  }
  render() {
    return this.state.error ? (
      <Text style={{color: '#c00'}}>Render error: {errText(this.state.error)}</Text>
    ) : (
      this.props.children
    );
  }
}

const btn = bg => ({padding: 12, backgroundColor: bg, borderRadius: 6, marginRight: 12});
const btnText = {color: '#fff', fontWeight: '600'};

export default function JsRunner() {
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState('<Text>Hello</Text>');
  const [live, setLive] = useState(true);
  const [logs, setLogs] = useState([]);
  const [result, setResult] = useState('');
  const [node, setNode] = useState(null);
  const [runId, setRunId] = useState(0);
  const current = useRef(0);

  const run = () => {
    const id = ++current.current;
    const log = (...a) => {
      if (id === current.current) {
        setLogs(l => l.concat(a.map(stringify).join(' ')));
      }
    };
    const finish = (text, el) => {
      if (id !== current.current) return;
      setResult(text);
      setNode(React.isValidElement(el) ? el : null);
      setRunId(id);
    };
    setLogs([]);
    try {
      const value = runCode(code, {
        require: appRequire,
        React,
        scope: getScope(),
        console: {log, info: log, warn: log, error: log},
      });
      if (value && typeof value.then === 'function') {
        finish('...', null);
        value.then(
          v => finish('=> ' + stringify(v), v),
          e => finish('Error: ' + errText(e), null),
        );
      } else {
        finish('=> ' + stringify(value), value);
      }
    } catch (e) {
      finish('Error: ' + errText(e), null);
    }
  };

  // Live mode: re-run shortly after typing stops
  useEffect(() => {
    if (!visible || !live) return undefined;
    const t = setTimeout(run, 500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, live, visible]);

  return (
    <>
      <TouchableOpacity
        onPress={() => setVisible(true)}
        style={{
          position: 'absolute',
          top: 60,
          right: 12,
          paddingHorizontal: 12,
          paddingVertical: 6,
          borderRadius: 16,
          backgroundColor: '#111',
          opacity: 0.8,
        }}>
        <Text style={btnText}>JS</Text>
      </TouchableOpacity>
      <Modal visible={visible} animationType="slide" onRequestClose={() => setVisible(false)}>
        <View
          style={{
            flex: 1,
            backgroundColor: '#fff',
            padding: 16,
            paddingTop: Platform.OS === 'ios' ? 54 : 24,
          }}>
          <TextInput
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            value={code}
            onChangeText={setCode}
            style={{
              height: 150,
              borderWidth: 1,
              borderColor: '#ccc',
              padding: 8,
              color: '#000',
              textAlignVertical: 'top',
            }}
          />
          <View style={{flexDirection: 'row', alignItems: 'center', marginVertical: 12}}>
            <TouchableOpacity onPress={run} style={btn('#0a7')}>
              <Text style={btnText}>Run</Text>
            </TouchableOpacity>
            <Text style={{color: '#000', marginRight: 6}}>Live</Text>
            <Switch value={live} onValueChange={setLive} style={{marginRight: 12}} />
            <TouchableOpacity onPress={() => setVisible(false)} style={btn('#888')}>
              <Text style={btnText}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled">
            {node ? (
              <View style={{borderWidth: 1, borderColor: '#0a7', borderStyle: 'dashed', padding: 8, marginBottom: 12}}>
                <Boundary key={runId}>{node}</Boundary>
              </View>
            ) : null}
            {logs.length ? <Text selectable style={{color: '#555', marginBottom: 8}}>{logs.join('\n')}</Text> : null}
            <Text selectable style={{color: '#000'}}>{result}</Text>
          </ScrollView>
        </View>
      </Modal>
    </>
  );
}
