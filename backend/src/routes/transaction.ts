import { Router } from 'express';
import { body, validationResult } from 'express-validator';
import { authenticate, AuthRequest } from '../middleware/auth';
import { binanceService } from '../services/binance';
import logger from '../utils/logger';

const router = Router();

/**
 * POST /api/transaction/process
 * Process a Binance Pay transaction and transfer to sub-account
 */
router.post(
  '/process',
  authenticate,
  [
    body('transactionId')
      .isString()
      .trim()
      .notEmpty()
      .withMessage('Transaction ID is required'),
  ],
  async (req: AuthRequest, res: any) => {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        res.status(400).json({ errors: errors.array() });
        return;
      }

      const { transactionId } = req.body;
      const email = req.user!.email;

      logger.info('Processing transaction request', { email, transactionId });

      // Process the transaction
      const result = await binanceService.processTransaction(email, transactionId);

      if (result.success) {
        res.status(200).json({
          success: true,
          message: result.message,
          data: result.details,
        });
      } else {
        // Return appropriate status codes based on error type
        let statusCode = 400;
        if (result.error === 'SUB_ACCOUNT_NOT_FOUND') {
          statusCode = 404;
        } else if (result.error === 'DUPLICATE_TRANSFER') {
          statusCode = 409;
        }

        res.status(statusCode).json({
          success: false,
          message: result.message,
          error: result.error,
          data: result.details,
        });
      }
    } catch (error: any) {
      logger.error('Unexpected error in transaction route', { error: error.message });
      res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: error.message,
      });
    }
  }
);

/**
 * GET /api/transaction/health
 * Health check endpoint
 */
router.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default router;
