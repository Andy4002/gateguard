import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { C } from '../utils/theme';

import LoginScreen    from '../screens/Auth/LoginScreen';
import RegisterScreen from '../screens/Auth/RegisterScreen';
import OwnerHomeScreen from '../screens/Owner/OwnerHomeScreen';
import { ApprovalsScreen, MembersScreen, GuardsScreen, OwnerLogsScreen, KnownPersonsScreen } from '../screens/Owner/OwnerScreens';
import { GuardHomeScreen, LogVisitorScreen, GuardHistoryScreen } from '../screens/Guard/GuardScreens';
import { MemberHomeScreen, MemberHistoryScreen, MemberProfileScreen } from '../screens/Member/MemberScreens';

const Stack = createNativeStackNavigator();
const opts  = { headerShown: false, contentStyle: { backgroundColor: C.bg }, animation: 'slide_from_right' };

function AuthStack()   { return <Stack.Navigator screenOptions={opts}><Stack.Screen name="Login" component={LoginScreen} /><Stack.Screen name="Register" component={RegisterScreen} /></Stack.Navigator>; }
function OwnerStack()  { return <Stack.Navigator screenOptions={opts}><Stack.Screen name="OwnerHome"  component={OwnerHomeScreen}  /><Stack.Screen name="Approvals"  component={ApprovalsScreen}  /><Stack.Screen name="Members"    component={MembersScreen}    /><Stack.Screen name="Guards"     component={GuardsScreen}     /><Stack.Screen name="OwnerLogs"  component={OwnerLogsScreen}  /><Stack.Screen name="KnownPersons" component={KnownPersonsScreen} /></Stack.Navigator>; }
function GuardStack()  { return <Stack.Navigator screenOptions={opts}><Stack.Screen name="GuardHome"  component={GuardHomeScreen}  /><Stack.Screen name="LogVisitor" component={LogVisitorScreen} /><Stack.Screen name="GuardHistory" component={GuardHistoryScreen} /></Stack.Navigator>; }
function MemberStack() { return <Stack.Navigator screenOptions={opts}><Stack.Screen name="MemberHome"    component={MemberHomeScreen}    /><Stack.Screen name="MemberHistory" component={MemberHistoryScreen} /><Stack.Screen name="MemberProfile" component={MemberProfileScreen} /></Stack.Navigator>; }

export default function RootNavigator() {
  const { user, loading } = useAuth();
  if (loading) return <View style={{ flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.indigo400} size="large" /></View>;
  if (!user)               return <AuthStack />;
  if (user.role === 'owner')  return <OwnerStack />;
  if (user.role === 'guard')  return <GuardStack />;
  if (user.role === 'member') return <MemberStack />;
  return <AuthStack />;
}
