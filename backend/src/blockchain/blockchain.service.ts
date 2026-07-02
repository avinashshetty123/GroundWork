import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface OnChainTaskRecord {
  taskId: string;
  title: string;
  descriptionHash: string;
  creatorAddress: string;
  timestamp: number;
  txHash: string;
  blockNumber: number;
  network: string;
  mock: boolean;
}

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private readonly ledger = new Map<string, OnChainTaskRecord>();

  private sha256(input: string): string {
    return crypto.createHash('sha256').update(input).digest('hex');
  }

  async recordTask(params: {
    taskId: string;
    title: string;
    description?: string;
    creatorAddress?: string;
    timestamp?: number;
  }): Promise<OnChainTaskRecord> {
    const descHash = this.sha256(params.description || '');
    const ts = params.timestamp || Math.floor(Date.now() / 1000);
    const txHash = `0x${this.sha256(`${params.taskId}:${ts}:${Math.random()}`)}`;

    const record: OnChainTaskRecord = {
      taskId: params.taskId,
      title: params.title,
      descriptionHash: descHash,
      creatorAddress: params.creatorAddress || '0x0000000000000000000000000000000000000000',
      timestamp: ts,
      txHash,
      blockNumber: Math.floor(Math.random() * 9_000_000) + 1_000_000,
      network: 'mock',
      mock: true,
    };

    this.ledger.set(params.taskId, record);
    this.logger.log(`[Blockchain] Recorded task=${params.taskId} tx=${txHash}`);
    return record;
  }

  getRecord(taskId: string): OnChainTaskRecord | undefined {
    return this.ledger.get(taskId);
  }

  getAllRecords(): OnChainTaskRecord[] {
    return Array.from(this.ledger.values());
  }

  isRecorded(taskId: string): boolean {
    return this.ledger.has(taskId);
  }
}
