import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import stripe from 'stripe';
import { Request, Response } from 'express';

const router = express.Router();

// Initialize Stripe
const stripeClient = new stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2023-08-16',
});

// @route   POST /api/payments/:bookingId/deposit
// @desc    Process deposit payment
// @access  Private
router.post(
  '/:bookingId/deposit',
  [
    authenticate,
    body('paymentMethodId', 'Payment method ID is required').not().isEmpty(),
    body('saveCard', 'Save card flag is required').isBoolean(),
  ],
  async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const { paymentMethodId, saveCard } = req.body;

    try {
      const booking = await prisma.booking.findUnique({
        where: { id: req.params.bookingId },
        include: {
          user: true,
          vehicle: true,
        },
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Booking not found'
        });
      }

      // Check if user owns this booking
      if (booking.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied'
        });
      }

      // Check if booking is pending
      if (booking.status !== 'PENDING') {
        return res.status(400).json({
          success: false,
          error: 'Booking must be pending to process deposit'
        });
      }

      // Check if deposit already paid
      const existingPayment = await prisma.payment.findFirst({
        where: {
          bookingId: req.params.bookingId,
          paymentType: 'DEPOSIT',
        },
      });

      if (existingPayment) {
        return res.status(400).json({
          success: false,
          error: 'Deposit already processed'
        });
      }

      let customerId = booking.user.stripeCustomerId;

      // Create customer if doesn't exist
      if (!customerId) {
        const customer = await stripeClient.customers.create({
          email: booking.user.email,
          name: `${booking.user.firstName} ${booking.user.lastName}`,
        });

        customerId = customer.id;

        // Update user with Stripe customer ID
        await prisma.user.update({
          where: { id: booking.user.id },
          data: { stripeCustomerId: customerId },
        });
      }

      // Attach payment method to customer if saving card
      if (saveCard) {
        await stripeClient.paymentMethods.attach(paymentMethodId, {
          customer: customerId,
        });

        await stripeClient.paymentMethods.update(paymentMethodId, {
          billing_details: {
            email: booking.user.email,
            name: `${booking.user.firstName} ${booking.user.lastName}`,
          },
        });

        // Set as default payment method
        await stripeClient.customers.update(customerId, {
          invoice_settings: {
            default_payment_method: paymentMethodId,
          },
        });
      }

      // Create payment intent for deposit
      const paymentIntent = await stripeClient.paymentIntents.create({
        amount: Math.round(booking.depositAmount * 100), // Stripe expects amount in cents
        currency: 'usd',
        customer: customerId,
        payment_method: paymentMethodId,
        description: `Deposit for booking ${booking.id}`,
        metadata: {
          bookingId: booking.id,
          userId: booking.userId,
          paymentType: 'DEPOSIT',
        },
        confirm: true,
        off_session: saveCard,
      });

      // Create payment record
      const payment = await prisma.payment.create({
        data: {
          bookingId: booking.id,
          userId: booking.userId,
          amount: booking.depositAmount,
          paymentType: 'DEPOSIT',
          stripePaymentId: paymentIntent.id,
          cardToken: saveCard ? paymentMethodId : null,
          status: paymentIntent.status === 'succeeded' ? 'COMPLETED' : 'FAILED',
        },
      });

      // Update booking status if payment successful
      if (paymentIntent.status === 'succeeded') {
        await prisma.booking.update({
          where: { id: booking.id },
          data: { status: 'ACTIVE' },
        });
      }

      res.status(201).json({
        success: true,
        data: {
          payment,
          clientSecret: paymentIntent.client_secret,
        }
      });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: error.message || 'Server error'
      });
    }
  }
);

// @route   POST /api/payments/:bookingId/charge
// @desc    Charge additional amount (for admin use)
// @access  Private
router.post(
  '/:bookingId/charge',
  [
    authenticate,
    body('amount', 'Amount is required').isNumeric(),
    body('description', 'Description is required').not().isEmpty(),
  ],
  async (req: AuthRequest, res: Response) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const { amount, description } = req.body;

    try {
      const booking = await prisma.booking.findUnique({
        where: { id: req.params.bookingId },
        include: {
          user: true,
        },
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Booking not found'
        });
      }

      // In a real app, you'd check if user is admin
      // For now, allow the user to charge themselves

      // Check if user has a saved card
      const lastPayment = await prisma.payment.findFirst({
        where: {
          bookingId: booking.id,
          cardToken: { not: null },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (!lastPayment || !lastPayment.cardToken) {
        return res.status(400).json({
          success: false,
          error: 'No saved payment method found'
        });
      }

      // Create payment intent for additional charge
      const paymentIntent = await stripeClient.paymentIntents.create({
        amount: Math.round(amount * 100),
        currency: 'usd',
        customer: booking.user.stripeCustomerId,
        payment_method: lastPayment.cardToken,
        description,
        metadata: {
          bookingId: booking.id,
          userId: booking.userId,
          paymentType: 'ADDITIONAL_FEE',
        },
        confirm: true,
        off_session: true,
      });

      // Create payment record
      const payment = await prisma.payment.create({
        data: {
          bookingId: booking.id,
          userId: booking.userId,
          amount,
          paymentType: 'ADDITIONAL_FEE',
          stripePaymentId: paymentIntent.id,
          cardToken: lastPayment.cardToken,
          status: paymentIntent.status === 'succeeded' ? 'COMPLETED' : 'FAILED',
        },
      });

      res.status(201).json({
        success: true,
        data: {
          payment,
          clientSecret: paymentIntent.client_secret,
        }
      });
    } catch (error: any) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: error.message || 'Server error'
      });
    }
  }
);

// @route   GET /api/payments/:bookingId
// @desc    Get payment history for booking
// @access  Private
router.get('/:bookingId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const payments = await prisma.payment.findMany({
      where: { bookingId: req.params.bookingId },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (payments.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No payments found for this booking'
      });
    }

    // Verify user owns the booking
    const firstPayment = payments[0];
    const booking = await prisma.booking.findUnique({
      where: { id: firstPayment.bookingId }
    });

    if (!booking || booking.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: payments
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   POST /api/payments/:paymentId/refund
// @desc    Process refund
// @access  Private (Admin)
router.post('/:paymentId/refund', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const { amount } = req.body;

    const payment = await prisma.payment.findUnique({
      where: { id: req.params.paymentId },
    });

    if (!payment) {
      return res.status(404).json({
        success: false,
        error: 'Payment not found'
      });
    }

    // In a real app, you'd check if user is admin
    // For now, allow the user to refund themselves

    // Create refund
    const refund = await stripeClient.refunds.create({
      payment_intent: payment.stripePaymentId!,
      amount: amount ? Math.round(amount * 100) : undefined,
    });

    // Update payment status
    await prisma.payment.update({
      where: { id: payment.id },
      data: { status: 'REFUNDED' },
    });

    res.json({
      success: true,
      data: {
        refund,
        paymentId: payment.id,
      }
    });
  } catch (error: any) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: error.message || 'Server error'
    });
  }
});

export default router;
