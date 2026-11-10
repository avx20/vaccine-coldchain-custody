import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ActivityIndicator,
} from 'react-native';
import { initDatabase } from './src/services/database';
import { DriverScreen } from './src/screens/DriverScreen';
import { ClinicScreen } from './src/screens/ClinicScreen';

export default function App() {
  const [activeTab, setActiveTab] = useState<'DRIVER' | 'CLINIC'>('DRIVER');
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    try {
      initDatabase();
      setIsReady(true);
    } catch (e) {
      console.error('Failed to init SQLite DB:', e);
      setIsReady(true);
    }
  }, []);

  if (!isReady) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#38bdf8" />
        <Text style={styles.loadingText}>Initializing Offline Vault...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle="light-content" />

      {/* App Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.appTitle}>ColdChain Guard</Text>
          <Text style={styles.appSubtitle}>Offline Vaccine Custody Handshake</Text>
        </View>
        <View style={styles.networkIndicator}>
          <View style={styles.networkDot} />
          <Text style={styles.networkText}>DEAD ZONE</Text>
        </View>
      </View>

      {/* Role / Mode Switcher */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'DRIVER' && styles.tabBtnActiveDriver]}
          onPress={() => setActiveTab('DRIVER')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'DRIVER' && styles.tabBtnTextActive]}>
            🚚 Driver Mode
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'CLINIC' && styles.tabBtnActiveClinic]}
          onPress={() => setActiveTab('CLINIC')}
        >
          <Text style={[styles.tabBtnText, activeTab === 'CLINIC' && styles.tabBtnTextActive]}>
            🏥 Clinic Mode
          </Text>
        </TouchableOpacity>
      </View>

      {/* Screen Body */}
      <View style={styles.body}>
        {activeTab === 'DRIVER' ? <DriverScreen /> : <ClinicScreen />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0b0f19',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: '#0b0f19',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#94a3b8',
    marginTop: 12,
    fontSize: 14,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  appTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#ffffff',
  },
  appSubtitle: {
    fontSize: 11,
    color: '#64748b',
    marginTop: 1,
  },
  networkIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1e293b',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    gap: 6,
  },
  networkDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#f59e0b',
  },
  networkText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  tabBar: {
    flexDirection: 'row',
    padding: 12,
    gap: 10,
    backgroundColor: '#0b0f19',
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: '#151d30',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#233152',
  },
  tabBtnActiveDriver: {
    backgroundColor: '#0284c7',
    borderColor: '#38bdf8',
  },
  tabBtnActiveClinic: {
    backgroundColor: '#059669',
    borderColor: '#34d399',
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#94a3b8',
  },
  tabBtnTextActive: {
    color: '#ffffff',
  },
  body: {
    flex: 1,
  },
});
