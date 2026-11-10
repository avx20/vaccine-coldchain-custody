import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ScrollView,
} from 'react-native';
import { VaccineBoxRecord, ChallengeMessage, SignedOfferMessage, CountersignedReceiptMessage } from '../types';
import { getBoxesForCustodian, getDeviceIdentity, updateBoxCustody } from '../services/database';
import { packForQR, unpackFromQR } from '../services/encoding';
import { sign, verify, canonicalJson, sha256, generateNonce } from '../services/crypto';
import { QRCodeView } from '../components/QRCodeView';
import { QRScannerModal } from '../components/QRScannerModal';

export const ClinicScreen: React.FC = () => {
  const [clinicIdentity, setClinicIdentity] = useState<any>(null);
  const [boxes, setBoxes] = useState<VaccineBoxRecord[]>([]);

  // Handshake Wizard State
  const [wizardStep, setWizardStep] = useState<0 | 1 | 2 | 3>(0);
  const [activeNonce, setActiveNonce] = useState('');
  const [challengeQR, setChallengeQR] = useState('');
  const [receiptQR, setReceiptQR] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [lastScannedOffer, setLastScannedOffer] = useState<SignedOfferMessage | null>(null);

  const reloadData = () => {
    try {
      const id = getDeviceIdentity('CLINIC');
      setClinicIdentity(id);
      const list = getBoxesForCustodian(id.deviceId);
      setBoxes(list);
    } catch (e: any) {
      console.error('Error loading clinic data:', e);
    }
  };

  useEffect(() => {
    reloadData();
  }, []);

  const handleStartReceive = () => {
    // STEP 1: Generate Fresh Challenge QR
    const nonce = generateNonce(16);
    const now = Math.floor(Date.now() / 1000);

    const message: ChallengeMessage = {
      v: 1,
      t: 'CHALLENGE',
      cid: clinicIdentity.deviceId,
      cpk: clinicIdentity.publicKeyHex,
      nonce,
      exp: now + 60,
    };

    const qr = packForQR(message);
    setActiveNonce(nonce);
    setChallengeQR(qr);
    setWizardStep(1);
  };

  const handleScannedOffer = (qrData: string) => {
    try {
      // STEP 2: Decode and verify Driver's Signed Offer
      const signedOffer = unpackFromQR<SignedOfferMessage>(qrData);
      if (signedOffer.payload.t !== 'OFFER') {
        Alert.alert('Invalid QR', 'Scanned code is not a driver offer.');
        return;
      }

      // Anti-Replay Check (Nonce verification)
      if (signedOffer.payload.nonce !== activeNonce) {
        Alert.alert(
          '🛑 STRIDE Replay Attack Detected',
          `Handshake Rejected: Nonce mismatch. This QR code was generated for a different session or replayed from a screenshot!`,
          [{ text: 'Dismiss', style: 'destructive' }]
        );
        return;
      }

      // Cryptographic Signature Verification (Ed25519)
      const serialized = new TextEncoder().encode(canonicalJson(signedOffer.payload));
      const isSigValid = verify(serialized, signedOffer.sig, signedOffer.payload.dpk);

      if (!isSigValid) {
        Alert.alert(
          '🛑 STRIDE Tamper Detected',
          `Handshake Aborted: Ed25519 digital signature verification failed. Payload data or temperature has been tampered with!`,
          [{ text: 'Dismiss', style: 'destructive' }]
        );
        return;
      }

      // Temperature Excursion Check
      const temp = signedOffer.payload.temp.celsius;
      const isExcursion = temp < 2.0 || temp > 8.0;

      setLastScannedOffer(signedOffer);

      // STEP 3: Generate Countersigned Receipt QR
      const now = Math.floor(Date.now() / 1000);
      const offerSigHash = sha256(signedOffer.sig);

      const receiptPayload = {
        v: 1 as const,
        t: 'RECEIPT' as const,
        cid: clinicIdentity.deviceId,
        bid: signedOffer.payload.bid,
        offerSigHash,
        acceptedAt: now,
        status: 'COMMITTED' as const,
      };

      const serializedReceipt = new TextEncoder().encode(canonicalJson(receiptPayload));
      const clinicCountersig = sign(serializedReceipt, clinicIdentity.privateKeyHex);

      const receiptMessage: CountersignedReceiptMessage = {
        payload: receiptPayload,
        sig: clinicCountersig,
      };

      const qr = packForQR(receiptMessage);
      setReceiptQR(qr);

      // Commit to Clinic's local SQLite database
      updateBoxCustody(signedOffer.payload.bid, clinicIdentity.deviceId, 'ACTIVE', {
        boxId: signedOffer.payload.bid,
        previousBlockHash: signedOffer.payload.prevHash,
        blockHash: sha256(`${signedOffer.payload.bid}|${now}|${clinicIdentity.deviceId}`),
        fromCustodianId: signedOffer.payload.did,
        toCustodianId: clinicIdentity.deviceId,
        temperature: signedOffer.payload.temp,
        driverSignature: signedOffer.sig,
        clinicSignature: clinicCountersig,
        timestamp: now,
      });

      setWizardStep(3);
      reloadData();

      if (isExcursion) {
        Alert.alert(
          '⚠️ Cold-Chain Excursion Warning',
          `Carton accepted, but temperature was recorded at ${temp.toFixed(1)}°C (Outside safe 2.0-8.0°C range). An incident report has been created for cloud audit.`
        );
      }
    } catch (e: any) {
      Alert.alert('Decoding Error', `Could not decode driver offer QR: ${e.message}`);
    }
  };

  return (
    <ScrollView style={styles.container}>
      {/* Identity Banner */}
      <View style={styles.clinicBanner}>
        <View>
          <Text style={styles.clinicTitle}>🏥 Clinic Mode</Text>
          <Text style={styles.clinicSub}>Klinik Kesihatan Long Lamai • {clinicIdentity?.deviceId}</Text>
        </View>
        <View style={styles.deadZoneBadge}>
          <Text style={styles.deadZoneText}>AIR-GAPPED OFFLINE</Text>
        </View>
      </View>

      {/* Receive Shipment Action Card */}
      {wizardStep === 0 && (
        <View style={styles.actionCard}>
          <Text style={styles.actionTitle}>Inbound Cold-Chain Delivery</Text>
          <Text style={styles.actionSub}>
            Ready to receive vaccine cartons from transport driver? Begin the 3-step optical handshake.
          </Text>
          <TouchableOpacity style={styles.startBtn} onPress={handleStartReceive}>
            <Text style={styles.startBtnText}>📥 Receive Shipment via QR (Step 1)</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step 1: Showing Challenge */}
      {wizardStep === 1 && (
        <View style={styles.stepContainer}>
          <QRCodeView
            value={challengeQR}
            stepLabel="Step 1: Clinic Challenge"
            subtitle="Show this challenge QR to the driver's phone camera."
            accentColor="#34d399"
          />

          <TouchableOpacity
            style={styles.scanOfferBtn}
            onPress={() => setScannerOpen(true)}
          >
            <Text style={styles.scanOfferBtnText}>Scan Driver's Signed Offer (Step 2) ▶</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.cancelBtn} onPress={() => setWizardStep(0)}>
            <Text style={styles.cancelBtnText}>Cancel Reception</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step 3: Showing Countersigned Receipt */}
      {wizardStep === 3 && (
        <View style={styles.stepContainer}>
          <View style={styles.successBanner}>
            <Text style={styles.successText}>
              ✅ Offer Verified! Driver signature & nonce confirmed.
            </Text>
          </View>

          <QRCodeView
            value={receiptQR}
            stepLabel="Step 3: Countersigned Receipt"
            subtitle="Show this receipt QR to the driver's phone camera to release custody."
            accentColor="#34d399"
          />

          <TouchableOpacity
            style={styles.doneBtn}
            onPress={() => { setWizardStep(0); reloadData(); }}
          >
            <Text style={styles.doneBtnText}>Finish & View Inventory</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Received Cartons Inventory */}
      <Text style={styles.sectionTitle}>Cartons at Clinic Facility ({boxes.length})</Text>

      {boxes.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>No cartons held yet. Receive a shipment from the driver above.</Text>
        </View>
      ) : (
        boxes.map((item) => (
          <View key={item.boxId} style={styles.boxCard}>
            <View style={styles.boxHeader}>
              <Text style={styles.boxType}>{item.vaccineType}</Text>
              <View style={styles.custodyPill}>
                <Text style={styles.custodyPillText}>IN CLINIC STOCK</Text>
              </View>
            </View>

            <Text style={styles.boxMeta}>Carton ID: {item.boxId}</Text>
            <Text style={styles.boxMeta}>Batch: {item.batchNumber} • Verified Blocks: {item.history.length}</Text>
          </View>
        ))
      )}

      {/* QR Scanner Modal for Step 2 */}
      <QRScannerModal
        visible={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={handleScannedOffer}
        title="Step 2: Scan Driver Signed Offer"
        instructions="Point camera at the driver's phone screen displaying the Step 2 QR code."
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
  clinicBanner: {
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
  clinicTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#34d399',
  },
  clinicSub: {
    fontSize: 12,
    color: '#94a3b8',
    marginTop: 2,
  },
  deadZoneBadge: {
    backgroundColor: '#f59e0b20',
    borderColor: '#f59e0b',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  deadZoneText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#f59e0b',
  },
  actionCard: {
    backgroundColor: '#151d30',
    borderRadius: 16,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#233152',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#ffffff',
    marginBottom: 4,
  },
  actionSub: {
    fontSize: 13,
    color: '#94a3b8',
    lineHeight: 1.4,
    marginBottom: 16,
  },
  startBtn: {
    backgroundColor: '#059669',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },
  startBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  stepContainer: {
    marginBottom: 20,
  },
  scanOfferBtn: {
    backgroundColor: '#0284c7',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  scanOfferBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  doneBtn: {
    backgroundColor: '#059669',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 8,
  },
  doneBtnText: {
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
  successBanner: {
    backgroundColor: '#05966920',
    borderWidth: 1,
    borderColor: '#34d399',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  successText: {
    color: '#6ee7b7',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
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
  custodyPill: {
    backgroundColor: '#05966920',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  custodyPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34d399',
  },
  boxMeta: {
    fontSize: 12,
    color: '#94a3b8',
    marginBottom: 2,
  },
  emptyState: {
    backgroundColor: '#151d3080',
    borderRadius: 12,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#233152',
  },
  emptyText: {
    color: '#64748b',
    fontSize: 13,
    textAlign: 'center',
  },
});
