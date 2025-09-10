const mongoose = require('mongoose');

/**
 * @swagger
 * components:
 *   schemas:
 *     Segment:
 *       type: object
 *       required:
 *         - name
 *         - rules
 *       properties:
 *         _id:
 *           type: string
 *         name:
 *           type: string
 *           description: Segment name
 *         description:
 *           type: string
 *         rules:
 *           type: object
 *           description: Segment rules with AND/OR logic
 *           properties:
 *             operator:
 *               type: string
 *               enum: [AND, OR]
 *             conditions:
 *               type: array
 *               items:
 *                 type: object
 *                 properties:
 *                   field:
 *                     type: string
 *                   operator:
 *                     type: string
 *                     enum: [equals, not_equals, greater_than, less_than, contains, in, not_in]
 *                   value:
 *                     type: any
 *         audienceSize:
 *           type: number
 *         naturalLanguageQuery:
 *           type: string
 *           description: Original natural language query if created via AI
 */

const segmentSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    description: {
        type: String
    },
    rules: {
        operator: {
            type: String,
            enum: ['AND', 'OR'],
            default: 'AND'
        },
        conditions: [{
            field: {
                type: String,
                required: true
            },
            operator: {
                type: String,
                enum: ['equals', 'not_equals', 'greater_than', 'less_than', 'greater_than_equals', 'less_than_equals', 'contains', 'not_contains', 'in', 'not_in', 'exists', 'not_exists'],
                required: true
            },
            value: mongoose.Schema.Types.Mixed,
            dataType: {
                type: String,
                enum: ['string', 'number', 'date', 'boolean', 'array']
            }
        }],
        nestedGroups: [{
            operator: {
                type: String,
                enum: ['AND', 'OR']
            },
            conditions: [{
                field: String,
                operator: String,
                value: mongoose.Schema.Types.Mixed,
                dataType: String
            }]
        }]
    },
    audienceSize: {
        type: Number,
        default: 0
    },
    lastCalculated: {
        type: Date
    },
    naturalLanguageQuery: {
        type: String
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    },
    isActive: {
        type: Boolean,
        default: true
    }
}, {
    timestamps: true
});

segmentSchema.index({ name: 1 });
segmentSchema.index({ createdAt: -1 });

segmentSchema.methods.buildMongoQuery = function() {
    const query = {};
    
    if (this.rules.operator === 'AND') {
        query.$and = this.rules.conditions.map(condition => 
            this.buildCondition(condition)
        );
    } else {
        query.$or = this.rules.conditions.map(condition => 
            this.buildCondition(condition)
        );
    }
    
    if (this.rules.nestedGroups && this.rules.nestedGroups.length > 0) {
        this.rules.nestedGroups.forEach(group => {
            const nestedQuery = group.operator === 'AND' ? { $and: [] } : { $or: [] };
            const key = group.operator === 'AND' ? '$and' : '$or';
            
            nestedQuery[key] = group.conditions.map(condition => 
                this.buildCondition(condition)
            );
            
            if (query.$and) {
                query.$and.push(nestedQuery);
            } else if (query.$or) {
                query.$or.push(nestedQuery);
            }
        });
    }
    
    return query;
};

segmentSchema.methods.buildCondition = function(condition) {
    const { field, operator, value } = condition;
    const queryCondition = {};
    
    switch (operator) {
        case 'equals':
            queryCondition[field] = value;
            break;
        case 'not_equals':
            queryCondition[field] = { $ne: value };
            break;
        case 'greater_than':
            queryCondition[field] = { $gt: value };
            break;
        case 'less_than':
            queryCondition[field] = { $lt: value };
            break;
        case 'greater_than_equals':
            queryCondition[field] = { $gte: value };
            break;
        case 'less_than_equals':
            queryCondition[field] = { $lte: value };
            break;
        case 'contains':
            queryCondition[field] = { $regex: value, $options: 'i' };
            break;
        case 'not_contains':
            queryCondition[field] = { $not: { $regex: value, $options: 'i' } };
            break;
        case 'in':
            queryCondition[field] = { $in: value };
            break;
        case 'not_in':
            queryCondition[field] = { $nin: value };
            break;
        case 'exists':
            queryCondition[field] = { $exists: true };
            break;
        case 'not_exists':
            queryCondition[field] = { $exists: false };
            break;
    }
    
    return queryCondition;
};

module.exports = mongoose.model('Segment', segmentSchema);