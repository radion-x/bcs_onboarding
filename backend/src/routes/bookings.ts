import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import { Request, Response } from 'express';

const router = express.Router();

// @route   GET /api/bookings
// @desc    Get user bookings
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const bookings = await prisma.booking.findMany({
      where: { userId: req.user.id },
      include: {
        vehicle: true,
        onboardingSession: true,
        payments: true,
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

// @route   POST /api/bookings
// @desc    Create new booking
// @access  Private
router.post(
  '/',
  [
    authenticate,
    body('vehicleId', 'Vehicle ID is required').not().isEmpty(),
    body('startDate', 'Start date is required').isISO8601(),
    body('endDate', 'End date is required').isISO8601(),
    body('pickupLocation', 'Pickup location is required').not().isEmpty(),
    body('returnLocation', 'Return location is required').not().isEmpty(),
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

    const { vehicleId, startDate, endDate, pickupLocation, returnLocation } = req.body;

    try {
      // Check if vehicle exists and is available
      const vehicle = await prisma.vehicle.findUnique({
        where: { id: vehicleId }
      });

      if (!vehicle) {
        return res.status(404).json({
          success: false,
          error: 'Vehicle not found'
        });
      }

      if (vehicle.status !== 'AVAILABLE') {
        return res.status(400).json({
          success: false,
          error: 'Vehicle is not available'
        });
      }

      // Calculate total amount (this would be more complex in a real app)
      const days = Math.ceil((new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24));
      const dailyRate = 50; // This would come from vehicle or pricing table
      const totalAmount = days * dailyRate;
      const depositAmount = 300; // $300 deposit

      // Create booking
      const booking = await prisma.booking.create({
        data: {
          userId: req.user.id,
          vehicleId,
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          pickupLocation,
          returnLocation,
          totalAmount,
          depositAmount,
          status: 'PENDING',
        },
        include: {
          vehicle: true,
        },
      });

      // Update vehicle status to reserved
      await prisma.vehicle.update({
        where: { id: vehicleId },
        data: { status: 'RENTED' },
      });

      res.status(201).json({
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
  }
);

// @route   GET /api/bookings/:id
// @desc    Get booking details
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id },
      include: {
        vehicle: true,
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
        onboardingSession: {
          include: {
            photos: true,
          },
        },
        payments: true,
        supportTickets: true,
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

// @route   PUT /api/bookings/:id
// @desc    Update booking
// @access  Private
router.put(
  '/:id',
  [
    authenticate,
    body('startDate', 'Start date is required').isISO8601(),
    body('endDate', 'End date is required').isISO8601(),
    body('pickupLocation', 'Pickup location is required').not().isEmpty(),
    body('returnLocation', 'Return location is required').not().isEmpty(),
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

    const { startDate, endDate, pickupLocation, returnLocation } = req.body;

    try {
      const booking = await prisma.booking.findUnique({
        where: { id: req.params.id }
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

      // Check if booking can be modified (not completed or cancelled)
      if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
        return res.status(400).json({
          success: false,
          error: 'Cannot modify completed or cancelled bookings'
        });
      }

      // Update booking
      const updatedBooking = await prisma.booking.update({
        where: { id: req.params.id },
        data: {
          startDate: new Date(startDate),
          endDate: new Date(endDate),
          pickupLocation,
          returnLocation,
        },
        include: {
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

// @route   DELETE /api/bookings/:id
// @desc    Cancel booking
// @access  Private
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: req.params.id }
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

    // Check if booking can be cancelled
    if (booking.status === 'COMPLETED' || booking.status === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        error: 'Cannot cancel completed or already cancelled bookings'
      });
    }

    // Update booking status
    const cancelledBooking = await prisma.booking.update({
      where: { id: req.params.id },
      data: { status: 'CANCELLED' },
    });

    // Update vehicle status back to available
    await prisma.vehicle.update({
      where: { id: booking.vehicleId },
      data: { status: 'AVAILABLE' },
    });

    res.json({
      success: true,
      data: cancelledBooking
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

export default router;
