const Joi = require('joi');

const customerSchema = Joi.object({
    name: Joi.string().required().min(2).max(100),
    email: Joi.string().email().required(),
    phone: Joi.string().pattern(/^[+]?[(]?[0-9]{1,4}[)]?[-\s.]?[(]?[0-9]{1,4}[)]?[-\s.]?[0-9]{1,9}$/),
    totalSpend: Joi.number().min(0),
    visits: Joi.number().min(0).integer(),
    lastVisit: Joi.date(),
    tags: Joi.array().items(Joi.string()),
    metadata: Joi.object(),
    source: Joi.string().valid('web', 'mobile', 'store', 'api', 'import')
});

const orderSchema = Joi.object({
    customerId: Joi.string().required(),
    orderNumber: Joi.string(),
    amount: Joi.number().required().min(0),
    status: Joi.string().valid('pending', 'processing', 'completed', 'cancelled', 'refunded'),
    items: Joi.array().items(Joi.object({
        productId: Joi.string(),
        name: Joi.string().required(),
        quantity: Joi.number().integer().min(1).required(),
        price: Joi.number().min(0).required()
    })),
    orderDate: Joi.date(),
    metadata: Joi.object()
});

const segmentSchema = Joi.object({
    name: Joi.string().required().min(2).max(100),
    description: Joi.string().max(500),
    rules: Joi.object({
        operator: Joi.string().valid('AND', 'OR').required(),
        conditions: Joi.array().items(Joi.object({
            field: Joi.string().required(),
            operator: Joi.string().valid(
                'equals', 'not_equals', 'greater_than', 'less_than',
                'greater_than_equals', 'less_than_equals', 'contains',
                'not_contains', 'in', 'not_in', 'exists', 'not_exists'
            ).required(),
            value: Joi.any(),
            dataType: Joi.string().valid('string', 'number', 'date', 'boolean', 'array')
        })).min(1).required(),
        nestedGroups: Joi.array().items(Joi.object({
            operator: Joi.string().valid('AND', 'OR'),
            conditions: Joi.array().items(Joi.object({
                field: Joi.string(),
                operator: Joi.string(),
                value: Joi.any(),
                dataType: Joi.string()
            }))
        }))
    }).required(),
    naturalLanguageQuery: Joi.string()
});

const campaignSchema = Joi.object({
    name: Joi.string().required().min(2).max(100),
    description: Joi.string().max(500),
    segmentId: Joi.string().required(),
    message: Joi.string().required().min(10).max(1000),
    messageVariants: Joi.array().items(Joi.object({
        content: Joi.string().required(),
        percentage: Joi.number().min(0).max(100)
    })),
    scheduledAt: Joi.date()
});

const bulkCustomersSchema = Joi.object({
    customers: Joi.array().items(customerSchema).min(1).max(1000).required()
});

const bulkOrdersSchema = Joi.object({
    orders: Joi.array().items(orderSchema).min(1).max(1000).required()
});

module.exports = {
    customerSchema,
    orderSchema,
    segmentSchema,
    campaignSchema,
    bulkCustomersSchema,
    bulkOrdersSchema
};