// Floating "JS" button + modal to run JavaScript inside the built app.
// Injected by scripts/inject-js-runner.js. Uses only react-native core + React.
import React, {useState} from 'react';
import {
  Modal,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

const stringify = v => {
  if (typeof v === 'string') return v;
  try {
    const s = JSON.stringify(v, null, 2);
    return s === undefined ? String(v) : s;
  } catch (e) {
    return String(v);
  }
};

export default function JsRunner() {
  const [visible, setVisible] = useState(false);
  const [code, setCode] = useState('1 + 1');
  const [output, setOutput] = useState('');

  const run = () => {
    const lines = [];
    const log = (...a) => lines.push(a.map(stringify).join(' '));
    const fakeConsole = {log, info: log, warn: log, error: log};
    const flush = (prefix, v) => setOutput(lines.concat(prefix + stringify(v)).join('\n'));
    let fn;
    try {
      try {
        fn = new Function('console', 'React', 'return (' + code + '\n)'); // expression
      } catch (e) {
        fn = new Function('console', 'React', code); // statements, use `return`
      }
      const result = fn(fakeConsole, React);
      if (result && typeof result.then === 'function') {
        setOutput('...');
        result.then(
          v => flush('=> ', v),
          e => flush('Error: ', e && e.message ? e.message : e),
        );
      } else {
        flush('=> ', result);
      }
    } catch (e) {
      flush('Error: ', e && e.message ? e.message : e);
    }
  };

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
        <Text style={{color: '#fff', fontWeight: '600'}}>JS</Text>
      </TouchableOpacity>
      <Modal visible={visible} animationType="slide" onRequestClose={() => setVisible(false)}>
        <SafeAreaView style={{flex: 1, backgroundColor: '#fff', padding: 16}}>
          <TextInput
            multiline
            autoCapitalize="none"
            autoCorrect={false}
            value={code}
            onChangeText={setCode}
            style={{
              minHeight: 160,
              borderWidth: 1,
              borderColor: '#ccc',
              padding: 8,
              color: '#000',
              textAlignVertical: 'top',
            }}
          />
          <View style={{flexDirection: 'row', marginVertical: 12}}>
            <TouchableOpacity
              onPress={run}
              style={{padding: 12, backgroundColor: '#0a7', borderRadius: 6, marginRight: 12}}>
              <Text style={{color: '#fff', fontWeight: '600'}}>Run</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setVisible(false)}
              style={{padding: 12, backgroundColor: '#888', borderRadius: 6}}>
              <Text style={{color: '#fff', fontWeight: '600'}}>Close</Text>
            </TouchableOpacity>
          </View>
          <ScrollView>
            <Text selectable style={{color: '#000'}}>{output}</Text>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </>
  );
}
