import Binance from 'binance-api-node';
import { config } from '../config';
import logger from '../utils/logger';

export interface TransactionResult {
  success: boolean;
  message: string;
  details?: {
    subAccountEmail?: string;
    depositAmount?: string;
    depositAsset?: string;
    depositTimestamp?: number;
    transferId?: string;
  };
  error?: string;
}

const client = Binance({
  apiKey: config.binance.apiKey,
  apiSecret: config.binance.apiSecret,
});

export class BinanceService {
  /**
   * Step 1: Check if sub-account exists with the given email
   */
  async checkSubAccountExists(email: string): Promise<boolean> {
    try {
      logger.info('Checking if sub-account exists', { email });

      // @ts-ignore - binance-api-node types may be incomplete
      const response = await client.subAccountList();

      const subAccounts = response.subAccounts || [];
      const exists = subAccounts.some((acc: any) => acc.email === email);

      logger.info('Sub-account check result', { email, exists });
      return exists;
    } catch (error: any) {
      logger.error('Error checking sub-account', { email, error: error.message });
      throw new Error(`Failed to check sub-account: ${error.message}`);
    }
  }

  /**
   * Step 2: Check if there's an inbound Binance Pay deposit with the given transaction ID
   */
  async findInboundDeposit(transactionId: string): Promise<{
    found: boolean;
    deposit?: {
      amount: string;
      asset: string;
      insertTime: number;
    };
  }> {
    try {
      logger.info('Searching for inbound deposit', { transactionId });

      // Get deposit history
      // @ts-ignore
      const deposits = await client.depositHistory({
        startTime: Date.now() - 30 * 24 * 60 * 60 * 1000, // Last 30 days
      });

      // Find the deposit matching the transaction ID
      // Binance Pay deposits should have txId matching the transaction ID
      const deposit = deposits.find((d: any) => d.txId === transactionId);

      if (!deposit) {
        logger.info('No matching deposit found', { transactionId });
        return { found: false };
      }

      logger.info('Found matching deposit', {
        transactionId,
        amount: deposit.amount,
        asset: deposit.coin,
        insertTime: deposit.insertTime,
      });

      return {
        found: true,
        deposit: {
          amount: deposit.amount,
          asset: deposit.coin,
          insertTime: deposit.insertTime,
        },
      };
    } catch (error: any) {
      logger.error('Error finding inbound deposit', { transactionId, error: error.message });
      throw new Error(`Failed to find inbound deposit: ${error.message}`);
    }
  }

  /**
   * Step 3: Check if there's an outbound transfer after the deposit
   */
  async checkOutboundTransferExists(
    amount: string,
    asset: string,
    afterTimestamp: number
  ): Promise<boolean> {
    try {
      logger.info('Checking for outbound transfer', { amount, asset, afterTimestamp });

      // Get withdrawal history
      // @ts-ignore
      const withdrawals = await client.withdrawHistory({
        startTime: afterTimestamp,
      });

      // Check if there's a withdrawal with the same amount after the deposit
      const outboundExists = withdrawals.some(
        (w: any) =>
          w.coin === asset &&
          w.amount === amount &&
          w.applyTime >= afterTimestamp
      );

      logger.info('Outbound transfer check result', { amount, asset, outboundExists });
      return outboundExists;
    } catch (error: any) {
      logger.error('Error checking outbound transfer', { error: error.message });
      throw new Error(`Failed to check outbound transfer: ${error.message}`);
    }
  }

  /**
   * Step 4 & 5: Transfer funds to spot wallet, then to sub-account
   */
  async transferToSubAccount(
    email: string,
    amount: string,
    asset: string
  ): Promise<{ transferId: string }> {
    try {
      logger.info('Starting transfer process', { email, amount, asset });

      // Step 1: Transfer from Funding wallet to Spot wallet
      // Note: FUNDING to MAIN is the universal transfer type
      logger.info('Transferring from Funding to Spot wallet');
      // @ts-ignore
      await client.universalTransfer({
        type: 'FUNDING_MAIN',
        asset: asset,
        amount: amount,
      });

      logger.info('Successfully transferred to Spot wallet');

      // Step 2: Transfer from Main account Spot to Sub-account Spot
      logger.info('Transferring from Main to Sub-account', { email });
      // @ts-ignore
      const subTransferResult = await client.subAccountTransfer({
        toEmail: email,
        asset: asset,
        amount: amount,
      });

      logger.info('Successfully transferred to sub-account', {
        email,
        transferId: subTransferResult.txnId,
      });

      return { transferId: subTransferResult.txnId };
    } catch (error: any) {
      logger.error('Error during transfer', { email, amount, asset, error: error.message });
      throw new Error(`Failed to transfer funds: ${error.message}`);
    }
  }

  /**
   * Main workflow: Process the transaction
   */
  async processTransaction(email: string, transactionId: string): Promise<TransactionResult> {
    try {
      // Step 1: Check if sub-account exists
      const subAccountExists = await this.checkSubAccountExists(email);
      if (!subAccountExists) {
        return {
          success: false,
          message: 'Sub-account does not exist for this email',
          error: 'SUB_ACCOUNT_NOT_FOUND',
        };
      }

      // Step 2: Find the inbound deposit
      const depositResult = await this.findInboundDeposit(transactionId);
      if (!depositResult.found || !depositResult.deposit) {
        return {
          success: false,
          message: 'No matching Binance Pay deposit found with this transaction ID',
          error: 'DEPOSIT_NOT_FOUND',
        };
      }

      const { amount, asset, insertTime } = depositResult.deposit;

      // Step 3: Check if outbound transfer already exists
      const outboundExists = await this.checkOutboundTransferExists(amount, asset, insertTime);
      if (outboundExists) {
        return {
          success: false,
          message:
            'An outbound transfer already exists after this deposit. Please contact support for manual handling.',
          error: 'DUPLICATE_TRANSFER',
          details: {
            depositAmount: amount,
            depositAsset: asset,
            depositTimestamp: insertTime,
          },
        };
      }

      // Step 4 & 5: Transfer the funds
      const transferResult = await this.transferToSubAccount(email, amount, asset);

      return {
        success: true,
        message: 'Successfully transferred funds to sub-account',
        details: {
          subAccountEmail: email,
          depositAmount: amount,
          depositAsset: asset,
          depositTimestamp: insertTime,
          transferId: transferResult.transferId,
        },
      };
    } catch (error: any) {
      logger.error('Error processing transaction', { email, transactionId, error: error.message });
      return {
        success: false,
        message: 'An error occurred while processing the transaction',
        error: error.message,
      };
    }
  }
}

export const binanceService = new BinanceService();
