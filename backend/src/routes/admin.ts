import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, authorize, AuthRequest } from '../middleware/auth';
import { Request, Response } from 'express';

const router = express.Router();

// @route   GET /api/admin/bookings
// @desc    Get all bookings (Admin)
// @access  Private (Admin)
router.get('/bookings', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const bookings = await prisma.booking.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
          },
        },
        vehicle: true,
        onboardingSession: {
          include: {
            photos: true,
          },
        },
        payments: true,
        supportTickets: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: bookings
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   GET /api/admin/bookings/:id
// @desc    Get booking details (Admin)
// @access  Private (Admin)
router.get('/bookings/:id', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        user: {
          include: {
            payments: true,
            supportTickets: true,
          },
        },
        vehicle: true,
        onboardingSession: {
          include: {
            photos: {
              orderBy: { createdAt: 'asc' },
            },
          },
        },
        payments: true,
        supportTickets: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        error: 'Booking not found'
      });
    }

    res.json({
      success: true,
      data: booking
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/admin/bookings/:id/status
// @desc    Update booking status (Admin)
// @access  Private (Admin)
router.put(
  '/bookings/:id/status',
  [
    authenticate,
    authorize('admin'),
    body('status', 'Status is required').isIn(['PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED']),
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

    const { status } = req.body;

    try {
      const booking = await prisma.booking.findUnique({
        where: { id: req.params.id },
      });

      if (!booking) {
        return res.status(404).json({
          success: false,
          error: 'Booking not found'
        });
      }

      // Update booking status
      const updatedBooking = await prisma.booking.update({
        where: { id: req.params.id },
        data: { status },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
            },
          },
          vehicle: true,
        },
      });

      res.json({
        success: true,
        data: updatedBooking
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: 'Server error'
      });
    }
  }
);

// @route   GET /api/admin/onboarding/:id/photos
// @desc    Get onboarding photos (Admin)
// @access  Private (Admin)
router.get('/onboarding/:id/photos', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const photos = await prisma.photo.findMany({
      where: { onboardingSessionId: req.params.id },
      include: {
        onboardingSession: {
          include: {
            booking: {
              include: {
                user: {
                  select: {
                    id: true,
                    firstName: true,
                    lastName: true,
                    email: true,
                  },
                },
                vehicle: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    if (photos.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No photos found for this onboarding session'
      });
    }

    res.json({
      success: true,
      data: photos
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/admin/onboarding/:id/approve
// @desc    Approve onboarding session (Admin)
// @access  Private (Admin)
router.put('/onboarding/:id/approve', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const onboardingSession = await prisma.onboardingSession.findUnique({
      where: { id: req.params.id },
      include: {
        booking: true,
        photos: true,
      },
    });

    if (!onboardingSession) {
      return res.status(404).json({
        success: false,
        error: 'Onboarding session not found'
      });
    }

    // Check minimum photo requirement
    const photoCount = onboardingSession.photos.length;
    if (photoCount < 10) {
      return res.status(400).json({
        success: false,
        error: `Minimum 10 photos required. Only ${photoCount} photos uploaded.`
      });
    }

    // Complete onboarding
    const completedSession = await prisma.onboardingSession.update({
      where: { id: onboardingSession.id },
      data: {
        status: 'COMPLETED',
        progressPercentage: 100,
      },
    });

    // Update booking status to completed
    await prisma.booking.update({
      where: { id: onboardingSession.bookingId },
      data: { status: 'COMPLETED' },
    });

    res.json({
      success: true,
      data: completedSession
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   GET /api/admin/payments
// @desc    Get all payments (Admin)
// @access  Private (Admin)
router.get('/payments', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const payments = await prisma.payment.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        booking: {
          include: {
            vehicle: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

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

// @route   POST /api/admin/payments/:id/refund
// @desc    Process refund (Admin)
// @access  Private (Admin)
router.post(
  '/payments/:id/refund',
  [
    authenticate,
    authorize('admin'),
    body('amount', 'Amount is required').isNumeric(),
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

    const { amount } = req.body;

    try {
      const payment = await prisma.payment.findUnique({
        where: { id: req.params.id },
      });

      if (!payment) {
        return res.status(404).json({
          success: false,
          error: 'Payment not found'
        });
      }

      // In a real app, you'd integrate with Stripe for actual refunds
      // For now, just update the status

      const refundedPayment = await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED' },
      });

      res.json({
        success: true,
        data: {
          payment: refundedPayment,
          message: 'Refund processed successfully'
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: 'Server error'
      });
    }
  }
);

// @route   GET /api/admin/support
// @desc    Get all support tickets (Admin)
// @access  Private (Admin)
router.get('/support', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const tickets = await prisma.supportTicket.findMany({
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phoneNumber: true,
          },
        },
        booking: {
          include: {
            vehicle: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: tickets
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/admin/support/:id
// @desc    Update support ticket (Admin)
// @access  Private (Admin)
router.put(
  '/support/:id',
  [
    authenticate,
    authorize('admin'),
    body('status', 'Status is required').isIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
    body('description', 'Description is required').optional(),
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

    const { status, description } = req.body;

    try {
      const ticket = await prisma.supportTicket.findUnique({
        where: { id: req.params.id },
      });

      if (!ticket) {
        return res.status(404).json({
          success: false,
          error: 'Support ticket not found'
        });
      }

      // Update ticket
      const updatedTicket = await prisma.supportTicket.update({
        where: { id: req.params.id },
        data: {
          status,
          description: description || ticket.description,
          updatedAt: new Date(),
        },
        include: {
          user: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              phoneNumber: true,
            },
          },
          booking: {
            include: {
              vehicle: true,
            },
          },
        },
      });

      res.json({
        success: true,
        data: updatedTicket
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: 'Server error'
      });
    }
  }
);

// @route   GET /api/admin/vehicles
// @desc    Get all vehicles (Admin)
// @access  Private (Admin)
router.get('/vehicles', [authenticate, authorize('admin')], async (req: AuthRequest, res: Response) => {
  try {
    const vehicles = await prisma.vehicle.findMany({
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: vehicles
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/admin/vehicles/:id/status
// @desc    Update vehicle status (Admin)
// @access  Private (Admin)
router.put(
  '/vehicles/:id/status',
  [
    authenticate,
    authorize('admin'),
    body('status', 'Status is required').isIn(['AVAILABLE', 'RENTED', 'MAINTENANCE']),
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

    const { status } = req.body;

    try {
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: req.params.id },
      });

      if (!vehicle) {
        return res.status(404).json({
          success: false,
          error: 'Vehicle not found'
        });
      }

      // Update vehicle status
      const updatedVehicle = await prisma.vehicle.update({
        where: { id: req.params.id },
        data: { status },
      });

      res.json({
        success: true,
        data: updatedVehicle
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({
        success: false,
        error: 'Server error'
      });
    }
  }
);

export default router;
