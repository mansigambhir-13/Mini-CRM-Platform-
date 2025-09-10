# Setup Instructions for Mini CRM Platform

## Prerequisites

Before you begin, ensure you have the following installed:
- Node.js (v18 or higher)
- MongoDB (v5 or higher)
- Redis (v6 or higher)
- Git

## Quick Setup

### 1. Clone the Repository
```bash
git clone <repository-url>
cd mini-crm-platform
```

### 2. Environment Configuration

#### Backend (.env)
```bash
cd backend
cp ../.env.example .env
# Edit .env with your configuration
```

Required configurations:
- `MONGODB_URI`: Your MongoDB connection string
- `REDIS_URL`: Your Redis connection string
- `JWT_SECRET`: A secure random string
- `SESSION_SECRET`: Another secure random string
- `GOOGLE_CLIENT_ID` & `GOOGLE_CLIENT_SECRET`: From Google Cloud Console
- `OPENAI_API_KEY`: From OpenAI (optional, for AI features)

#### Frontend (.env.local)
```bash
cd ../frontend
echo "NEXT_PUBLIC_API_URL=http://localhost:5000" > .env.local
```

### 3. Google OAuth Setup

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing
3. Enable Google+ API
4. Create OAuth 2.0 credentials
5. Add authorized redirect URIs:
   - `http://localhost:5000/api/auth/google/callback`
   - `http://localhost:3000/auth/success`
6. Copy Client ID and Client Secret to your `.env` file

### 4. Start Services

#### MongoDB
```bash
# macOS/Linux
mongod

# Windows (if not running as service)
"C:\Program Files\MongoDB\Server\5.0\bin\mongod.exe"
```

#### Redis
```bash
# macOS/Linux
redis-server

# Windows (WSL)
sudo service redis-server start
```

### 5. Install Dependencies & Start Application

#### Option 1: Using start script (Recommended)
```bash
# macOS/Linux
chmod +x start.sh
./start.sh

# Windows
start.bat
```

#### Option 2: Manual Start
```bash
# Terminal 1 - Backend
cd backend
npm install
npm run dev

# Terminal 2 - Frontend
cd frontend
npm install
npm run dev
```

## Access Points

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Documentation**: http://localhost:5000/api-docs

## Test Credentials

If you don't want to set up Google OAuth immediately, you can register a test account:
1. Go to http://localhost:3000/register
2. Create an account with any email/password
3. Login with those credentials

## Testing the Platform

### 1. Create Test Data
```bash
# Create a test customer
curl -X POST http://localhost:5000/api/customers \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Test Customer",
    "email": "test@example.com",
    "totalSpend": 10000,
    "visits": 5
  }'
```

### 2. Create a Segment
1. Go to http://localhost:3000/segments/new
2. Use AI: "Customers who spent over 5000"
3. Save the segment

### 3. Launch a Campaign
1. Go to http://localhost:3000/campaigns/new
2. Select your segment
3. Generate AI message
4. Launch campaign

## Common Issues

### MongoDB Connection Error
- Ensure MongoDB is running: `ps aux | grep mongod`
- Check connection string in `.env`

### Redis Connection Error
- Ensure Redis is running: `redis-cli ping`
- Check Redis URL in `.env`

### Port Already in Use
- Backend (5000): `lsof -i :5000` and kill the process
- Frontend (3000): `lsof -i :3000` and kill the process

### Google OAuth Not Working
- Verify Client ID and Secret
- Check redirect URIs in Google Console
- Ensure cookies are enabled in browser

## Production Deployment

### Using Docker
```bash
docker-compose up --build
```

### Manual Deployment

#### Backend (Render)
1. Push to GitHub
2. Connect to Render
3. Set environment variables
4. Deploy as Web Service

#### Frontend (Vercel)
1. Push to GitHub
2. Import to Vercel
3. Set environment variables
4. Deploy

## Support

For issues or questions:
- Check logs in backend/error.log
- View API docs at http://localhost:5000/api-docs
- Open an issue on GitHub