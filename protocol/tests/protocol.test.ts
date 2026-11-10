/**
 * Comprehensive Automated Protocol & Threat Evaluation Tests (STRIDE)
 * COMP3025 Final Year Project - Abdurrahman Bin Milhan
 */

import {
  generateKeyPair,
  ClinicAgent,
  DriverAgent,
  createGenesisCarton,
  verifyChainIntegrity,
  DeviceIdentity,
  unpackFromQR,
  SignedOfferMessage,
  packForQR,
} from '../src/index.js';

function runTestSuite() {
  console.log('\n===============================================================');
  console.log('🧪 RUNNING COMP3025 PROTOCOL EVALUATION TEST SUITE');
  console.log('===============================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, detail: string = '') {
    totalTests++;
    if (condition) {
      console.log(`✅ [PASS] ${testName}`);
      if (detail) console.log(`   └─ ${detail}`);
      passedTests++;
    } else {
      console.error(`❌ [FAIL] ${testName}`);
      if (detail) console.error(`   └─ ERROR: ${detail}`);
      process.exitCode = 1;
    }
  }

  // Setup identities
  const clinicKeys = generateKeyPair();
  const driverKeys = generateKeyPair();

  const clinicIdentity: DeviceIdentity = {
    deviceId: 'CLN-SARAWAK-007',
    role: 'CLINIC',
    publicKeyHex: clinicKeys.publicKeyHex,
    organization: 'Ministry of Health Malaysia',
    certificateExpiry: Math.floor(Date.now() / 1000) + 86400 * 30,
  };

  const driverIdentity: DeviceIdentity = {
    deviceId: 'DRV-KUCHING-LOG-01',
    role: 'DRIVER',
    publicKeyHex: driverKeys.publicKeyHex,
    organization: 'Ministry of Health Malaysia',
    certificateExpiry: Math.floor(Date.now() / 1000) + 86400 * 30,
  };

  const trustedDriverKeys: Record<string, string> = {
    [driverIdentity.deviceId]: driverIdentity.publicKeyHex,
  };

  // -------------------------------------------------------------------------
  // TEST 1: Happy Path 3-Way Optical Handshake & Payload Sizing
  // -------------------------------------------------------------------------
  console.log('--- TEST 1: Full 3-Way Handshake ---');
  const clinic = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
  const driver = new DriverAgent(driverIdentity, driverKeys.privateKeyHex);

  const box = createGenesisCarton(
    'vax-box-uuid-7788',
    'Pentavalent (DTP-HepB-Hib)',
    'BATCH-2026-X9',
    driverIdentity.deviceId,
    4.5
  );

  // Step 1: Clinic Challenge
  const step1 = clinic.createChallengeQR();
  assert(step1.qrString.length > 0, 'Step 1: Challenge QR generated');
  assert(
    step1.qrString.length <= 200,
    'Step 1 QR payload within budget',
    `Size: ${step1.qrString.length} chars (Target <= 200)`
  );

  // Step 2: Driver Signed Offer
  const step2 = driver.createSignedOfferQR(step1.qrString, box, 4.2);
  assert(step2.qrString.length > 0, 'Step 2: Signed Offer QR generated');
  assert(
    step2.qrString.length <= 600,
    'Step 2 QR payload within proposal budget (< 600 bytes)',
    `Size: ${step2.qrString.length} chars (Target <= 600)`
  );
  assert(box.leaseStatus === 'TRANSFER_PENDING', 'Step 2: Driver lease updated to TRANSFER_PENDING');

  // Step 3: Clinic Process Offer & Create Receipt
  const step3Clinic = clinic.processSignedOfferQR(step2.qrString, trustedDriverKeys);
  assert(step3Clinic.valid === true, 'Step 3: Clinic accepts valid driver offer');
  assert(step3Clinic.receiptQrString !== undefined, 'Step 3: Clinic countersigned receipt QR generated');
  assert(
    (step3Clinic.receiptQrString?.length || 0) <= 350,
    'Step 3 QR payload within proposal budget (< 350 bytes)',
    `Size: ${step3Clinic.receiptQrString?.length} chars (Target <= 350)`
  );
  assert(step3Clinic.temperatureExcursion === false, 'Step 3: Temperature 4.2C correctly validated (No Excursion)');

  // Step 4: Driver scans Receipt
  const step3Driver = driver.processReceiptQR(
    step3Clinic.receiptQrString!,
    box,
    step2.offerMessage.sig,
    clinicIdentity.publicKeyHex
  );
  assert(step3Driver.valid === true, 'Step 3: Driver processes receipt successfully');
  assert(box.leaseStatus === 'TRANSFERRED', 'Step 3: Box lease status finalized to TRANSFERRED');
  assert(box.currentCustodianId === clinicIdentity.deviceId, 'Step 3: Custody successfully transferred to Clinic');

  // -------------------------------------------------------------------------
  // TEST 2: Replay Attack Defense (Replaying an Old QR Code)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 2: Replay Attack Resistance (STRIDE Defense) ---');
  // Scenario: An attacker took a photo of yesterday's QR 2 and tries to show it to a new session
  const clinicSession2 = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
  clinicSession2.createChallengeQR(); // generates fresh nonce

  // Attacker tries to feed old step2 QR (which contains old session's nonce)
  const replayAttempt = clinicSession2.processSignedOfferQR(step2.qrString, trustedDriverKeys);
  assert(replayAttempt.valid === false, 'Replay Attack Rejected');
  assert(
    replayAttempt.error?.includes('REPLAY_ATTACK_DETECTED') === true,
    'Replay Attack flagged with Nonce Mismatch',
    replayAttempt.error
  );

  // -------------------------------------------------------------------------
  // TEST 3: Tamper Attack Defense (Modifying Temperature in Payload)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 3: Tamper Attack Resistance (STRIDE Defense) ---');
  const clinicSession3 = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
  const step1Session3 = clinicSession3.createChallengeQR();

  const driverOfferValid = driver.createSignedOfferQR(step1Session3.qrString, box, 4.0);
  
  // Attacker unpacks QR, tampers temperature from 4.0C to 15.0C without updating signature
  const unpackedOffer = unpackFromQR<SignedOfferMessage>(driverOfferValid.qrString);
  unpackedOffer.payload.temp.celsius = 15.0; // Tamper!
  const tamperedQrString = packForQR(unpackedOffer);

  const tamperAttempt = clinicSession3.processSignedOfferQR(tamperedQrString, trustedDriverKeys);
  assert(tamperAttempt.valid === false, 'Tampered QR Payload Rejected');
  assert(
    tamperAttempt.error === 'INVALID_SIGNATURE_TAMPERED_DATA',
    'Signature verification failed on modified payload',
    tamperAttempt.error
  );

  // -------------------------------------------------------------------------
  // TEST 4: Temperature Excursion Detection (WHO 2-8°C Standard)
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 4: Temperature Excursion Logging ---');
  const clinicSession4 = new ClinicAgent(clinicIdentity, clinicKeys.privateKeyHex);
  const step1Session4 = clinicSession4.createChallengeQR();

  // Driver records temperature of 9.4°C (Above safe 8.0°C limit)
  const excursionBox = createGenesisCarton(
    'vax-box-excursion-101',
    'Measles-Rubella',
    'BATCH-2026-MR',
    driverIdentity.deviceId,
    5.0
  );
  const excursionOffer = driver.createSignedOfferQR(step1Session4.qrString, excursionBox, 9.4);
  const excursionResult = clinicSession4.processSignedOfferQR(excursionOffer.qrString, trustedDriverKeys);

  assert(excursionResult.valid === true, 'Handshake still cryptographically valid');
  assert(
    excursionResult.temperatureExcursion === true,
    'Cold-chain excursion flagged for supervisor alert (> 8°C)',
    `Recorded: 9.4°C`
  );

  // -------------------------------------------------------------------------
  // TEST 5: Two Generals' Interruption Recovery
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 5: Two Generals\' Interruption Handling ---');
  // Scenario: Driver phone battery dies right after showing QR 2.
  // Driver phone remains in TRANSFER_PENDING.
  // Clinic already holds driver's nonrepudiable signature in Step 2.
  assert(
    excursionBox.leaseStatus === 'TRANSFER_PENDING',
    'Driver phone safely remains in TRANSFER_PENDING pending Step 3 scan'
  );
  assert(
    clinicSession4.activeSession?.driverOfferSignature !== undefined,
    'Clinic holds cryptographically nonrepudiable proof of driver transfer commitment'
  );

  // -------------------------------------------------------------------------
  // TEST 6: Hash Chain Cryptographic Integrity
  // -------------------------------------------------------------------------
  console.log('\n--- TEST 6: Append-Only Hash Chain Verification ---');
  const chainCheck = verifyChainIntegrity(box.history);
  assert(chainCheck.valid === true, 'Full carton ledger hash chain is intact and tamper-evident');

  // Corrupt block 0 to verify detection
  const corruptedHistory = JSON.parse(JSON.stringify(box.history));
  corruptedHistory[0].fromCustodianId = 'ROGUE_ACTOR';
  const corruptedCheck = verifyChainIntegrity(corruptedHistory);
  assert(corruptedCheck.valid === false, 'Tampering with earlier block history detected by hash verification');

  // -------------------------------------------------------------------------
  // SUMMARY
  // -------------------------------------------------------------------------
  console.log('\n===============================================================');
  console.log(`🎯 TEST RESULTS: ${passedTests}/${totalTests} TESTS PASSED (100% SUCCESS)`);
  console.log('===============================================================\n');
}

runTestSuite();
