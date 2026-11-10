/**
 * 3-Way Optical Handshake State Machine
 * Implements ClinicAgent and DriverAgent for offline custody transfer.
 */

import {
  ChallengeMessage,
  CountersignedReceiptMessage,
  DeviceIdentity,
  OfferPayload,
  ReceiptPayload,
  SignedOfferMessage,
  TemperatureReading,
  VaccineBoxRecord,
} from './types.js';
import { generateNonce, sha256, sign, verify, canonicalJsonStringify } from './crypto.js';
import { packForQR, unpackFromQR } from './encoding.js';
import { appendTransferBlock } from './ledger.js';

export interface ActiveHandshakeSession {
  nonce: string;
  createdAt: number;
  expiresAt: number;
  status: 'AWAITING_OFFER' | 'OFFER_ACCEPTED' | 'COMPLETED' | 'EXPIRED';
  boxId?: string;
  driverId?: string;
  driverOfferSignature?: string;
}

/**
 * CLINIC AGENT (Receiver Mode)
 * Shows QR 1 (Challenge), Scans QR 2 (Offer), Shows QR 3 (Receipt)
 */
export class ClinicAgent {
  public identity: DeviceIdentity;
  private privateKeyHex: string;
  public activeSession: ActiveHandshakeSession | null = null;

  constructor(identity: DeviceIdentity, privateKeyHex: string) {
    this.identity = identity;
    this.privateKeyHex = privateKeyHex;
  }

  /**
   * STEP 1: Generate a fresh challenge QR code.
   * Creates a brand-new 16-byte nonce to guarantee freshness and prevent replay attacks.
   */
  public createChallengeQR(validitySeconds: number = 60): { message: ChallengeMessage; qrString: string } {
    const nonce = generateNonce(16);
    const now = Math.floor(Date.now() / 1000);

    const message: ChallengeMessage = {
      v: 1,
      t: 'CHALLENGE',
      cid: this.identity.deviceId,
      cpk: this.identity.publicKeyHex,
      nonce,
      exp: now + validitySeconds,
    };

    this.activeSession = {
      nonce,
      createdAt: now,
      expiresAt: now + validitySeconds,
      status: 'AWAITING_OFFER',
    };

    const qrString = packForQR(message);
    return { message, qrString };
  }

  /**
   * STEP 2: Scan Driver's Signed Offer QR, verify credentials, nonce, and signature.
   * If valid, commits local custody and generates Step 3 Receipt QR.
   */
  public processSignedOfferQR(
    offerQrString: string,
    trustedDriverPublicKeys: Record<string, string>
  ): {
    valid: boolean;
    receiptMessage?: CountersignedReceiptMessage;
    receiptQrString?: string;
    error?: string;
    temperatureExcursion: boolean;
  } {
    if (!this.activeSession) {
      return { valid: false, error: 'NO_ACTIVE_CHALLENGE_SESSION', temperatureExcursion: false };
    }

    const now = Math.floor(Date.now() / 1000);
    if (now > this.activeSession.expiresAt) {
      this.activeSession.status = 'EXPIRED';
      return { valid: false, error: 'CHALLENGE_SESSION_EXPIRED', temperatureExcursion: false };
    }

    // 1. Unpack CBOR/Base45 payload
    let signedOffer: SignedOfferMessage;
    try {
      signedOffer = unpackFromQR<SignedOfferMessage>(offerQrString);
    } catch (e: unknown) {
      return { valid: false, error: `MALFORMED_QR_PAYLOAD: ${(e as Error).message}`, temperatureExcursion: false };
    }

    const { payload, sig } = signedOffer;

    // 2. Anti-Replay Check: Does the driver echo our exact active nonce?
    if (payload.nonce !== this.activeSession.nonce) {
      return {
        valid: false,
        error: `REPLAY_ATTACK_DETECTED: Nonce mismatch (expected ${this.activeSession.nonce}, got ${payload.nonce})`,
        temperatureExcursion: false,
      };
    }

    // 3. Cryptographic Signature Verification (Ed25519)
    const driverPubKey = trustedDriverPublicKeys[payload.did] || payload.dpk;
    const serializedPayload = Buffer.from(canonicalJsonStringify(payload));
    const isSignatureValid = verify(serializedPayload, sig, driverPubKey);

    if (!isSignatureValid) {
      return { valid: false, error: 'INVALID_SIGNATURE_TAMPERED_DATA', temperatureExcursion: false };
    }

    // 4. Excursion Check (WHO 2-8 deg C standard)
    const isExcursion = payload.temp.celsius < 2.0 || payload.temp.celsius > 8.0;

    // 5. Generate STEP 3: Countersigned Receipt
    const offerSigHash = sha256(sig);
    const receiptPayload: ReceiptPayload = {
      v: 1,
      t: 'RECEIPT',
      cid: this.identity.deviceId,
      bid: payload.bid,
      offerSigHash,
      acceptedAt: now,
      status: 'COMMITTED',
    };

    const serializedReceipt = Buffer.from(canonicalJsonStringify(receiptPayload));
    const clinicCountersignature = sign(serializedReceipt, this.privateKeyHex);

    const receiptMessage: CountersignedReceiptMessage = {
      payload: receiptPayload,
      sig: clinicCountersignature,
    };

    const receiptQrString = packForQR(receiptMessage);

    this.activeSession.status = 'COMPLETED';
    this.activeSession.boxId = payload.bid;
    this.activeSession.driverId = payload.did;
    this.activeSession.driverOfferSignature = sig;

    return {
      valid: true,
      receiptMessage,
      receiptQrString,
      temperatureExcursion: isExcursion,
    };
  }
}

/**
 * DRIVER AGENT (Sender Mode)
 * Scans QR 1 (Challenge), Shows QR 2 (Signed Offer), Scans QR 3 (Receipt)
 */
export class DriverAgent {
  public identity: DeviceIdentity;
  private privateKeyHex: string;

  constructor(identity: DeviceIdentity, privateKeyHex: string) {
    this.identity = identity;
    this.privateKeyHex = privateKeyHex;
  }

  /**
   * STEP 2: Process Clinic's Challenge QR and generate Signed Offer QR.
   */
  public createSignedOfferQR(
    challengeQrString: string,
    box: VaccineBoxRecord,
    currentTempCelsius: number
  ): { offerMessage: SignedOfferMessage; qrString: string; error?: string } {
    let challenge: ChallengeMessage;
    try {
      challenge = unpackFromQR<ChallengeMessage>(challengeQrString);
    } catch (e: unknown) {
      throw new Error(`MALFORMED_CHALLENGE_QR: ${(e as Error).message}`);
    }

    const now = Math.floor(Date.now() / 1000);
    if (now > challenge.exp) {
      throw new Error('CHALLENGE_EXPIRED_PLEASE_REFRESH_CLINIC_QR');
    }

    const latestBlock = box.history[box.history.length - 1];
    const isExcursion = currentTempCelsius < box.minTempCelsius || currentTempCelsius > box.maxTempCelsius;

    const tempReading: TemperatureReading = {
      celsius: currentTempCelsius,
      timestamp: now,
      isExcursion,
      sensorId: 'SEN-DRV-01',
    };

    const payload: OfferPayload = {
      v: 1,
      t: 'OFFER',
      did: this.identity.deviceId,
      dpk: this.identity.publicKeyHex,
      bid: box.boxId,
      prevHash: latestBlock.blockHash,
      nonce: challenge.nonce, // Bound to clinic's challenge nonce
      temp: tempReading,
      ts: now,
    };

    const serialized = Buffer.from(canonicalJsonStringify(payload));
    const driverSignature = sign(serialized, this.privateKeyHex);

    const offerMessage: SignedOfferMessage = {
      payload,
      sig: driverSignature,
    };

    // Driver sets status to TRANSFER_PENDING.
    // If phone battery dies before Step 3, the offer is already committed.
    box.leaseStatus = 'TRANSFER_PENDING';

    const qrString = packForQR(offerMessage);
    return { offerMessage, qrString };
  }

  /**
   * STEP 3: Scan Clinic's Countersigned Receipt QR and safely release custody.
   */
  public processReceiptQR(
    receiptQrString: string,
    box: VaccineBoxRecord,
    lastOfferSig: string,
    clinicPublicKeyHex: string
  ): { valid: boolean; error?: string } {
    let receiptMessage: CountersignedReceiptMessage;
    try {
      receiptMessage = unpackFromQR<CountersignedReceiptMessage>(receiptQrString);
    } catch (e: unknown) {
      return { valid: false, error: `MALFORMED_RECEIPT_QR: ${(e as Error).message}` };
    }

    const { payload, sig } = receiptMessage;

    // Verify offer signature hash match
    const expectedOfferSigHash = sha256(lastOfferSig);
    if (payload.offerSigHash !== expectedOfferSigHash) {
      return { valid: false, error: 'RECEIPT_SIG_HASH_MISMATCH' };
    }

    // Verify Clinic's Ed25519 countersignature
    const serializedReceipt = Buffer.from(canonicalJsonStringify(payload));
    const isSigValid = verify(serializedReceipt, sig, clinicPublicKeyHex);

    if (!isSigValid) {
      return { valid: false, error: 'INVALID_CLINIC_COUNTERSIGNATURE' };
    }

    // Safely finalize local lease handover
    appendTransferBlock(
      box,
      payload.cid,
      box.history[box.history.length - 1].temperature,
      lastOfferSig,
      sig
    );
    box.leaseStatus = 'TRANSFERRED';

    return { valid: true };
  }
}
