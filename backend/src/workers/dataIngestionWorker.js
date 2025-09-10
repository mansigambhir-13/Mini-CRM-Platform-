const { queues } = require('../config/redis');
const Customer = require('../models/Customer');
const Order = require('../models/Order');
const logger = require('../utils/logger');

queues.dataIngestion.process('bulk-customers', async (job) => {
    const { customers, userId } = job.data;
    const results = {
        success: 0,
        failed: 0,
        errors: []
    };

    for (const customerData of customers) {
        try {
            const existingCustomer = await Customer.findOne({ email: customerData.email });
            if (existingCustomer) {
                results.failed++;
                results.errors.push(`Customer with email ${customerData.email} already exists`);
                continue;
            }

            await Customer.create(customerData);
            results.success++;
            job.progress(Math.round((results.success + results.failed) / customers.length * 100));
        } catch (error) {
            results.failed++;
            results.errors.push(`Error creating customer ${customerData.email}: ${error.message}`);
            logger.error('Bulk customer import error:', error);
        }
    }

    logger.info(`Bulk customer import completed: ${results.success} success, ${results.failed} failed`);
    return results;
});

queues.dataIngestion.process('bulk-orders', async (job) => {
    const { orders, userId } = job.data;
    const results = {
        success: 0,
        failed: 0,
        errors: []
    };

    for (const orderData of orders) {
        try {
            const customer = await Customer.findById(orderData.customerId);
            if (!customer) {
                results.failed++;
                results.errors.push(`Customer ${orderData.customerId} not found for order`);
                continue;
            }

            await Order.create(orderData);
            results.success++;
            job.progress(Math.round((results.success + results.failed) / orders.length * 100));
        } catch (error) {
            results.failed++;
            results.errors.push(`Error creating order: ${error.message}`);
            logger.error('Bulk order import error:', error);
        }
    }

    logger.info(`Bulk order import completed: ${results.success} success, ${results.failed} failed`);
    return results;
});

queues.dataIngestion.process('customer-created', async (job) => {
    const { customerId, data } = job.data;
    logger.info(`Processing new customer: ${customerId}`);
    
    // Add any additional processing needed for new customers
    // For example: send welcome email, update analytics, etc.
    
    return { processed: true, customerId };
});

queues.dataIngestion.process('order-created', async (job) => {
    const { orderId, data } = job.data;
    logger.info(`Processing new order: ${orderId}`);
    
    // Add any additional processing needed for new orders
    // For example: update inventory, send confirmation, etc.
    
    return { processed: true, orderId };
});

queues.dataIngestion.on('completed', (job, result) => {
    logger.info(`Job ${job.id} completed with result:`, result);
});

queues.dataIngestion.on('failed', (job, err) => {
    logger.error(`Job ${job.id} failed with error:`, err);
});

module.exports = { startDataIngestionWorker: () => logger.info('Data ingestion worker started') };