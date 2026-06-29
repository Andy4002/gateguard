import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, Modal, Animated, Alert, ActivityIndicator, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { useServer } from '../../context/ServerContext';
import { visitorAPI } from '../../services/api';
import { pollForIncomingVisitors } from '../../services/polling';
import { GlassCard, StatCard, LogRow, Badge, Header, Btn } from '../../components';
import { C, R } from '../../utils/theme';

function AlertModal({ visible, data, onDecide }) {
  const scale = useRef(new Animated.Value(0.85)).current;
  const [deciding, setDeciding] = useState(false);
  const { user } = useAuth();
  const photoUrl = data?.photoUrl ? `${user?.serverUrl || 'http://192.168.1.8:5000'}${data.photoUrl}` : null;

  useEffect(() => {
    if (visible) Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }).start();
  }, [visible]);

  const handle = async (decision) => {
    setDeciding(true);
    try { await visitorAPI.decide(data._id, { decision }); onDecide(decision); }
    catch (e) { Alert.alert('Error', e.response?.data?.message || 'Failed to send decision. Try again.'); }
    finally { setDeciding(false); }
  };

  if (!data) return null;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={s.overlay}>
        <Animated.View style={[s.alertBox, { transform: [{ scale }] }]}>
          <View style={s.visitorIcon}><Text style={{ fontSize: 28 }}>🚶</Text></View>
          <Text style={s.alertTitle}>Visitor at Gate!</Text>

          {photoUrl ? (
            <View style={s.photoWrap}>
              <Image source={{ uri: photoUrl }} style={s.alertPhoto} resizeMode="cover" />
            </View>
          ) : null}

          <View style={s.alertCard}>
            <Text style={s.vLabel}>Visitor Name</Text>
            <Text style={s.vName}>{data.visitorName}</Text>
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 14 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Purpose</Text><Text style={s.mVal}>{data.purpose}</Text></View>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Guard</Text><Text style={s.mVal}>{data.guardName}</Text></View>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Gate</Text><Text style={s.mVal}>{data.gateAssigned || 'Main'}</Text></View>
            </View>
          </View>
          <Text style={{ fontSize: 13, color: C.tm, marginBottom: 16 }}>Allow this visitor?</Text>
          <View style={{ flexDirection: 'row', width: '100%', marginBottom: 12 }}>
            <TouchableOpacity style={[s.alertBtn, s.denyBtn]} onPress={() => handle('denied')} disabled={deciding} activeOpacity={0.85}>
              <Text style={{ color: C.red, fontSize: 16, fontWeight: '700' }}>Deny</Text>
            </TouchableOpacity>
            <View style={{ width: 12 }} />
            <TouchableOpacity style={[s.alertBtn, s.allowBtn]} onPress={() => handle('approved')} disabled={deciding} activeOpacity={0.85}>
              <Text style={{ color: C.green, fontSize: 16, fontWeight: '700' }}>Allow</Text>
            </TouchableOpacity>
          </View>
          <Text style={{ fontSize: 11, color: C.tm, textAlign: 'center' }}>Decision is sent to the security guard</Text>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function MemberHomeScreen({ navigation }) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState({ total: 0, approved: 0, denied: 0, pending: 0 });
  const [logs, setLogs]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefresh] = useState(false);
  const [alertData, setAlertData] = useState(null);
  const [alertVisible, setAlertVisible] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sr, lr] = await Promise.all([visitorAPI.getStats(), visitorAPI.getLogs({ limit: 15 })]);
      setStats(sr.data.data);
      setLogs(lr.data.data);
    } catch (_) {} finally { setLoading(false); setRefresh(false); }
  }, []);

  useEffect(() => {
    load();
    const stop = pollForIncomingVisitors((visitor) => {
      setAlertData(visitor);
      setAlertVisible(true);
    });
    return stop;
  }, [load]);

  const onDecide = (decision) => {
    setAlertVisible(false);
    setStats(p => ({ ...p, approved: decision === 'approved' ? p.approved + 1 : p.approved, denied: decision === 'denied' ? p.denied + 1 : p.denied, pending: Math.max(0, p.pending - 1) }));
    setTimeout(load, 1000);
  };

  if (loading) return <View style={s.center}><ActivityIndicator color={C.indigo400} size="large" /></View>;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView style={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefresh(true); load(); }} tintColor={C.indigo400} />} showsVerticalScrollIndicator={false}>
        <View style={s.hdr}>
          <View><Text style={s.greet}>Welcome home</Text><Text style={s.name}>{user?.name} 🏠</Text></View>
          <View style={s.flatBadge}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: C.indigo400 }}>{user?.flatNumber || '—'}</Text>
            <Text style={{ fontSize: 10, color: C.tm }}>Your Flat</Text>
          </View>
        </View>

        <GlassCard style={s.secCard}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={s.shield}><Text style={{ fontSize: 20 }}>🛡️</Text></View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: C.green }}>Gate Secured</Text>
              <Text style={{ fontSize: 12, color: C.tm, marginTop: 2 }}>{stats.pending > 0 ? `${stats.pending} pending alert(s)` : 'No active alerts · All clear'}</Text>
            </View>
            {stats.pending > 0 && <Badge label={`${stats.pending}`} type="pending" />}
          </View>
        </GlassCard>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginBottom: 4 }}>
          <View style={s.cell}><StatCard value={stats.total}    label="Today"   color={C.indigo400} /></View>
          <View style={s.cell}><StatCard value={stats.approved} label="Allowed" color={C.green}     /></View>
          <View style={s.cell}><StatCard value={stats.denied}   label="Denied"  color={C.red}       /></View>
          <View style={s.cell}><StatCard value={stats.pending}  label="Pending" color={C.amber}     /></View>
        </View>

        <Text style={s.sec}>MY VISITORS</Text>
        {logs.length === 0 ? <Text style={s.empty}>No visitors yet</Text>
          : logs.map(l => <LogRow key={l._id} visitorName={l.visitorName} flat={l.flatNumber} purpose={l.purpose} time={new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={l.status} photoUrl={l.photoUrl} />)}

        <TouchableOpacity style={s.out} onPress={logout}><Text style={{ color: C.red, fontSize: 14, fontWeight: '600' }}>Sign Out</Text></TouchableOpacity>
      </ScrollView>

      <AlertModal visible={alertVisible} data={alertData} onDecide={onDecide} />
    </SafeAreaView>
  );
}

export function MemberHistoryScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const r = await visitorAPI.getLogs({ limit: 50 }); setData(r.data.data); } catch (_) {} finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <SafeAreaView style={s.safe}>
      <Header title="Visitor History" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 0 }} showsVerticalScrollIndicator={false}>
          {data.length === 0 ? <Text style={s.empty}>No visitor history</Text>
            : data.map(l => <LogRow key={l._id} visitorName={l.visitorName} flat={l.flatNumber} purpose={l.purpose} time={new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={l.status} photoUrl={l.photoUrl} />)}
        </ScrollView>
      }
    </SafeAreaView>
  );
}

export function MemberProfileScreen({ navigation }) {
  const { user, logout } = useAuth();
  const initials = user?.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase() || 'ME';
  return (
    <SafeAreaView style={s.safe}>
      <Header title="My Profile" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 8 }} showsVerticalScrollIndicator={false}>
        <View style={{ alignItems: 'center', marginBottom: 28 }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: C.indigo700, alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 26 }}>{initials}</Text>
          </View>
          <Text style={{ fontSize: 22, fontWeight: '700', color: C.tp }}>{user?.name}</Text>
          <Text style={{ fontSize: 13, color: C.tm, marginTop: 4, marginBottom: 8 }}>{user?.email}</Text>
          <Badge label="Member · Verified" type="indigo" />
        </View>
        <GlassCard style={{ marginBottom: 14 }}>
          {[['Flat Number', user?.flatNumber || 'Not assigned', C.indigo400], ['Society Code', user?.societyCode, C.tp], ['Status', user?.status || 'approved', C.green]].map(([k, v, c]) => (
            <View key={k}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10 }}>
                <Text style={{ fontSize: 14, color: C.tm }}>{k}</Text>
                <Text style={{ fontSize: 14, fontWeight: '600', color: c }}>{v}</Text>
              </View>
              <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)' }} />
            </View>
          ))}
        </GlassCard>
        <TouchableOpacity style={s.out} onPress={logout}><Text style={{ color: C.red, fontSize: 14, fontWeight: '600' }}>Sign Out</Text></TouchableOpacity>
      </ScrollView>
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
  flatBadge: { backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: R.lg, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center' },
  secCard: { marginBottom: 16, backgroundColor: 'rgba(34,197,94,0.07)', borderColor: 'rgba(34,197,94,0.22)' },
  shield: { width: 44, height: 44, backgroundColor: 'rgba(34,197,94,0.12)', borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cell: { width: '50%', paddingHorizontal: 5, marginBottom: 10 },
  sec: { fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1, marginBottom: 10, marginTop: 16 },
  empty: { color: C.tm, textAlign: 'center', padding: 32, fontSize: 13 },
  out: { marginTop: 24, marginBottom: 8, padding: 16, alignItems: 'center', borderRadius: R.lg, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.8)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  alertBox: { backgroundColor: '#1a2540', borderRadius: 28, padding: 28, width: '100%', alignItems: 'center', borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)' },
  visitorIcon: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.indigo700, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  alertTitle: { fontSize: 22, fontWeight: '800', color: C.tp, marginBottom: 16 },
  photoWrap: { width: '100%', borderRadius: R.lg, overflow: 'hidden', marginBottom: 16, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  alertPhoto: { width: '100%', height: 180, borderRadius: R.lg },
  alertCard: { width: '100%', backgroundColor: 'rgba(99,102,241,0.1)', borderRadius: R.xl, borderWidth: 1, borderColor: 'rgba(99,102,241,0.25)', padding: 18, marginBottom: 20 },
  vLabel: { fontSize: 11, color: C.tm, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 0.8 },
  vName: { fontSize: 20, fontWeight: '700', color: C.tp },
  mLabel: { fontSize: 11, color: C.tm, marginBottom: 2 },
  mVal: { fontSize: 13, fontWeight: '600', color: C.tp },
  alertBtn: { flex: 1, padding: 16, borderRadius: R.lg, alignItems: 'center' },
  denyBtn: { backgroundColor: 'rgba(239,68,68,0.15)', borderWidth: 1.5, borderColor: C.red },
  allowBtn: { backgroundColor: 'rgba(34,197,94,0.15)', borderWidth: 1.5, borderColor: C.green },
});
