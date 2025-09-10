const express = require('express');
const router = express.Router();
const CommunicationLog = require('../models/CommunicationLog');
const Campaign = require('../models/Campaign');
const { queues } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * @swagger
 * /api/delivery/receipt:
 *   post:
 *     summary: Delivery receipt webhook endpoint
 *     tags: [Delivery]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - messageId
 *               - customerId
 *               - status
 *             properties:
 *               messageId:
 *                 type: string
 *               customerId:
 *                 type: string
 *               status:
 *                 type: string
 *                 enum: [DELIVERED, FAILED, BOUNCED]
 *               deliveredAt:
 *                 type: string
 *                 format: date-time
 *               failedAt:
 *                 type: string
 *                 format: date-time
 *               failureReason:
 *                 type: string
 *               vendorResponse:
 *                 type: object
 *     responses:
 *       200:
 *         description: Receipt processed successfully
 */
router.post('/receipt', async (req, res) => {
    try {
        const { messageId, customerId, status, deliveredAt, failedAt, failureReason, vendorResponse } = req.body;
        
        logger.info(`Received delivery receipt: ${messageId} - ${status}`);
        
        // Queue the receipt for batch processing
        await queues.deliveryReceipt.add('process-receipt', {
            messageId,
            customerId,
            status,
            deliveredAt,
            failedAt,
            failureReason,
            vendorResponse
        });
        
        res.json({
            success: true,
            message: 'Delivery receipt queued for processing'
        });
    } catch (error) {
        logger.error('Delivery receipt error:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to process delivery receipt'
        });
    }
});

/**
 * @swagger
 * /api/delivery/status/{campaignId}:
 *   get:
 *     summary: Get real-time delivery status for a campaign
 *     tags: [Delivery]
 *     parameters:
 *       - in: path
 *         name: campaignId
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Delivery status retrieved successfully
 */
router.get('/status/:campaignId', async (req, res, next) => {
    try {
        const campaign = await Campaign.findById(req.params.campaignId);
        if (!campaign) {
            return res.status(404).json({
                success: false,
                error: 'Campaign not found'
            });
        }
        
        const stats = await CommunicationLog.getDeliveryStats(req.params.campaignId);
        
        // Calculate percentages
        const deliveryMetrics = {
            total: stats.total,
            sent: stats.sent,
            delivered: stats.delivered,
            failed: stats.failed,
            pending: stats.pending,
            bounced: stats.bounced,
            deliveryRate: stats.total > 0 ? ((stats.delivered / stats.total) * 100).toFixed(2) : 0,
            failureRate: stats.total > 0 ? ((stats.failed / stats.total) * 100).toFixed(2) : 0,
            pendingRate: stats.total > 0 ? ((stats.pending / stats.total) * 100).toFixed(2) : 0
        };
        
        res.json({
            success: true,
            data: {
                campaignId: req.params.campaignId,
                campaignName: campaign.name,
                status: campaign.status,
                metrics: deliveryMetrics,
                lastUpdated: new Date().toISOString()
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/delivery/retry:
 *   post:
 *     summary: Retry failed message deliveries
 *     tags: [Delivery]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - campaignId
 *             properties:
 *               campaignId:
 *                 type: string
 *               logIds:
 *                 type: array
 *                 items:
 *                   type: string
 *     responses:
 *       200:
 *         description: Retry initiated successfully
 */
router.post('/retry', async (req, res, next) => {
    try {
        const { campaignId, logIds } = req.body;
        
        let query = { campaignId, status: 'failed' };
        if (logIds && logIds.length > 0) {
            query._id = { $in: logIds };
        }
        
        const failedLogs = await CommunicationLog.find(query)
            .populate('customerId', 'name email');
        
        if (failedLogs.length === 0) {
            return res.json({
                success: true,
                message: 'No failed messages to retry'
            });
        }
        
        // Reset status to pending for retry
        await CommunicationLog.updateMany(
            query,
            { 
                $set: { status: 'pending' },
                $inc: { 'deliveryStatus.attempts': 1 }
            }
        );
        
        // Queue for re-delivery
        await queues.campaignDelivery.add('retry-delivery', {
            campaignId,
            logs: failedLogs.map(log => ({
                logId: log._id,
                customerId: log.customerId._id,
                customerName: log.customerId.name,
                customerEmail: log.customerId.email,
                message: log.message
            }))
        });
        
        res.json({
            success: true,
            message: `Queued ${failedLogs.length} messages for retry`,
            data: {
                retryCount: failedLogs.length
            }
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;