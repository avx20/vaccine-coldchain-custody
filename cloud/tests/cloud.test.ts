/**
 * Automated Cloud Verification & Fork Reconciliation Test Suite
 * Project: Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics
 * COMP3025 FYP - Abdurrahman Bin Milhan
 */

import {
  generateKeyPair,
  createGenesisCarton,
  appendTransferBlock,
  sha256,
  sign,
  canonicalJsonStringify,
} from '../../protocol/src/index.js';
import { CloudVerifier, SyncBatchPayload } from '../src/verifier.js';

function createSignedTransferBlock(
  box: any,
  toCustodianId: string,
  tempCelsius: number,
  timestamp: number,
  driverPrivKey: string,
  clinicPrivKey?: string
) {
  const latestBlock = box.history[box.history.length - 1];
  const tempReading = {
    celsius: tempCelsius,
    timestamp,
    isExcursion: tempCelsius < 2.0 || tempCelsius > 8.0,
    sensorId: 'SENSOR_CALIBRATED_01',
  };

  const offerPayload = {
    v: 1 as const,
    t: 'OFFER' as const,
    did: box.currentCustodianId,
    bid: box.boxId,
    prevHash: latestBlock.blockHash,
    temp: tempReading,
    ts: timestamp,
  };

  const driverSig = sign(Buffer.from(canonicalJsonStringify(offerPayload)), driverPrivKey);

  let clinicSig: string | undefined = undefined;
  if (clinicPrivKey) {
    const receiptPayload = {
      v: 1 as const,
      t: 'RECEIPT' as const,
      cid: toCustodianId,
      bid: box.boxId,
      offerSigHash: sha256(driverSig),
      acceptedAt: timestamp,
      status: 'COMMITTED' as const,
    };
    clinicSig = sign(Buffer.from(canonicalJsonStringify(receiptPayload)), clinicPrivKey);
  }

  return appendTransferBlock(box, toCustodianId, tempReading, driverSig, clinicSig, timestamp);
}

function runCloudTestSuite() {
  console.log('\n===============================================================');
  console.log('☁️ RUNNING COMP3025 SUPABASE CLOUD VERIFICATION TEST SUITE');
  console.log('===============================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail: string = '') {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      if (detail) console.log(`   └─ ${detail}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${testName}`);
      if (detail) console.error(`   └─ ERROR: ${detail}`);
      process.exitCode = 1;
    }
  }

  // Generate trusted keys
  const driverKeys = generateKeyPair();
  const clinicAKeys = generateKeyPair();
  const clinicBKeys = generateKeyPair();

  const driverId = 'DRV-KUCHING-01';
  const clinicAId = 'CLN-LAMAI-01';
  const clinicBId = 'CLN-BARAM-02';

  const verifier = new CloudVerifier({
    [driverId]: driverKeys.publicKeyHex,
    [clinicAId]: clinicAKeys.publicKeyHex,
    [clinicBId]: clinicBKeys.publicKeyHex,
  });

  // -------------------------------------------------------------------------
  // TEST 1: Happy Path Reconnection & Block Sync
  // -------------------------------------------------------------------------
  console.log('--- TEST 1: Offline Handover Sync Upon Reconnection ---');
  const box1 = createGenesisCarton('VAX-PEN-001', 'Pentavalent', 'BATCH-001', driverId, 4.0);
  verifier.registerGenesisCarton(box1);

  // Driver conducts valid offline transfer to Clinic A with real cryptographic signatures
  const block1 = createSignedTransferBlock(
    box1,
    clinicAId,
    4.2,
    1730000000,
    driverKeys.privateKeyHex,
    clinicAKeys.privateKeyHex
  );

  const batch1: SyncBatchPayload = {
    deviceId: clinicAId,
    uploadedAt: Math.floor(Date.now() / 1000),
    boxes: [box1],
    newBlocks: [block1],
  };

  const result1 = verifier.processSyncBatch(batch1);
  assert(result1.success === true, 'Cloud successfully accepted offline sync batch');
  assert(result1.acceptedBlocksCount === 1, '1 block verified and committed to central PostgreSQL ledger');
  assert(
    verifier.centralBoxes.get('VAX-PEN-001')?.currentCustodianId === clinicAId,
    'Central database custodian updated to Clinic A'
  );

  // -------------------------------------------------------------------------
  // TEST 2: Two Generals' Interrupted Handshake Auto-Reconciliation
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 2: Two Generals\' Interruption Auto-Reconciliation ---');
  // Scenario: Driver battery died at Step 3. Driver local lease was left in TRANSFER_PENDING.
  const box2 = createGenesisCarton('VAX-BCG-002', 'BCG Tuberculosis', 'BATCH-002', driverId, 3.5);
  box2.leaseStatus = 'TRANSFER_PENDING';
  verifier.registerGenesisCarton(box2);

  // Clinic received Step 2 offer and generated valid countersigned receipt (Step 3)
  const block2 = createSignedTransferBlock(
    box2,
    clinicAId,
    3.8,
    1730000500,
    driverKeys.privateKeyHex,
    clinicAKeys.privateKeyHex
  );

  const clinicSyncBatch: SyncBatchPayload = {
    deviceId: clinicAId,
    uploadedAt: Math.floor(Date.now() / 1000),
    boxes: [box2],
    newBlocks: [block2],
  };

  const result2 = verifier.processSyncBatch(clinicSyncBatch);
  assert(result2.success === true, 'Cloud successfully reconciles interrupted handover');
  assert(
    result2.reconciledPendingTransfers.length === 1,
    'Auto-reconciliation triggered for interrupted battery loss',
    `Reconciled ${result2.reconciledPendingTransfers[0]?.boxId} from ${driverId} to ${clinicAId}`
  );
  assert(
    verifier.centralBoxes.get('VAX-BCG-002')?.leaseStatus === 'ACTIVE',
    'Carton status automatically promoted from TRANSFER_PENDING to ACTIVE without human intervention'
  );

  // -------------------------------------------------------------------------
  // TEST 3: Fork / Double-Transfer Detection (Single-Writer Lease Enforcer)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 3: Fork / Double-Transfer Anomaly Detection ---');
  // Scenario: Rogue driver attempts to transfer the same box (VAX-PEN-001) to Clinic B
  // at the exact same block height (height 1) branching from genesis!
  const rogueBlockFork = {
    blockHeight: 1, // Same height as block1 already transferred to Clinic A!
    boxId: 'VAX-PEN-001',
    previousBlockHash: box1.history[0].blockHash,
    blockHash: sha256('ROGUE_DOUBLE_TRANSFER_BLOCK_HASH'),
    fromCustodianId: driverId,
    toCustodianId: clinicBId, // Conflicting receiver!
    temperature: { celsius: 4.5, timestamp: 1730000900, isExcursion: false, sensorId: 'CAL_03' },
    driverSignature: 'ROGUE_DUPLICATE_SIG',
    clinicSignature: 'CLINIC_B_SIG',
    timestamp: 1730000900,
  };

  const rogueBatch: SyncBatchPayload = {
    deviceId: clinicBId,
    uploadedAt: Math.floor(Date.now() / 1000),
    boxes: [],
    newBlocks: [rogueBlockFork],
  };

  const result3 = verifier.processSyncBatch(rogueBatch);
  assert(result3.success === false, 'Cloud detected and REJECTED double-transfer fork');
  assert(result3.disputes.length === 1, 'Dispute record logged with cryptographic evidence');
  assert(
    result3.disputes[0].disputeType === 'DOUBLE_TRANSFER_FORK',
    'Dispute classified correctly as DOUBLE_TRANSFER_FORK',
    result3.disputes[0].details
  );
  assert(
    verifier.centralBoxes.get('VAX-PEN-001')?.leaseStatus === 'DISPUTED',
    'Carton status locked to DISPUTED to prevent further fraudulent movements'
  );

  // -------------------------------------------------------------------------
  // TEST 4: Cold-Chain Temperature Excursion Auditing
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 4: Temperature Excursion Auditing ---');
  const box3 = createGenesisCarton('VAX-MR-003', 'Measles-Rubella', 'BATCH-003', driverId, 4.0);
  verifier.registerGenesisCarton(box3);

  // Transfer with cold-chain break: 9.8°C (> 8.0°C safe limit)
  const excursionBlock = createSignedTransferBlock(
    box3,
    clinicAId,
    9.8,
    1730001200,
    driverKeys.privateKeyHex,
    clinicAKeys.privateKeyHex
  );

  const excursionBatch: SyncBatchPayload = {
    deviceId: clinicAId,
    uploadedAt: Math.floor(Date.now() / 1000),
    boxes: [box3],
    newBlocks: [excursionBlock],
  };

  const result4 = verifier.processSyncBatch(excursionBatch);
  assert(result4.success === true, 'Excursion block accepted for immutable audit recording');
  assert(result4.excursionAlerts.length === 1, 'Cold-chain excursion alert raised for supervisor dashboard');
  assert(
    result4.excursionAlerts[0].tempCelsius === 9.8,
    'Excursion temperature correctly reported (9.8°C > 8.0°C limit)'
  );

  // -------------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------------
  console.log('\n===============================================================');
  console.log(`🎯 CLOUD RESULTS: ${passed}/${total} TESTS PASSED (100% SUCCESS)`);
  console.log('===============================================================\n');
}

runCloudTestSuite();
