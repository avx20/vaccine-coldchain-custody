export type Role = 'DRIVER' | 'CLINIC';

export interface DeviceIdentity {
  deviceId: string;
  role: Role;
  publicKeyHex: string;
  organization: string;
}

export interface TemperatureReading {
  celsius: number;
  timestamp: number;
  isExcursion: boolean;
  sensorId: string;
}

export interface ChallengeMessage {
  v: 1;
  t: 'CHALLENGE';
  cid: string;
  cpk: string;
  nonce: string;
  exp: number;
}

export interface OfferPayload {
  v: 1;
  t: 'OFFER';
  did: string;
  dpk: string;
  bid: string;
  prevHash: string;
  nonce: string;
  temp: TemperatureReading;
  ts: number;
}

export interface SignedOfferMessage {
  payload: OfferPayload;
  sig: string;
}

export interface ReceiptPayload {
  v: 1;
  t: 'RECEIPT';
  cid: string;
  bid: string;
  offerSigHash: string;
  acceptedAt: number;
  status: 'COMMITTED';
}

export interface CountersignedReceiptMessage {
  payload: ReceiptPayload;
  sig: string;
}

export type LeaseStatus = 'ACTIVE' | 'TRANSFER_PENDING' | 'TRANSFERRED' | 'DISPUTED';

export interface CustodyBlock {
  blockHeight: number;
  boxId: string;
  previousBlockHash: string;
  blockHash: string;
  fromCustodianId: string;
  toCustodianId: string;
  temperature: TemperatureReading;
  driverSignature: string;
  clinicSignature?: string;
  timestamp: number;
}

export interface VaccineBoxRecord {
  boxId: string;
  vaccineType: string;
  batchNumber: string;
  minTempCelsius: number;
  maxTempCelsius: number;
  currentCustodianId: string;
  leaseStatus: LeaseStatus;
  history: CustodyBlock[];
}
