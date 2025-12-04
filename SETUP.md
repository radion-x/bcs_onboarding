# BCS Onboarding App - Setup Guide

This guide will help you set up and run the BCS Car Rental Onboarding Application.

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **npm** (v8 or higher) or **yarn**
- **PostgreSQL** (or Docker for containerized setup)
- **Git**

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd bcs_onboarding_app
```

### 2. Install Dependencies

```bash
# Backend dependencies
cd backend
npm install

# Frontend dependencies
cd ../frontend
npm install
```

### 3. Set Up Environment Variables

#### Backend Environment Variables

Copy the example environment file and update with your values:

```bash
cd backend
cp .env.example .env
```

Edit the `.env` file with your configuration:

```env
# Server Configuration
PORT=5000
NODE_ENV=development

# Database Configuration
DATABASE_URL="postgresql://bcs_user:bcs_password_123@localhost:5432/bcs_onboarding"

# Authentication
JWT_SECRET="your-super-secret-jwt-key-change-this-in-production"
JWT_EXPIRES_IN="7d"
REFRESH_TOKEN_SECRET="your-super-secret-refresh-token-key-change-this-in-production"
REFRESH_TOKEN_EXPIRES_IN="30d"

# Stripe Configuration
STRIPE_SECRET_KEY="sk_test_your_stripe_secret_key_here"
STRIPE_PUBLISHABLE_KEY="pk_test_your_stripe_publishable_key_here"
STRIPE_WEBHOOK_SECRET="whsec_your_webhook_secret_here"

# Cloudinary Configuration (Image Storage)
CLOUDINARY_CLOUD_NAME="your_cloudinary_cloud_name"
CLOUDINARY_API_KEY="your_cloudinary_api_key"
CLOUDINARY_API_SECRET="your_cloudinary_api_secret"

# Twilio Configuration (SMS Notifications)
TWILIO_ACCOUNT_SID="your_twilio_account_sid"
TWILIO_AUTH_TOKEN="your_twilio_auth_token"
TWILIO_PHONE_NUMBER="+1234567890"

# Email Configuration (Nodemailer)
EMAIL_HOST="smtp.gmail.com"
EMAIL_PORT=587
EMAIL_USER="your_email@gmail.com"
EMAIL_PASSWORD="your_app_password"
EMAIL_FROM="noreply@bcsrental.com"
```

### 4. Set Up Database

#### Option A: Using Docker (Recommended)

```bash
# Start PostgreSQL and database management tools
docker-compose up -d

# Verify containers are running
docker-compose ps
```

Access database management tools:
- **Adminer**: http://localhost:8080 (Login: server=postgres, username=bcs_user, password=bcs_password_123, database=bcs_onboarding)
- **pgAdmin**: http://localhost:5050 (Login: admin@bcsrental.com / admin_password_123)

#### Option B: Local PostgreSQL

1. Install PostgreSQL locally
2. Create database and user:
   ```sql
   CREATE DATABASE bcs_onboarding;
   CREATE USER bcs_user WITH PASSWORD 'bcs_password_123';
   GRANT ALL PRIVILEGES ON DATABASE bcs_onboarding TO bcs_user;
   ```
3. Update `DATABASE_URL` in `.env` file

### 5. Run Database Migrations

```bash
cd backend
npx prisma migrate dev --name init
npx prisma generate
```

### 6. Start Development Servers

```bash
# Start backend server (in one terminal)
cd backend
npm run dev

# Start frontend server (in another terminal)
cd frontend
npm run dev
```

### 7. Access the Application

- **Frontend**: http://localhost:3000
- **Backend API**: http://localhost:5000
- **API Health Check**: http://localhost:5000/api/health

## 🔧 Configuration

### Required Services Setup

#### Stripe Account Setup

1. Create a Stripe account at https://stripe.com
2. Get your API keys from the Stripe Dashboard
3. Set up webhook endpoint for payment notifications
4. Update your `.env` file with the keys

#### Cloudinary Setup

1. Create a Cloudinary account at https://cloudinary.com
2. Get your cloud name, API key, and API secret
3. Update your `.env` file with the credentials
4. Configure upload presets for image optimization

#### Twilio Setup (Optional)

1. Create a Twilio account at https://twilio.com
2. Get your Account SID and Auth Token
3. Purchase a phone number for SMS sending
4. Update your `.env` file with the credentials

#### Email Setup (Optional)

1. Set up an email service (Gmail, SendGrid, etc.)
2. Get SMTP credentials
3. Update your `.env` file with email configuration

## 🏗 Project Structure

```
bcs_onboarding_app/
├── backend/                 # Node.js + Express API
│   ├── src/
│   │   ├── controllers/     # API controllers
│   │   ├── middleware/      # Authentication & validation
│   │   ├── models/          # Prisma models
│   │   ├── routes/          # API routes
│   │   ├── services/        # Business logic
│   │   └── utils/           # Helper functions
│   ├── prisma/
│   │   └── schema.prisma    # Database schema
│   └── package.json
├── frontend/                # React + TypeScript app
│   ├── src/
│   │   ├── components/      # Reusable components
│   │   ├── hooks/           # Custom hooks
│   │   ├── pages/           # Page components
│   │   ├── services/        # API calls
│   │   ├── types/           # TypeScript interfaces
│   │   └── utils/           # Utility functions
│   └── package.json
├── docker-compose.yml       # PostgreSQL setup
└── README.md
```

## 🧪 Testing

### Backend Tests

```bash
cd backend
npm test
```

### Frontend Tests

```bash
cd frontend
npm test
```

## 🚀 Production Deployment

### Environment Variables

Create production environment files:

```env
NODE_ENV=production
PORT=5000
DATABASE_URL="postgresql://user:password@host:5432/bcs_onboarding"
JWT_SECRET="your-production-jwt-secret"
STRIPE_SECRET_KEY="your-production-stripe-key"
CLOUDINARY_URL="your-production-cloudinary-url"
# ... other production variables
```

### Build and Deploy

```bash
# Build frontend
cd frontend
npm run build

# Build backend
cd backend
npm run build

# Start production server
npm start
```

### Docker Production

```bash
docker-compose -f docker-compose.prod.yml up -d
```

## 🔒 Security Considerations

1. **Environment Variables**: Never commit `.env` files to version control
2. **JWT Secrets**: Use strong, unique secrets in production
3. **Database**: Use strong passwords and restrict access
4. **CORS**: Configure CORS properly for your domain
5. **Rate Limiting**: Already configured in the application
6. **Input Validation**: Always validate and sanitize user inputs

## 🐛 Troubleshooting

### Common Issues

1. **Port already in use**: Change `PORT` in `.env` file
2. **Database connection failed**: Check PostgreSQL is running and credentials are correct
3. **Prisma migration failed**: Check database connection and permissions
4. **Frontend can't connect to backend**: Check proxy configuration in `vite.config.ts`

### Getting Help

1. Check the console logs for error messages
2. Verify all environment variables are set correctly
3. Ensure all services (PostgreSQL, Redis if used) are running
4. Check the [GitHub Issues](https://github.com/your-repo/issues) for known problems

## 📞 Support

For support and questions:

- **Development Team**: dev@bcsrental.com
- **Documentation**: [Link to documentation]
- **Issue Tracker**: [GitHub Issues](https://github.com/your-repo/issues)

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests for your changes
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License. See [LICENSE](LICENSE) file for details.

---

**Note**: This application handles sensitive customer data and payment information. Always follow security best practices and ensure compliance with relevant regulations (GDPR, PCI DSS, etc.).
