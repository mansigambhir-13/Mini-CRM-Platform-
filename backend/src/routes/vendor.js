const express = require('express');
const router = express.Router();
const axios = require('axios');
const logger = require('../utils/logger');

/**
 * @swagger
 * /api/vendor/send:
 *   post:
 *     summary: Dummy vendor API for sending messages
 *     tags: [Vendor]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - customerId
 *               - message
 *             properties:
 *               customerId:
 *                 type: string
 *               customerEmail:
 *                 type: string
 *               message:
 *                 type: string
 *               channel:
 *                 type: string
 *                 enum: [email, sms, push, in-app]
 *     responses:
 *       200:
 *         description: Message sent successfully
 *       500:
 *         description: Delivery failed
 */
router.post('/send', async (req, res) => {
    try {
        const { customerId, customerEmail, message, channel = 'email' } = req.body;
        
        // Simulate API processing time
        await new Promise(resolve => setTimeout(resolve, Math.random() * 1000));
        
        // Simulate success/failure based on configured rate
        const successRate = parseFloat(process.env.VENDOR_API_SUCCESS_RATE) || 0.9;
        const isSuccess = Math.random() < successRate;
        
        const response = {
            messageId: `MSG-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            customerId,
            customerEmail,
            channel,
            timestamp: new Date().toISOString()
        };
        
        if (isSuccess) {
            response.status = 'SENT';
            response.deliveryTime = Math.floor(Math.random() * 5000) + 1000; // 1-6 seconds
            
            // Simulate calling delivery receipt API after some time
            setTimeout(async () => {
                try {
                    await axios.post(`http://localhost:${process.env.PORT || 5000}/api/delivery/receipt`, {
                        messageId: response.messageId,
                        customerId,
                        status: Math.random() < 0.95 ? 'DELIVERED' : 'BOUNCED',
                        deliveredAt: new Date().toISOString(),
                        vendorResponse: {
                            code: 200,
                            message: 'Message delivered successfully'
                        }
                    });
                } catch (error) {
                    logger.error('Failed to send delivery receipt:', error.message);
                }
            }, response.deliveryTime);
            
            logger.info(`Message sent successfully: ${response.messageId}`);
            res.json({
                success: true,
                data: response
            });
        } else {
            response.status = 'FAILED';
            response.error = {
                code: 'DELIVERY_FAILED',
                message: 'Failed to deliver message to customer',
                reason: ['Invalid address', 'Service unavailable', 'Rate limit exceeded'][Math.floor(Math.random() * 3)]
            };
            
            // Still call delivery receipt API for failed messages
            setTimeout(async () => {
                try {
                    await axios.post(`http://localhost:${process.env.PORT || 5000}/api/delivery/receipt`, {
                        messageId: response.messageId,
                        customerId,
                        status: 'FAILED',
                        failedAt: new Date().toISOString(),
                        failureReason: response.error.reason,
                        vendorResponse: response.error
                    });
                } catch (error) {
                    logger.error('Failed to send delivery receipt:', error.message);
                }
            }, 500);
            
            logger.warn(`Message delivery failed: ${response.messageId}`);
            res.status(500).json({
                success: false,
                error: response.error,
                data: response
            });
        }
    } catch (error) {
        logger.error('Vendor API error:', error);
        res.status(500).json({
            success: false,
            error: {
                code: 'VENDOR_ERROR',
                message: 'Internal vendor API error'
            }
        });
    }
});

/**
 * @swagger
 * /api/vendor/batch:
 *   post:
 *     summary: Batch send messages to multiple customers
 *     tags: [Vendor]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - messages
 *             properties:
 *               messages:
 *                 type: array
 *                 items:
 *                   type: object
 *                   properties:
 *                     customerId:
 *                       type: string
 *                     customerEmail:
 *                       type: string
 *                     message:
 *                       type: string
 *     responses:
 *       200:
 *         description: Batch processing initiated
 */
router.post('/batch', async (req, res) => {
    try {
        const { messages } = req.body;
        const batchId = `BATCH-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        // Process messages asynchronously
        const processMessages = async () => {
            for (const msg of messages) {
                try {
                    await axios.post(`http://localhost:${process.env.PORT || 5000}/api/vendor/send`, msg);
                } catch (error) {
                    logger.error(`Batch message failed for customer ${msg.customerId}:`, error.message);
                }
                // Small delay between messages
                await new Promise(resolve => setTimeout(resolve, 100));
            }
        };
        
        // Don't await - let it process in background
        processMessages();
        
        res.json({
            success: true,
            data: {
                batchId,
                totalMessages: messages.length,
                status: 'PROCESSING',
                message: 'Batch processing initiated'
            }
        });
    } catch (error) {
        logger.error('Batch vendor API error:', error);
        res.status(500).json({
            success: false,
            error: {
                code: 'BATCH_ERROR',
                message: 'Failed to initiate batch processing'
            }
        });
    }
});

/**
 * @swagger
 * /api/vendor/status:
 *   get:
 *     summary: Check vendor API status
 *     tags: [Vendor]
 *     responses:
 *       200:
 *         description: Vendor API is operational
 */
router.get('/status', (req, res) => {
    res.json({
        success: true,
        data: {
            status: 'OPERATIONAL',
            successRate: process.env.VENDOR_API_SUCCESS_RATE || 0.9,
            timestamp: new Date().toISOString()
        }
    });
});

module.exports = router;