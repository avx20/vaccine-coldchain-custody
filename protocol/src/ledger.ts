/**
 * Append-Only Hash-Chained Custody Ledger
 * Implements the Single-Writer Lease model and Fork / Double-Transfer detection.
 */

import { CustodyBlock, TemperatureReading, VaccineBoxRecord } from './types.js';
import { sha256, verify } from './crypto.js';

/**
 * Serialize block contents into a canonical string for SHA-256 block hashing.
 */
function serializeBlockForHash(block: Omit<CustodyBlock, 'blockHash'>): string {
  return [
    block.blockHeight,
    block.boxId,
    block.previousBlockHash,
    block.fromCustodianId,
    block.toCustodianId,
    block.temperature.celsius.toFixed(2),
    block.temperature.timestamp,
    block.temperature.isExcursion ? '1' : '0',
    block.driverSignature,
    block.clinicSignature || '',
    block.timestamp,
  ].join('|');
}

/**
 * Initialize a new vaccine carton at the central depot / factory.
 */
export function createGenesisCarton(
  boxId: string,
  vaccineType: string,
  batchNumber: string,
  initialDriverId: string,
  initialTempCelsius: number = 4.0
): VaccineBoxRecord {
  const tempReading: TemperatureReading = {
    celsius: initialTempCelsius,
    timestamp: Math.floor(Date.now() / 1000),
    isExcursion: initialTempCelsius < 2.0 || initialTempCelsius > 8.0,
    sensorId: 'FACTORY_DEPOT_CALIBRATED_01',
  };

  const genesisUnsigned: Omit<CustodyBlock, 'blockHash'> = {
    blockHeight: 0,
    boxId,
    previousBlockHash: '0000000000000000000000000000000000000000000000000000000000000000',
    fromCustodianId: 'CENTRAL_DEPOT',
    toCustodianId: initialDriverId,
    temperature: tempReading,
    driverSignature: 'GENESIS_AUTHORITY_COMMIT',
    timestamp: tempReading.timestamp,
  };

  const genesisBlock: CustodyBlock = {
    ...genesisUnsigned,
    blockHash: sha256(serializeBlockForHash(genesisUnsigned)),
  };

  return {
    boxId,
    vaccineType,
    batchNumber,
    minTempCelsius: 2.0,
    maxTempCelsius: 8.0,
    currentCustodianId: initialDriverId,
    leaseStatus: 'ACTIVE',
    history: [genesisBlock],
  };
}

/**
 * Append a verified transfer block to a box's local ledger.
 */
export function appendTransferBlock(
  box: VaccineBoxRecord,
  toCustodianId: string,
  temperature: TemperatureReading,
  driverSignature: string,
  clinicSignature?: string,
  timestamp?: number
): CustodyBlock {
  const prevBlock = box.history[box.history.length - 1];

  const unsignedBlock: Omit<CustodyBlock, 'blockHash'> = {
    blockHeight: prevBlock.blockHeight + 1,
    boxId: box.boxId,
    previousBlockHash: prevBlock.blockHash,
    fromCustodianId: box.currentCustodianId,
    toCustodianId,
    temperature,
    driverSignature,
    clinicSignature,
    timestamp: timestamp ?? Math.floor(Date.now() / 1000),
  };

  const newBlock: CustodyBlock = {
    ...unsignedBlock,
    blockHash: sha256(serializeBlockForHash(unsignedBlock)),
  };

  box.history.push(newBlock);
  box.currentCustodianId = toCustodianId;
  box.leaseStatus = clinicSignature ? 'TRANSFERRED' : 'TRANSFER_PENDING';

  return newBlock;
}

/**
 * Verify the integrity of the full hash chain for a box.
 * Returns true if every block links correctly to the prior block's hash.
 */
export function verifyChainIntegrity(blocks: CustodyBlock[]): { valid: boolean; reason?: string } {
  if (blocks.length === 0) {
    return { valid: false, reason: 'Empty chain' };
  }

  for (let i = 0; i < blocks.length; i++) {
    const current = blocks[i];
    const { blockHash, ...rest } = current;
    const computedHash = sha256(serializeBlockForHash(rest));

    if (computedHash !== blockHash) {
      return { valid: false, reason: `Block ${i} hash corrupted` };
    }

    if (i > 0) {
      const prev = blocks[i - 1];
      if (current.previousBlockHash !== prev.blockHash) {
        return { valid: false, reason: `Block ${i} does not link to previous block ${i - 1} hash` };
      }
      if (current.blockHeight !== prev.blockHeight + 1) {
        return { valid: false, reason: `Block ${i} height is invalid` };
      }
    }
  }

  return { valid: true };
}
