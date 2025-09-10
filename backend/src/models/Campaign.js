const mongoose = require('mongoose');

/**
 * @swagger
 * components:
 *   schemas:
 *     Campaign:
 *       type: object
 *       required:
 *         - name
 *         - segmentId
 *         - message
 *       properties:
 *         _id:
 *           type: string
 *         name:
 *           type: string
 *           description: Campaign name
 *         segmentId:
 *           type: string
 *           description: Reference to segment
 *         message:
 *           type: string
 *           description: Campaign message template
 *         status:
 *           type: string
 *           enum: [draft, scheduled, running, completed, paused]
 *         stats:
 *           type: object
 *           properties:
 *             audienceSize:
 *               type: number
 *             sent:
 *               type: number
 *             failed:
 *               type: number
 *             deliveryRate:
 *               type: number
 *         scheduledAt:
 *           type: string
 *           format: date-time
 *         completedAt:
 *           type: string
 *           format: date-time
 *         aiTags:
 *           type: array
 *           items:
 *             type: string
 */

const campaignSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String
    },
    segmentId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Segment',
        required: true
    },
    message: {
        type: String,
        required: true
    },
    messageVariants: [{
        content: String,
        percentage: Number
    }],
    status: {
        type: String,
        enum: ['draft', 'scheduled', 'running', 'completed', 'paused'],
        default: 'draft'
    },
    stats: {
        audienceSize: {
            type: Number,
            default: 0
        },
        sent: {
            type: Number,
            default: 0
        },
        failed: {
            type: Number,
            default: 0
        },
        deliveryRate: {
            type: Number,
            default: 0
        }
    },
    scheduledAt: Date,
    startedAt: Date,
    completedAt: Date,
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    aiTags: [{
        type: String
    }],
    aiInsights: {
        type: String
    },
    metadata: {
        type: Map,
        of: mongoose.Schema.Types.Mixed
    }
}, {
    timestamps: true
});

campaignSchema.index({ status: 1 });
campaignSchema.index({ createdAt: -1 });
campaignSchema.index({ segmentId: 1 });

campaignSchema.methods.updateStats = function(sent, failed) {
    this.stats.sent = sent;
    this.stats.failed = failed;
    this.stats.deliveryRate = this.stats.audienceSize > 0 
        ? ((sent / this.stats.audienceSize) * 100).toFixed(2) 
        : 0;
    return this.save();
};

module.exports = mongoose.model('Campaign', campaignSchema);