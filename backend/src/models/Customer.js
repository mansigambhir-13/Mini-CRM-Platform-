const mongoose = require('mongoose');

/**
 * @swagger
 * components:
 *   schemas:
 *     Customer:
 *       type: object
 *       required:
 *         - name
 *         - email
 *       properties:
 *         _id:
 *           type: string
 *           description: The auto-generated id of the customer
 *         name:
 *           type: string
 *           description: Customer name
 *         email:
 *           type: string
 *           description: Customer email address
 *         phone:
 *           type: string
 *           description: Customer phone number
 *         totalSpend:
 *           type: number
 *           description: Total amount spent by customer
 *         visits:
 *           type: number
 *           description: Number of visits/purchases
 *         lastVisit:
 *           type: string
 *           format: date-time
 *           description: Last visit/purchase date
 *         tags:
 *           type: array
 *           items:
 *             type: string
 *           description: Customer tags for segmentation
 *         metadata:
 *           type: object
 *           description: Additional customer metadata
 *         createdAt:
 *           type: string
 *           format: date-time
 *         updatedAt:
 *           type: string
 *           format: date-time
 */

const customerSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true
    },
    phone: {
        type: String,
        trim: true
    },
    totalSpend: {
        type: Number,
        default: 0,
        min: 0
    },
    visits: {
        type: Number,
        default: 0,
        min: 0
    },
    lastVisit: {
        type: Date,
        default: Date.now
    },
    tags: [{
        type: String
    }],
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    },
    isActive: {
        type: Boolean,
        default: true
    },
    source: {
        type: String,
        enum: ['web', 'mobile', 'store', 'api', 'import'],
        default: 'api'
    }
}, {
    timestamps: true
});

customerSchema.index({ email: 1 });
customerSchema.index({ totalSpend: -1 });
customerSchema.index({ lastVisit: -1 });
customerSchema.index({ tags: 1 });

customerSchema.methods.getInactiveDays = function() {
    const now = new Date();
    const lastVisit = this.lastVisit || this.createdAt;
    const diffTime = Math.abs(now - lastVisit);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
};

customerSchema.statics.updateStats = async function(customerId, orderAmount) {
    return this.findByIdAndUpdate(customerId, {
        $inc: { 
            totalSpend: orderAmount,
            visits: 1
        },
        $set: { 
            lastVisit: new Date()
        }
    }, { new: true });
};

module.exports = mongoose.model('Customer', customerSchema);