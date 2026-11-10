import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { VaccineBoxRecord, ChallengeMessage, SignedOfferMessage, CountersignedReceiptMessage } from '../types';
import { getBoxesForCustodian, getDeviceIdentity, updateBoxCustody } from '../services/database';
import { packForQR, unpackFromQR } from '../services/encoding';
import { sign, canonicalJson, sha256 } from '../services/crypto';
import { QRCodeView } from '../components/QRCodeView';
import { QRScannerModal } from '../components/QRScannerModal';

export const DriverScreen: React.FC = () => {
  const [driverIdentity, setDriverIdentity] = useState<any>(null);
  const [boxes, setBoxes] = useState<VaccineBoxRecord[]>([]);
  const [selectedBox, setSelectedBox] = useState<VaccineBoxRecord | null>(null);
  const [currentTemp, setCurrentTemp] = useState(4.2);

  // Transfer Wizard State
  const [transferStep, setTransferStep] = useState<0 | 1 | 2 | 3>(0);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'CHALLENGE' | 'RECEIPT'>('CHALLENGE');
  const [signedOfferQR, setSignedOfferQR] = useState('');
  const [lastOfferSig, setLastOfferSig] = useState('');
  const [activeClinicId, setActiveClinicId] = useState('');

  const reloadData = () => {
    try {
      const id = getDeviceIdentity('DRIVER');
      setDriverIdentity(id);
      const list = getBoxesForCustodian(id.deviceId);
      setBoxes(list);
      if (list.length > 0 && !selectedBox) {
        setSelectedBox(list[0]);
      }
    } catch (e: any) {
      console.error('Error loading driver data:', e);
    }
  };

  useEffect(() => {
    reloadData();
  }, []);

  const handleStartTransfer = (box: VaccineBoxRecord) => {
    setSelectedBox(box);
    setScannerMode('CHALLENGE');
    setScannerOpen(true);
  };

  const handleScannedPayload = (qrData: string) => {
    if (scannerMode === 'CHALLENGE') {
      // Step 1: Process Clinic Challenge QR
      try {
        const challenge = unpackFromQR<ChallengeMessage>(qrData);
        if (challenge.t !== 'CHALLENGE') {
          Alert.alert('Invalid QR', 'Scanned QR code is not a clinic challenge.');
          return;
        }

        const now = Math.floor(Date.now() / 1000);
        if (now > challenge.exp) {
          Alert.alert('Expired QR', 'The clinic challenge QR has expired. Ask the clinic to refresh it.');
          return;
        }

        setActiveClinicId(challenge.cid);

        // Step 2: Generate Driver Signed Offer
        const latestBlock = selectedBox!.history[selectedBox!.history.length - 1];
        const isExcursion = currentTemp < selectedBox!.minTempCelsius || currentTemp > selectedBox!.maxTempCelsius;

        const payload = {
          v: 1 as const,
          t: 'OFFER' as const,
          did: driverIdentity.deviceId,
          dpk: driverIdentity.publicKeyHex,
          bid: selectedBox!.boxId,
          prevHash: latestBlock.blockHash,
          nonce: challenge.nonce,
          temp: {
            celsius: currentTemp,
            timestamp: now,
            isExcursion,
            sensorId: 'MOBILE_THERM_01',
          },
          ts: now,
        };

        const serialized = new TextEncoder().encode(canonicalJson(payload));
        const driverSignature = sign(serialized, driverIdentity.privateKeyHex);

        const offerMessage: SignedOfferMessage = {
          payload,
          sig: driverSignature,
        };

        const qrString = packForQR(offerMessage);
        setSignedOfferQR(qrString);
        setLastOfferSig(driverSignature);
        setTransferStep(2);
      } catch (e: any) {
        Alert.alert('Scan Error', `Could not decode challenge payload: ${e.message}`);
      }
    } else if (scannerMode === 'RECEIPT') {
      // Step 3: Process Clinic Countersigned Receipt QR
      try {
        const receipt = unpackFromQR<CountersignedReceiptMessage>(qrData);
        if (receipt.payload.t !== 'RECEIPT') {
          Alert.alert('Invalid QR', 'Scanned QR code is not a clinic receipt.');
          return;
        }

        // Verify receipt references our offer signature hash
        const expectedSigHash = sha256(lastOfferSig);
        if (receipt.payload.offerSigHash !== expectedSigHash) {
          Alert.alert('Handshake Error', 'Receipt does not match the offer signature hash.');
          return;
        }

        // Commit transfer to SQLite
        const now = Math.floor(Date.now() / 1000);
        updateBoxCustody(selectedBox!.boxId, receipt.payload.cid, 'TRANSFERRED', {
          boxId: selectedBox!.boxId,
          previousBlockHash: selectedBox!.history[selectedBox!.history.length - 1].blockHash,
          blockHash: sha256(`${selectedBox!.boxId}|${now}|${receipt.payload.cid}`),
          fromCustodianId: driverIdentity.deviceId,
          toCustodianId: receipt.payload.cid,
          temperature: {
            celsius: currentTemp,
            timestamp: now,
            isExcursion: currentTemp < 2.0 || currentTemp > 8.0,
            sensorId: 'MOBILE_THERM_01',
          },
          driverSignature: lastOfferSig,
          clinicSignature: receipt.sig,
          timestamp: now,
        });

        Alert.alert(
          '🎉 Handshake Complete',
          `Custody of box ${selectedBox!.boxId} successfully transferred to ${receipt.payload.cid} with zero internet!`,
          [{ text: 'OK', onPress: () => { setTransferStep(0); reloadData(); } }]
        );
      } catch (e: any) {
        Alert.alert('Verification Failed', `Could not verify clinic receipt: ${e.message}`);
      }
    }
  };

  return (
    <ScrollView style={styles.container}>
      {/* Identity Banner */}
      <View style={styles.driverBanner}>
        <View>
          <Text style={styles.driverTitle}>🚚 Driver Mode</Text>
          <Text style={styles.driverSub}>{driverIdentity?.deviceId || 'Loading...'} • Cold Truck</Text>
        </View>
        <View style={styles.airGapBadge}>
          <Text style={styles.airGapText}>AIR-GAPPED OFFLINE</Text>
        </View>
      </View>

      {/* Temperature Telemetry Card */}
      <View style={styles.tempCard}>
        <View style={styles.tempHeader}>
          <Text style={styles.tempTitle}>Carton Refrigerator Sensor</Text>
          <Text
            style={[
              styles.tempStatus,
              { color: currentTemp < 2.0 || currentTemp > 8.0 ? '#ef4444' : '#34d399' },
            ]}
          >
            {currentTemp < 2.0 || currentTemp > 8.0 ? '⚠️ EXCURSION ALERT' : 'SAFE RANGE (2-8°C)'}
          </Text>
        </View>
        <Text style={styles.tempValue}>{currentTemp.toFixed(1)}°C</Text>
        <View style={styles.tempButtons}>
          <TouchableOpacity
            style={styles.tempBtn}
            onPress={() => setCurrentTemp(parseFloat((currentTemp - 0.5).toFixed(1)))}
          >
            <Text style={styles.tempBtnText}>-0.5°C</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tempBtn, styles.tempResetBtn]}
            onPress={() => setCurrentTemp(4.2)}
          >
            <Text style={styles.tempBtnText}>Reset (4.2°C)</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.tempBtn}
            onPress={() => setCurrentTemp(parseFloat((currentTemp + 0.5).toFixed(1)))}
          >
            <Text style={styles.tempBtnText}>+0.5°C</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Handshake Flow active */}
      {transferStep === 2 && (
        <View style={styles.wizardCard}>
          <QRCodeView
            value={signedOfferQR}
            stepLabel="Step 2: Driver Signed Offer"
            subtitle="Show this screen to the Clinic Staff to scan."
            accentColor="#38bdf8"
          />

          <TouchableOpacity
            style={styles.nextStepBtn}
            onPress={() => {
              setScannerMode('RECEIPT');
              setScannerOpen(true);
            }}
          >
            <Text style={styles.nextStepBtnText}>Scan Clinic's Receipt QR (Step 3) ▶</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.cancelBtn}
            onPress={() => setTransferStep(0)}
          >
            <Text style={styles.cancelBtnText}>Cancel Handshake</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Carton Inventory */}
      <Text style={styles.sectionTitle}>Vaccine Cartons in Vehicle Custody ({boxes.length})</Text>

      {boxes.map((item) => (
        <View key={item.boxId} style={styles.boxCard}>
          <View style={styles.boxHeader}>
            <Text style={styles.boxType}>{item.vaccineType}</Text>
            <View style={[styles.statusPill, { backgroundColor: item.leaseStatus === 'ACTIVE' ? '#05966920' : '#d9770620' }]}>
              <Text style={[styles.statusPillText, { color: item.leaseStatus === 'ACTIVE' ? '#34d399' : '#fbbf24' }]}>
                {item.leaseStatus}
              </Text>
            </View>
          </View>

          <Text style={styles.boxMeta}>Carton ID: {item.boxId}</Text>
          <Text style={styles.boxMeta}>Batch: {item.batchNumber} • Blocks: {item.history.length}</Text>

          {item.leaseStatus === 'ACTIVE' && (
            <TouchableOpacity
              style={styles.transferBtn}
              onPress={() => handleStartTransfer(item)}
            >
              <Text style={styles.transferBtnText}>🤝 Transfer Custody via QR</Text>
            </TouchableOpacity>
          )}
        </View>
      ))}

      {/* QR Scanner Modal */}
      <QRScannerModal
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleScannedPayload}
        title={scannerMode === 'CHALLENGE' ? 'Step 1: Scan Clinic Challenge' : 'Step 3: Scan Clinic Receipt'}
        instructions={
          scannerMode === 'CHALLENGE'
            ? "Point camera at the Clinic's challenge QR code to begin optical handshake."
            : "Point camera at the Clinic's countersigned receipt QR code to finalize handover."
        }
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0f19',
    padding: 16,
  },
  driverBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#151d30',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#233152',
  },
  driverTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#38bdf8',
  },
  driverSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  airGapBadge: {
    backgroundColor: '#f59e0b20',
    borderColor: '#f59e0b',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  airGapText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  tempCard: {
    backgroundColor: '#151d30',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#233152',
  },
  tempHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  tempTitle: {
    color: '#94a3b8',
    fontSize: 12,
  },
  tempStatus: {
    fontSize: 11,
    fontWeight: '700',
  },
  tempValue: {
    fontSize: 32,
    fontWeight: '800',
    color: '#ffffff',
    marginBottom: 12,
  },
  tempButtons: {
    flexDirection: 'row',
    gap: 8,
  },
  tempBtn: {
    flex: 1,
    backgroundColor: '#1e293b',
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  tempResetBtn: {
    backgroundColor: '#0284c7',
  },
  tempBtnText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#94a3b8',
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  boxCard: {
    backgroundColor: '#151d30',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#233152',
  },
  boxHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  boxType: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  boxMeta: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 2,
  },
  transferBtn: {
    backgroundColor: '#0284c7',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 12,
  },
  transferBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13,
  },
  wizardCard: {
    marginBottom: 20,
  },
  nextStepBtn: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  nextStepBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  cancelBtn: {
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  cancelBtnText: {
    color: '#ef4444',
    fontSize: 12,
    fontWeight: '600',
  },
});
