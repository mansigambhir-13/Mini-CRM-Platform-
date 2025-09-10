const { queues } = require('../config/redis');
const CommunicationLog = require('../models/CommunicationLog');
const Campaign = require('../models/Campaign');
const axios = require('axios');
const logger = require('../utils/logger');

const BATCH_SIZE = 10;
const DELAY_BETWEEN_BATCHES = 2000; // 2 seconds

queues.campaignDelivery.process('send-campaign', async (job) => {
    const { campaignId, customers } = job.data;
    
    logger.info(`Starting campaign delivery for campaign ${campaignId} with ${customers.length} customers`);
    
    const results = {
        sent: 0,
        failed: 0,
        errors: []
    };
    
    // Process in batches
    for (let i = 0; i < customers.length; i += BATCH_SIZE) {
        const batch = customers.slice(i, i + BATCH_SIZE);
        
        const batchPromises = batch.map(async (customer) => {
            try {
                const log = await CommunicationLog.findOne({
                    campaignId,
                    customerId: customer.id,
                    status: 'pending'
                });
                
                if (!log) {
                    logger.warn(`No pending log found for customer ${customer.id}`);
                    return;
                }
                
                // Send via vendor API
                const response = await axios.post(
                    `http://localhost:${process.env.PORT || 5000}/api/vendor/send`,
                    {
                        customerId: customer.id,
                        customerEmail: customer.email,
                        message: log.message,
                        channel: log.channel || 'email'
                    }
                );
                
                // Update log status
                log.status = 'sent';
                log.deliveryStatus.vendorResponse = response.data.data;
                await log.save();
                
                results.sent++;
            } catch (error) {
                logger.error(`Failed to send to customer ${customer.id}:`, error.message);
                
                // Update log as failed
                const log = await CommunicationLog.findOne({
                    campaignId,
                    customerId: customer.id
                });
                
                if (log) {
                    log.status = 'failed';
                    log.deliveryStatus.failureReason = error.response?.data?.error?.message || error.message;
                    log.deliveryStatus.attempts = (log.deliveryStatus.attempts || 0) + 1;
                    await log.save();
                }
                
                results.failed++;
                results.errors.push({
                    customerId: customer.id,
                    error: error.message
                });
            }
        });
        
        await Promise.all(batchPromises);
        
        // Update progress
        const progress = Math.round(((i + batch.length) / customers.length) * 100);
        job.progress(progress);
        
        // Delay between batches to avoid overwhelming the vendor API
        if (i + BATCH_SIZE < customers.length) {
            await new Promise(resolve => setTimeout(resolve, DELAY_BETWEEN_BATCHES));
        }
    }
    
    // Update campaign stats
    const campaign = await Campaign.findById(campaignId);
    if (campaign) {
        await campaign.updateStats(results.sent, results.failed);
        
        // Check if all messages have been processed
        const pendingCount = await CommunicationLog.countDocuments({
            campaignId,
            status: 'pending'
        });
        
        if (pendingCount === 0) {
            campaign.status = 'completed';
            campaign.completedAt = new Date();
            await campaign.save();
        }
    }
    
    logger.info(`Campaign delivery completed: ${results.sent} sent, ${results.failed} failed`);
    return results;
});

queues.campaignDelivery.process('retry-delivery', async (job) => {
    const { campaignId, logs } = job.data;
    
    logger.info(`Retrying delivery for ${logs.length} failed messages`);
    
    const results = {
        sent: 0,
        failed: 0
    };
    
    for (const logData of logs) {
        try {
            const response = await axios.post(
                `http://localhost:${process.env.PORT || 5000}/api/vendor/send`,
                {
                    customerId: logData.customerId,
                    customerEmail: logData.customerEmail,
                    message: logData.message
                }
            );
            
            const log = await CommunicationLog.findById(logData.logId);
            if (log) {
                log.status = 'sent';
                log.deliveryStatus.vendorResponse = response.data.data;
                await log.save();
            }
            
            results.sent++;
        } catch (error) {
            logger.error(`Retry failed for log ${logData.logId}:`, error.message);
            
            const log = await CommunicationLog.findById(logData.logId);
            if (log) {
                log.status = 'failed';
                log.deliveryStatus.failureReason = error.message;
                await log.save();
            }
            
            results.failed++;
        }
        
        job.progress(Math.round(((results.sent + results.failed) / logs.length) * 100));
    }
    
    // Update campaign stats
    const campaign = await Campaign.findById(campaignId);
    if (campaign) {
        const stats = await CommunicationLog.getDeliveryStats(campaignId);
        campaign.stats.sent = stats.sent + stats.delivered;
        campaign.stats.failed = stats.failed;
        campaign.stats.deliveryRate = campaign.stats.audienceSize > 0
            ? ((campaign.stats.sent / campaign.stats.audienceSize) * 100).toFixed(2)
            : 0;
        await campaign.save();
    }
    
    logger.info(`Retry completed: ${results.sent} sent, ${results.failed} failed`);
    return results;
});

// Process delivery receipts in batches
const receiptBatch = [];
let receiptBatchTimer = null;

queues.deliveryReceipt.process('process-receipt', async (job) => {
    const receipt = job.data;
    receiptBatch.push(receipt);
    
    // Clear existing timer
    if (receiptBatchTimer) {
        clearTimeout(receiptBatchTimer);
    }
    
    // Process batch if it reaches size limit or after timeout
    if (receiptBatch.length >= 50) {
        await processBatchReceipts();
    } else {
        receiptBatchTimer = setTimeout(processBatchReceipts, 5000); // 5 seconds
    }
    
    return { processed: true, messageId: receipt.messageId };
});

async function processBatchReceipts() {
    if (receiptBatch.length === 0) return;
    
    const batch = [...receiptBatch];
    receiptBatch.length = 0;
    
    logger.info(`Processing batch of ${batch.length} delivery receipts`);
    
    for (const receipt of batch) {
        try {
            const log = await CommunicationLog.findOne({
                customerId: receipt.customerId,
                'deliveryStatus.vendorResponse.messageId': receipt.messageId
            });
            
            if (!log) {
                logger.warn(`No log found for message ${receipt.messageId}`);
                continue;
            }
            
            // Update status based on vendor response
            if (receipt.status === 'DELIVERED') {
                log.status = 'delivered';
                log.deliveryStatus.deliveredAt = receipt.deliveredAt;
            } else if (receipt.status === 'FAILED') {
                log.status = 'failed';
                log.deliveryStatus.failureReason = receipt.failureReason;
            } else if (receipt.status === 'BOUNCED') {
                log.status = 'bounced';
                log.deliveryStatus.failureReason = 'Message bounced';
            }
            
            log.deliveryStatus.vendorResponse = {
                ...log.deliveryStatus.vendorResponse,
                ...receipt.vendorResponse
            };
            
            await log.save();
            
            // Update campaign stats if this is the last pending message
            const campaign = await Campaign.findById(log.campaignId);
            if (campaign) {
                const stats = await CommunicationLog.getDeliveryStats(log.campaignId);
                campaign.stats.sent = stats.sent + stats.delivered;
                campaign.stats.failed = stats.failed + stats.bounced;
                campaign.stats.deliveryRate = campaign.stats.audienceSize > 0
                    ? (((stats.sent + stats.delivered) / campaign.stats.audienceSize) * 100).toFixed(2)
                    : 0;
                
                if (stats.pending === 0 && campaign.status === 'running') {
                    campaign.status = 'completed';
                    campaign.completedAt = new Date();
                }
                
                await campaign.save();
            }
        } catch (error) {
            logger.error(`Error processing receipt for message ${receipt.messageId}:`, error);
        }
    }
    
    logger.info('Batch receipt processing completed');
}

// Event handlers
queues.campaignDelivery.on('completed', (job, result) => {
    logger.info(`Campaign delivery job ${job.id} completed:`, result);
});

queues.campaignDelivery.on('failed', (job, err) => {
    logger.error(`Campaign delivery job ${job.id} failed:`, err);
});

queues.deliveryReceipt.on('completed', (job, result) => {
    logger.debug(`Delivery receipt job ${job.id} completed:`, result);
});

queues.deliveryReceipt.on('failed', (job, err) => {
    logger.error(`Delivery receipt job ${job.id} failed:`, err);
});

module.exports = {
    startCampaignDeliveryWorker: () => logger.info('Campaign delivery worker started'),
    startDeliveryReceiptWorker: () => logger.info('Delivery receipt worker started')
};