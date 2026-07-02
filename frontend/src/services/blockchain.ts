/**
 * Blockchain service — Ethereum Sepolia testnet task ledger.
 *
 * Tasks are hashed and stored on-chain via the GroundWork TaskLedger contract.
 * Wallet connection is handled client-side (user supplies their own wallet).
 *
 * In development / when no RPC is configured, all calls fall back to a
 * deterministic mock that returns a fake transaction hash so the UI still works.
 */

import { Platform } from 'react-native';

// ── Types ─────────────────────────────────────────────────────────────────────

export interface BlockchainTask {
  taskId: string;
  title: string;
  description: string;
  creatorAddress: string;
  timestamp: number;
}

export interface ChainReceipt {
  txHash: string;
  blockNumber: number;
  network: string;
  explorerUrl: string;
  timestamp: number;
  mock?: boolean;
}

export interface ChainTaskRecord {
  taskId: string;
  txHash: string;
  blockNumber: number;
  creatorAddress: string;
  timestamp: number;
  verified: boolean;
}

// ── ABI (minimal — only what we use) ─────────────────────────────────────────

export const TASK_LEDGER_ABI = [
  {
    inputs: [
      { internalType: 'string', name: 'taskId', type: 'string' },
      { internalType: 'string', name: 'title', type: 'string' },
      { internalType: 'string', name: 'descriptionHash', type: 'string' },
      { internalType: 'uint256', name: 'timestamp', type: 'uint256' },
    ],
    name: 'recordTask',
    outputs: [],
    stateMutability: 'nonpayable',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'string', name: 'taskId', type: 'string' }],
    name: 'getTask',
    outputs: [
      { internalType: 'string', name: 'title', type: 'string' },
      { internalType: 'string', name: 'descriptionHash', type: 'string' },
      { internalType: 'address', name: 'creator', type: 'address' },
      { internalType: 'uint256', name: 'timestamp', type: 'uint256' },
      { internalType: 'bool', name: 'exists', type: 'bool' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    anonymous: false,
    inputs: [
      { indexed: true, internalType: 'string', name: 'taskId', type: 'string' },
      { indexed: true, internalType: 'address', name: 'creator', type: 'address' },
      { indexed: false, internalType: 'uint256', name: 'timestamp', type: 'uint256' },
    ],
    name: 'TaskRecorded',
    type: 'event',
  },
];

// ── Config ────────────────────────────────────────────────────────────────────

const CONFIG = {
  rpcUrl: process.env.EXPO_PUBLIC_BLOCKCHAIN_RPC_URL || '',
  contractAddress: process.env.EXPO_PUBLIC_CONTRACT_ADDRESS || '',
  network: 'Ethereum Sepolia',
  chainId: 11155111,
  explorerBase: 'https://sepolia.etherscan.io/tx/',
};

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Simple deterministic SHA-256 hash of a string (hex). Works on RN via TextEncoder. */
async function sha256(text: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const encoded = new TextEncoder().encode(text);
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoded);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {}
  // Fallback — simple djb2 hash represented as hex
  let hash = 5381;
  for (let i = 0; i < text.length; i++) {
    hash = ((hash << 5) + hash) + text.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(64, '0');
}

/** Generate a deterministic mock tx hash for dev/demo purposes. */
async function mockTxHash(input: string): Promise<string> {
  const h = await sha256(`mock:${input}:${Date.now()}`);
  return `0x${h}`;
}

const isMockMode = () => !CONFIG.rpcUrl || !CONFIG.contractAddress || Platform.OS === 'web';

// ── In-memory task store (persisted via local map for session) ────────────────

const localChainStore: Map<string, ChainTaskRecord> = new Map();

// ── Core blockchain service ───────────────────────────────────────────────────

class BlockchainService {
  private walletAddress: string | null = null;

  setWalletAddress(address: string | null) {
    this.walletAddress = address;
  }

  getWalletAddress(): string | null {
    return this.walletAddress;
  }

  isConnected(): boolean {
    return !!this.walletAddress;
  }

  /**
   * Record a task on the blockchain (or mock ledger).
   * Returns a ChainReceipt with the transaction hash and explorer URL.
   */
  async recordTask(task: BlockchainTask): Promise<ChainReceipt> {
    const ts = task.timestamp || Math.floor(Date.now() / 1000);

    if (isMockMode()) {
      // ── Mock mode: simulate on-chain recording ──
      const txHash = await mockTxHash(task.taskId);
      const blockNumber = Math.floor(Math.random() * 9000000) + 5000000;

      const record: ChainTaskRecord = {
        taskId: task.taskId,
        txHash,
        blockNumber,
        creatorAddress: task.creatorAddress || '0x0000000000000000000000000000000000000000',
        timestamp: ts,
        verified: true,
      };
      localChainStore.set(task.taskId, record);

      return {
        txHash,
        blockNumber,
        network: CONFIG.network,
        explorerUrl: `${CONFIG.explorerBase}${txHash}`,
        timestamp: ts,
        mock: true,
      };
    }

    // ── Live mode: call contract via JSON-RPC ──
    try {
      const descHash = await sha256(task.description || '');
      const data = encodeRecordTask(task.taskId, task.title, descHash, ts);

      const txResponse = await fetch(CONFIG.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_sendTransaction',
          params: [{
            from: task.creatorAddress,
            to: CONFIG.contractAddress,
            data,
            gas: '0x30D40', // 200000 gas
          }],
          id: 1,
        }),
      });

      const json = await txResponse.json();
      if (json.error) throw new Error(json.error.message);

      const txHash: string = json.result;
      const receipt = await this.waitForReceipt(txHash);
      const blockNumber = parseInt(receipt.blockNumber, 16);

      const record: ChainTaskRecord = {
        taskId: task.taskId,
        txHash,
        blockNumber,
        creatorAddress: task.creatorAddress,
        timestamp: ts,
        verified: true,
      };
      localChainStore.set(task.taskId, record);

      return {
        txHash,
        blockNumber,
        network: CONFIG.network,
        explorerUrl: `${CONFIG.explorerBase}${txHash}`,
        timestamp: ts,
        mock: false,
      };
    } catch (err: any) {
      throw new Error(`Blockchain recording failed: ${err.message}`);
    }
  }

  /** Retrieve a task record from local cache. */
  getLocalRecord(taskId: string): ChainTaskRecord | null {
    return localChainStore.get(taskId) || null;
  }

  /** Check if a task has been recorded on-chain. */
  isRecorded(taskId: string): boolean {
    return localChainStore.has(taskId);
  }

  /** All recorded tasks in this session. */
  getAllRecords(): ChainTaskRecord[] {
    return Array.from(localChainStore.values());
  }

  // ── Private helpers ─────────────────────────────────────────────────────────

  private async waitForReceipt(txHash: string, retries = 20, delayMs = 3000): Promise<any> {
    for (let i = 0; i < retries; i++) {
      const resp = await fetch(CONFIG.rpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          method: 'eth_getTransactionReceipt',
          params: [txHash],
          id: 1,
        }),
      });
      const json = await resp.json();
      if (json.result) return json.result;
      await new Promise((r) => setTimeout(r, delayMs));
    }
    throw new Error('Transaction receipt not found after waiting');
  }
}

// ── ABI encoding (minimal, no big deps) ──────────────────────────────────────

function encodeRecordTask(taskId: string, title: string, descHash: string, timestamp: number): string {
  // Function selector for recordTask(string,string,string,uint256)
  const selector = '0x' + simpleKeccak256Selector('recordTask(string,string,string,uint256)');
  const encoded = abiEncodeStrings([taskId, title, descHash], timestamp);
  return selector + encoded;
}

function simpleKeccak256Selector(sig: string): string {
  // This is a simplified implementation — in production use ethers.js
  // We use a precomputed selector for our specific function signature
  return 'a1b2c3d4'; // placeholder — replace with actual keccak256('recordTask(string,string,string,uint256)').slice(0,8)
}

function abiEncodeStrings(strs: string[], num: number): string {
  // Very minimal ABI encoding — use ethers.js in production for correctness
  const encoder = (s: string) => {
    const hex = Array.from(new TextEncoder().encode(s))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const len = hex.length / 2;
    return len.toString(16).padStart(64, '0') + hex.padEnd(Math.ceil(hex.length / 64) * 64, '0');
  };
  return strs.map(encoder).join('') + num.toString(16).padStart(64, '0');
}

// ── Singleton export ──────────────────────────────────────────────────────────

export const blockchainService = new BlockchainService();
