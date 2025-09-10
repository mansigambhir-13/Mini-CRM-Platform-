const Redis = require('ioredis');
const Bull = require('bull');
const logger = require('../utils/logger');

const redisConfig = {
    host: process.env.REDIS_HOST || 'localhost',
    port: process.env.REDIS_PORT || 6379,
    password: process.env.REDIS_PASSWORD,
    maxRetriesPerRequest: 3
};

const redis = new Redis(redisConfig);
const pubClient = new Redis(redisConfig);
const subClient = new Redis(redisConfig);

redis.on('connect', () => {
    logger.info('Redis connected successfully');
});

redis.on('error', (err) => {
    logger.error('Redis connection error:', err);
});

const queues = {
    dataIngestion: new Bull('data-ingestion', {
        redis: redisConfig
    }),
    campaignDelivery: new Bull('campaign-delivery', {
        redis: redisConfig
    }),
    deliveryReceipt: new Bull('delivery-receipt', {
        redis: redisConfig
    })
};

module.exports = {
    redis,
    pubClient,
    subClient,
    queues
};