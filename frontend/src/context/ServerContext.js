import React, { createContext, useContext, useState, useEffect } from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, TextInput, StyleSheet, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Constants from 'expo-constants';
import { discoverServer, setServerUrl, testConnection } from '../utils/serverConfig';
import { configureApi } from '../services/api';
import { C, R } from '../utils/theme';

const Ctx = createContext(null);

async function tryDevHost() {
  try {
    const hostUri =
      Constants.expoConfig?.hostUri ||
      Constants.manifest?.hostUri ||
      Constants.platform?.hostUri ||
      Constants.manifest2?.extra?.expoClient?.hostUri;

    if (hostUri) {
      const ip = hostUri.split(':')[0];
      const url = `http://${ip}:5000`;
      if (await testConnection(url)) {
        await setServerUrl(url);
        return url;
      }
    }

    const expUrl = Constants.experienceUrl || Constants.linkingUri || '';
    const m = expUrl.match(/exp:\/\/([\d.]+)/);
    if (m) {
      const url = `http://${m[1]}:5000`;
      if (await testConnection(url)) {
        await setServerUrl(url);
        return url;
      }
    }
  } catch (_) {}
  return null;
}

export function ServerProvider({ children }) {
  const [serverUrl, setUrl] = useState(null);
  const [discovering, setDiscovering] = useState(true);
  const [manualIp, setManualIp] = useState('');
  const [testing, setTesting] = useState(false);

  const applyUrl = (url) => {
    setUrl(url);
    configureApi(url);
    setDiscovering(false);
  };

  useEffect(() => {
    (async () => {
      const fromHost = await tryDevHost();
      if (fromHost) {
        applyUrl(fromHost);
        return;
      }

      const found = await discoverServer();
      if (found) {
        applyUrl(found);
      } else {
        setDiscovering(false);
      }
    })();
  }, []);

  const handleManualConnect = async () => {
    if (!manualIp.trim()) return;
    setTesting(true);
    const raw = manualIp.trim();
    const url = raw.startsWith('http') ? raw.replace(/\/+$/, '') : `http://${raw.replace(/\/+$/, '')}:5000`;
    const ok = await testConnection(url);
    if (ok) {
      await setServerUrl(url);
      applyUrl(url);
    } else {
      Alert.alert('Connection Failed', `Could not reach server at ${url}\nMake sure the server is running and the IP is correct.`);
    }
    setTesting(false);
  };

  const retryDiscovery = async () => {
    setDiscovering(true);
    const fromHost = await tryDevHost();
    if (fromHost) {
      applyUrl(fromHost);
      return;
    }
    const found = await discoverServer();
    if (found) {
      applyUrl(found);
    } else {
      setDiscovering(false);
    }
  };

  if (discovering) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <ActivityIndicator color={C.indigo400} size="large" />
          <Text style={s.statusText}>Connecting to server...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (!serverUrl) {
    return (
      <SafeAreaView style={s.safe}>
        <View style={s.center}>
          <Text style={s.title}>GateGuard</Text>
          <Text style={s.subtitle}>Enter server IP address</Text>
          <TextInput
            style={s.input}
            placeholder="e.g. 192.168.1.100"
            placeholderTextColor={C.tm}
            value={manualIp}
            onChangeText={setManualIp}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="decimal-pad"
          />
          <TouchableOpacity style={s.connectBtn} onPress={handleManualConnect} disabled={testing} activeOpacity={0.8}>
            {testing ? <ActivityIndicator color="#fff" /> : <Text style={s.connectText}>Connect</Text>}
          </TouchableOpacity>
          <TouchableOpacity style={s.retryBtn} onPress={retryDiscovery} activeOpacity={0.8}>
            <Text style={s.retryText}>Scan network again</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <Ctx.Provider value={{ serverUrl }}>
      {children}
    </Ctx.Provider>
  );
}

export const useServer = () => {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useServer must be inside ServerProvider');
  return ctx;
};

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  title: { fontSize: 32, fontWeight: '800', color: C.indigo400, marginBottom: 8, letterSpacing: 1 },
  subtitle: { fontSize: 15, color: C.ts, marginBottom: 24, textAlign: 'center' },
  statusText: { fontSize: 15, color: C.ts, marginTop: 16 },
  input: {
    width: '100%', backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB,
    borderRadius: R.lg, padding: 16, fontSize: 18, color: C.tp, textAlign: 'center',
    marginBottom: 16,
  },
  connectBtn: {
    width: '100%', backgroundColor: C.indigo500, padding: 16, borderRadius: R.lg,
    alignItems: 'center', marginBottom: 12,
  },
  connectText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  retryBtn: { padding: 12 },
  retryText: { color: C.indigo400, fontSize: 14, fontWeight: '600' },
});
