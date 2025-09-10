const { startDataIngestionWorker } = require('./dataIngestionWorker');
const { startCampaignDeliveryWorker, startDeliveryReceiptWorker } = require('./campaignDeliveryWorker');
const logger = require('../utils/logger');

const startAllWorkers = () => {
    logger.info('Starting all queue workers...');
    
    startDataIngestionWorker();
    startCampaignDeliveryWorker();
    startDeliveryReceiptWorker();
    
    logger.info('All workers started successfully');
};

module.exports = { startAllWorkers };