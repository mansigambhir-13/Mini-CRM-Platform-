const express = require('express');
const router = express.Router();
const Campaign = require('../models/Campaign');
const Segment = require('../models/Segment');
const CommunicationLog = require('../models/CommunicationLog');
const Customer = require('../models/Customer');
const { campaignSchema } = require('../validation/schemas');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { queues } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * @swagger
 * /api/campaigns:
 *   post:
 *     summary: Create and launch a campaign
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Campaign'
 *     responses:
 *       201:
 *         description: Campaign created and launched successfully
 *       400:
 *         description: Validation error
 */
router.post('/', protect, async (req, res, next) => {
    try {
        const { error, value } = campaignSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        // Verify segment exists
        const segment = await Segment.findById(value.segmentId);
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        // Get audience
        const query = segment.buildMongoQuery();
        const customers = await Customer.find(query).select('_id name email');
        
        // Create campaign
        const campaign = await Campaign.create({
            ...value,
            createdBy: req.user._id,
            stats: {
                audienceSize: customers.length,
                sent: 0,
                failed: 0,
                deliveryRate: 0
            }
        });

        // Create communication logs for each customer
        const logs = customers.map(customer => ({
            campaignId: campaign._id,
            customerId: customer._id,
            message: value.message.replace('{name}', customer.name || 'Customer'),
            status: 'pending'
        }));

        await CommunicationLog.insertMany(logs);

        // Queue campaign delivery
        await queues.campaignDelivery.add('send-campaign', {
            campaignId: campaign._id,
            customers: customers.map(c => ({
                id: c._id,
                name: c.name,
                email: c.email
            }))
        });

        // Update campaign status
        campaign.status = 'running';
        campaign.startedAt = new Date();
        await campaign.save();

        res.status(201).json({
            success: true,
            data: campaign
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns:
 *   get:
 *     summary: Get all campaigns
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [draft, scheduled, running, completed, paused]
 *     responses:
 *       200:
 *         description: Campaigns retrieved successfully
 */
router.get('/', protect, async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const query = {};
        if (req.query.status) {
            query.status = req.query.status;
        }

        const [campaigns, total] = await Promise.all([
            Campaign.find(query)
                .populate('segmentId', 'name')
                .populate('createdBy', 'name email')
                .skip(skip)
                .limit(limit)
                .sort('-createdAt'),
            Campaign.countDocuments(query)
        ]);

        res.json({
            success: true,
            data: campaigns,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns/{id}:
 *   get:
 *     summary: Get campaign by ID with delivery stats
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Campaign retrieved successfully
 *       404:
 *         description: Campaign not found
 */
router.get('/:id', protect, async (req, res, next) => {
    try {
        const campaign = await Campaign.findById(req.params.id)
            .populate('segmentId', 'name rules')
            .populate('createdBy', 'name email');
        
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        // Get delivery stats
        const deliveryStats = await CommunicationLog.getDeliveryStats(campaign._id);

        res.json({
            success: true,
            data: {
                ...campaign.toObject(),
                deliveryStats
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns/{id}/logs:
 *   get:
 *     summary: Get campaign communication logs
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *       - in: query
 *         name: page
 *         schema:
 *           type: integer
 *           default: 1
 *       - in: query
 *         name: limit
 *         schema:
 *           type: integer
 *           default: 10
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *           enum: [pending, sent, failed, delivered, bounced]
 *     responses:
 *       200:
 *         description: Communication logs retrieved successfully
 */
router.get('/:id/logs', protect, async (req, res, next) => {
    try {
        const campaign = await Campaign.findById(req.params.id);
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const query = { campaignId: req.params.id };
        if (req.query.status) {
            query.status = req.query.status;
        }

        const [logs, total] = await Promise.all([
            CommunicationLog.find(query)
                .populate('customerId', 'name email')
                .skip(skip)
                .limit(limit)
                .sort('-createdAt'),
            CommunicationLog.countDocuments(query)
        ]);

        res.json({
            success: true,
            data: logs,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns/{id}/pause:
 *   post:
 *     summary: Pause a running campaign
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Campaign paused successfully
 *       404:
 *         description: Campaign not found
 */
router.post('/:id/pause', protect, async (req, res, next) => {
    try {
        const campaign = await Campaign.findById(req.params.id);
        
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        if (campaign.status !== 'running') {
            return next(new AppError('Can only pause running campaigns', 400));
        }

        campaign.status = 'paused';
        await campaign.save();

        res.json({
            success: true,
            message: 'Campaign paused successfully',
            data: campaign
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns/{id}/resume:
 *   post:
 *     summary: Resume a paused campaign
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Campaign resumed successfully
 *       404:
 *         description: Campaign not found
 */
router.post('/:id/resume', protect, async (req, res, next) => {
    try {
        const campaign = await Campaign.findById(req.params.id);
        
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        if (campaign.status !== 'paused') {
            return next(new AppError('Can only resume paused campaigns', 400));
        }

        campaign.status = 'running';
        await campaign.save();

        // Resume delivery
        const pendingLogs = await CommunicationLog.find({
            campaignId: campaign._id,
            status: 'pending'
        }).populate('customerId', 'name email');

        if (pendingLogs.length > 0) {
            await queues.campaignDelivery.add('send-campaign', {
                campaignId: campaign._id,
                customers: pendingLogs.map(log => ({
                    id: log.customerId._id,
                    name: log.customerId.name,
                    email: log.customerId.email
                }))
            });
        }

        res.json({
            success: true,
            message: 'Campaign resumed successfully',
            data: campaign
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/campaigns/stats/summary:
 *   get:
 *     summary: Get campaign statistics summary
 *     tags: [Campaigns]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Statistics retrieved successfully
 */
router.get('/stats/summary', protect, async (req, res, next) => {
    try {
        const [totalCampaigns, runningCampaigns, completedCampaigns, totalMessagesSent] = await Promise.all([
            Campaign.countDocuments(),
            Campaign.countDocuments({ status: 'running' }),
            Campaign.countDocuments({ status: 'completed' }),
            CommunicationLog.countDocuments({ status: { $in: ['sent', 'delivered'] } })
        ]);

        const recentCampaigns = await Campaign.find()
            .populate('segmentId', 'name')
            .sort('-createdAt')
            .limit(5);

        res.json({
            success: true,
            data: {
                totalCampaigns,
                runningCampaigns,
                completedCampaigns,
                totalMessagesSent,
                recentCampaigns
            }
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;