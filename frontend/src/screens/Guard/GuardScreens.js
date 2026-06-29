import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useAuth } from '../../context/AuthContext';
import { visitorAPI } from '../../services/api';
import { pollForGuardActiveQueue } from '../../services/polling';
import { StatCard, LogRow, Badge, Header, Input, Btn, BtnOutline, GlassCard } from '../../components';
import { C, R } from '../../utils/theme';

const PURPOSES = ['Guest', 'Delivery', 'Service', 'Cab', 'Other'];

export function GuardHomeScreen({ navigation }) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({ approved: 0, denied: 0, pending: 0 });
  const [logs, setLogs]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefresh] = useState(false);
  const [activeQueue, setActiveQueue] = useState([]);

  const load = useCallback(async () => {
    try {
      const [sr, lr] = await Promise.all([visitorAPI.getStats(), visitorAPI.getLogs({ limit: 20 })]);
      setStats(sr.data.data);
      setLogs(lr.data.data);
    } catch (_) {} finally { setLoading(false); setRefresh(false); }
  }, []);

  useEffect(() => {
    load();
    const stop = pollForGuardActiveQueue((active) => {
      setActiveQueue(active);
      if (active.length > 0) load();
    });
    return stop;
  }, [load]);

  if (loading) return <View style={s.center}><ActivityIndicator color={C.indigo400} size="large" /></View>;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefresh(true); load(); }} tintColor={C.indigo400} />} showsVerticalScrollIndicator={false}>
        <View style={s.hdr}>
          <View><Text style={s.greet}>On duty</Text><Text style={s.name}>{user?.name} 🔐</Text></View>
          <View style={{ alignItems: 'flex-end' }}>
            <Badge label="Active" type="approved" />
            <Text style={{ fontSize: 11, color: C.tm, marginTop: 4 }}>{user?.gateAssigned || 'Main Gate'}</Text>
          </View>
        </View>

        {activeQueue.length > 0 && (
          <GlassCard style={[s.queueCard, { borderColor: 'rgba(245,158,11,0.4)', backgroundColor: 'rgba(245,158,11,0.08)' }]}>
            <Text style={s.queueTitle}>⏳ PENDING RESPONSES ({activeQueue.length})</Text>
            {activeQueue.map((q) => (
              <View key={q._id} style={s.queueRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.queueName}>{q.visitorName}</Text>
                  <Text style={s.queueMeta}>{q.flatNumber} · {q.purpose}</Text>
                </View>
                <Badge label={q.status === 'auto_approved' ? 'Auto' : 'Pending'} type={q.status === 'auto_approved' ? 'approved' : 'pending'} />
              </View>
            ))}
          </GlassCard>
        )}

        <TouchableOpacity style={s.cta} onPress={() => navigation.navigate('LogVisitor')} activeOpacity={0.85}>
          <Text style={s.ctaTxt}>＋  Log New Visitor</Text>
        </TouchableOpacity>

        <View style={{ flexDirection: 'row', marginBottom: 20 }}>
          <View style={{ flex: 1 }}><StatCard value={stats.approved} label="Approved" color={C.green} /></View>
          <View style={{ width: 10 }} />
          <View style={{ flex: 1 }}><StatCard value={stats.denied}   label="Denied"   color={C.red}   /></View>
          <View style={{ width: 10 }} />
          <View style={{ flex: 1 }}><StatCard value={stats.pending}  label="Pending"  color={C.amber} /></View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Text style={s.sec}>LIVE ENTRY LOG</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.green, marginRight: 5 }} />
            <Text style={{ fontSize: 11, color: C.green, fontWeight: '700' }}>LIVE</Text>
          </View>
        </View>

        {logs.length === 0
          ? <Text style={s.empty}>No visitors logged yet today</Text>
          : logs.map(l => <LogRow key={l._id} visitorName={l.visitorName} flat={l.flatNumber} purpose={l.purpose} time={new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={l.status} photoUrl={l.photoUrl} />)
        }

        <View style={{ flexDirection: 'row', marginTop: 10 }}>
          <View style={{ flex: 1, marginRight: 8 }}>
            <BtnOutline title="History" onPress={() => navigation.navigate('GuardHistory')} />
          </View>
        </View>

        <TouchableOpacity style={s.out} onPress={logout}><Text style={{ color: C.red, fontSize: 14, fontWeight: '600' }}>Sign Out</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

export function LogVisitorScreen({ navigation }) {
  const [visitorName, setVN] = useState('');
  const [flatNumber, setFN] = useState('');
  const [purpose, setPurpose] = useState('');
  const [phone, setPhone] = useState('');
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [photoBase64, setPhotoBase64] = useState(null);
  const [faceInfo, setFaceInfo] = useState(null);
  const [showCamera, setShowCamera] = useState(false);
  const [matching, setMatching] = useState(false);

  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef(null);

  const validate = () => {
    const e = {};
    if (!visitorName.trim()) e.visitorName = 'Visitor name required';
    if (!flatNumber.trim()) e.flatNumber = 'Flat number required';
    if (!purpose) e.purpose = 'Select a purpose';
    setErrors(e);
    return !Object.keys(e).length;
  };

  const openCamera = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert('Permission Required', 'Camera permission is needed to capture visitor photos.');
        return;
      }
    }
    setShowCamera(true);
  };

  const takePicture = async () => {
    if (!cameraRef.current) return;
    try {
      const photo = await cameraRef.current.takePictureAsync({ base64: true, quality: 0.7 });
      setPhotoBase64(photo.base64);
      setShowCamera(false);
    } catch (err) {
      Alert.alert('Error', 'Failed to capture photo');
    }
  };

  const matchFace = async () => {
    if (!photoBase64) return;
    setMatching(true);
    try {
      const res = await visitorAPI.matchFace({ photoBase64 });
      if (res.data.matched) {
        setVN(res.data.name);
        setFN(res.data.flatNumber);
        setFaceInfo({ name: res.data.name, relation: res.data.relation, confidence: res.data.confidence });
      } else {
        Alert.alert('No Match', 'No matching person found. Fill details manually.');
        setFaceInfo(null);
      }
    } catch (err) {
      Alert.alert('Error', err.response?.data?.message || 'Match failed');
    } finally {
      setMatching(false);
    }
  };

  const send = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      const payload = {
        visitorName: visitorName.trim(),
        flatNumber: flatNumber.trim().toUpperCase(),
        purpose,
        visitorPhone: phone.trim(),
      };
      if (photoBase64) payload.photoBase64 = photoBase64;

      const res = await visitorAPI.createRequest(payload);
      const result = res.data;

      if (result.autoApproved) {
        Alert.alert('Auto-Approved!', `${visitorName} was recognized and auto-approved.`, [
          { text: 'OK', onPress: () => navigation.navigate('GuardHome') },
        ]);
      } else {
        const msg = result.faceMatched
          ? `Request sent. Face matched: ${result.faceInfo.name}.`
          : 'Request sent to resident.';
        Alert.alert('Sent!', msg, [
          { text: 'Log Another', onPress: resetForm },
          { text: 'Dashboard', onPress: () => navigation.navigate('GuardHome') },
        ]);
      }
    } catch (e) {
      Alert.alert('Error', e.response?.data?.message || 'Failed to send. Check your connection.');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setVN(''); setFN(''); setPurpose(''); setPhone('');
    setErrors({}); setPhotoBase64(null); setFaceInfo(null);
  };

  if (showCamera) {
    return (
      <SafeAreaView style={s.safe}>
        <CameraView ref={cameraRef} style={{ flex: 1 }} facing="back">
          <View style={s.cameraOverlay}>
            <View style={s.cameraTopBar}>
              <TouchableOpacity onPress={() => setShowCamera(false)} style={s.cameraCloseBtn}>
                <Text style={{ color: '#fff', fontSize: 16, fontWeight: '600' }}>✕ Cancel</Text>
              </TouchableOpacity>
            </View>
            <View style={s.cameraBottomBar}>
              <TouchableOpacity style={s.captureCircle} onPress={takePicture}>
                <View style={s.captureCircleInner} />
              </TouchableOpacity>
            </View>
          </View>
        </CameraView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <Header title="Log Visitor Entry" onBack={() => navigation.goBack()} />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <GlassCard style={{ marginBottom: 20, backgroundColor: 'rgba(99,102,241,0.1)', borderColor: 'rgba(99,102,241,0.3)' }}>
            <Text style={{ fontSize: 13, color: C.indigo300, lineHeight: 20 }}>Capture a photo and tap Match Face to auto-fill visitor details. The resident will receive an alert to approve entry.</Text>
          </GlassCard>

          <TouchableOpacity style={s.captureBtn} onPress={openCamera} activeOpacity={0.85}>
            {photoBase64 ? (
              <View style={{ alignItems: 'center' }}>
                <Image source={{ uri: `data:image/jpeg;base64,${photoBase64}` }} style={s.photoPreview} />
                <Text style={{ color: C.green, fontSize: 12, marginTop: 6 }}>Photo captured · Tap to retake</Text>
              </View>
            ) : (
              <View style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: 28, marginBottom: 6 }}>📷</Text>
                <Text style={{ color: C.indigo300, fontSize: 13 }}>Capture Visitor Photo</Text>
              </View>
            )}
          </TouchableOpacity>

          {photoBase64 && (
            <TouchableOpacity
              style={[s.matchBtn, matching && { opacity: 0.6 }]}
              onPress={matchFace}
              disabled={matching}
              activeOpacity={0.85}
            >
              {matching ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={s.matchBtnTxt}>🔍 Match Face</Text>
              )}
            </TouchableOpacity>
          )}

          {faceInfo && (
            <GlassCard style={{ marginBottom: 14, backgroundColor: 'rgba(34,197,94,0.08)', borderColor: 'rgba(34,197,94,0.3)' }}>
              <Text style={{ color: C.green, fontSize: 13 }}>✓ Face recognized: <Text style={{ fontWeight: '700' }}>{faceInfo.name}</Text> ({faceInfo.relation})</Text>
            </GlassCard>
          )}

          <Input label="Visitor Name" value={visitorName} onChangeText={v => { setVN(v); setErrors(e => ({ ...e, visitorName: null })); }} placeholder="Full name" error={errors.visitorName} autoCapitalize="words" />
          <Input label="Target Flat Number" value={flatNumber} onChangeText={v => { setFN(v); setErrors(e => ({ ...e, flatNumber: null })); }} placeholder="e.g. A-101" error={errors.flatNumber} autoCapitalize="characters" />
          <Input label="Visitor Phone (optional)" value={phone} onChangeText={setPhone} placeholder="+91 98765 43210" keyboardType="phone-pad" />

          <Text style={{ fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1, marginBottom: 8 }}>PURPOSE OF VISIT</Text>
          {errors.purpose ? <Text style={{ color: C.red, fontSize: 12, marginBottom: 8 }}>{errors.purpose}</Text> : null}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 20 }}>
            {PURPOSES.map(p => (
              <TouchableOpacity key={p} style={[s.chip, purpose === p && s.chipSel]} onPress={() => { setPurpose(p); setErrors(e => ({ ...e, purpose: null })); }} activeOpacity={0.8}>
                <Text style={[s.chipTxt, purpose === p && s.chipTxtSel]}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Btn title="Send Alert to Resident" onPress={send} loading={loading} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export function GuardHistoryScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const r = await visitorAPI.getLogs({ limit: 50 }); setData(r.data.data); } catch (_) {} finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <SafeAreaView style={s.safe}>
      <Header title="Entry History" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }} showsVerticalScrollIndicator={false}>
          {data.length === 0 ? <Text style={s.empty}>No history yet</Text>
            : data.map(l => <LogRow key={l._id} visitorName={l.visitorName} flat={l.flatNumber} purpose={l.purpose} time={new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={l.status} photoUrl={l.photoUrl} />)}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1, padding: 20 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  hdr: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, marginTop: 4 },
  greet: { fontSize: 12, color: C.tm },
  name: { fontSize: 22, fontWeight: '800', color: C.tp },
  cta: { backgroundColor: C.indigo600, borderRadius: R.xl, padding: 18, alignItems: 'center', marginBottom: 18 },
  ctaTxt: { color: '#fff', fontSize: 17, fontWeight: '700' },
  sec: { fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1 },
  empty: { color: C.tm, textAlign: 'center', padding: 32, fontSize: 13 },
  out: { marginTop: 24, marginBottom: 8, padding: 16, alignItems: 'center', borderRadius: R.lg, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  queueCard: { marginBottom: 14 },
  queueTitle: { fontSize: 12, fontWeight: '700', color: C.amber, letterSpacing: 0.8, marginBottom: 10 },
  queueRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.06)' },
  queueName: { fontSize: 14, fontWeight: '600', color: C.tp },
  queueMeta: { fontSize: 12, color: C.tm, marginTop: 2 },
  cameraOverlay: { flex: 1, justifyContent: 'space-between' },
  cameraTopBar: { paddingTop: 60, paddingHorizontal: 20, alignItems: 'flex-start' },
  cameraCloseBtn: { backgroundColor: 'rgba(0,0,0,0.5)', paddingHorizontal: 16, paddingVertical: 8, borderRadius: R.full },
  cameraBottomBar: { paddingBottom: 60, alignItems: 'center' },
  captureCircle: { width: 76, height: 76, borderRadius: 38, borderWidth: 4, borderColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  captureCircleInner: { width: 62, height: 62, borderRadius: 31, backgroundColor: '#fff' },
  captureBtn: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB, borderRadius: R.xl, padding: 20, alignItems: 'center', marginBottom: 12, minHeight: 80, justifyContent: 'center' },
  photoPreview: { width: 120, height: 90, borderRadius: R.md, resizeMode: 'cover' },
  matchBtn: { backgroundColor: C.indigo600, borderRadius: R.xl, padding: 14, alignItems: 'center', marginBottom: 18 },
  matchBtnTxt: { color: '#fff', fontSize: 15, fontWeight: '700' },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.05)', margin: 4 },
  chipSel: { borderColor: C.indigo400, backgroundColor: 'rgba(99,102,241,0.18)' },
  chipTxt: { fontSize: 13, color: C.ts, fontWeight: '500' },
  chipTxtSel: { color: C.indigo300, fontWeight: '600' },
});
