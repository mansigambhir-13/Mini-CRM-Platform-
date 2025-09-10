const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const Customer = require('../models/Customer');
const { orderSchema, bulkOrdersSchema } = require('../validation/schemas');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { queues } = require('../config/redis');

/**
 * @swagger
 * /api/orders:
 *   post:
 *     summary: Create a new order
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Order'
 *     responses:
 *       201:
 *         description: Order created successfully
 *       400:
 *         description: Validation error
 */
router.post('/', protect, async (req, res, next) => {
    try {
        const { error, value } = orderSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const customer = await Customer.findById(value.customerId);
        if (!customer) {
            return next(new AppError('Customer not found', 404));
        }

        const order = await Order.create(value);
        
        await queues.dataIngestion.add('order-created', {
            orderId: order._id,
            data: order
        });

        res.status(201).json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/orders/bulk:
 *   post:
 *     summary: Bulk create orders (async via queue)
 *     tags: [Orders]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               orders:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Order'
 *     responses:
 *       202:
 *         description: Bulk import job queued successfully
 *       400:
 *         description: Validation error
 */
router.post('/bulk', protect, async (req, res, next) => {
    try {
        const { error, value } = bulkOrdersSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const job = await queues.dataIngestion.add('bulk-orders', {
            orders: value.orders,
            userId: req.user._id
        });

        res.status(202).json({
            success: true,
            message: 'Bulk import job queued successfully',
            jobId: job.id
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/orders:
 *   get:
 *     summary: Get all orders with pagination and filters
 *     tags: [Orders]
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
 *         name: customerId
 *         schema:
 *           type: string
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *       - in: query
 *         name: minAmount
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxAmount
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Orders retrieved successfully
 */
router.get('/', protect, async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const query = {};
        
        if (req.query.customerId) {
            query.customerId = req.query.customerId;
        }
        
        if (req.query.status) {
            query.status = req.query.status;
        }
        
        if (req.query.minAmount) {
            query.amount = { $gte: parseFloat(req.query.minAmount) };
        }
        
        if (req.query.maxAmount) {
            query.amount = { ...query.amount, $lte: parseFloat(req.query.maxAmount) };
        }

        const [orders, total] = await Promise.all([
            Order.find(query)
                .populate('customerId', 'name email')
                .skip(skip)
                .limit(limit)
                .sort('-orderDate'),
            Order.countDocuments(query)
        ]);

        res.json({
            success: true,
            data: orders,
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
 * /api/orders/{id}:
 *   get:
 *     summary: Get order by ID
 *     tags: [Orders]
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
 *         description: Order retrieved successfully
 *       404:
 *         description: Order not found
 */
router.get('/:id', protect, async (req, res, next) => {
    try {
        const order = await Order.findById(req.params.id).populate('customerId', 'name email');
        
        if (!order) {
            return next(new AppError('Order not found', 404));
        }

        res.json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/orders/{id}:
 *   put:
 *     summary: Update order status
 *     tags: [Orders]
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
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *                 enum: [pending, processing, completed, cancelled, refunded]
 *     responses:
 *       200:
 *         description: Order updated successfully
 *       404:
 *         description: Order not found
 */
router.put('/:id', protect, async (req, res, next) => {
    try {
        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true, runValidators: true }
        );

        if (!order) {
            return next(new AppError('Order not found', 404));
        }

        res.json({
            success: true,
            data: order
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;