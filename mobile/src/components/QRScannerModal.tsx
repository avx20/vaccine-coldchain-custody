import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';

interface QRScannerModalProps {
  visible: boolean;
  onClose: () => void;
  onScan: (data: string) => void;
  title: string;
  instructions: string;
}

export const QRScannerModal: React.FC<QRScannerModalProps> = ({
  visible,
  onClose,
  onScan,
  title,
  instructions,
}) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [manualInput, setManualInput] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [scanned, setScanned] = useState(false);

  const handleBarcodeScanned = ({ data }: { data: string }) => {
    if (scanned) return;
    setScanned(true);
    onScan(data);
    onClose();
    setTimeout(() => setScanned(false), 1000);
  };

  const handleManualSubmit = () => {
    if (!manualInput.trim()) return;
    onScan(manualInput.trim());
    setManualInput('');
    setShowManual(false);
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{title}</Text>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.instructions}>{instructions}</Text>

        {!showManual && permission?.granted ? (
          <View style={styles.cameraWrapper}>
            <CameraView
              style={styles.camera}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcodeScanned}
            />
            {/* Reticle Overlay */}
            <View style={styles.overlay}>
              <View style={styles.reticle}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
            </View>
          </View>
        ) : (
          <View style={styles.permissionBox}>
            <Text style={styles.permissionText}>
              {!permission?.granted
                ? 'Camera access is required to scan optical QR handshakes.'
                : 'Manual payload entry for testing simulator.'}
            </Text>
            {!permission?.granted && (
              <TouchableOpacity onPress={requestPermission} style={styles.grantBtn}>
                <Text style={styles.grantBtnText}>Grant Camera Permission</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {showManual && (
          <View style={styles.manualBox}>
            <TextInput
              style={styles.input}
              placeholder="Paste Base45 payload here..."
              placeholderTextColor="#64748b"
              value={manualInput}
              onChangeText={setManualInput}
              multiline
            />
            <TouchableOpacity onPress={handleManualSubmit} style={styles.submitBtn}>
              <Text style={styles.submitBtnText}>Submit Scanned Payload</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.footer}>
          <TouchableOpacity
            onPress={() => setShowManual(!showManual)}
            style={styles.toggleManualBtn}
          >
            <Text style={styles.toggleManualText}>
              {showManual ? 'Switch to Camera View' : 'Paste Payload (Simulator Mode)'}
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0b0f19',
    padding: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1e293b',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
  instructions: {
    fontSize: 13,
    color: '#94a3b8',
    marginBottom: 16,
  },
  cameraWrapper: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reticle: {
    width: 240,
    height: 240,
    position: 'relative',
  },
  corner: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderColor: '#38bdf8',
  },
  topLeft: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: 12,
  },
  topRight: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: 12,
  },
  bottomLeft: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: 12,
  },
  bottomRight: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: 12,
  },
  permissionBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  permissionText: {
    color: '#94a3b8',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  grantBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  grantBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  manualBox: {
    padding: 16,
    backgroundColor: '#151d30',
    borderRadius: 16,
    marginBottom: 16,
  },
  input: {
    backgroundColor: '#070a12',
    borderWidth: 1,
    borderColor: '#233152',
    borderRadius: 10,
    padding: 12,
    color: '#f8fafc',
    fontSize: 12,
    minHeight: 100,
    textAlignVertical: 'top',
    fontFamily: 'monospace',
    marginBottom: 12,
  },
  submitBtn: {
    backgroundColor: '#059669',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#ffffff',
    fontWeight: '700',
  },
  footer: {
    paddingTop: 12,
    alignItems: 'center',
  },
  toggleManualBtn: {
    padding: 10,
  },
  toggleManualText: {
    color: '#38bdf8',
    fontSize: 13,
    fontWeight: '600',
  },
});
