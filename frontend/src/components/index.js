import React from 'react';
import { View, Text, TextInput, TouchableOpacity, ActivityIndicator, StyleSheet, Image } from 'react-native';
import { C, R } from '../utils/theme';

export const GlassCard = ({ children, style }) => (
  <View style={[s.card, style]}>{children}</View>
);

export const Input = ({ label, error, ...props }) => (
  <View style={{ marginBottom: 14 }}>
    {label ? <Text style={s.label}>{label}</Text> : null}
    <TextInput style={[s.input, error ? s.inputErr : null]} placeholderTextColor={C.tm} autoCapitalize="none" {...props} />
    {error ? <Text style={s.errText}>{error}</Text> : null}
  </View>
);

export const Btn = ({ title, onPress, loading, disabled, color, style }) => (
  <TouchableOpacity
    style={[s.btn, { backgroundColor: color || C.indigo600 }, (loading || disabled) && s.btnOff, style]}
    onPress={onPress} disabled={loading || disabled} activeOpacity={0.85}
  >
    {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.btnTxt}>{title}</Text>}
  </TouchableOpacity>
);

export const BtnOutline = ({ title, onPress, style, textStyle }) => (
  <TouchableOpacity style={[s.btnOut, style]} onPress={onPress} activeOpacity={0.8}>
    <Text style={[s.btnOutTxt, textStyle]}>{title}</Text>
  </TouchableOpacity>
);

export const Badge = ({ label, type = 'default' }) => {
  const map = {
    approved: { bg: 'rgba(34,197,94,0.15)',  bc: 'rgba(34,197,94,0.3)',  tc: C.green  },
    denied:   { bg: 'rgba(239,68,68,0.15)',  bc: 'rgba(239,68,68,0.3)',  tc: C.red    },
    pending:  { bg: 'rgba(245,158,11,0.15)', bc: 'rgba(245,158,11,0.3)', tc: C.amber  },
    indigo:   { bg: 'rgba(99,102,241,0.15)', bc: 'rgba(99,102,241,0.3)', tc: C.indigo300 },
    default:  { bg: 'rgba(148,163,184,0.15)', bc: 'rgba(148,163,184,0.3)', tc: C.ts },
  };
  const m = map[type] || map.default;
  return (
    <View style={[s.badge, { backgroundColor: m.bg, borderColor: m.bc }]}>
      <Text style={[s.badgeTxt, { color: m.tc }]}>{label}</Text>
    </View>
  );
};

export const Av = ({ initials, size = 42, color = C.indigo700 }) => (
  <View style={{ width: size, height: size, borderRadius: size * 0.33, backgroundColor: color, alignItems: 'center', justifyContent: 'center' }}>
    <Text style={{ color: '#fff', fontWeight: '700', fontSize: size * 0.35 }}>{initials}</Text>
  </View>
);

export const StatCard = ({ value, label, color }) => (
  <View style={s.stat}>
    <Text style={[s.statV, { color: color || C.tp }]}>{value}</Text>
    <Text style={s.statL}>{label}</Text>
  </View>
);

export const Header = ({ title, onBack }) => (
  <View style={s.hdr}>
    {onBack ? (
      <TouchableOpacity onPress={onBack} style={s.back}>
        <Text style={{ color: C.tp, fontSize: 18 }}>←</Text>
      </TouchableOpacity>
    ) : null}
    <Text style={s.hdrTxt}>{title}</Text>
  </View>
);

export const LogRow = ({ visitorName, flat, purpose, time, status, photoUrl }) => {
  const bc = status === 'approved' ? C.green : status === 'denied' ? C.red : status === 'auto_approved' ? C.green : status === 'expired' ? C.ts : C.amber;
  const statusLabel = status === 'approved' ? '✓ Allowed' : status === 'denied' ? '✕ Denied' : status === 'auto_approved' ? '⚡ Auto' : status === 'expired' ? '⏰ Expired' : '⏳ Pending';
  return (
    <View style={[s.row, { borderLeftColor: bc }]}>
      {photoUrl ? (
        <Image source={{ uri: photoUrl }} style={s.rowThumb} />
      ) : (
        <View style={[s.rowThumb, { backgroundColor: 'rgba(99,102,241,0.15)', alignItems: 'center', justifyContent: 'center' }]}>
          <Text style={{ fontSize: 10, fontWeight: '700', color: C.indigo300 }}>{(visitorName || '?')[0].toUpperCase()}</Text>
        </View>
      )}
      <View style={{ flex: 1, marginLeft: 10 }}>
        <Text style={s.rowName}>{visitorName}</Text>
        <Text style={s.rowMeta}>{flat} · {purpose}{time ? ' · ' + time : ''}</Text>
      </View>
      <Badge label={statusLabel} type={status === 'auto_approved' ? 'approved' : status || 'pending'} />
    </View>
  );
};

const s = StyleSheet.create({
  card:   { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB, borderRadius: R.xl, padding: 20 },
  label:  { fontSize: 11, fontWeight: '700', color: C.ts, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 },
  input:  { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: R.md, paddingHorizontal: 16, paddingVertical: 13, color: C.tp, fontSize: 15 },
  inputErr: { borderColor: C.red },
  errText:  { color: C.red, fontSize: 12, marginTop: 4 },
  btn:    { borderRadius: R.lg, padding: 16, alignItems: 'center', justifyContent: 'center' },
  btnOff: { opacity: 0.6 },
  btnTxt: { color: '#fff', fontSize: 15, fontWeight: '600' },
  btnOut: { backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: R.lg, padding: 16, alignItems: 'center' },
  btnOutTxt: { color: C.tp, fontSize: 15, fontWeight: '600' },
  badge:  { borderWidth: 1, borderRadius: R.full, paddingHorizontal: 10, paddingVertical: 4 },
  badgeTxt: { fontSize: 11, fontWeight: '700' },
  stat:   { flex: 1, backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', borderRadius: R.lg, padding: 14 },
  statV:  { fontSize: 24, fontWeight: '700', marginBottom: 2 },
  statL:  { fontSize: 11, color: C.tm, fontWeight: '500' },
  hdr:    { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  back:   { width: 36, height: 36, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  hdrTxt: { fontSize: 18, fontWeight: '700', color: C.tp },
  row:    { flexDirection: 'row', alignItems: 'center', padding: 14, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: R.lg, marginBottom: 8, borderLeftWidth: 3 },
  rowName: { fontSize: 14, fontWeight: '600', color: C.tp, marginBottom: 2 },
  rowMeta: { fontSize: 12, color: C.tm },
  rowThumb: { width: 40, height: 40, borderRadius: 12, resizeMode: 'cover' },
});
