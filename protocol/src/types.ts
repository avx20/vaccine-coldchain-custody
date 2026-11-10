/**
 * Core Protocol Types & Schemas
 * Project: Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics
 * University of Nottingham COMP3025 Final Year Project
 */

export type Role = 'DRIVER' | 'CLINIC' | 'ADMIN';

export interface DeviceIdentity {
  deviceId: string;          // e.g. "DRV-KUL-001" or "CLN-KCH-042"
  role: Role;
  publicKeyHex: string;      // 32-byte Ed25519 public key (64 hex characters)
  organization: string;      // e.g. "Ministry of Health / UN-ColdChain"
  certificateExpiry: number; // Unix timestamp in seconds
}

export interface TemperatureReading {
  celsius: number;           // e.g. 4.2
  timestamp: number;         // Unix timestamp
  isExcursion: boolean;      // true if < 2.0 or > 8.0 deg C
  sensorId: string;          // ID of calibrated sensor or simulator
}

// ---------------------------------------------------------------------------
// 3-WAY OPTICAL HANDSHAKE MESSAGES
// ---------------------------------------------------------------------------

/**
 * STEP 1: The Challenge (Clinic -> Driver)
 * Generated fresh by the clinic to prevent replay attacks.
 */
export interface ChallengeMessage {
  v: 1;                      // Protocol version
  t: 'CHALLENGE';
  cid: string;               // Clinic Device ID
  cpk: string;               // Clinic Ed25519 Public Key (Hex)
  nonce: string;             // 16-byte fresh random nonce (32 hex characters)
  exp: number;               // Expiration timestamp in seconds (valid for ~60s)
}

/**
 * STEP 2: The Signed Offer (Driver -> Clinic)
 * Driver commits transfer of the box, echoes the clinic's nonce, binds temperature,
 * and signs everything with Ed25519.
 */
export interface OfferPayload {
  v: 1;
  t: 'OFFER';
  did: string;               // Driver Device ID
  dpk: string;               // Driver Ed25519 Public Key (Hex)
  bid: string;               // Vaccine Box ID (UUIDv4)
  prevHash: string;          // SHA-256 hash of previous custody block for this box
  nonce: string;             // MUST match Step 1 clinic nonce
  temp: TemperatureReading;  // Latest temperature reading and excursion status
  ts: number;                // Handover timestamp
}

export interface SignedOfferMessage {
  payload: OfferPayload;
  sig: string;               // 64-byte Ed25519 signature over serialized payload (128 hex chars)
}

/**
 * STEP 3: The Countersigned Receipt (Clinic -> Driver)
 * Clinic acknowledges acceptance and takes over custody lease.
 * Countersigns over the driver's signed offer hash.
 */
export interface ReceiptPayload {
  v: 1;
  t: 'RECEIPT';
  cid: string;               // Clinic Device ID
  bid: string;               // Vaccine Box ID
  offerSigHash: string;      // SHA-256 hash of driver's Step 2 signature
  acceptedAt: number;        // Handover timestamp
  status: 'COMMITTED';
}

export interface CountersignedReceiptMessage {
  payload: ReceiptPayload;
  sig: string;               // 64-byte Ed25519 countersignature from Clinic (128 hex chars)
}

// ---------------------------------------------------------------------------
// LOCAL LEDGER & CUSTODY LEASE MODELS
// ---------------------------------------------------------------------------

export type LeaseStatus = 'ACTIVE' | 'TRANSFER_PENDING' | 'TRANSFERRED' | 'DISPUTED';

export interface CustodyBlock {
  blockHeight: number;       // 0 for genesis, 1 for first transfer, etc.
  boxId: string;
  previousBlockHash: string; // "00000000..." for genesis
  blockHash: string;         // SHA-256 of this block's content
  fromCustodianId: string;
  toCustodianId: string;
  temperature: TemperatureReading;
  driverSignature: string;
  clinicSignature?: string;  // Present if Step 3 completed
  timestamp: number;
}

export interface VaccineBoxRecord {
  boxId: string;
  vaccineType: string;       // e.g. "BCG", "MMR", "COVID-19 mRNA"
  batchNumber: string;
  minTempCelsius: number;    // Standard: 2.0
  maxTempCelsius: number;    // Standard: 8.0
  currentCustodianId: string;
  leaseStatus: LeaseStatus;
  history: CustodyBlock[];
}
