const express = require('express');
const router = express.Router();
const OpenAI = require('openai');
const Campaign = require('../models/Campaign');
const Segment = require('../models/Segment');
const Customer = require('../models/Customer');
const { protect } = require('../middleware/auth');
const { AppError } = require('../middleware/errorHandler');
const logger = require('../utils/logger');

// Initialize OpenAI client
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

/**
 * @swagger
 * /api/ai/segment-from-text:
 *   post:
 *     summary: Convert natural language to segment rules
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - query
 *             properties:
 *               query:
 *                 type: string
 *                 description: Natural language description of the segment
 *                 example: "Customers who spent over 10000 and haven't visited in 90 days"
 *     responses:
 *       200:
 *         description: Segment rules generated successfully
 */
router.post('/segment-from-text', protect, async (req, res, next) => {
    try {
        const { query } = req.body;
        
        if (!query) {
            return next(new AppError('Query is required', 400));
        }

        const systemPrompt = `You are a CRM segment builder. Convert natural language queries into segment rules.
        
Available fields:
- totalSpend (number): Total amount spent by customer
- visits (number): Number of visits/purchases
- lastVisit (date): Last visit/purchase date
- tags (array): Customer tags
- email (string): Customer email
- name (string): Customer name
- isActive (boolean): Whether customer is active
- createdAt (date): Customer creation date

Available operators:
- equals, not_equals (for exact matches)
- greater_than, less_than, greater_than_equals, less_than_equals (for numbers and dates)
- contains, not_contains (for strings)
- in, not_in (for arrays)
- exists, not_exists (for checking field presence)

For date comparisons, use ISO format or relative dates (e.g., "90 days ago" = new Date(Date.now() - 90*24*60*60*1000))

Return a JSON object with:
{
  "name": "Suggested segment name",
  "description": "Human-readable description",
  "rules": {
    "operator": "AND" or "OR",
    "conditions": [
      {
        "field": "fieldName",
        "operator": "operator",
        "value": value,
        "dataType": "string|number|date|boolean|array"
      }
    ]
  }
}`;

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: query }
            ],
            temperature: 0.3,
            max_tokens: 500
        });

        const response = completion.choices[0].message.content;
        let segmentRules;

        try {
            segmentRules = JSON.parse(response);
        } catch (parseError) {
            logger.error('Failed to parse AI response:', response);
            return next(new AppError('Failed to generate segment rules', 500));
        }

        // Process date values
        segmentRules.rules.conditions = segmentRules.rules.conditions.map(condition => {
            if (condition.dataType === 'date' && typeof condition.value === 'string') {
                // Handle relative dates
                if (condition.value.includes('days ago')) {
                    const days = parseInt(condition.value.match(/(\d+)/)[0]);
                    condition.value = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
                } else if (condition.value.includes('months ago')) {
                    const months = parseInt(condition.value.match(/(\d+)/)[0]);
                    condition.value = new Date(Date.now() - months * 30 * 24 * 60 * 60 * 1000);
                } else {
                    condition.value = new Date(condition.value);
                }
            }
            return condition;
        });

        // Create temporary segment to test
        const tempSegment = new Segment({
            name: segmentRules.name,
            rules: segmentRules.rules
        });

        // Calculate audience size
        const mongoQuery = tempSegment.buildMongoQuery();
        const audienceSize = await Customer.countDocuments(mongoQuery);

        res.json({
            success: true,
            data: {
                ...segmentRules,
                naturalLanguageQuery: query,
                estimatedAudienceSize: audienceSize,
                mongoQuery: process.env.NODE_ENV === 'development' ? mongoQuery : undefined
            }
        });
    } catch (error) {
        logger.error('AI segment generation error:', error);
        next(new AppError('Failed to generate segment from text', 500));
    }
});

/**
 * @swagger
 * /api/ai/suggest-message:
 *   post:
 *     summary: Generate campaign message suggestions
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - objective
 *               - segmentId
 *             properties:
 *               objective:
 *                 type: string
 *                 description: Campaign objective
 *                 example: "bring back inactive users"
 *               segmentId:
 *                 type: string
 *                 description: Segment ID to target
 *               tone:
 *                 type: string
 *                 enum: [formal, casual, friendly, urgent]
 *               includeOffer:
 *                 type: boolean
 *     responses:
 *       200:
 *         description: Message suggestions generated successfully
 */
router.post('/suggest-message', protect, async (req, res, next) => {
    try {
        const { objective, segmentId, tone = 'friendly', includeOffer = true } = req.body;

        if (!objective || !segmentId) {
            return next(new AppError('Objective and segmentId are required', 400));
        }

        const segment = await Segment.findById(segmentId);
        if (!segment) {
            return next(new AppError('Segment not found', 404));
        }

        const systemPrompt = `You are a marketing campaign message writer. Generate personalized messages for customer campaigns.

Segment: ${segment.name}
Segment Description: ${segment.description || 'No description'}
Campaign Objective: ${objective}
Tone: ${tone}
Include Offer: ${includeOffer}

Generate 3 different message variants. Each message should:
- Be concise (max 200 characters)
- Include personalization with {name} placeholder
- Match the specified tone
- ${includeOffer ? 'Include a compelling offer or discount' : 'Focus on value without explicit discounts'}

Return a JSON array with 3 message objects:
[
  {
    "variant": "A",
    "message": "message text with {name} placeholder",
    "focusArea": "what this variant emphasizes"
  }
]`;

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: systemPrompt },
                { role: "user", content: `Generate messages for: ${objective}` }
            ],
            temperature: 0.7,
            max_tokens: 400
        });

        let messageVariants;
        try {
            messageVariants = JSON.parse(completion.choices[0].message.content);
        } catch (parseError) {
            logger.error('Failed to parse AI message response:', completion.choices[0].message.content);
            return next(new AppError('Failed to generate message suggestions', 500));
        }

        res.json({
            success: true,
            data: {
                objective,
                segmentName: segment.name,
                tone,
                variants: messageVariants
            }
        });
    } catch (error) {
        logger.error('AI message generation error:', error);
        next(new AppError('Failed to generate message suggestions', 500));
    }
});

/**
 * @swagger
 * /api/ai/campaign-insights:
 *   post:
 *     summary: Generate AI insights for campaign performance
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - campaignId
 *             properties:
 *               campaignId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Insights generated successfully
 */
router.post('/campaign-insights', protect, async (req, res, next) => {
    try {
        const { campaignId } = req.body;

        const campaign = await Campaign.findById(campaignId)
            .populate('segmentId', 'name rules');
        
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        const deliveryStats = await require('../models/CommunicationLog').getDeliveryStats(campaignId);

        const prompt = `Analyze this campaign performance and provide insights:
        
Campaign: ${campaign.name}
Status: ${campaign.status}
Audience Size: ${campaign.stats.audienceSize}
Messages Sent: ${deliveryStats.sent + deliveryStats.delivered}
Messages Delivered: ${deliveryStats.delivered}
Messages Failed: ${deliveryStats.failed}
Delivery Rate: ${campaign.stats.deliveryRate}%
Segment: ${campaign.segmentId?.name || 'Unknown'}

Provide:
1. A brief performance summary (2-3 sentences)
2. Key strengths (2-3 points)
3. Areas for improvement (2-3 points)
4. Recommended next steps (2-3 actionable items)

Format as JSON with keys: summary, strengths[], improvements[], nextSteps[]`;

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: "You are a CRM analytics expert. Provide actionable insights for campaign performance." },
                { role: "user", content: prompt }
            ],
            temperature: 0.5,
            max_tokens: 500
        });

        let insights;
        try {
            insights = JSON.parse(completion.choices[0].message.content);
        } catch (parseError) {
            // If parsing fails, return the raw text
            insights = {
                summary: completion.choices[0].message.content,
                strengths: [],
                improvements: [],
                nextSteps: []
            };
        }

        // Save insights to campaign
        campaign.aiInsights = JSON.stringify(insights);
        await campaign.save();

        res.json({
            success: true,
            data: {
                campaignId,
                campaignName: campaign.name,
                insights,
                stats: {
                    audienceSize: campaign.stats.audienceSize,
                    deliveryRate: campaign.stats.deliveryRate,
                    sent: deliveryStats.sent + deliveryStats.delivered,
                    failed: deliveryStats.failed
                }
            }
        });
    } catch (error) {
        logger.error('AI insights generation error:', error);
        next(new AppError('Failed to generate campaign insights', 500));
    }
});

/**
 * @swagger
 * /api/ai/auto-tag:
 *   post:
 *     summary: Auto-tag campaigns based on content and audience
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - campaignId
 *             properties:
 *               campaignId:
 *                 type: string
 *     responses:
 *       200:
 *         description: Campaign tagged successfully
 */
router.post('/auto-tag', protect, async (req, res, next) => {
    try {
        const { campaignId } = req.body;

        const campaign = await Campaign.findById(campaignId)
            .populate('segmentId', 'name rules');
        
        if (!campaign) {
            return next(new AppError('Campaign not found', 404));
        }

        const prompt = `Analyze this campaign and suggest relevant tags:
        
Campaign Name: ${campaign.name}
Message: ${campaign.message}
Segment: ${campaign.segmentId?.name || 'All customers'}

Suggest 3-5 relevant tags that categorize this campaign. Common tags include:
- Campaign type: Win-back, Retention, Acquisition, Engagement, Promotional
- Customer segment: High-value, New, Inactive, Loyal
- Offer type: Discount, Free-shipping, Limited-time, Seasonal
- Channel: Email, SMS, Push

Return as JSON array of strings, e.g., ["Win-back", "High-value", "Discount"]`;

        const completion = await openai.chat.completions.create({
            model: "gpt-3.5-turbo",
            messages: [
                { role: "system", content: "You are a campaign categorization expert. Suggest relevant tags for campaigns." },
                { role: "user", content: prompt }
            ],
            temperature: 0.3,
            max_tokens: 100
        });

        let tags;
        try {
            tags = JSON.parse(completion.choices[0].message.content);
        } catch (parseError) {
            // Extract tags from text if JSON parsing fails
            tags = completion.choices[0].message.content
                .match(/["']([^"']+)["']/g)
                ?.map(tag => tag.replace(/["']/g, '')) || [];
        }

        campaign.aiTags = tags;
        await campaign.save();

        res.json({
            success: true,
            data: {
                campaignId,
                campaignName: campaign.name,
                tags
            }
        });
    } catch (error) {
        logger.error('AI auto-tagging error:', error);
        next(new AppError('Failed to auto-tag campaign', 500));
    }
});

/**
 * @swagger
 * /api/ai/suggest-schedule:
 *   post:
 *     summary: Suggest optimal campaign scheduling time
 *     tags: [AI]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - segmentId
 *             properties:
 *               segmentId:
 *                 type: string
 *               campaignType:
 *                 type: string
 *     responses:
 *       200:
 *         description: Schedule suggestions generated successfully
 */
router.post('/suggest-schedule', protect, async (req, res, next) => {
    try {
        const { segmentId, campaignType = 'general' } = req.body;

        // In a real implementation, this would analyze customer activity patterns
        // For demo, we'll provide intelligent defaults based on campaign type
        
        const schedulePatterns = {
            'promotional': {
                bestDay: 'Thursday',
                bestTime: '10:00 AM',
                reason: 'Higher engagement rates for promotional content mid-week morning'
            },
            'win-back': {
                bestDay: 'Tuesday',
                bestTime: '2:00 PM',
                reason: 'Inactive users more likely to engage early week afternoons'
            },
            'engagement': {
                bestDay: 'Wednesday',
                bestTime: '6:00 PM',
                reason: 'Peak engagement during evening hours mid-week'
            },
            'general': {
                bestDay: 'Tuesday',
                bestTime: '11:00 AM',
                reason: 'Optimal open rates for general campaigns'
            }
        };

        const pattern = schedulePatterns[campaignType.toLowerCase()] || schedulePatterns.general;

        // Calculate next occurrence of suggested day
        const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const today = new Date();
        const todayDay = today.getDay();
        const targetDay = daysOfWeek.indexOf(pattern.bestDay);
        let daysUntilTarget = targetDay - todayDay;
        
        if (daysUntilTarget <= 0) {
            daysUntilTarget += 7;
        }

        const suggestedDate = new Date(today);
        suggestedDate.setDate(today.getDate() + daysUntilTarget);
        
        // Parse time
        const [time, period] = pattern.bestTime.split(' ');
        const [hours, minutes] = time.split(':');
        let hour = parseInt(hours);
        if (period === 'PM' && hour !== 12) hour += 12;
        if (period === 'AM' && hour === 12) hour = 0;
        
        suggestedDate.setHours(hour, parseInt(minutes), 0, 0);

        res.json({
            success: true,
            data: {
                suggestedDate: suggestedDate.toISOString(),
                bestDay: pattern.bestDay,
                bestTime: pattern.bestTime,
                reason: pattern.reason,
                alternativeTimes: [
                    {
                        day: 'Wednesday',
                        time: '10:00 AM',
                        reason: 'Secondary peak engagement window'
                    },
                    {
                        day: 'Friday',
                        time: '3:00 PM',
                        reason: 'End-of-week engagement opportunity'
                    }
                ]
            }
        });
    } catch (error) {
        logger.error('AI schedule suggestion error:', error);
        next(new AppError('Failed to suggest schedule', 500));
    }
});

module.exports = router;