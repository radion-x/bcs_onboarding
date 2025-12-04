import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import multer from 'multer';
import cloudinary from 'cloudinary';
import { Request, Response } from 'express';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

// Configure Cloudinary
cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// @route   GET /api/users/:id
// @desc    Get user profile
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const user = await prisma.user.findUnique({
      where: { id: req.params.id },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        phoneNumber: true,
        passportNumber: true,
        passportImage: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        error: 'User not found'
      });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user profile
// @access  Private
router.put(
  '/:id',
  [
    authenticate,
    body('firstName', 'First name is required').not().isEmpty(),
    body('lastName', 'Last name is required').not().isEmpty(),
    body('email', 'Please include a valid email').isEmail(),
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

    const { firstName, lastName, email, phoneNumber } = req.body;

    try {
      // Check if user exists
      const user = await prisma.user.findUnique({
        where: { id: req.params.id }
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          error: 'User not found'
        });
      }

      // Check if email is already taken by another user
      if (email !== user.email) {
        const existingUser = await prisma.user.findUnique({
          where: { email }
        });

        if (existingUser) {
          return res.status(400).json({
            success: false,
            error: 'Email already in use'
          });
        }
      }

      // Update user
      const updatedUser = await prisma.user.update({
        where: { id: req.params.id },
        data: {
          firstName,
          lastName,
          email,
          phoneNumber
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phoneNumber: true,
          passportNumber: true,
          passportImage: true,
          createdAt: true
        }
      });

      res.json({
        success: true,
        data: updatedUser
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

// @route   POST /api/users/:id/passport
// @desc    Upload passport image
// @access  Private
router.post(
  '/:id/passport',
  [authenticate, upload.single('passport')],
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

    try {
      // Upload to Cloudinary
      const result = await cloudinary.v2.uploader.upload(req.file.path, {
        folder: 'passports',
        use_filename: true,
      });

      // Update user with passport image
      const user = await prisma.user.update({
        where: { id: req.params.id },
        data: {
          passportImage: result.secure_url,
          passportNumber: req.body.passportNumber || undefined,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          passportNumber: true,
          passportImage: true,
        }
      });

      res.json({
        success: true,
        data: user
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

// @route   POST /api/users/:id/signature
// @desc    Upload digital signature
// @access  Private
router.post(
  '/:id/signature',
  [authenticate, upload.single('signature')],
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
        error: 'No signature file uploaded'
      });
    }

    try {
      // Upload to Cloudinary
      const result = await cloudinary.v2.uploader.upload(req.file.path, {
        folder: 'signatures',
        use_filename: true,
      });

      // Store signature
      const signature = await prisma.signature.create({
        data: {
          userId: req.params.id,
          signatureUrl: result.secure_url,
        },
      });

      res.json({
        success: true,
        data: {
          signatureUrl: signature.signatureUrl,
          createdAt: signature.createdAt,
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

export default router;
