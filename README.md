# Mini CRM Platform

A modern Customer Relationship Management platform with AI-powered segmentation, campaign management, and delivery tracking.

## 🚀 Features

### ✅ Data Ingestion APIs
- Secure REST APIs for customer and order data
- Bulk import support with async processing
- Pub-sub architecture using Redis Streams and Bull queues
- Validation using Joi schemas

### ✅ Campaign Creation & Management
- Dynamic audience segmentation with AND/OR logic
- Real-time audience size preview
- Campaign history with delivery statistics
- Personalized message delivery

### ✅ Smart Delivery System
- Dummy vendor API simulating real-world delivery (90% success rate)
- Delivery receipt processing with batch updates
- Automatic retry mechanism for failed messages
- Real-time status tracking

### ✅ AI-Powered Features
- **Natural Language to Segment Rules**: Convert plain English queries to segment logic
- **Message Suggestions**: AI-generated campaign messages based on objectives
- **Campaign Insights**: Performance analysis and recommendations
- **Auto-tagging**: Intelligent campaign categorization
- **Schedule Suggestions**: Optimal timing recommendations

### ✅ Authentication
- Google OAuth 2.0 integration
- JWT-based session management
- Secure API endpoints

## 🛠 Tech Stack

- **Backend**: Node.js, Express.js
- **Database**: MongoDB with Mongoose ODM
- **Queue/Cache**: Redis, Bull
- **Authentication**: Passport.js, Google OAuth 2.0
- **AI**: OpenAI GPT-3.5
- **Frontend**: Next.js 14, TypeScript, Tailwind CSS
- **API Documentation**: Swagger/OpenAPI

## 📁 Project Structure

```
mini-crm-platform/
├── backend/
│   ├── src/
│   │   ├── config/        # Database, Redis, Passport config
│   │   ├── models/        # MongoDB schemas
│   │   ├── routes/        # API endpoints
│   │   ├── middleware/    # Auth, error handling
│   │   ├── workers/       # Queue processors
│   │   ├── validation/    # Joi schemas
│   │   └── utils/         # Logger, helpers
│   └── package.json
│
├── frontend/
│   ├── app/               # Next.js app directory
│   ├── components/        # React components
│   ├── lib/              # Utilities
│   ├── store/            # State management
│   └── package.json
│
└── README.md
```

## 🚀 Getting Started

### Prerequisites
- Node.js 18+
- MongoDB
- Redis
- Google OAuth credentials
- OpenAI API key

### Backend Setup

1. Navigate to backend directory:
```bash
cd backend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env` file:
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/minicrm
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-key
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_CALLBACK_URL=http://localhost:5000/api/auth/google/callback
SESSION_SECRET=your-session-secret
OPENAI_API_KEY=your-openai-api-key
FRONTEND_URL=http://localhost:3000
VENDOR_API_SUCCESS_RATE=0.9
```

4. Start the server:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

### Frontend Setup

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env.local` file:
```env
NEXT_PUBLIC_API_URL=http://localhost:5000
NEXTAUTH_URL=http://localhost:3000
NEXTAUTH_SECRET=your-secret-key
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
```

4. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:3000`

## 📚 API Documentation

Once the backend is running, access the Swagger documentation at:
`http://localhost:5000/api-docs`

## 🔑 Key API Endpoints

### Authentication
- `POST /api/auth/register` - Register new user
- `POST /api/auth/login` - Login with credentials
- `GET /api/auth/google` - Google OAuth login
- `GET /api/auth/me` - Get current user

### Customers
- `POST /api/customers` - Create customer
- `POST /api/customers/bulk` - Bulk import (async)
- `GET /api/customers` - List customers with filters
- `GET /api/customers/:id` - Get customer details

### Segments
- `POST /api/segments` - Create segment
- `POST /api/segments/preview` - Preview audience
- `GET /api/segments` - List segments
- `GET /api/segments/:id/customers` - Get segment customers

### Campaigns
- `POST /api/campaigns` - Create and launch campaign
- `GET /api/campaigns` - List campaigns
- `GET /api/campaigns/:id` - Get campaign with stats
- `GET /api/campaigns/:id/logs` - Get delivery logs

### AI Features
- `POST /api/ai/segment-from-text` - Convert natural language to rules
- `POST /api/ai/suggest-message` - Generate campaign messages
- `POST /api/ai/campaign-insights` - Get performance insights
- `POST /api/ai/auto-tag` - Auto-tag campaigns

### Vendor & Delivery
- `POST /api/vendor/send` - Send message (dummy API)
- `POST /api/delivery/receipt` - Process delivery receipt
- `GET /api/delivery/status/:campaignId` - Get delivery status

## 🧪 Testing the Platform

### 1. Create Test Customers
```bash
curl -X POST http://localhost:5000/api/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "totalSpend": 15000,
    "visits": 5
  }'
```

### 2. Create Segment with AI
```bash
curl -X POST http://localhost:5000/api/ai/segment-from-text \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "query": "Customers who spent over 10000 and visited more than 3 times"
  }'
```

### 3. Launch Campaign
```bash
curl -X POST http://localhost:5000/api/campaigns \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Holiday Sale",
    "segmentId": "SEGMENT_ID",
    "message": "Hi {name}, enjoy 20% off on your next purchase!"
  }'
```

## 🚀 Deployment

### Using Docker

1. Build the images:
```bash
docker-compose build
```

2. Run the containers:
```bash
docker-compose up
```

### Using Render/Vercel

**Backend (Render):**
1. Create a new Web Service
2. Connect your GitHub repository
3. Set environment variables
4. Deploy

**Frontend (Vercel):**
1. Import your GitHub repository
2. Set environment variables
3. Deploy

## 📊 Architecture Diagram

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│   Frontend  │────▶│   Backend   │────▶│   MongoDB   │
│  (Next.js)  │     │  (Express)  │     └─────────────┘
└─────────────┘     └──────┬──────┘
                           │
                    ┌──────▼──────┐
                    │    Redis    │
                    │   (Queues)  │
                    └──────┬──────┘
                           │
                ┌──────────▼──────────┐
                │   Queue Workers     │
                │ - Data Ingestion    │
                │ - Campaign Delivery │
                │ - Receipt Processing│
                └─────────────────────┘
```

## 🎯 AI Features Showcase

### Natural Language Segmentation
- Input: "People who haven't shopped in 6 months and spent over ₹5000"
- Output: Automated rule generation with proper operators and values

### Smart Message Generation
- Input: Campaign objective and target segment
- Output: 3 personalized message variants with different focus areas

### Campaign Insights
- Analyzes performance metrics
- Provides actionable recommendations
- Identifies improvement areas

## 🔒 Security Features

- JWT-based authentication
- Google OAuth 2.0 integration
- Input validation using Joi
- Rate limiting on API endpoints
- Secure session management
- Environment variable configuration

## 📈 Scalability Considerations

- Asynchronous processing using Redis queues
- Batch processing for bulk operations
- Efficient database indexing
- Consumer-driven architecture
- Horizontal scaling support

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Commit your changes
4. Push to the branch
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License.

## 🎥 Demo Video

[Watch the demo video](https://your-demo-link.com) explaining the features and architecture.

## 📧 Contact

For questions or support, please reach out to [your-email@example.com]

---

Built with ❤️ for the Mini CRM Platform Challenge