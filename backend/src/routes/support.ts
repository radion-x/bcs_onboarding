import express from 'express';
import { body, validationResult } from 'express-validator';
import { prisma } from '../index';
import { authenticate, AuthRequest } from '../middleware/auth';
import multer from 'multer';
import cloudinary from 'cloudinary';
import twilio from 'twilio';
import nodemailer from 'nodemailer';
import { Request, Response } from 'express';

const router = express.Router();
const upload = multer({ dest: 'uploads/' });

// Configure Cloudinary
cloudinary.v2.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// Configure Twilio
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Configure Nodemailer
const emailTransporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: parseInt(process.env.EMAIL_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD,
  },
});

// @route   POST /api/support
// @desc    Create support ticket
// @access  Private
router.post(
  '/',
  [
    authenticate,
    upload.array('photos', 5),
    body('title', 'Title is required').not().isEmpty(),
    body('description', 'Description is required').not().isEmpty(),
    body('priority', 'Priority is required').isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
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

    const { title, description, priority, bookingId, location } = req.body;

    try {
      // Upload photos to Cloudinary if provided
      let photoUrls: string[] = [];
      if (req.files && Array.isArray(req.files)) {
        const uploadPromises = req.files.map((file) =>
          cloudinary.v2.uploader.upload(file.path, {
            folder: 'support-tickets',
            use_filename: true,
          })
        );
        const results = await Promise.all(uploadPromises);
        photoUrls = results.map((result) => result.secure_url);
      }

      // Create support ticket
      const ticket = await prisma.supportTicket.create({
        data: {
          userId: req.user.id,
          bookingId: bookingId || null,
          title,
          description,
          priority,
          location: location || null,
          photos: photoUrls,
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

      // Send notifications
      await sendSupportNotifications(ticket);

      res.status(201).json({
        success: true,
        data: ticket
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

// @route   GET /api/support
// @desc    Get user support tickets
// @access  Private
router.get('/', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const tickets = await prisma.supportTicket.findMany({
      where: { userId: req.user.id },
      include: {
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

// @route   GET /api/support/:id
// @desc    Get support ticket details
// @access  Private
router.get('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.id },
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

    if (!ticket) {
      return res.status(404).json({
        success: false,
        error: 'Support ticket not found'
      });
    }

    // Check if user owns this ticket
    if (ticket.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    res.json({
      success: true,
      data: ticket
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// @route   PUT /api/support/:id
// @desc    Update support ticket
// @access  Private
router.put(
  '/:id',
  [
    authenticate,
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

      // Check if user owns this ticket
      if (ticket.userId !== req.user.id) {
        return res.status(403).json({
          success: false,
          error: 'Access denied'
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

// @route   DELETE /api/support/:id
// @desc    Delete support ticket
// @access  Private
router.delete('/:id', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Not authenticated'
      });
    }

    const ticket = await prisma.supportTicket.findUnique({
      where: { id: req.params.id },
    });

    if (!ticket) {
      return res.status(404).json({
        success: false,
        error: 'Support ticket not found'
      });
    }

    // Check if user owns this ticket
    if (ticket.userId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }

    // Delete ticket
    await prisma.supportTicket.delete({
      where: { id: req.params.id },
    });

    res.json({
      success: true,
      message: 'Support ticket deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      error: 'Server error'
    });
  }
});

// Helper function to send notifications
async function sendSupportNotifications(ticket: any) {
  try {
    // Send SMS notification
    if (process.env.TWILIO_PHONE_NUMBER) {
      await twilioClient.messages.create({
        body: `New support ticket: ${ticket.title}\nPriority: ${ticket.priority}\nDescription: ${ticket.description}`,
        from: process.env.TWILIO_PHONE_NUMBER,
        to: process.env.TWILIO_PHONE_NUMBER, // In real app, this would be support team number
      });
    }

    // Send email notification
    const mailOptions = {
      from: process.env.EMAIL_FROM,
      to: process.env.EMAIL_FROM, // In real app, this would be support team email
      subject: `New Support Ticket: ${ticket.title}`,
      html: `
        <h2>New Support Ticket</h2>
        <p><strong>Title:</strong> ${ticket.title}</p>
        <p><strong>Priority:</strong> ${ticket.priority}</p>
        <p><strong>Description:</strong> ${ticket.description}</p>
        <p><strong>User:</strong> ${ticket.user.firstName} ${ticket.user.lastName}</p>
        <p><strong>Email:</strong> ${ticket.user.email}</p>
        <p><strong>Phone:</strong> ${ticket.user.phoneNumber || 'Not provided'}</p>
        ${ticket.booking ? `<p><strong>Vehicle:</strong> ${ticket.booking.vehicle.make} ${ticket.booking.vehicle.model}</p>` : ''}
        ${ticket.location ? `<p><strong>Location:</strong> ${ticket.location}</p>` : ''}
        <p><strong>Ticket ID:</strong> ${ticket.id}</p>
      `,
    };

    await emailTransporter.sendMail(mailOptions);
  } catch (error) {
    console.error('Notification error:', error);
  }
}

export default router;
