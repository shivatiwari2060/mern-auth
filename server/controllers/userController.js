import userModel from "../models/userModel.js";

export const getUserData = async (req, res) => {
  try {
    const userIdFromToken = req.user._id;
    const user = await userModel
      .findById(userIdFromToken)
      .select(
        "-password -verifyOtp -verifyOtpExpiresAt -resetOtp -resetOtpExpiresAt"
      );
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    res.status(200).json({
      success: true,
      data: user,
      message: "user detailed",
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
