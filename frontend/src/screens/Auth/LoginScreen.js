import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { Input, Btn } from '../../components';
import { C, R } from '../../utils/theme';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [email, setEmail]     = useState('');
  const [password, setPass]   = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors]   = useState({});

  const validate = () => {
    const e = {};
    if (!email.trim()) e.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(email)) e.email = 'Invalid email';
    if (!password) e.password = 'Password is required';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const handle = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      const msg = err.response?.data?.message || 'Login failed';
      if (err.response?.data?.isPending) {
        Alert.alert('Pending Approval', 'Your account is awaiting Owner approval.');
      } else {
        Alert.alert('Login Failed', msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <LinearGradient colors={['#1e1b4b', '#0f172a', '#080c18']} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
          <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            <View style={s.logo}>
              <View style={s.logoBox}><Text style={{ fontSize: 38 }}>🛡️</Text></View>
              <Text style={s.appName}>GateGuard</Text>
              <Text style={s.tagline}>Smart Society Security</Text>
            </View>
            <View style={s.card}>
              <Text style={s.cardLabel}>WELCOME BACK</Text>
              <Text style={s.cardTitle}>Sign In</Text>
              <Input label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" placeholder="you@example.com" error={errors.email} />
              <Input label="Password" value={password} onChangeText={setPass} secureTextEntry placeholder="••••••••" error={errors.password} />
              <TouchableOpacity style={s.forgot}><Text style={{ color: C.indigo400, fontSize: 13 }}>Forgot password?</Text></TouchableOpacity>
              <Btn title="Sign In" onPress={handle} loading={loading} style={{ marginBottom: 16 }} />
              <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
                <Text style={{ color: C.ts, fontSize: 13 }}>No account? </Text>
                <TouchableOpacity onPress={() => navigation.navigate('Register')}>
                  <Text style={{ color: C.indigo400, fontSize: 13, fontWeight: '600' }}>Register</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const s = StyleSheet.create({
  wrap:    { flexGrow: 1, padding: 24, justifyContent: 'center' },
  logo:    { alignItems: 'center', marginBottom: 36 },
  logoBox: { width: 80, height: 80, borderRadius: 26, backgroundColor: C.indigo600, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  appName: { fontSize: 32, fontWeight: '800', color: C.tp, letterSpacing: -0.5 },
  tagline: { fontSize: 14, color: C.ts, marginTop: 4 },
  card:    { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: C.glassB, borderRadius: R.xxl, padding: 24 },
  cardLabel: { fontSize: 11, fontWeight: '700', color: C.indigo400, letterSpacing: 1.2, marginBottom: 6 },
  cardTitle: { fontSize: 26, fontWeight: '800', color: C.tp, marginBottom: 20 },
  forgot:  { alignItems: 'flex-end', marginBottom: 20, marginTop: -6 },
});
