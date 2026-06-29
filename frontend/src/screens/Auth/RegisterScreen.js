import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useServer } from '../../context/ServerContext';
import { getApiBaseUrl } from '../../services/api';
import { Input, Btn, Header } from '../../components';
import { C, R } from '../../utils/theme';

const ROLES = [
  { value: 'owner',  label: 'Society Owner',    desc: 'Creates and manages the society', icon: '👑' },
  { value: 'guard',  label: 'Security Guard',    desc: 'Logs visitor entries at the gate', icon: '🔐' },
  { value: 'member', label: 'Member / Resident', desc: 'Approves visitors to your flat',  icon: '🏠' },
];

export default function RegisterScreen({ navigation }) {
  const { register } = useAuth();
  const { serverUrl } = useServer();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '', role: '', societyCode: '', societyName: '', gate: '' });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]   = useState({});
  const set = (k, v) => { setF(p => ({ ...p, [k]: v })); setErrors(p => ({ ...p, [k]: null })); };

  const validate = () => {
    const e = {};
    if (!f.name.trim())    e.name = 'Name required';
    if (!f.email.trim())   e.email = 'Email required';
    else if (!/\S+@\S+\.\S+/.test(f.email)) e.email = 'Invalid email';
    if (!f.password)       e.password = 'Password required';
    else if (f.password.length < 8) e.password = 'Min 8 characters';
    if (f.password !== f.confirm)   e.confirm = 'Passwords do not match';
    if (!f.role)           e.role = 'Select a role';
    if (f.role === 'owner' && !f.societyName.trim()) e.societyName = 'Society name required';
    if ((f.role === 'guard' || f.role === 'member') && !f.societyCode.trim()) e.societyCode = 'Society code required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handle = async () => {
    if (!validate()) return;
    setLoading(true);

    console.log('[Register] serverUrl:', serverUrl);
    console.log('[Register] apiBaseUrl:', getApiBaseUrl());

    try {
      const res = await register({ name: f.name.trim(), email: f.email.trim().toLowerCase(), password: f.password, role: f.role, societyCode: f.societyCode.toUpperCase(), societyName: f.societyName.trim(), gateAssigned: f.gate.trim() || 'Main Gate' });
      if (f.role === 'owner') {
        Alert.alert('Society Created!', `Your society code is:\n\n${res.societyCode}\n\nShare this with Guards and Members.`);
      } else {
        Alert.alert('Registered!', 'Your account is pending Owner approval. You can log in once approved.', [{ text: 'OK', onPress: () => navigation.navigate('Login') }]);
      }
    } catch (err) {
      console.log('[Register] Error:', err.message, err.code, err.stack?.substring(0, 400));
      console.log('[Register] response:', JSON.stringify(err.response || 'no response'));
      const msg = err.response?.data?.message || err.message || 'Registration failed';
      Alert.alert('Error', `${msg}\n\nURL: ${getApiBaseUrl()}\nCode: ${err.code || 'N/A'}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#1e1b4b', '#0f172a', '#080c18']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <Header title="Create Account" onBack={() => navigation.goBack()} />
          <ScrollView contentContainerStyle={{ padding: 24, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <Input label="Full Name" value={f.name} onChangeText={v => set('name', v)} placeholder="Arjun Mehta" error={errors.name} autoCapitalize="words" />
            <Input label="Email" value={f.email} onChangeText={v => set('email', v)} placeholder="you@example.com" keyboardType="email-address" error={errors.email} />
            <Input label="Password" value={f.password} onChangeText={v => set('password', v)} secureTextEntry placeholder="Min 8 characters" error={errors.password} />
            <Input label="Confirm Password" value={f.confirm} onChangeText={v => set('confirm', v)} secureTextEntry placeholder="Repeat password" error={errors.confirm} />

            <Text style={s.secLabel}>SELECT ROLE</Text>
            {errors.role ? <Text style={s.err}>{errors.role}</Text> : null}
            {ROLES.map(r => (
              <TouchableOpacity key={r.value} style={[s.roleCard, f.role === r.value && s.roleSelected]} onPress={() => set('role', r.value)} activeOpacity={0.8}>
                <Text style={{ fontSize: 22, marginRight: 12 }}>{r.icon}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.roleTitle}>{r.label}</Text>
                  <Text style={s.roleDesc}>{r.desc}</Text>
                </View>
                {f.role === r.value && <View style={s.check}><Text style={{ color: '#fff', fontSize: 12 }}>✓</Text></View>}
              </TouchableOpacity>
            ))}

            {f.role === 'owner' && <Input label="Society Name" value={f.societyName} onChangeText={v => set('societyName', v)} placeholder="Sunrise Heights Society" error={errors.societyName} autoCapitalize="words" />}
            {(f.role === 'guard' || f.role === 'member') && <>
              <Input label="Society Code" value={f.societyCode} onChangeText={v => set('societyCode', v.toUpperCase())} placeholder="e.g. SG-4829" error={errors.societyCode} autoCapitalize="characters" />
              {f.role === 'guard' && <Input label="Gate (optional)" value={f.gate} onChangeText={v => set('gate', v)} placeholder="Main Gate" autoCapitalize="words" />}
              <View style={s.notice}><Text style={{ fontSize: 12, color: C.amber, lineHeight: 18 }}>⚠️ Your account needs Owner approval before you can log in.</Text></View>
            </>}

            <Btn title="Create Account" onPress={handle} loading={loading} style={{ marginTop: 8 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 16 }}>
              <Text style={{ color: C.ts, fontSize: 13 }}>Have an account? </Text>
              <TouchableOpacity onPress={() => navigation.navigate('Login')}><Text style={{ color: C.indigo400, fontSize: 13, fontWeight: '600' }}>Sign In</Text></TouchableOpacity>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  secLabel: { fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1, marginBottom: 10, marginTop: 4 },
  err:      { color: C.red, fontSize: 12, marginBottom: 8 },
  roleCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.glass, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.1)', borderRadius: R.xl, padding: 16, marginBottom: 10 },
  roleSelected: { borderColor: C.indigo400, backgroundColor: 'rgba(99,102,241,0.12)' },
  roleTitle: { fontSize: 14, fontWeight: '600', color: C.tp },
  roleDesc:  { fontSize: 12, color: C.tm, marginTop: 2 },
  check:     { width: 22, height: 22, borderRadius: 11, backgroundColor: C.indigo500, alignItems: 'center', justifyContent: 'center' },
  notice:    { backgroundColor: 'rgba(245,158,11,0.1)', borderWidth: 1, borderColor: 'rgba(245,158,11,0.25)', borderRadius: R.md, padding: 12, marginBottom: 8 },
});
