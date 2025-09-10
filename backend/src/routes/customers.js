const express = require('express');
const router = express.Router();
const Customer = require('../models/Customer');
const { customerSchema, bulkCustomersSchema } = require('../validation/schemas');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const { queues } = require('../config/redis');
const logger = require('../utils/logger');

/**
 * @swagger
 * /api/customers:
 *   post:
 *     summary: Create a new customer
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Customer'
 *     responses:
 *       201:
 *         description: Customer created successfully
 *       400:
 *         description: Validation error
 */
router.post('/', protect, async (req, res, next) => {
    try {
        const { error, value } = customerSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const existingCustomer = await Customer.findOne({ email: value.email });
        if (existingCustomer) {
            return next(new AppError('Customer with this email already exists', 400));
        }

        const customer = await Customer.create(value);
        
        await queues.dataIngestion.add('customer-created', {
            customerId: customer._id,
            data: customer
        });

        res.status(201).json({
            success: true,
            data: customer
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/customers/bulk:
 *   post:
 *     summary: Bulk create customers (async via queue)
 *     tags: [Customers]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               customers:
 *                 type: array
 *                 items:
 *                   $ref: '#/components/schemas/Customer'
 *     responses:
 *       202:
 *         description: Bulk import job queued successfully
 *       400:
 *         description: Validation error
 */
router.post('/bulk', protect, async (req, res, next) => {
    try {
        const { error, value } = bulkCustomersSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const job = await queues.dataIngestion.add('bulk-customers', {
            customers: value.customers,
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
 * /api/customers:
 *   get:
 *     summary: Get all customers with pagination and filters
 *     tags: [Customers]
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
 *         name: search
 *         schema:
 *           type: string
 *       - in: query
 *         name: minSpend
 *         schema:
 *           type: number
 *       - in: query
 *         name: maxSpend
 *         schema:
 *           type: number
 *     responses:
 *       200:
 *         description: Customers retrieved successfully
 */
router.get('/', protect, async (req, res, next) => {
    try {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const skip = (page - 1) * limit;

        const query = {};
        
        if (req.query.search) {
            query.$or = [
                { name: { $regex: req.query.search, $options: 'i' } },
                { email: { $regex: req.query.search, $options: 'i' } }
            ];
        }
        
        if (req.query.minSpend) {
            query.totalSpend = { $gte: parseFloat(req.query.minSpend) };
        }
        
        if (req.query.maxSpend) {
            query.totalSpend = { ...query.totalSpend, $lte: parseFloat(req.query.maxSpend) };
        }

        const [customers, total] = await Promise.all([
            Customer.find(query).skip(skip).limit(limit).sort('-createdAt'),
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
 * /api/customers/{id}:
 *   get:
 *     summary: Get customer by ID
 *     tags: [Customers]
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
 *         description: Customer retrieved successfully
 *       404:
 *         description: Customer not found
 */
router.get('/:id', protect, async (req, res, next) => {
    try {
        const customer = await Customer.findById(req.params.id);
        
        if (!customer) {
            return next(new AppError('Customer not found', 404));
        }

        res.json({
            success: true,
            data: customer
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/customers/{id}:
 *   put:
 *     summary: Update customer
 *     tags: [Customers]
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
 *             $ref: '#/components/schemas/Customer'
 *     responses:
 *       200:
 *         description: Customer updated successfully
 *       404:
 *         description: Customer not found
 */
router.put('/:id', protect, async (req, res, next) => {
    try {
        const { error, value } = customerSchema.validate(req.body);
        if (error) {
            return next(new AppError(error.details[0].message, 400));
        }

        const customer = await Customer.findByIdAndUpdate(
            req.params.id,
            value,
            { new: true, runValidators: true }
        );

        if (!customer) {
            return next(new AppError('Customer not found', 404));
        }

        res.json({
            success: true,
            data: customer
        });
    } catch (error) {
        next(error);
    }
});

/**
 * @swagger
 * /api/customers/{id}:
 *   delete:
 *     summary: Delete customer
 *     tags: [Customers]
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
 *         description: Customer deleted successfully
 *       404:
 *         description: Customer not found
 */
router.delete('/:id', protect, async (req, res, next) => {
    try {
        const customer = await Customer.findByIdAndDelete(req.params.id);

        if (!customer) {
            return next(new AppError('Customer not found', 404));
        }

        res.json({
            success: true,
            message: 'Customer deleted successfully'
        });
    } catch (error) {
        next(error);
    }
});

module.exports = router;