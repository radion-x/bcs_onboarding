import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import multer from 'multer';
import cloudinary from 'cloudinary';
import { Request, Response } from 'express';
import Tesseract from 'tesseract.js';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

// Configure Cloudinary
cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// @route   POST /api/onboarding/:bookingId/start
// @desc    Start onboarding session
// @access  Private
router.post('/:bookingId/start', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const booking = await prisma.booking.findUnique({
      where: { id: req.params.bookingId }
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

    // Check if booking is active
    if (booking.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        error: 'Booking must be active to start onboarding'
      });
    }

    // Check if onboarding session already exists
    const existingSession = await prisma.onboardingSession.findUnique({
      where: { bookingId: req.params.bookingId }
    });

    if (existingSession) {
      return res.status(400).json({
        success: false,
        error: 'Onboarding session already exists'
      });
    }

    // Create onboarding session
    const onboardingSession = await prisma.onboardingSession.create({
      data: {
        bookingId: req.params.bookingId,
        status: 'IN_PROGRESS',
        currentStep: 1,
        progressPercentage: 0,
      },
      include: {
        booking: {
          include: {
            vehicle: true,
          },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: onboardingSession
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   GET /api/onboarding/:bookingId
// @desc    Get onboarding status
// @access  Private
router.get('/:bookingId', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const onboardingSession = await prisma.onboardingSession.findUnique({
      where: { bookingId: req.params.bookingId },
      include: {
        booking: {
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
          },
        },
        photos: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!onboardingSession) {
      return res.status(404).json({
        success: false,
        error: 'Onboarding session not found'
      });
    }

    // Check if user owns this booking
    if (onboardingSession.booking.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Calculate progress
    const requiredPhotos = ['ODOMETER', 'FUEL', 'KEY_LOCATION', 'EXTERIOR', 'INTERIOR'];
    const uploadedPhotos = onboardingSession.photos.length;
    const progressPercentage = Math.min(100, Math.round((uploadedPhotos / 10) * 100));

    res.json({
      success: true,
      data: {
        ...onboardingSession,
        progressPercentage,
        photoCount: uploadedPhotos,
        requiredPhotos,
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   POST /api/onboarding/:bookingId/photos
// @desc    Upload photos for onboarding
// @access  Private
router.post(
  '/:bookingId/photos',
  [authenticate, upload.single('photo')],
  async (req: AuthRequest, res: Response) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: 'No file uploaded'
      });
    }

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array()
      });
    }

    const { photoType } = req.body;

    try {
      const onboardingSession = await prisma.onboardingSession.findUnique({
        where: { bookingId: req.params.bookingId },
        include: {
          booking: true,
        },
      });

      if (!onboardingSession) {
        return res.status(404).json({
          success: false,
          error: 'Onboarding session not found'
        });
      }

      // Check if user owns this booking
      if (onboardingSession.booking.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied'
        });
      }

      // Check if session is in progress
      if (onboardingSession.status !== 'IN_PROGRESS') {
        return res.status(400).json({
          success: false,
          error: 'Onboarding session is not in progress'
        });
      }

      // Upload to Cloudinary
      const result = await cloudinary.v2.uploader.upload(req.file.path, {
        folder: `onboarding/${onboardingSession.id}`,
        use_filename: true,
      });

      // Extract OCR data if it's an odometer photo
      let extractedData = null;
      if (photoType === 'ODOMETER') {
        try {
          const { data } = await Tesseract.recognize(result.secure_url, 'eng');
          extractedData = {
            text: data.text,
            confidence: data.confidence,
          };
        } catch (ocrError) {
          console.error('OCR Error:', ocrError);
        }
      }

      // Create photo record
      const photo = await prisma.photo.create({
        data: {
          onboardingSessionId: onboardingSession.id,
          bookingId: req.params.bookingId,
          photoType,
          imageUrl: result.secure_url,
          extractedData,
          metadata: {
            gps: req.body.gps || null,
            timestamp: new Date().toISOString(),
          },
        },
      });

      // Update progress
      const photoCount = await prisma.photo.count({
        where: { onboardingSessionId: onboardingSession.id },
      });

      const progressPercentage = Math.min(100, Math.round((photoCount / 10) * 100));

      await prisma.onboardingSession.update({
        where: { id: onboardingSession.id },
        data: {
          progressPercentage,
          currentStep: photoCount,
        },
      });

      res.status(201).json({
        success: true,
        data: {
          photo,
          progressPercentage,
          photoCount,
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

// @route   PUT /api/onboarding/:bookingId/complete
// @desc    Complete onboarding
// @access  Private
router.put('/:bookingId/complete', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const onboardingSession = await prisma.onboardingSession.findUnique({
      where: { bookingId: req.params.bookingId },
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

    // Check if user owns this booking
    if (onboardingSession.booking.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Check if session is in progress
    if (onboardingSession.status !== 'IN_PROGRESS') {
      return res.status(400).json({
        success: false,
        error: 'Onboarding session is not in progress'
      });
    }

    // Check minimum photo requirement
    const photoCount = onboardingSession.photos.length;
    if (photoCount < 10) {
      return res.status(400).json({
        success: false,
        error: `Minimum 10 photos required. You have uploaded ${photoCount} photos.`
      });
    }

    // Check required photo types
    const requiredTypes = ['ODOMETER', 'FUEL', 'KEY_LOCATION'];
    const uploadedTypes = onboardingSession.photos.map((p: any) => p.photoType);
    const missingTypes = requiredTypes.filter(type => !uploadedTypes.includes(type));

    if (missingTypes.length > 0) {
      return res.status(400).json({
        success: false,
        error: `Missing required photo types: ${missingTypes.join(', ')}`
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
      where: { id: req.params.bookingId },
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

// @route   GET /api/onboarding/:bookingId/photos
// @desc    Get all onboarding photos
// @access  Private
router.get('/:bookingId/photos', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const photos = await prisma.photo.findMany({
      where: { bookingId: req.params.bookingId },
      orderBy: { createdAt: 'asc' },
    });

    if (photos.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No photos found for this onboarding session'
      });
    }

    // Verify user owns the booking
    const firstPhoto = photos[0];
    const booking = await prisma.booking.findUnique({
      where: { id: firstPhoto.bookingId }
    });

    if (!booking || booking.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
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

export default router;
