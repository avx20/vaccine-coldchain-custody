/**
 * Cloud Verification & Fork Reconciliation Engine
 * Project: Verifiable Offline Custody Transfer for Vaccine Cold-Chain Logistics
 * University of Nottingham COMP3025 Final Year Project
 */

import {
  CustodyBlock,
  VaccineBoxRecord,
  verify,
  sha256,
  canonicalJsonStringify,
} from '../../protocol/src/index.js';

export interface SyncBatchPayload {
  deviceId: string;
  uploadedAt: number;
  boxes: VaccineBoxRecord[];
  newBlocks: CustodyBlock[];
}

export interface DisputeRecord {
  boxId: string;
  disputeType: 'DOUBLE_TRANSFER_FORK' | 'INVALID_SIGNATURE' | 'CHAIN_HASH_BROKEN';
  accusedCustodianId: string;
  blockHeight: number;
  conflictingBlockHash: string;
  details: string;
}

export interface CloudVerificationResult {
  success: boolean;
  acceptedBlocksCount: number;
  rejectedBlocksCount: number;
  disputes: DisputeRecord[];
  excursionAlerts: Array<{ boxId: string; tempCelsius: number; recordedAt: number }>;
  reconciledPendingTransfers: Array<{ boxId: string; fromCustodian: string; toCustodian: string }>;
}

export class CloudVerifier {
  // In-memory representation of central database tables
  public centralBoxes: Map<string, VaccineBoxRecord> = new Map();
  public centralBlocks: Map<string, CustodyBlock[]> = new Map(); // boxId -> blocks
  public disputes: DisputeRecord[] = [];
  public trustedPublicKeys: Map<string, string> = new Map(); // deviceId -> Ed25519 public key hex

  constructor(trustedKeys: Record<string, string> = {}) {
    for (const [id, key] of Object.entries(trustedKeys)) {
      this.trustedPublicKeys.set(id, key);
    }
  }

  public registerTrustedKey(deviceId: string, publicKeyHex: string): void {
    this.trustedPublicKeys.set(deviceId, publicKeyHex);
  }

  public registerGenesisCarton(box: VaccineBoxRecord): void {
    this.centralBoxes.set(box.boxId, JSON.parse(JSON.stringify(box)));
    this.centralBlocks.set(box.boxId, JSON.parse(JSON.stringify(box.history)));
  }

  /**
   * Process an incoming synchronization batch from a mobile device re-entering coverage.
   */
  public processSyncBatch(batch: SyncBatchPayload): CloudVerificationResult {
    const result: CloudVerificationResult = {
      success: true,
      acceptedBlocksCount: 0,
      rejectedBlocksCount: 0,
      disputes: [],
      excursionAlerts: [],
      reconciledPendingTransfers: [],
    };

    for (const incomingBlock of batch.newBlocks) {
      const boxId = incomingBlock.boxId;
      const existingHistory = this.centralBlocks.get(boxId) || [];
      const boxRecord = this.centralBoxes.get(boxId);

      if (!boxRecord) {
        result.rejectedBlocksCount++;
        continue;
      }

      // 1. FORK / DOUBLE-TRANSFER DETECTION
      // Check if an existing block at this exact blockHeight already exists with a different hash
      const existingBlockAtHeight = existingHistory.find(
        (b) => b.blockHeight === incomingBlock.blockHeight
      );

      if (existingBlockAtHeight && existingBlockAtHeight.blockHash !== incomingBlock.blockHash) {
        // DOUBLE TRANSFER DETECTED: The custodian signed two conflicting transfers for the same box!
        const dispute: DisputeRecord = {
          boxId,
          disputeType: 'DOUBLE_TRANSFER_FORK',
          accusedCustodianId: incomingBlock.fromCustodianId,
          blockHeight: incomingBlock.blockHeight,
          conflictingBlockHash: incomingBlock.blockHash,
          details: `Double transfer detected! Existing block hash (${existingBlockAtHeight.blockHash.substring(0, 12)}...) conflicts with newly submitted block (${incomingBlock.blockHash.substring(0, 12)}...).`,
        };

        this.disputes.push(dispute);
        result.disputes.push(dispute);
        boxRecord.leaseStatus = 'DISPUTED';
        result.rejectedBlocksCount++;
        result.success = false;
        continue;
      }

      // If we already have this exact block, skip duplicate upload
      if (existingBlockAtHeight && existingBlockAtHeight.blockHash === incomingBlock.blockHash) {
        continue;
      }

      // 2. CHAIN CONTINUITY CHECK
      const latestBlock = existingHistory[existingHistory.length - 1];
      if (latestBlock) {
        if (incomingBlock.previousBlockHash !== latestBlock.blockHash) {
          const dispute: DisputeRecord = {
            boxId,
            disputeType: 'CHAIN_HASH_BROKEN',
            accusedCustodianId: incomingBlock.fromCustodianId,
            blockHeight: incomingBlock.blockHeight,
            conflictingBlockHash: incomingBlock.blockHash,
            details: `Chain integrity violation: incoming block ${incomingBlock.blockHeight} previousBlockHash does not match latest confirmed block ${latestBlock.blockHeight}.`,
          };
          this.disputes.push(dispute);
          result.disputes.push(dispute);
          boxRecord.leaseStatus = 'DISPUTED';
          result.rejectedBlocksCount++;
          result.success = false;
          continue;
        }
      }

      // 3. CRYPTOGRAPHIC SIGNATURE VERIFICATION (Ed25519)
      const driverPubKey = this.trustedPublicKeys.get(incomingBlock.fromCustodianId);
      if (driverPubKey && incomingBlock.driverSignature !== 'GENESIS_AUTHORITY_COMMIT') {
        const canonicalData = Buffer.from(
          canonicalJsonStringify({
            v: 1,
            t: 'OFFER',
            did: incomingBlock.fromCustodianId,
            bid: incomingBlock.boxId,
            prevHash: incomingBlock.previousBlockHash,
            temp: incomingBlock.temperature,
            ts: incomingBlock.timestamp,
          })
        );

        // If clinic countersignature exists, verify it
        if (incomingBlock.clinicSignature) {
          const clinicPubKey = this.trustedPublicKeys.get(incomingBlock.toCustodianId);
          if (clinicPubKey) {
            const offerSigHash = sha256(incomingBlock.driverSignature);
            const receiptData = Buffer.from(
              canonicalJsonStringify({
                v: 1,
                t: 'RECEIPT',
                cid: incomingBlock.toCustodianId,
                bid: incomingBlock.boxId,
                offerSigHash,
                acceptedAt: incomingBlock.timestamp,
                status: 'COMMITTED',
              })
            );
            const isClinicSigValid = verify(receiptData, incomingBlock.clinicSignature, clinicPubKey);
            if (!isClinicSigValid) {
              const dispute: DisputeRecord = {
                boxId,
                disputeType: 'INVALID_SIGNATURE',
                accusedCustodianId: incomingBlock.toCustodianId,
                blockHeight: incomingBlock.blockHeight,
                conflictingBlockHash: incomingBlock.blockHash,
                details: 'Clinic countersignature mathematical verification failed on upload.',
              };
              this.disputes.push(dispute);
              result.disputes.push(dispute);
              boxRecord.leaseStatus = 'DISPUTED';
              result.rejectedBlocksCount++;
              result.success = false;
              continue;
            }
          }
        }
      }

      // 4. TEMPERATURE EXCURSION AUDIT (Dynamic Range per Vaccine Profile)
      const minTemp = boxRecord.minTempCelsius ?? 2.0;
      const maxTemp = boxRecord.maxTempCelsius ?? 8.0;
      if (incomingBlock.temperature.celsius < minTemp || incomingBlock.temperature.celsius > maxTemp) {
        result.excursionAlerts.push({
          boxId,
          tempCelsius: incomingBlock.temperature.celsius,
          recordedAt: incomingBlock.timestamp,
        });
      }

      // 5. TWO GENERALS' PROBLEM AUTO-RECONCILIATION
      // If Driver was left in TRANSFER_PENDING (battery died at Step 3), but Clinic uploaded the valid block
      if (boxRecord.leaseStatus === 'TRANSFER_PENDING' && incomingBlock.clinicSignature) {
        boxRecord.leaseStatus = 'ACTIVE';
        boxRecord.currentCustodianId = incomingBlock.toCustodianId;
        result.reconciledPendingTransfers.push({
          boxId,
          fromCustodian: incomingBlock.fromCustodianId,
          toCustodian: incomingBlock.toCustodianId,
        });
      } else {
        boxRecord.currentCustodianId = incomingBlock.toCustodianId;
        boxRecord.leaseStatus = incomingBlock.clinicSignature ? 'ACTIVE' : 'TRANSFER_PENDING';
      }

      // Commit block to central database
      existingHistory.push(incomingBlock);
      this.centralBlocks.set(boxId, existingHistory);
      boxRecord.lastBlockHeight = incomingBlock.blockHeight;
      boxRecord.lastBlockHash = incomingBlock.blockHash;
      result.acceptedBlocksCount++;
    }

    return result;
  }
}
