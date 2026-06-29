import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, RefreshControl, Alert, Modal, TextInput, ActivityIndicator, Image, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { adminAPI, visitorAPI } from '../../services/api';
import { Header, Av, Badge, Btn, BtnOutline, LogRow } from '../../components';
import { C, R } from '../../utils/theme';

const RELATIONS = [
  { value: 'family', label: 'Family', icon: '👨‍👩‍👧‍👦' },
  { value: 'guest', label: 'Guest', icon: '🧑' },
  { value: 'staff', label: 'Staff', icon: '🧹' },
  { value: 'technician', label: 'Technician', icon: '🔧' },
  { value: 'worker', label: 'Worker', icon: '👷' },
  { value: 'other', label: 'Other', icon: '👤' },
];

// ─── Approvals ───────────────────────────────────────────────────────────────
export function ApprovalsScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const r = await adminAPI.getPending(); setData(r.data.data); }
    catch (_) {} finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const approve = (item) => Alert.alert('Approve', `Approve ${item.name}?`, [{ text: 'Cancel', style: 'cancel' }, { text: 'Approve', onPress: async () => { await adminAPI.approveUser(item._id); setData(d => d.filter(u => u._id !== item._id)); } }]);
  const reject  = (item) => Alert.alert('Reject',  `Reject ${item.name}?`,  [{ text: 'Cancel', style: 'cancel' }, { text: 'Reject', style: 'destructive', onPress: async () => { await adminAPI.rejectUser(item._id);  setData(d => d.filter(u => u._id !== item._id)); } }]);

  return (
    <SafeAreaView style={s.safe}>
      <Header title="Pending Approvals" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <FlatList data={data} keyExtractor={i => i._id} contentContainerStyle={s.list}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.indigo400} />}
          ListEmptyComponent={<View style={s.empty}><Text style={{ fontSize: 36 }}>✅</Text><Text style={s.emptyTxt}>No pending approvals</Text></View>}
          renderItem={({ item }) => (
            <View style={s.card}>
              <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                <Av initials={item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()} size={44} />
                <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
                  <Text style={s.cardName}>{item.name}</Text>
                  <Text style={s.cardEmail}>{item.email}</Text>
                </View>
                <Badge label={item.role} type="indigo" />
              </View>
              <Text style={s.cardInfo}>Code: <Text style={{ color: C.indigo300, fontWeight: '700' }}>{item.societyCode}</Text>  ·  {new Date(item.createdAt).toLocaleDateString()}</Text>
              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <TouchableOpacity style={[s.btn, s.btnR]} onPress={() => reject(item)}><Text style={{ color: C.red, fontSize: 13, fontWeight: '600' }}>Deny</Text></TouchableOpacity>
                <View style={{ width: 8 }} />
                <TouchableOpacity style={[s.btn, s.btnG]} onPress={() => approve(item)}><Text style={{ color: C.green, fontSize: 13, fontWeight: '600' }}>Approve</Text></TouchableOpacity>
              </View>
            </View>
          )}
        />
      }
    </SafeAreaView>
  );
}

// ─── Members ─────────────────────────────────────────────────────────────────
export function MembersScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [target, setTarget] = useState(null);
  const [flat, setFlat] = useState('');
  const [saving, setSaving] = useState(false);
  const COLORS = [C.indigo700, '#15803d', '#b45309', '#0369a1', '#7c3aed'];

  const load = useCallback(async () => {
    try { const r = await adminAPI.getMembers(); setData(r.data.data); }
    catch (_) {} finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!flat.trim()) { Alert.alert('Error', 'Enter a flat number'); return; }
    setSaving(true);
    try { await adminAPI.assignFlat(target._id, flat); setTarget(null); setFlat(''); load(); }
    catch (e) { Alert.alert('Error', e.response?.data?.message || 'Failed'); }
    finally { setSaving(false); }
  };

  return (
    <SafeAreaView style={s.safe}>
      <Header title="Members" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <FlatList data={data} keyExtractor={i => i._id} contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={s.emptyTxt}>No approved members yet</Text>}
          renderItem={({ item, index }) => (
            <View style={s.row}>
              <Av initials={item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()} size={44} color={COLORS[index % COLORS.length]} />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.cardName}>{item.name}</Text>
                <Text style={s.cardEmail}>{item.email}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: C.indigo400 }}>{item.flatNumber || '—'}</Text>
                <TouchableOpacity style={s.editBtn} onPress={() => { setTarget(item); setFlat(item.flatNumber || ''); }}>
                  <Text style={{ fontSize: 11, color: C.indigo400 }}>Edit Flat</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        />
      }
      <Modal visible={!!target} transparent animationType="slide">
        <View style={s.modalBg}>
          <View style={s.modalBox}>
            <Text style={s.modalTitle}>Assign Flat</Text>
            <Text style={{ fontSize: 13, color: C.tm, marginBottom: 20 }}>Assigning to: {target?.name}</Text>
            <TextInput style={s.modalInput} value={flat} onChangeText={setFlat} placeholder="e.g. A-101" placeholderTextColor={C.tm} autoCapitalize="characters" autoFocus />
            <View style={{ flexDirection: 'row' }}>
              <View style={{ flex: 1 }}><BtnOutline title="Cancel" onPress={() => setTarget(null)} /></View>
              <View style={{ width: 10 }} />
              <View style={{ flex: 1 }}><Btn title="Assign" onPress={save} loading={saving} /></View>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// ─── Guards ──────────────────────────────────────────────────────────────────
export function GuardsScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const r = await adminAPI.getGuards(); setData(r.data.data); } catch (_) {} finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <SafeAreaView style={s.safe}>
      <Header title="Security Guards" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <FlatList data={data} keyExtractor={i => i._id} contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={s.emptyTxt}>No active guards yet</Text>}
          renderItem={({ item }) => (
            <View style={s.row}>
              <Av initials={item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()} size={44} color="#374151" />
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={s.cardName}>{item.name}</Text>
                <Text style={s.cardEmail}>{item.email}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Badge label="Active" type="approved" />
                <Text style={{ fontSize: 11, color: C.tm, marginTop: 4 }}>{item.gateAssigned}</Text>
              </View>
            </View>
          )}
        />
      }
    </SafeAreaView>
  );
}

// ─── Owner Logs ──────────────────────────────────────────────────────────────
export function OwnerLogsScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => { try { const r = await visitorAPI.getLogs({ limit: 50 }); setData(r.data.data); } catch (_) {} finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  return (
    <SafeAreaView style={s.safe}>
      <Header title="All Visitor Logs" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <FlatList data={data} keyExtractor={i => i._id} contentContainerStyle={s.list}
          ListEmptyComponent={<Text style={s.emptyTxt}>No visitor logs yet</Text>}
          refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.indigo400} />}
          renderItem={({ item }) => <LogRow visitorName={item.visitorName} flat={item.flatNumber} purpose={item.purpose} time={new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} status={item.status} photoUrl={item.photoUrl} />}
        />
      }
    </SafeAreaView>
  );
}

// ─── Known Persons (Auto-Access) ─────────────────────────────────────────────
export function KnownPersonsScreen({ navigation }) {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [relation, setRelation] = useState('');
  const [flatNumber, setFlatNumber] = useState('');
  const [isAutoAccess, setIsAutoAccess] = useState(true);
  const [faceImage, setFaceImage] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try { const r = await adminAPI.getKnownPersons(); setData(r.data.data); }
    catch (_) {} finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const pickImage = async (useCamera) => {
    try {
      if (useCamera) {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission', 'Camera access needed'); return; }
        const result = await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
        if (!result.canceled && result.assets[0]?.base64) {
          setFaceImage({ uri: result.assets[0].uri, base64: result.assets[0].base64 });
        }
      } else {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== 'granted') { Alert.alert('Permission', 'Gallery access needed'); return; }
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: true,
          aspect: [1, 1],
          quality: 0.7,
          base64: true,
        });
        if (!result.canceled && result.assets[0]?.base64) {
          setFaceImage({ uri: result.assets[0].uri, base64: result.assets[0].base64 });
        }
      }
    } catch (err) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const addPerson = async () => {
    if (!name.trim() || !relation || !flatNumber.trim()) {
      Alert.alert('Error', 'Name, relation, and flat number are required');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        relation,
        flatNumber: flatNumber.trim().toUpperCase(),
        isAutoAccess,
        faceImageBase64: faceImage?.base64 || null,
      };
      const res = await adminAPI.addKnownPerson(payload);
      Alert.alert(
        res.data.faceEnrolled ? 'Added!' : 'Added (No Face)',
        res.data.faceEnrolled
          ? 'Person added with face data. They will be auto-approved at the gate.'
          : 'Person added but face enrollment failed. Check that the face service is running.'
      );
      setShowAdd(false);
      setName(''); setRelation(''); setFlatNumber(''); setIsAutoAccess(true); setFaceImage(null);
      load();
    } catch (e) {
      console.log('[addPerson] ❌ Error:', e.message, e.code, e.stack?.substring(0, 300));
      console.log('[addPerson] ❌ response:', JSON.stringify(e.response || 'no response'));
      const msg = e.response?.data?.message || e.message || 'Failed to add person';
      Alert.alert('Error', msg);
    } finally {
      setSaving(false);
    }
  };

  const removePerson = (item) => {
    Alert.alert('Remove', `Remove ${item.name} from auto-access?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: async () => {
        try { await adminAPI.deleteKnownPerson(item._id); load(); }
        catch (_) { Alert.alert('Error', 'Failed to remove'); }
      }},
    ]);
  };

  const toggleAutoAccess = async (item) => {
    try {
      await adminAPI.updateKnownPerson(item._id, { isAutoAccess: !item.isAutoAccess });
      load();
    } catch (_) { Alert.alert('Error', 'Failed to update'); }
  };

  return (
    <SafeAreaView style={s.safe}>
      <Header title="Auto-Access Persons" onBack={() => navigation.goBack()} />
      {loading ? <View style={s.center}><ActivityIndicator color={C.indigo400} /></View> :
        <View style={{ flex: 1 }}>
          <FlatList
            data={data}
            keyExtractor={i => i._id}
            contentContainerStyle={s.list}
            ListEmptyComponent={<View style={s.empty}><Text style={{ fontSize: 36 }}>👤</Text><Text style={s.emptyTxt}>No auto-access persons yet.{"\n"}Add family, guests, or staff for face-based entry.</Text></View>}
            ListHeaderComponent={
              <TouchableOpacity style={s.addBtn} onPress={() => setShowAdd(true)} activeOpacity={0.85}>
                <Text style={{ color: '#fff', fontSize: 15, fontWeight: '600' }}>＋ Add Person</Text>
              </TouchableOpacity>
            }
            renderItem={({ item }) => (
              <View style={s.personRow}>
                {item.faceImagePath ? (
                  <View style={[s.faceThumb, { backgroundColor: C.indigo700 }]}>
                    <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                      {item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                ) : (
                  <View style={[s.faceThumb, { backgroundColor: '#374151' }]}>
                    <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>
                      {item.name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={s.cardName}>{item.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 3 }}>
                    <Badge label={item.relation} type="indigo" />
                    <Text style={{ fontSize: 11, color: C.tm, marginLeft: 8 }}>Flat {item.flatNumber}</Text>
                  </View>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <TouchableOpacity onPress={() => toggleAutoAccess(item)} style={[s.autoBadge, item.isAutoAccess && s.autoBadgeOn]}>
                    <Text style={{ fontSize: 11, fontWeight: '700', color: item.isAutoAccess ? C.green : C.tm }}>
                      {item.isAutoAccess ? 'AUTO' : 'MANUAL'}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => removePerson(item)} style={{ marginTop: 6 }}>
                    <Text style={{ fontSize: 11, color: C.red }}>Remove</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          />

          <Modal visible={showAdd} transparent animationType="slide">
            <View style={s.modalBg}>
              <View style={s.addModalBox}>
                <Text style={s.modalTitle}>Add Auto-Access Person</Text>
                <ScrollView showsVerticalScrollIndicator={false}>
                  <Input label="Full Name" value={name} onChangeText={setName} placeholder="e.g. Ravi Kumar" autoCapitalize="words" />
                  <Text style={s.fieldLabel}>RELATION</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginBottom: 14 }}>
                    {RELATIONS.map(r => (
                      <TouchableOpacity key={r.value} style={[s.relChip, relation === r.value && s.relChipSel]} onPress={() => setRelation(r.value)} activeOpacity={0.8}>
                        <Text style={{ fontSize: 14, marginRight: 4 }}>{r.icon}</Text>
                        <Text style={[s.relChipTxt, relation === r.value && s.relChipTxtSel]}>{r.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  <Input label="Flat Number" value={flatNumber} onChangeText={setFlatNumber} placeholder="e.g. A-101" autoCapitalize="characters" />

                  <Text style={s.fieldLabel}>FACE PHOTO</Text>
                  {faceImage ? (
                    <View style={{ alignItems: 'center', marginBottom: 10 }}>
                      <Image source={{ uri: faceImage.uri }} style={s.facePreview} />
                      <View style={{ flexDirection: 'row', marginTop: 8 }}>
                        <TouchableOpacity onPress={() => pickImage(true)} style={s.retakeBtn}><Text style={{ fontSize: 11, color: C.indigo400 }}>Retake</Text></TouchableOpacity>
                        <TouchableOpacity onPress={() => pickImage(false)} style={[s.retakeBtn, { marginLeft: 8 }]}><Text style={{ fontSize: 11, color: C.indigo400 }}>Gallery</Text></TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <View style={{ flexDirection: 'row', marginBottom: 14 }}>
                      <TouchableOpacity style={[s.imgBtn, { flex: 1 }]} onPress={() => pickImage(true)} activeOpacity={0.8}>
                        <Text style={{ fontSize: 20, marginBottom: 4 }}>📸</Text>
                        <Text style={{ fontSize: 12, color: C.indigo300 }}>Camera</Text>
                      </TouchableOpacity>
                      <View style={{ width: 10 }} />
                      <TouchableOpacity style={[s.imgBtn, { flex: 1 }]} onPress={() => pickImage(false)} activeOpacity={0.8}>
                        <Text style={{ fontSize: 20, marginBottom: 4 }}>🖼️</Text>
                        <Text style={{ fontSize: 12, color: C.indigo300 }}>Gallery</Text>
                      </TouchableOpacity>
                    </View>
                  )}

                  <TouchableOpacity style={s.autoToggle} onPress={() => setIsAutoAccess(p => !p)} activeOpacity={0.8}>
                    <View style={[s.toggleBox, isAutoAccess && s.toggleBoxOn]}>
                      <Text style={{ fontSize: 11, fontWeight: '700', color: isAutoAccess ? C.green : C.tm }}>
                        {isAutoAccess ? '✓ AUTO-ACCESS' : ' MANUAL APPROVAL'}
                      </Text>
                    </View>
                  </TouchableOpacity>

                  <View style={{ flexDirection: 'row', marginTop: 16 }}>
                    <View style={{ flex: 1 }}><BtnOutline title="Cancel" onPress={() => { setShowAdd(false); setFaceImage(null); }} /></View>
                    <View style={{ width: 10 }} />
                    <View style={{ flex: 1 }}><Btn title="Add Person" onPress={addPerson} loading={saving} /></View>
                  </View>
                </ScrollView>
              </View>
            </View>
          </Modal>
        </View>
      }
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  list: { padding: 20, paddingTop: 0 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', paddingTop: 80 },
  emptyTxt: { color: C.tm, textAlign: 'center', padding: 40 },
  card: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB, borderRadius: R.xl, padding: 18, marginBottom: 12 },
  cardName: { fontSize: 15, fontWeight: '600', color: C.tp },
  cardEmail: { fontSize: 12, color: C.tm, marginTop: 1 },
  cardInfo: { fontSize: 12, color: C.tm, backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: R.md, padding: 10 },
  btn: { flex: 1, padding: 10, borderRadius: R.md, alignItems: 'center', justifyContent: 'center' },
  btnR: { backgroundColor: 'rgba(239,68,68,0.15)', borderWidth: 1, borderColor: 'rgba(239,68,68,0.3)' },
  btnG: { backgroundColor: 'rgba(34,197,94,0.15)', borderWidth: 1, borderColor: 'rgba(34,197,94,0.3)' },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: R.lg, padding: 14, marginBottom: 8 },
  editBtn: { marginTop: 4, backgroundColor: 'rgba(99,102,241,0.15)', borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)', borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end' },
  modalBox: { backgroundColor: '#1a2540', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 28, borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  modalTitle: { fontSize: 20, fontWeight: '700', color: C.tp, marginBottom: 16 },
  modalInput: { backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)', borderRadius: R.md, padding: 14, color: C.tp, fontSize: 18, fontWeight: '700', letterSpacing: 2, marginBottom: 20, textAlign: 'center' },
  addBtn: { backgroundColor: C.indigo600, borderRadius: R.lg, padding: 14, alignItems: 'center', marginBottom: 16 },
  personRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.04)', borderRadius: R.lg, padding: 14, marginBottom: 8 },
  faceThumb: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  autoBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.05)' },
  autoBadgeOn: { borderColor: 'rgba(34,197,94,0.3)', backgroundColor: 'rgba(34,197,94,0.1)' },
  addModalBox: { backgroundColor: '#1a2540', borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, maxHeight: '90%', borderTopWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  fieldLabel: { fontSize: 11, fontWeight: '700', color: C.ts, letterSpacing: 1, marginBottom: 8 },
  relChip: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.05)', margin: 4 },
  relChipSel: { borderColor: C.indigo400, backgroundColor: 'rgba(99,102,241,0.15)' },
  relChipTxt: { fontSize: 12, color: C.ts, fontWeight: '500' },
  relChipTxtSel: { color: C.indigo300, fontWeight: '600' },
  imgBtn: { backgroundColor: C.glass, borderWidth: 1, borderColor: C.glassB, borderRadius: R.xl, padding: 16, alignItems: 'center' },
  facePreview: { width: 100, height: 100, borderRadius: 20, resizeMode: 'cover' },
  retakeBtn: { backgroundColor: 'rgba(99,102,241,0.15)', borderWidth: 1, borderColor: 'rgba(99,102,241,0.3)', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 4 },
  toggleBox: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.full, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)', backgroundColor: 'rgba(255,255,255,0.05)' },
  toggleBoxOn: { borderColor: 'rgba(34,197,94,0.3)', backgroundColor: 'rgba(34,197,94,0.1)' },
  autoToggle: { alignItems: 'center', marginVertical: 10 },
});

function Input({ label, value, onChangeText, placeholder, error, autoCapitalize }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={{ fontSize: 11, fontWeight: '700', color: C.ts, textTransform: 'uppercase', letterSpacing: 0.8, marginBottom: 6 }}>{label}</Text> : null}
      <TextInput
        style={{ backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: error ? C.red : 'rgba(255,255,255,0.12)', borderRadius: R.md, paddingHorizontal: 16, paddingVertical: 13, color: C.tp, fontSize: 15 }}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={C.tm}
        autoCapitalize={autoCapitalize || 'none'}
      />
      {error ? <Text style={{ color: C.red, fontSize: 12, marginTop: 4 }}>{error}</Text> : null}
    </View>
  );
}
