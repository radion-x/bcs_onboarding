# BCS Onboarding App - Car Rental Client Management

A comprehensive web application for onboarding car rental clients with PostgreSQL database, photo documentation, payment processing, and support features.

## 🚀 Project Overview

This application streamlines the car rental onboarding process by:
- Capturing comprehensive photo documentation (minimum 10 photos per rental)
- Processing payments and storing card details securely
- Extracting mileage data from odometer photos using OCR
- Providing support and emergency contact features
- Managing customer information including overseas clients

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Installation](#installation)
- [Database Schema](#database-schema)
- [API Documentation](#api-documentation)
- [Frontend Features](#frontend-features)
- [Development](#development)
- [Deployment](#deployment)
- [Contributing](#contributing)

## ✨ Features

### Core Functionality
- **User Registration & Authentication**
  - Welcome screen with greeting
  - Customer registration with email/password
  - Overseas customers: passport upload + number capture
  - Digital signature capture

- **Photo Documentation System**
  - Minimum 10 photos required for start and end of hire
  - Required photos:
    - Odometer reading (with OCR for automatic data extraction)
    - Fuel level gauge
    - Key location
    - Vehicle exterior (multiple angles)
    - Vehicle interior
    - Any damage documentation
  - Mobile-friendly photo capture and upload
  - Cloud storage with CDN delivery

- **Payment Processing**
  - $300 deposit collection via Stripe
  - Secure card tokenization for future charges
  - Hidden admin option to charge card after rental
  - Payment history tracking

- **Onboarding Workflow**
  - Step-by-step guided process
  - Progress tracking (10+ photos minimum)
  - Real-time validation
  - Save progress and resume capability

- **Support & Emergency Features**
  - SMS notifications for breakdowns/accidents
  - Email alerts to support team
  - Support ticket system integration
  - Emergency contact features with location sharing

- **Admin Dashboard**
  - View all onboarding sessions
  - Photo review and approval
  - Payment management
  - Support ticket management
  - Customer verification

## 🛠 Tech Stack

### Backend
- **Runtime**: Node.js (v18+)
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL
- **ORM**: Prisma
- **Authentication**: JWT with bcrypt
- **File Storage**: Cloudinary
- **Payments**: Stripe
- **OCR**: Tesseract.js or Google Cloud Vision API
- **Notifications**: Twilio (SMS), Nodemailer (Email)

### Frontend
- **Framework**: React with TypeScript
- **Styling**: CSS Modules / Styled Components
- **State Management**: React Context or Zustand
- **Form Handling**: React Hook Form
- **Photo Upload**: react-dropzone or similar
- **Digital Signature**: react-signature-canvas

### Development Tools
- **Type Safety**: TypeScript
- **Linting**: ESLint + Prettier
- **Testing**: Jest + React Testing Library
- **Containerization**: Docker (for PostgreSQL)

## 📦 Installation

### Prerequisites
- Node.js (v18 or higher)
- PostgreSQL
- Stripe account
- Cloudinary account
- Twilio account (optional for SMS)

### Setup Instructions

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd bcs_onboarding_app
   ```

2. **Install dependencies**
   ```bash
   # Backend
   cd backend
   npm install
   
   # Frontend
   cd ../frontend
   npm install
   ```

3. **Set up environment variables**
   ```bash
   # Backend .env
   PORT=5000
   DATABASE_URL="postgresql://user:password@localhost:5432/bcs_onboarding"
   JWT_SECRET="your-jwt-secret-key"
   STRIPE_SECRET_KEY="your-stripe-secret-key"
   CLOUDINARY_URL="your-cloudinary-url"
   TWILIO_ACCOUNT_SID="your-twilio-sid"
   TWILIO_AUTH_TOKEN="your-twilio-token"
   TWILIO_PHONE_NUMBER="your-twilio-phone-number"
   ```

4. **Set up database**
   ```bash
   # Using Docker Compose
   docker-compose up -d
   
   # Or set up PostgreSQL manually and update DATABASE_URL
   
   # Run migrations
   cd backend
   npx prisma migrate dev
   npx prisma generate
   ```

5. **Start development servers**
   ```bash
   # Backend
   cd backend
   npm run dev
   
   # Frontend (new terminal)
   cd frontend
   npm start
   ```

## 🗄 Database Schema

### Core Tables

#### Users
```sql
- id (Primary Key)
- email (Unique)
- password
- firstName
- lastName
- phoneNumber
- passportNumber (for overseas customers)
- passportImage (Cloudinary URL)
- createdAt
- updatedAt
```

#### Vehicles
```sql
- id (Primary Key)
- make
- model
- year
- licensePlate
- fuelType
- currentMileage
- status (available, rented, maintenance)
- createdAt
- updatedAt
```

#### Bookings
```sql
- id (Primary Key)
- userId (Foreign Key)
- vehicleId (Foreign Key)
- startDate
- endDate
- pickupLocation
- returnLocation
- totalAmount
- depositAmount
- status (pending, active, completed, cancelled)
- createdAt
- updatedAt
```

#### OnboardingSessions
```sql
- id (Primary Key)
- bookingId (Foreign Key)
- status (in_progress, completed, cancelled)
- currentStep
- progressPercentage
- createdAt
- updatedAt
```

#### Photos
```sql
- id (Primary Key)
- onboardingSessionId (Foreign Key)
- bookingId (Foreign Key)
- photoType (odometer, fuel, key_location, exterior, interior, damage)
- imageUrl (Cloudinary URL)
- extractedData (JSON - for OCR results)
- metadata (GPS coordinates, timestamp)
- createdAt
```

#### Payments
```sql
- id (Primary Key)
- bookingId (Foreign Key)
- userId (Foreign Key)
- amount
- paymentType (deposit, final_charge, additional_fee)
- stripePaymentId
- cardToken (for future charges)
- status (pending, completed, failed, refunded)
- createdAt
```

#### SupportTickets
```sql
- id (Primary Key)
- userId (Foreign Key)
- bookingId (Foreign Key)
- title
- description
- status (open, in_progress, resolved, closed)
- priority (low, medium, high, urgent)
- location (GPS coordinates)
- photos (array of Cloudinary URLs)
- createdAt
- updatedAt
```

#### Documents
```sql
- id (Primary Key)
- userId (Foreign Key)
- documentType (passport, signature, license)
- documentUrl (Cloudinary URL)
- metadata (document number, expiry date)
- createdAt
```

## 🌐 API Documentation

### Authentication Endpoints
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login
- `POST /api/auth/logout` - User logout
- `GET /api/auth/me` - Get current user

### User Endpoints
- `GET /api/users/:id` - Get user profile
- `PUT /api/users/:id` - Update user profile
- `POST /api/users/:id/passport` - Upload passport
- `POST /api/users/:id/signature` - Upload digital signature

### Booking Endpoints
- `GET /api/bookings` - Get user bookings
- `POST /api/bookings` - Create new booking
- `GET /api/bookings/:id` - Get booking details
- `PUT /api/bookings/:id` - Update booking

### Onboarding Endpoints
- `POST /api/onboarding/:bookingId/start` - Start onboarding session
- `GET /api/onboarding/:bookingId` - Get onboarding status
- `POST /api/onboarding/:bookingId/photos` - Upload photos
- `PUT /api/onboarding/:bookingId/complete` - Complete onboarding

### Payment Endpoints
- `POST /api/payments/:bookingId/deposit` - Process deposit
- `POST /api/payments/:bookingId/charge` - Charge additional amount
- `GET /api/payments/:bookingId` - Get payment history

### Support Endpoints
- `POST /api/support` - Create support ticket
- `GET /api/support` - Get user support tickets
- `PUT /api/support/:id` - Update support ticket

### Admin Endpoints
- `GET /api/admin/bookings` - Get all bookings
- `GET /api/admin/onboarding/:id/photos` - Get onboarding photos
- `PUT /api/admin/payments/:id/refund` - Process refund
- `GET /api/admin/support` - Get all support tickets

## 🎨 Frontend Features

### Pages
1. **Welcome Page** - Greeting and getting started
2. **Registration/Login** - User authentication
3. **Dashboard** - User's bookings and onboarding status
4. **Vehicle Selection** - Browse available vehicles
5. **Booking Form** - Create new booking
6. **Onboarding Process** - Step-by-step photo documentation
7. **Payment Page** - Process deposit and save card
8. **Support Portal** - Create and track support tickets
9. **Admin Dashboard** - Manage bookings, photos, and payments

### Components
- **PhotoUploader** - Mobile-friendly photo capture
- **SignaturePad** - Digital signature capture
- **ProgressTracker** - Visual onboarding progress
- **OCRReader** - Mileage extraction from photos
- **NotificationSystem** - Real-time alerts
- **SupportForm** - Breakdown/accident reporting

## 🔧 Development

### Project Structure
```
bcs_onboarding_app/
├── backend/
│   ├── src/
│   │   ├── controllers/     # API endpoints
│   │   ├── models/          # Prisma models
│   │   ├── routes/          # API routes
│   │   ├── middleware/      # Auth, validation
│   │   ├── utils/           # Helpers, OCR processing
│   │   └── config/          # Database, Stripe, etc.
│   ├── prisma/
│   │   └── schema.prisma    # Database schema
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── components/      # React components
│   │   ├── pages/           # App pages
│   │   ├── hooks/           # Custom hooks
│   │   ├── services/        # API calls
│   │   ├── types/           # TypeScript interfaces
│   │   └── utils/           # Frontend utilities
│   └── package.json
├── docker-compose.yml       # PostgreSQL + Adminer
└── README.md
```

### Development Workflow
1. Create feature branch: `git checkout -b feature/your-feature`
2. Make changes and test locally
3. Run linting: `npm run lint`
4. Run tests: `npm test`
5. Commit changes: `git commit -m "feat: your message"`
6. Push to branch: `git push origin feature/your-feature`
7. Create pull request

### Testing
- **Backend**: Jest for API testing
- **Frontend**: React Testing Library for component testing
- **E2E**: Cypress (planned)

## 🚀 Deployment

### Environment Variables
Required environment variables for production:
```
NODE_ENV=production
PORT=5000
DATABASE_URL="postgresql://user:password@host:5432/bcs_onboarding"
JWT_SECRET="your-production-jwt-secret"
STRIPE_SECRET_KEY="your-production-stripe-key"
CLOUDINARY_URL="your-production-cloudinary-url"
```

### Docker Deployment
```bash
# Build and run all services
docker-compose -f docker-compose.prod.yml up -d

# Run database migrations
docker-compose exec backend npx prisma migrate deploy
```

### CI/CD
- GitHub Actions for automated testing
- Docker containerization
- Environment-specific configurations

## 🔒 Security

### Data Protection
- Password hashing with bcrypt
- JWT authentication with refresh tokens
- HTTPS enforcement in production
- CORS configuration
- Input validation and sanitization

### Payment Security
- PCI DSS compliant via Stripe
- Card tokenization
- Secure storage of payment tokens
- Audit logging for financial transactions

### File Upload Security
- File type validation
- Size limits
- Virus scanning (planned)
- Secure cloud storage

## 📞 Support

### Emergency Features
- **Breakdown Assistance**: SMS and email notifications
- **Accident Reporting**: Photo documentation and location sharing
- **24/7 Support**: Priority ticket system
- **Emergency Contacts**: Quick access to roadside assistance

### Contact Information
- Support Email: support@bcsrental.com
- Emergency Hotline: 1-800-BCS-HELP
- Office Hours: Mon-Fri 9AM-6PM

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch
3. Make your changes
4. Add tests for your changes
5. Ensure all tests pass
6. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 🙏 Acknowledgments

- [Stripe](https://stripe.com) for payment processing
- [Cloudinary](https://cloudinary.com) for image management
- [Twilio](https://twilio.com) for SMS notifications
- [Prisma](https://prisma.io) for database ORM

---

**Note**: This application handles sensitive customer data and payment information. Always follow security best practices and ensure compliance with relevant regulations (GDPR, PCI DSS, etc.).

For more information, contact the development team or refer to the technical documentation.
