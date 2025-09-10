const express = require('express');
const router = express.Router();
const Segment = require('../models/Segment');
const Customer = require('../models/Customer');
const { segmentSchema } = require('../validation/schemas');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');

/**
 * @swagger
 * /api/segments:
 *   post:
 *     summary: Create a new segment
 *     tags: [Segments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Segment'
 *     responses:
 *       201:
 *         description: Segment created successfully
 *       400:
 *         description: Validation error
 */
router.post('/', protect, async (req, res, next) => {
    try {
        const { error, value } = segmentSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        value.createdBy = req.user._id;
        
        const segment = new Segment(value);
        
        // Calculate audience size
        const query = segment.buildMongoQuery();
        const audienceSize = await Customer.countDocuments(query);
        segment.audienceSize = audienceSize;
        segment.lastCalculated = new Date();
        
        await segment.save();

        res.status(201).json({
            success: true,
            data: segment
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/segments/preview:
 *   post:
 *     summary: Preview segment audience without saving
 *     tags: [Segments]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               rules:
 *                 type: object
 *     responses:
 *       200:
 *         description: Segment preview successful
 */
router.post('/preview', protect, async (req, res, next) => {
    try {
        const tempSegment = new Segment({ 
            name: 'temp', 
            rules: req.body.rules 
        });
        
        const query = tempSegment.buildMongoQuery();
        const [customers, count] = await Promise.all([
            Customer.find(query).limit(10).select('name email totalSpend visits lastVisit'),
            Customer.countDocuments(query)
        ]);

        res.json({
            success: true,
            data: {
                audienceSize: count,
                sampleCustomers: customers,
                query: process.env.NODE_ENV === 'development' ? query : undefined
            }
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/segments:
 *   get:
 *     summary: Get all segments
 *     tags: [Segments]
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
 *     responses:
 *       200:
 *         description: Segments retrieved successfully
 */
router.get('/', protect, async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const [segments, total] = await Promise.all([
            Segment.find({ isActive: true })
                .populate('createdBy', 'name email')
                .skip(skip)
                .limit(limit)
                .sort('-createdAt'),
            Segment.countDocuments({ isActive: true })
        ]);

        res.json({
            success: true,
            data: segments,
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
 * /api/segments/{id}:
 *   get:
 *     summary: Get segment by ID
 *     tags: [Segments]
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
 *         description: Segment retrieved successfully
 *       404:
 *         description: Segment not found
 */
router.get('/:id', protect, async (req, res, next) => {
    try {
        const segment = await Segment.findById(req.params.id)
            .populate('createdBy', 'name email');
        
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        res.json({
            success: true,
            data: segment
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/segments/{id}/customers:
 *   get:
 *     summary: Get customers in a segment
 *     tags: [Segments]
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
 *     responses:
 *       200:
 *         description: Customers retrieved successfully
 *       404:
 *         description: Segment not found
 */
router.get('/:id/customers', protect, async (req, res, next) => {
    try {
        const segment = await Segment.findById(req.params.id);
        
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const query = segment.buildMongoQuery();
        const [customers, total] = await Promise.all([
            Customer.find(query).skip(skip).limit(limit),
            Customer.countDocuments(query)
        ]);

        res.json({
            success: true,
            data: customers,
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
 * /api/segments/{id}/refresh:
 *   post:
 *     summary: Refresh segment audience size
 *     tags: [Segments]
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
 *         description: Segment refreshed successfully
 *       404:
 *         description: Segment not found
 */
router.post('/:id/refresh', protect, async (req, res, next) => {
    try {
        const segment = await Segment.findById(req.params.id);
        
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        const query = segment.buildMongoQuery();
        const audienceSize = await Customer.countDocuments(query);
        
        segment.audienceSize = audienceSize;
        segment.lastCalculated = new Date();
        await segment.save();

        res.json({
            success: true,
            data: segment
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/segments/{id}:
 *   put:
 *     summary: Update segment
 *     tags: [Segments]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Segment'
 *     responses:
 *       200:
 *         description: Segment updated successfully
 *       404:
 *         description: Segment not found
 */
router.put('/:id', protect, async (req, res, next) => {
    try {
        const { error, value } = segmentSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const segment = await Segment.findById(req.params.id);
        
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        Object.assign(segment, value);
        
        // Recalculate audience size
        const query = segment.buildMongoQuery();
        segment.audienceSize = await Customer.countDocuments(query);
        segment.lastCalculated = new Date();
        
        await segment.save();

        res.json({
            success: true,
            data: segment
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/segments/{id}:
 *   delete:
 *     summary: Delete segment (soft delete)
 *     tags: [Segments]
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
 *         description: Segment deleted successfully
 *       404:
 *         description: Segment not found
 */
router.delete('/:id', protect, async (req, res, next) => {
    try {
        const segment = await Segment.findById(req.params.id);
        
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        segment.isActive = false;
        await segment.save();

        res.json({
            success: true,
            message: 'Segment deleted successfully'
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;