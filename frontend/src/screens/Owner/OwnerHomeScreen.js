import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, Modal, Animated, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { adminAPI, visitorAPI, getServerUrl } from '../../services/api';
import { pollForPendingVisitors } from '../../services/polling';
import { GlassCard, StatCard, LogRow } from '../../components';
import { C, R } from '../../utils/theme';

function IncomingModal({ visible, data, onView, onDismiss }) {
  const scale = useRef(new Animated.Value(0.85)).current;
  const photoUrl = data?.photoUrl ? `${getServerUrl()}${data.photoUrl}` : null;

  useEffect(() => {
    if (visible) Animated.spring(scale, { toValue: 1, useNativeDriver: true, tension: 100, friction: 8 }).start();
  }, [visible]);

  if (!data) return null;
  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={s.overlay}>
        <Animated.View style={[s.alertBox, { transform: [{ scale }] }]}>
          <Text style={{ fontSize: 32, marginBottom: 8 }}>🚶</Text>
          <Text style={s.alertTitle}>New Visitor at Gate</Text>

          {photoUrl ? (
            <Image source={{ uri: photoUrl }} style={s.alertPhoto} resizeMode="cover" />
          ) : null}

          <View style={s.alertCard}>
            <Text style={s.vLabel}>Visitor</Text>
            <Text style={s.vName}>{data.visitorName}</Text>
            <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.07)', marginVertical: 12 }} />
            <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Flat</Text><Text style={s.mVal}>{data.flatNumber}</Text></View>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Purpose</Text><Text style={s.mVal}>{data.purpose}</Text></View>
              <View style={{ alignItems: 'center' }}><Text style={s.mLabel}>Guard</Text><Text style={s.mVal}>{data.guardName}</Text></View>
            </View>
          </View>

          <Text style={{ fontSize: 13, color: C.tm, marginBottom: 16 }}>Resident has been notified to approve entry.</Text>
          <View style={{ flexDirection: 'row', width: '100%' }}>
            <TouchableOpacity style={[s.alertBtn, { backgroundColor: 'rgba(255,255,255,0.08)' }]} onPress={onDismiss} activeOpacity={0.85}>
              <Text style={{ color: C.ts, fontSize: 15, fontWeight: '600' }}>Dismiss</Text>
            </TouchableOpacity>
            <View style={{ width: 12 }} />
            <TouchableOpacity style={[s.alertBtn, { backgroundColor: 'rgba(99,102,241,0.2)' }]} onPress={onView} activeOpacity={0.85}>
              <Text style={{ color: C.indigo300, fontSize: 15, fontWeight: '600' }}>View Logs</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export default function OwnerHome({ navigation }) {
  const { user, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefresh] = useState(false);
  const [pendingAlert, setPendingAlert] = useState(null);
  const [alertVisible, setAlertVisible] = useState(false);

  const load = useCallback(async () => {
    try {
      const [sr, lr] = await Promise.all([adminAPI.getStats(), visitorAPI.getLogs({ limit: 5 })]);
      setStats(sr.data.data);
      setLogs(lr.data.data);
    } catch (_) {} finally { setLoading(false); setRefresh(false); }
  }, []);

  useEffect(() => {
    load();
    const stop = pollForPendingVisitors((visitor) => {
      setPendingAlert(visitor);
      setAlertVisible(true);
      load();
    });
    return stop;
  }, [load]);

  if (loading) return <View style={s.center}><ActivityIndicator color={C.indigo400} size="large" /></View>;

  return (
    <SafeAreaView style={s.safe}>
      <IncomingModal
        visible={alertVisible}
        data={pendingAlert}
        onView={() => { setAlertVisible(false); navigation.navigate('OwnerLogs'); }}
        onDismiss={() => setAlertVisible(false)}
      />
      <ScrollView style={s.scroll} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefresh(true); load(); }} tintColor={C.indigo400} />} showsVerticalScrollIndicator={false}>
        <View style={s.hdr}>
          <View><Text style={s.greet}>Good morning,</Text><Text style={s.name}>{user?.name} 👑</Text></View>
          <TouchableOpacity style={s.bell} onPress={() => navigation.navigate('Approvals')}>
            <Text style={{ fontSize: 20 }}>🔔</Text>
            {stats?.pendingCount > 0 && <View style={s.dot}><Text style={s.dotTxt}>{stats.pendingCount}</Text></View>}
          </TouchableOpacity>
        </View>

        <GlassCard style={s.codeCard}>
          <Text style={s.codeLabel}>YOUR SOCIETY CODE</Text>
          <Text style={s.code}>{user?.societyCode}</Text>
          <Text style={s.codeHint}>Share with Guards and Members to join</Text>
        </GlassCard>

        {stats && (
          <View style={s.grid}>
            <View style={s.cell}><StatCard value={stats.totalMembers}  label="Members"  color={C.indigo400} /></View>
            <View style={s.cell}><StatCard value={stats.totalGuards}   label="Guards"   color={C.green} /></View>
            <View style={s.cell}><StatCard value={stats.pendingCount}  label="Pending"  color={C.amber} /></View>
            <View style={s.cell}><StatCard value={stats.todayVisitors} label="Today"    color={C.tp} /></View>
          </View>
        )}

        <Text style={s.sec}>QUICK ACTIONS</Text>
        <View style={s.actionGrid}>
          {[
            { icon: '✅', label: 'Approvals', sub: `${stats?.pendingCount || 0} pending`, nav: 'Approvals' },
            { icon: '🏠', label: 'Members',   sub: 'Manage flats',  nav: 'Members'   },
            { icon: '🔐', label: 'Guards',    sub: 'View guards',   nav: 'Guards'    },
            { icon: '📋', label: 'All Logs',  sub: 'Full history',  nav: 'OwnerLogs' },
            { icon: '👤', label: 'Auto-Access', sub: `${stats?.knownPersonsCount || 0} persons`, nav: 'KnownPersons' },
          ].map(a => (
            <TouchableOpacity key={a.nav} style={s.actionCard} onPress={() => navigation.navigate(a.nav)} activeOpacity={0.8}>
              <Text style={{ fontSize: 22, marginBottom: 6 }}>{a.icon}</Text>
              <Text style={s.actionLabel}>{a.label}</Text>
              <Text style={s.actionSub}>{a.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.sec}>RECENT ACTIVITY</Text>
        {logs.length === 0 ? <Text style={s.empty}>No visitor logs yet</Text>
          : logs.map(l => <LogRow key={l._id} visitorName={l.visitorName} flat={l.flatNumber} purpose={l.purpose} time={new Date(l.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={l.status} photoUrl={l.photoUrl} />)}

        <TouchableOpacity style={s.out} onPress={logout}><Text style={{ color: C.red, fontSize: 14, fontWeight: '600' }}>Sign Out</Text></TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, scroll: { flex: 1, padding: 20 },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  hdr: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, marginTop: 4 },
  greet: { fontSize: 12, color: C.tm }, name: { fontSize: 22, fontWeight: '800', color: C.tp },
  bell: { width: 46, height: 46, backgroundColor: 'rgba(99,102,241,0.2)', borderRadius: 14, alignItems: 'center', justifyContent: 'center', position: 'relative' },
  dot: { position: 'absolute', top: -4, right: -4, backgroundColor: C.red, borderRadius: 9, width: 18, height: 18, alignItems: 'center', justifyContent: 'center' },
  dotTxt: { color: '#fff', fontSize: 10, fontWeight: '700' },
  codeCard: { marginBottom: 16, alignItems: 'center', backgroundColor: 'rgba(99,102,241,0.1)', borderColor: 'rgba(99,102,241,0.3)' },
  codeLabel: { fontSize: 11, fontWeight: '700', color: C.tm, letterSpacing: 1, marginBottom: 6 },
  code: { fontSize: 30, fontWeight: '800', color: C.indigo300, letterSpacing: 4 },
  codeHint: { fontSize: 11, color: C.indigo400, marginTop: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginBottom: 4 },
  cell: { width: '50%', paddingHorizontal: 5, marginBottom: 10 },
  sec: { fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1, marginBottom: 10, marginTop: 16 },
  actionGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  actionCard: { width: '30%', marginHorizontal: '1.5%', marginBottom: 10, backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB, borderRadius: R.xl, padding: 14, alignItems: 'center' },
  actionLabel: { fontSize: 12, fontWeight: '600', color: C.tp },
  actionSub: { fontSize: 10, color: C.tm, marginTop: 2 },
  empty: { color: C.tm, textAlign: 'center', padding: 20, fontSize: 13 },
  out: { marginTop: 24, marginBottom: 8, padding: 16, alignItems: 'center', borderRadius: R.lg, borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  alertBox: { backgroundColor: '#1a1a2e', borderRadius: R.xl, padding: 24, width: '100%', maxWidth: 360, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  alertTitle: { fontSize: 18, fontWeight: '800', color: C.tp, marginBottom: 14 },
  alertPhoto: { width: '100%', height: 140, borderRadius: R.md, marginBottom: 14, backgroundColor: C.glass },
  alertCard: { width: '100%', backgroundColor: C.glass, borderRadius: R.lg, padding: 16, borderWidth: 1, borderColor: C.glassB, marginBottom: 14 },
  vLabel: { fontSize: 11, fontWeight: '600', color: C.tm, marginBottom: 2 },
  vName: { fontSize: 18, fontWeight: '700', color: C.tp },
  mLabel: { fontSize: 11, color: C.tm, marginBottom: 2 },
  mVal: { fontSize: 14, fontWeight: '600', color: C.tp },
  alertBtn: { flex: 1, paddingVertical: 14, borderRadius: R.lg, alignItems: 'center' },
});
