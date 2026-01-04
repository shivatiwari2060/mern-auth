import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import userModel from "../models/userModel.js";
import transporter from "../config/nodeMailer.js";

export const register = async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }
  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const existingUser = await userModel.findOne({ email });
    if (existingUser) {
      return res
        .status(400)
        .json({ sucess: false, message: "User already exists" });
    }
    const user = new userModel({ name, email, password: hashedPassword });

    await user.save();

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRETE, {
      expiresIn: "7d",
    });

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production" ? true : false,
      sameSite: process.env.NODE_ENV === "production" ? "none" : "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    // sending welcome email to the user

    const mailOPtions = {
      from: process.env.SENDER_EMAIL,
      to: email,
      subject: "Welcome to our platform!",
      text: `Hello ${name},\n Thank you for registering on our platforms.We are excited to have you on board!\n\n Best regards,\n The Team`,
    };

    await transporter.sendMail(mailOPtions);

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }
  try {
    const userExist = await userModel.findOne({ email });
    if (!userExist) {
      return res.status(400).json({ success: false, message: "Invalid email" });
    }
    const isPassswordCorrect = await bcrypt.compare(
      password,
      userExist.password
    );
    if (!isPassswordCorrect) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid password" });
    }
    const token = jwt.sign({ id: userExist._id }, process.env.JWT_SECRETE, {
      expiresIn: "7d",
    });
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "Strict",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
    return res.status(201).json({
      success: true,
      message: "Login Successful",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const logout = async (req, res) => {
  try {
    res.clearCookie("token", "", {
      httpOnly: true,
      expires: new Date(0),
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "Strict",
    });
    return res
      .status(200)
      .json({ success: true, message: "Logout Successful" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Send Verifications email to the user email

export const sendVerifyOtp = async (req, res) => {
  try {
    const user = req.user;
    console.log("User in sendVerifyOtp:", user);
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    if (user.isAccountVerified) {
      return res
        .status(400)
        .json({ success: false, message: "Account already verified" });
    }
    // Generate OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.verifyOtp = otp;
    user.verifyOtpExpiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    await user.save();
    // Send OTP via email
    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: user.email,
      subject: "Account Verification OTP",
      text:
        "" +
        `Hello ${user.name},\n Your OTP for account verification is ${otp}. It is valid for 24 hours.\n\n Best regards,\n The Team`,
    };
    await transporter.sendMail(mailOption);
    return res.status(200).json({
      success: true,
      message: "Verification OTP sent to your email",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

export const verifyEmail = async (req, res) => {
  const { otp } = req.body;
  const userIdFromToken = req.user.id;
  console.log("userIdFromToken:", userIdFromToken);

  if (!userIdFromToken || !otp) {
    return res
      .status(400)
      .json({ success: false, message: "All fields are required" });
  }
  try {
    const user = await userModel.findById(userIdFromToken);
    if (!user) {
      return res.json({
        success: false,
        message: "user not found",
      });
    }
    if (user.verifyOtp === "" || user.verifyOtp !== otp) {
      return res.status(500).json({
        success: false,
        message: "Invalid otp",
      });
    }

    if (user.verifyOtpExpiresAt < Date.now()) {
      return res.json({
        success: false,
        message: "Opt has been expired",
      });
    }

    user.isAccountVerified = true;
    user.verifyOtp = "";
    user.verifyOtpExpiresAt = 0;
    await user.save();
    return res.json({
      success: true,
      message: "Email verified successfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// check if user is authenticated

export const isAuthenticated = async (req, res) => {
  try {
    const user = req.user;
    if (!user) {
      return res
        .status(401)
        .json({ success: false, message: "User not authorized" });
    }
    return res
      .status(200)
      .json({ success: true, message: "User is authenticated" });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// send password reset otp to user email

export const sendResetOtp = async (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res
      .status(400)
      .json({ success: false, message: "Email is required" });
  }
  try {
    const user = await userModel.findOne({ email });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    // Generate OTP
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    user.resetOtp = otp;
    user.resetOtpExpiresAt = Date.now() + 2 * 60 * 1000;
    await user.save();
    // Send OTP via email
    const mailOption = {
      from: process.env.SENDER_EMAIL,
      to: user.email,
      subject: "Password Reset OTP",
      text:
        "" +
        `Hello ${user.name},\n Your OTP for password reset is ${otp}. It is valid for 2 minutes.\n\n Best regards,\n The Team`,
    };
    await transporter.sendMail(mailOption);
    return res.status(200).json({
      success: true,
      message: "Password reset OTP sent to your email",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Reset user password using OTP
export const resetPassword = async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword) {
      return res
        .status(400)
        .json({ success: false, message: "All fields are required" });
    }
    const user = await userModel.findOne({ email });
    if (!user) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }
    if (user.resetOtp === "" || user.resetOtp !== otp) {
      return res.status(500).json({
        success: false,
        message: "Invalid otp",
      });
    }
    if (user.resetOtpExpiresAt < Date.now()) {
      return res.json({
        success: false,
        message: "otp has been expired",
      });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.resetOtp = "";
    user.resetOtpExpiresAt = 0;
    await user.save();
    return res.status(200).json({
      success: true,
      message: "Password reset successsfully",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
