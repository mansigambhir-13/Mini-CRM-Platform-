const mongoose = require('mongoose');

/**
 * @swagger
 * components:
 *   schemas:
 *     Order:
 *       type: object
 *       required:
 *         - customerId
 *         - amount
 *       properties:
 *         _id:
 *           type: string
 *           description: The auto-generated id of the order
 *         customerId:
 *           type: string
 *           description: Reference to customer
 *         orderNumber:
 *           type: string
 *           description: Unique order number
 *         amount:
 *           type: number
 *           description: Order amount
 *         status:
 *           type: string
 *           enum: [pending, processing, completed, cancelled, refunded]
 *         items:
 *           type: array
 *           items:
 *             type: object
 *             properties:
 *               productId:
 *                 type: string
 *               name:
 *                 type: string
 *               quantity:
 *                 type: number
 *               price:
 *                 type: number
 *         orderDate:
 *           type: string
 *           format: date-time
 *         metadata:
 *           type: object
 */

const orderSchema = new mongoose.Schema({
    customerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Customer',
        required: true
    },
    orderNumber: {
        type: String,
        unique: true,
        required: true
    },
    amount: {
        type: Number,
        required: true,
        min: 0
    },
    status: {
        type: String,
        enum: ['pending', 'processing', 'completed', 'cancelled', 'refunded'],
        default: 'pending'
    },
    items: [{
        productId: String,
        name: String,
        quantity: Number,
        price: Number
    }],
    orderDate: {
        type: Date,
        default: Date.now
    },
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

orderSchema.index({ customerId: 1 });
orderSchema.index({ orderNumber: 1 });
orderSchema.index({ orderDate: -1 });
orderSchema.index({ status: 1 });

orderSchema.pre('save', async function(next) {
    if (!this.orderNumber) {
        this.orderNumber = 'ORD-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9).toUpperCase();
    }
    next();
});

orderSchema.post('save', async function(doc) {
    const Customer = mongoose.model('Customer');
    await Customer.updateStats(doc.customerId, doc.amount);
});

module.exports = mongoose.model('Order', orderSchema);