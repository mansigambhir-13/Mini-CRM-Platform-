const mongoose = require('mongoose');

/**
 * @swagger
 * components:
 *   schemas:
 *     CommunicationLog:
 *       type: object
 *       properties:
 *         _id:
 *           type: string
 *         campaignId:
 *           type: string
 *           description: Reference to campaign
 *         customerId:
 *           type: string
 *           description: Reference to customer
 *         message:
 *           type: string
 *           description: Actual message sent
 *         status:
 *           type: string
 *           enum: [pending, sent, failed, delivered, bounced]
 *         deliveryStatus:
 *           type: object
 *           properties:
 *             vendorResponse:
 *               type: object
 *             deliveredAt:
 *               type: string
 *               format: date-time
 *             failureReason:
 *               type: string
 *         metadata:
 *           type: object
 */

const communicationLogSchema = new mongoose.Schema({
    campaignId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Campaign',
        required: true
    },
    customerId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Customer',
        required: true
    },
    message: {
        type: String,
        required: true
    },
    channel: {
        type: String,
        enum: ['email', 'sms', 'push', 'in-app'],
        default: 'email'
    },
    status: {
        type: String,
        enum: ['pending', 'sent', 'failed', 'delivered', 'bounced'],
        default: 'pending'
    },
    deliveryStatus: {
        vendorResponse: {
            type: Map,
            of: mongoose.Schema.Types.Mixed
        },
        deliveredAt: Date,
        failureReason: String,
        attempts: {
            type: Number,
            default: 0
        }
    },
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

communicationLogSchema.index({ campaignId: 1 });
communicationLogSchema.index({ customerId: 1 });
communicationLogSchema.index({ status: 1 });
communicationLogSchema.index({ createdAt: -1 });

communicationLogSchema.statics.getDeliveryStats = async function(campaignId) {
    const stats = await this.aggregate([
        { $match: { campaignId: mongoose.Types.ObjectId(campaignId) } },
        {
            $group: {
                _id: '$status',
                count: { $sum: 1 }
            }
        }
    ]);
    
    const result = {
        total: 0,
        sent: 0,
        failed: 0,
        delivered: 0,
        pending: 0,
        bounced: 0
    };
    
    stats.forEach(stat => {
        result[stat._id] = stat.count;
        result.total += stat.count;
    });
    
    return result;
};

module.exports = mongoose.model('CommunicationLog', communicationLogSchema);