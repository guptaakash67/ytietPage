import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import nodemailer from "nodemailer";
import cookieParser from "cookie-parser";

dotenv.config();

const requiredProductionEnv = [
  "MONGO_URI",
  "FRONTEND_URI",
  "ACCESS_TOKEN_KEY",
  "REFRESH_TOKEN_KEY",
  "SMTP_USER",
  "SMTP_PASS",
];
if (process.env.NODE_ENV === "production") {
  const missingEnv = requiredProductionEnv.filter((name) => !process.env[name]);
  if (missingEnv.length > 0) {
    throw new Error(`Missing required production environment variables: ${missingEnv.join(", ")}`);
  }
}

const app = express();
const frontendOrigin =
  process.env.FRONTEND_URI?.replace(/\/+$/, "") || "http://localhost:3000";

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: frontendOrigin,
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  credentials: true
}));

let databaseConnection;
const connectDatabase = () => {
  if (mongoose.connection.readyState === 1) {
    return Promise.resolve();
  }
  if (!databaseConnection) {
    databaseConnection = mongoose.connect(
      process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ytiet"
    );
  }
  return databaseConnection;
};

// User Schema
const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  contact: { type: String, required: true },
  password: { type: String, required: true },
  profileURL: { type: String },
  isAdmin: { type: Boolean, default: true },
  loginOtpHash: { type: String, select: false },
  loginOtpExpires: { type: Date, select: false },
  refreshToken: String,
});
const User = mongoose.model('User', userSchema);

// Event Schema
const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  details: { type: String, required: true },
  posterURL: { type: String },
});
const Event = mongoose.model('Event', eventSchema);

const noticeSchema = new mongoose.Schema({
  title: { type: String, required: true, unique: true },
  details: { type: String, required: true },
});
const Notice = mongoose.model('Notice', noticeSchema);

// Define the only allowed admin email
const ADMIN_EMAIL = "noreplytestmailhere@gmail.com";

const requireAdmin = async (req, res, next) => {
  const accessToken = req.cookies?.accessToken;
  if (!accessToken) {
    return res.status(401).json({ success: false, message: "Admin authentication required" });
  }

  try {
    const decoded = jwt.verify(accessToken, process.env.ACCESS_TOKEN_KEY);
    const admin = await User.findById(decoded.id);
    if (!admin || !admin.isAdmin || admin.email !== ADMIN_EMAIL) {
      return res.status(403).json({ success: false, message: "Admin access required" });
    }

    req.admin = admin;
    next();
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({ success: false, message: "Invalid or expired admin session" });
    }
    console.error("Admin authentication error:", error);
    res.status(500).json({ success: false, message: "Unable to authenticate admin" });
  }
};

app.use("/api/v1", async (req, res, next) => {
  try {
    await connectDatabase();
    next();
  } catch (error) {
    console.error("MongoDB connection error:", error);
    res.status(503).json({ success: false, message: "Database unavailable" });
  }
});

// Routes
app.get("/", (req, res) => res.send("Working"));

app.post('/api/v1/admin/signup', async (req, res) => {
  try {
    const setupSecret = req.get("x-admin-setup-secret");
    const expectedSecret = process.env.ADMIN_SETUP_SECRET;
    if (
      !setupSecret ||
      !expectedSecret ||
      Buffer.byteLength(setupSecret) !== Buffer.byteLength(expectedSecret) ||
      !crypto.timingSafeEqual(Buffer.from(setupSecret), Buffer.from(expectedSecret))
    ) {
      return res.status(403).json({ success: false, message: "Admin setup is not authorized" });
    }

    const { name, username, email, contact, password, profileURL } = req.body;
    if (typeof email !== "string" || email.trim().toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ message: 'Only the admin email is allowed to sign up' });
    }
    const adminCount = await User.countDocuments();
    if (adminCount > 0) {
      return res.status(409).json({ success: false, message: 'An admin account already exists' });
    }
    if (typeof password !== "string" || password.trim() === "") {
      return res.status(400).json({ message: 'Password is required' });
    }
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'User with this email already exists' });
    }
    const hashedPassword = await bcrypt.hash(password, 12);
    const newUser = new User({
      name,
      username,
      email: ADMIN_EMAIL,
      contact,
      password: hashedPassword,
      profileURL,
      isAdmin: true,
    });
    await newUser.save();
    res.status(201).json({ success: true, message: 'Signup successful' });
  } catch (error) {
    res.status(400).json({ message: 'Error creating user', error: error.message });
  }
});

app.post('/api/v1/admin/login', async (req, res) => {
  console.log('Login request received:', req.body);
  try {
    const { email, password } = req.body;
    if (typeof email !== "string" || email.trim().toLowerCase() !== ADMIN_EMAIL) {
      return res.status(403).json({ message: 'Invalid email. Only the admin email is allowed' });
    }
    const user = await User.findOne({ email: ADMIN_EMAIL, isAdmin: true }).select("+password");
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const passwordMatches = user.password.startsWith("$2")
      ? await bcrypt.compare(password, user.password)
      : user.password === password;
    if (!passwordMatches) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    user.loginOtpHash = otpHash;
    user.loginOtpExpires = new Date(Date.now() + 10 * 60 * 1000);
    await user.save();

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: ADMIN_EMAIL,
      subject: "YTIET admin login verification code",
      text: `Your YTIET admin login code is ${otp}. It expires in 10 minutes.`,
      html: `<p>Your YTIET admin login code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
    });

    res.status(200).json({
      success: true,
      otpRequired: true,
      message: "Verification code sent to admin email",
    });
  } catch (error) {
    console.error('Error logging in:', error);
    res.status(400).json({ message: 'Error logging in', error: error.message });
  }
});

app.post('/api/v1/admin/login/verify', async (req, res) => {
  try {
    const { email, otp } = req.body;
    if (
      typeof email !== "string" ||
      email.trim().toLowerCase() !== ADMIN_EMAIL ||
      typeof otp !== "string" ||
      !/^\d{6}$/.test(otp)
    ) {
      return res.status(400).json({ success: false, message: "Invalid verification data" });
    }

    const user = await User.findOne({ email: ADMIN_EMAIL, isAdmin: true })
      .select("+loginOtpHash +loginOtpExpires");
    if (
      !user ||
      !user.loginOtpHash ||
      !user.loginOtpExpires ||
      user.loginOtpExpires.getTime() < Date.now()
    ) {
      return res.status(401).json({ success: false, message: "Verification code expired or invalid" });
    }

    const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
    const suppliedHash = Buffer.from(otpHash);
    const storedHash = Buffer.from(user.loginOtpHash);
    if (
      suppliedHash.length !== storedHash.length ||
      !crypto.timingSafeEqual(suppliedHash, storedHash)
    ) {
      return res.status(401).json({ success: false, message: "Incorrect verification code" });
    }

    user.loginOtpHash = undefined;
    user.loginOtpExpires = undefined;

    const accessToken = jwt.sign(
      { id: user._id, email: user.email, isAdmin: true },
      process.env.ACCESS_TOKEN_KEY,
      { expiresIn: "1d" }
    );
    const refreshToken = jwt.sign(
      { id: user._id },
      process.env.REFRESH_TOKEN_KEY,
      { expiresIn: "7d" }
    );
    user.refreshToken = refreshToken;
    await user.save();

    res
      .status(200)
      .cookie("accessToken", accessToken, {
        maxAge: 24 * 60 * 60 * 1000,
        secure: true,
        httpOnly: true,
        sameSite: "none",
      })
      .cookie("refreshToken", refreshToken, {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        secure: true,
        httpOnly: true,
        sameSite: "none",
      })
      .json({
        success: true,
        message: "Admin logged in successfully",
        admin: { name: user.name, email: user.email, isAdmin: true },
      });
  } catch (error) {
    res.status(500).json({ success: false, message: "Something went wrong" });
  }
});

app.get('/api/v1/admin/getadmin', requireAdmin, async (req, res) => {
  try {
    const user = req.admin;
    res.status(200).json({
      success: true,
      message: "Admin found",
      admin: {
        _id: user._id,
        name: user.name,
        username: user.username,
        email: user.email,
        isAdmin: true,
      },
    });
  } catch (error) {
    console.error("Unable to retrieve admin:", error);
    res.status(500).json({ success: false, message: "Unable to retrieve admin" });
  }
});

app.post('/api/v1/admin/logout', async (req, res) => {
  res
    .status(200)
    .clearCookie("accessToken", { secure: true, httpOnly: true, sameSite: "none" })
    .clearCookie("refreshToken", { secure: true, httpOnly: true, sameSite: "none" })
    .json({ success: true, message: "Admin logged out successfully" });
});

app.put('/api/v1/admin/update', requireAdmin, async (req, res) => {
  console.log('Update request received:', req.body);
  try {
    const { email, username, password } = req.body;
    if (email && email !== req.admin.email) {
      return res.status(403).json({ message: 'Unauthorized. Only the admin can update credentials' });
    }
    const user = req.admin;
    if (username) user.username = username;
    if (password) user.password = await bcrypt.hash(password, 12);
    await user.save();
    console.log('User updated:', user);
    res.status(200).json({ success: true, message: 'Credentials updated successfully' });
  } catch (error) {
    console.error('Update error:', error);
    res.status(400).json({ message: 'Error updating credentials', error: error.message });
  }
});

app.post('/api/v1/event/edit/:id', requireAdmin, async (req, res) => {
  console.log('Edit request received for event ID:', req.params.id, 'with data:', req.body);
  try {
    const { id } = req.params;
    const { title, details } = req.body;
    if (!id || !title || !details) {
      return res.status(400).json({ message: 'Title, details, and event ID are required' });
    }
    const event = await Event.findByIdAndUpdate(id, { title, details }, { new: true, runValidators: true });
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }
    res.status(200).json({ success: true, message: 'Event updated successfully' });
  } catch (error) {
    console.error('Error updating event:', error);
    res.status(400).json({ message: 'Error updating event', error: error.message });
  }
});

app.get('/api/v1/event/:id', async (req, res) => {
  console.log('Fetch request received for event ID:', req.params.id);
  try {
    const { id } = req.params;
    if (!id) {
      return res.status(400).json({ message: 'Event ID is required', success: false });
    }
    const event = await Event.findById(id);
    if (!event) {
      return res.status(404).json({ message: 'Event not found', success: false });
    }
    res.status(200).json({ success: true, data: event });
  } catch (error) {
    console.error('Error fetching event:', error);
    res.status(400).json({ message: 'Error fetching event', error: error.message, success: false });
  }
});

app.get('/api/v1/event', async (req, res) => {
  console.log('Fetch all events request received');
  try {
    const events = await Event.find();
    console.log('Fetched events from DB:', events);
    res.status(200).json({ success: true, data: events });
  } catch (error) {
    console.error('Error fetching all events:', error);
    res.status(400).json({ message: 'Error fetching events', error: error.message, success: false });
  }
});

// New endpoint to create an event
app.post('/api/v1/event', requireAdmin, async (req, res) => {
  console.log('Create event request received:', req.body);
  try {
    const { title, details, posterURL } = req.body;
    if (!title || !details) {
      return res.status(400).json({ message: 'Title and details are required', success: false });
    }
    const newEvent = new Event({ title, details, posterURL });
    await newEvent.save();
    console.log('Event created:', newEvent);
    res.status(201).json({ success: true, message: 'Event created successfully', data: newEvent });
  } catch (error) {
    console.error('Error creating event:', error);
    res.status(400).json({ message: 'Error creating event', error: error.message, success: false });
  }
});

app.post('/api/v1/event/delete/:id', requireAdmin, async (req, res) => {
  try {
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) {
      return res.status(404).json({ success: false, message: "Event not found" });
    }
    res.status(200).json({ success: true, message: "Event deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: "Error deleting event" });
  }
});

app.get('/api/v1/notice', async (req, res) => {
  try {
    const notices = await Notice.find().sort({ createdAt: -1 });
    res.status(200).json({ success: true, data: notices });
  } catch (error) {
    res.status(400).json({ success: false, message: "Error fetching notices" });
  }
});

app.get('/api/v1/notice/:id', async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: "Notice not found" });
    }
    res.status(200).json({ success: true, data: notice });
  } catch (error) {
    res.status(400).json({ success: false, message: "Error fetching notice" });
  }
});

app.post('/api/v1/notice', requireAdmin, async (req, res) => {
  try {
    const { title, details } = req.body;
    if (!title || !details) {
      return res.status(400).json({ success: false, message: "Title and details are required" });
    }
    const notice = await Notice.create({ title, details });
    res.status(201).json({ success: true, message: "Notice created successfully", data: notice });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message || "Error creating notice" });
  }
});

app.post('/api/v1/notice/edit/:id', requireAdmin, async (req, res) => {
  try {
    const { title, details } = req.body;
    if (!title || !details) {
      return res.status(400).json({ success: false, message: "Title and details are required" });
    }
    const notice = await Notice.findByIdAndUpdate(
      req.params.id,
      { title, details },
      { new: true, runValidators: true }
    );
    if (!notice) {
      return res.status(404).json({ success: false, message: "Notice not found" });
    }
    res.status(200).json({ success: true, message: "Notice updated successfully", data: notice });
  } catch (error) {
    res.status(400).json({ success: false, message: "Error updating notice" });
  }
});

app.post('/api/v1/notice/delete/:id', requireAdmin, async (req, res) => {
  try {
    const notice = await Notice.findByIdAndDelete(req.params.id);
    if (!notice) {
      return res.status(404).json({ success: false, message: "Notice not found" });
    }
    res.status(200).json({ success: true, message: "Notice deleted successfully" });
  } catch (error) {
    res.status(400).json({ success: false, message: "Error deleting notice" });
  }
});

// Start the server
const PORT = process.env.PORT || 4000;
if (process.env.NODE_ENV !== 'production') {
  app.listen(PORT, () => console.log(`Server started at http://localhost:${PORT}`));
}

export default app;