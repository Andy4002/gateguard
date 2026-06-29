import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const STORAGE_KEY = 'server_url';
const DEFAULT_PORT = 5000;

function getDevHost() {
  try {
    const hostUri = Constants.expoConfig?.hostUri || Constants.manifest?.hostUri;
    if (hostUri) return hostUri.split(':')[0];
  } catch (_) {}
  return null;
}

async function probeUrl(url, timeout = 2000) {
  try {
    const controller = new AbortController();
    const id = setTimeout(() => controller.abort(), timeout);
    const res = await fetch(`${url}/api/ping`, { signal: controller.signal });
    clearTimeout(id);
    if (!res.ok) return false;
    const data = await res.json();
    return data?.server === 'gateguard';
  } catch (_) {
    return false;
  }
}

const COMMON_IPS = [
  '192.168.1.2', '192.168.1.8', '192.168.1.100',
  '192.168.1.101', '192.168.1.102', '192.168.1.1',
  '192.168.0.100', '192.168.0.101', '192.168.0.1',
  '10.0.0.1', '10.0.0.2', '172.16.0.1',
  '10.213.80.30', '10.213.80.1',

];

export async function discoverServer() {
  const saved = await AsyncStorage.getItem(STORAGE_KEY);
  if (saved && await probeUrl(saved)) return saved;

  const devHost = getDevHost();
  if (devHost) {
    const url = `http://${devHost}:${DEFAULT_PORT}`;
    if (await probeUrl(url)) {
      await AsyncStorage.setItem(STORAGE_KEY, url);
      return url;
    }
  }

  for (const ip of COMMON_IPS) {
    const url = `http://${ip}:${DEFAULT_PORT}`;
    if (await probeUrl(url)) {
      await AsyncStorage.setItem(STORAGE_KEY, url);
      return url;
    }
  }

  return null;
}

export async function getServerUrl() {
  return await AsyncStorage.getItem(STORAGE_KEY) || null;
}

export async function setServerUrl(url) {
  const clean = url.replace(/\/+$/, '');
  await AsyncStorage.setItem(STORAGE_KEY, clean);
  return clean;
}

export async function testConnection(url) {
  return probeUrl(url);
}
