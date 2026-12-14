const Admin = require("../model/admin.model.js");
const bcrypt = require("bcrypt");
const {
    createAccessToken,
    createRefreshToken,
} = require("../utils/createTokens.js");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const nodemailer = require("nodemailer");

const ADMIN_EMAIL = "noreplytestmailhere@gmail.com";

const createAccount = async (req, res) => {
    try {
        const { name, username, email, contact, password, profileURL } =
            req.body;

        if (
            [name, username, email, password, contact].some(
                (field) => typeof field !== "string" || field.trim() === ""
            )
        ) {
            return res
                .status(400)
                .json({ success: false, message: "insufficient data" });
        }

        if (email.trim().toLowerCase() !== ADMIN_EMAIL) {
            return res
                .status(403)
                .json({ success: false, message: "only the configured admin email is allowed" });
        }

        const adminCount = await Admin.countDocuments();
        if (adminCount > 0) {
            return res
                .status(409)
                .json({ success: false, message: "an admin account already exists" });
        }

        const findAdmin = await Admin.findOne({
            $or: [{ username }, { email: ADMIN_EMAIL }],
        });

        if (findAdmin) {
            return res
                .status(402)
                .json({ success: false, message: "admin already exists" });
        }

        const hashedPass = await bcrypt.hash(password, 12);

        await Admin.create({
            name,
            email,
            username,
            contact,
            profileURL,
            password: hashedPass,
            isAdmin: true,
        });

        return res
            .status(200)
            .json({ success: true, message: "admin account created" });
    } catch (error) {
        return res
            .status(500)
            .json({ success: false, message: "something went wrong" });
    }
};

const adminLogin = async (req, res) => {
    try {
        const { email, password } = req.body;
    
        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password.trim()
        ) {
            return res
                .status(400)
                .json({ success: false, message: "insufficient data" });
        }

        const normalizedEmail = email.trim().toLowerCase();
        if (normalizedEmail !== ADMIN_EMAIL) {
            return res
                .status(403)
                .json({ success: false, message: "invalid admin email" });
        }

        const findAdmin = await Admin.findOne({
            email: ADMIN_EMAIL,
            isAdmin: true,
        }).select("+password");
    
        if (!findAdmin) {
            return res
                .status(404)
                .json({ success: false, message: "admin not exists" });
        }
    
        const isPassCorrect = await bcrypt.compare(password, findAdmin.password);
    
        if (!isPassCorrect) {
            return res
                .status(403)
                .json({ success: false, message: "incorrect password" });
        }

        const otp = crypto.randomInt(100000, 1000000).toString();
        const otpHash = crypto.createHash("sha256").update(otp).digest("hex");

        await Admin.updateOne(
            { _id: findAdmin._id },
            {
                loginOtpHash: otpHash,
                loginOtpExpires: new Date(Date.now() + 10 * 60 * 1000),
            }
        );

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
            to: findAdmin.email,
            subject: "YTIET admin login verification code",
            text: `Your YTIET admin login code is ${otp}. It expires in 10 minutes.`,
            html: `<p>Your YTIET admin login code is <strong>${otp}</strong>.</p><p>It expires in 10 minutes.</p>`,
        });

        return res.status(200).json({
            success: true,
            otpRequired: true,
            message: "verification code sent to admin email",
        });
    } catch (error) {
        return res
            .status(500)
            .json({ success: false, message: "unable to send verification code" });
    }
};

const verifyAdminLoginOtp = async (req, res) => {
    try {
        const { email, otp } = req.body;

        if (
            typeof email !== "string" ||
            email.trim().toLowerCase() !== "noreplytestmailhere@gmail.com" ||
            typeof otp !== "string" ||
            !/^\d{6}$/.test(otp)
        ) {
            return res
                .status(400)
                .json({ success: false, message: "invalid verification data" });
        }

        const findAdmin = await Admin.findOne({
            email: "noreplytestmailhere@gmail.com",
            isAdmin: true,
        }).select("+loginOtpHash +loginOtpExpires");

        if (
            !findAdmin ||
            !findAdmin.loginOtpHash ||
            !findAdmin.loginOtpExpires ||
            findAdmin.loginOtpExpires.getTime() < Date.now()
        ) {
            return res
                .status(401)
                .json({ success: false, message: "verification code expired or invalid" });
        }

        const otpHash = crypto.createHash("sha256").update(otp).digest("hex");
        const suppliedHash = Buffer.from(otpHash);
        const storedHash = Buffer.from(findAdmin.loginOtpHash);
        if (
            suppliedHash.length !== storedHash.length ||
            !crypto.timingSafeEqual(suppliedHash, storedHash)
        ) {
            return res
                .status(401)
                .json({ success: false, message: "incorrect verification code" });
        }

        await Admin.updateOne(
            { _id: findAdmin._id },
            { $unset: { loginOtpHash: "", loginOtpExpires: "" } }
        );

        const accessToken = createAccessToken(
            findAdmin._id,
            findAdmin.name,
            findAdmin.username,
            findAdmin.contact,
            findAdmin.email,
            findAdmin.profileURL,
            true
        );
    
        const refreshToken = createRefreshToken(findAdmin._id);
    
        await Admin.updateOne({ email }, { refreshToken });
    
        const admin = await Admin.findById(findAdmin._id).select(
            "-password -refreshToken"
        );
    
        return res
            .status(200)
            .cookie("accessToken", accessToken, {
                maxAge: 60 * 60 * 1000 * 24 * 1,
                secure : true,
                httpOnly : true,
                sameSite : 'none'
            })
            .cookie("refreshToken", refreshToken, {
                maxAge: 60 * 60 * 1000 * 24 * 7,
                secure : true,
                httpOnly : true,
                sameSite : 'none'
            })
            .json({
                success: true,
                message: "admin logged in successfully",
                admin,
            });
    } catch (error) {
        return res
            .status(500)
            .json({ success: false, message: "something went wrong" });
    }
};

const getAdmin = async (req, res) => {
    try {
        const admin = req.admin;
        return res
            .status(200)
            .json({ success: true, message: "admin found", admin });
    } catch (error) {
        return res
            .status(500)
            .json({ success: false, message: "internal server error" });
    }
};

const adminLogout = async (req,res) => {
    req.admin = null;
    return res
    .status(201)
    // .clearCookie("accessToken",{sameSite : "none"})
    // .clearCookie("refreshToken",{sameSite : "none"})
    .cookie("accessToken", "", {
        maxAge: 0,
        secure : true,
        httpOnly : true,
        sameSite : 'none'
    })
    .cookie("refreshToken", "", {
        maxAge: 0,
        secure : true,
        httpOnly : true,
        sameSite : 'none'
    })
    .json({success:true,message:'admin logged out successfully'})
}

const getAccessToken = async (req, res) => {
    try {
        const { refreshToken } = req.cookies;
        if (!refreshToken) {
            return res
                .status(400)
                .json({ success: false, message: "unauthorized request" });
        }

        const decode = jwt.decode(refreshToken, process.env.REFRESH_TOKEN_KEY);

        const admin = await Admin.findById(decode.id);

        if (!admin) {
            return res
                .status(404)
                .json({ success: false, message: "session expired" });
        }

        if (refreshToken !== admin.refreshToken) {
            return res
                .status(401)
                .json({ success: false, message: "invalid tokens" });
        }

        const accessToken = createAccessToken(
            admin._id,
            admin.name,
            admin.username,
            admin.contact,
            admin.email,
            admin.profileURL,
            admin.isAdmin
        );

        const newRefreshToken = createRefreshToken(admin._id);

        return res
            .status(200)
            .cookie("accessToken", accessToken, {
                maxAge: 60 * 60 * 1000 * 24 * 1,
                secure : true,
                httpOnly : true,
                sameSite : 'none'
            })
            .cookie("refreshToken", newRefreshToken, {
                maxAge: 60 * 60 * 1000 * 24 * 7,
                secure : true,
                httpOnly : true,
                sameSite : 'none'
            })
            .json({
                success: true,
                message: "accesstoken generated",
                accessToken,
                refreshToken: newRefreshToken,
            });
    } catch (error) {
        return res
            .status(500)
            .json({ success: false, message: "internal server error" });
    }
};

module.exports = {
    createAccount,
    adminLogin,
    verifyAdminLoginOtp,
    getAdmin,
    getAccessToken,
    adminLogout
};
