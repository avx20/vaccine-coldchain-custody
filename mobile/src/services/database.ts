import * as SQLite from 'expo-sqlite';
import { VaccineBoxRecord, CustodyBlock, DeviceIdentity } from '../types';
import { generateKeyPair, sha256 } from './crypto';

let db: SQLite.SQLiteDatabase;

export function getDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync('vaccine_coldchain.db');
  }
  return db;
}

export function initDatabase(): void {
  const database = getDatabase();

  // Create tables
  database.execSync(`
    CREATE TABLE IF NOT EXISTS boxes (
      box_id TEXT PRIMARY KEY,
      vaccine_type TEXT,
      batch_number TEXT,
      min_temp REAL,
      max_temp REAL,
      current_custodian TEXT,
      lease_status TEXT
    );

    CREATE TABLE IF NOT EXISTS custody_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      box_id TEXT,
      block_height INTEGER,
      previous_block_hash TEXT,
      block_hash TEXT,
      from_custodian TEXT,
      to_custodian TEXT,
      temp_celsius REAL,
      is_excursion INTEGER,
      driver_sig TEXT,
      clinic_sig TEXT,
      timestamp INTEGER
    );

    CREATE TABLE IF NOT EXISTS device_identity (
      device_id TEXT PRIMARY KEY,
      role TEXT,
      public_key_hex TEXT,
      private_key_hex TEXT,
      org TEXT
    );
  `);

  // Seed default identities if not present
  const existingDriver = database.getFirstSync<{ device_id: string }>(
    `SELECT device_id FROM device_identity WHERE role = 'DRIVER'`
  );

  if (!existingDriver) {
    const driverKeys = generateKeyPair();
    const clinicKeys = generateKeyPair();

    database.runSync(
      `INSERT INTO device_identity (device_id, role, public_key_hex, private_key_hex, org) VALUES (?, ?, ?, ?, ?)`,
      ['DRV-KUCHING-COLD-01', 'DRIVER', driverKeys.publicKeyHex, driverKeys.privateKeyHex, 'Ministry of Health Malaysia']
    );

    database.runSync(
      `INSERT INTO device_identity (device_id, role, public_key_hex, private_key_hex, org) VALUES (?, ?, ?, ?, ?)`,
      ['CLN-LAMAI-SARAWAK-01', 'CLINIC', clinicKeys.publicKeyHex, clinicKeys.privateKeyHex, 'Klinik Kesihatan Long Lamai']
    );
  }

  // Seed default boxes for Driver if table empty
  const boxCount = database.getFirstSync<{ count: number }>(`SELECT COUNT(*) as count FROM boxes`);
  if (!boxCount || boxCount.count === 0) {
    seedDefaultBoxes();
  }
}

function seedDefaultBoxes(): void {
  const database = getDatabase();
  const now = Math.floor(Date.now() / 1000);

  const initialBoxes = [
    { id: 'VAX-PEN-7788-MY', type: 'Pentavalent (DTP-HepB-Hib)', batch: 'MY-2026-X9', temp: 4.2 },
    { id: 'VAX-BCG-1029-MY', type: 'BCG (Tuberculosis)', batch: 'MY-2026-B1', temp: 3.8 },
    { id: 'VAX-MR-4402-MY', type: 'Measles-Rubella (MR)', batch: 'MY-2026-MR', temp: 5.1 },
  ];

  for (const b of initialBoxes) {
    database.runSync(
      `INSERT INTO boxes (box_id, vaccine_type, batch_number, min_temp, max_temp, current_custodian, lease_status)
       VALUES (?, ?, ?, 2.0, 8.0, 'DRV-KUCHING-COLD-01', 'ACTIVE')`,
      [b.id, b.type, b.batch]
    );

    const genesisHash = sha256(`0|${b.id}|00000000|CENTRAL_DEPOT|DRV-KUCHING-COLD-01|${b.temp}|${now}`);
    database.runSync(
      `INSERT INTO custody_blocks (box_id, block_height, previous_block_hash, block_hash, from_custodian, to_custodian, temp_celsius, is_excursion, driver_sig, timestamp)
       VALUES (?, 0, '0000000000000000000000000000000000000000000000000000000000000000', ?, 'CENTRAL_DEPOT', 'DRV-KUCHING-COLD-01', ?, 0, 'GENESIS_AUTHORITY_COMMIT', ?)`,
      [b.id, genesisHash, b.temp, now]
    );
  }
}

export function getDeviceIdentity(role: 'DRIVER' | 'CLINIC'): { deviceId: string; publicKeyHex: string; privateKeyHex: string; org: string } {
  const database = getDatabase();
  const row = database.getFirstSync<{
    device_id: string;
    public_key_hex: string;
    private_key_hex: string;
    org: string;
  }>(`SELECT * FROM device_identity WHERE role = ?`, [role]);

  if (!row) {
    throw new Error(`Device identity not found for role ${role}`);
  }

  return {
    deviceId: row.device_id,
    publicKeyHex: row.public_key_hex,
    privateKeyHex: row.private_key_hex,
    org: row.org,
  };
}

export function getBoxesForCustodian(custodianId: string): VaccineBoxRecord[] {
  const database = getDatabase();
  const rows = database.getAllSync<{
    box_id: string;
    vaccine_type: string;
    batch_number: string;
    min_temp: number;
    max_temp: number;
    current_custodian: string;
    lease_status: string;
  }>(`SELECT * FROM boxes WHERE current_custodian = ?`, [custodianId]);

  return rows.map(r => ({
    boxId: r.box_id,
    vaccineType: r.vaccine_type,
    batchNumber: r.batch_number,
    minTempCelsius: r.min_temp,
    maxTempCelsius: r.max_temp,
    currentCustodianId: r.current_custodian,
    leaseStatus: r.lease_status as any,
    history: getHistoryForBox(r.box_id),
  }));
}

export function getHistoryForBox(boxId: string): CustodyBlock[] {
  const database = getDatabase();
  const rows = database.getAllSync<{
    block_height: number;
    box_id: string;
    previous_block_hash: string;
    block_hash: string;
    from_custodian: string;
    to_custodian: string;
    temp_celsius: number;
    is_excursion: number;
    driver_sig: string;
    clinic_sig: string | null;
    timestamp: number;
  }>(`SELECT * FROM custody_blocks WHERE box_id = ? ORDER BY block_height ASC`, [boxId]);

  return rows.map(r => ({
    blockHeight: r.block_height,
    boxId: r.box_id,
    previousBlockHash: r.previous_block_hash,
    blockHash: r.block_hash,
    fromCustodianId: r.from_custodian,
    toCustodianId: r.to_custodian,
    temperature: {
      celsius: r.temp_celsius,
      timestamp: r.timestamp,
      isExcursion: r.is_excursion === 1,
      sensorId: 'CALIBRATED_MOBILE_SENSOR',
    },
    driverSignature: r.driver_sig,
    clinicSignature: r.clinic_sig || undefined,
    timestamp: r.timestamp,
  }));
}

export function updateBoxCustody(
  boxId: string,
  newCustodianId: string,
  leaseStatus: string,
  newBlock: Omit<CustodyBlock, 'blockHeight'>
): void {
  const database = getDatabase();
  database.runSync(
    `UPDATE boxes SET current_custodian = ?, lease_status = ? WHERE box_id = ?`,
    [newCustodianId, leaseStatus, boxId]
  );

  const prevHeight = database.getFirstSync<{ max_h: number }>(
    `SELECT MAX(block_height) as max_h FROM custody_blocks WHERE box_id = ?`,
    [boxId]
  );
  const nextHeight = (prevHeight?.max_h ?? -1) + 1;

  database.runSync(
    `INSERT INTO custody_blocks (box_id, block_height, previous_block_hash, block_hash, from_custodian, to_custodian, temp_celsius, is_excursion, driver_sig, clinic_sig, timestamp)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      boxId,
      nextHeight,
      newBlock.previousBlockHash,
      newBlock.blockHash,
      newBlock.fromCustodianId,
      newBlock.toCustodianId,
      newBlock.temperature.celsius,
      newBlock.temperature.isExcursion ? 1 : 0,
      newBlock.driverSignature,
      newBlock.clinicSignature || null,
      newBlock.timestamp,
    ]
  );
}
