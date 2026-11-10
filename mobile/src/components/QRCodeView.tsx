import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

interface QRCodeViewProps {
  value: string;
  size?: number;
  stepLabel: string;
  subtitle: string;
  accentColor?: string;
}

export const QRCodeView: React.FC<QRCodeViewProps> = ({
  value,
  size = 220,
  stepLabel,
  subtitle,
  accentColor = '#0284c7',
}) => {
  return (
    <View style={styles.card}>
      <View style={[styles.badge, { backgroundColor: accentColor + '20', borderColor: accentColor }]}>
        <Text style={[styles.badgeText, { color: accentColor }]}>{stepLabel}</Text>
      </View>
      <Text style={styles.subtitle}>{subtitle}</Text>

      <View style={styles.qrContainer}>
        {value ? (
          <QRCode
            value={value}
            size={size}
            color="#0f172a"
            backgroundColor="#ffffff"
            quietZone={10}
          />
        ) : (
          <View style={[styles.placeholder, { width: size, height: size }]}>
            <Text style={styles.placeholderText}>Generating...</Text>
          </View>
        )}
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>Payload Size:</Text>
        <Text style={[styles.metaValue, { color: accentColor }]}>
          {value.length} chars (RFC 9285 Base45)
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#151d30',
    borderRadius: 20,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#233152',
    marginVertical: 12,
  },
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    marginBottom: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  subtitle: {
    fontSize: 13,
    color: '#94a3b8',
    textAlign: 'center',
    marginBottom: 16,
  },
  qrContainer: {
    backgroundColor: '#ffffff',
    padding: 12,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholderText: {
    color: '#64748b',
    fontSize: 14,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 14,
  },
  metaText: {
    fontSize: 12,
    color: '#64748b',
  },
  metaValue: {
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
});
