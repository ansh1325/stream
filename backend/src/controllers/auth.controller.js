import { upsertStramUser } from "../lib/stream.js";
import { getAuthCookieOptions, getJwtSecret, normalizeEmail, pickOnboardingFields, sanitizeUser } from "../lib/authUtils.js";
import User from "../models/User.js";
import jwt from "jsonwebtoken";

export async function Signup(req, res) {
  const { password, fullName } = req.body || {};
  const email = normalizeEmail(req.body?.email);

  try {
    if (!email || !password || !fullName?.trim()) {
      return res.status(400).json({ message: "All fields required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ message: "Password must be at least 6 characters" });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const cleanName = fullName.trim();
    const randomAvatar = `https://api.dicebear.com/9.x/lorelei/svg?seed=${encodeURIComponent(cleanName)}`;

    const newUser = await User.create({
      email,
      fullName: cleanName,
      password,
      profilePic: randomAvatar,
    });

    try {
      await upsertStramUser({
        id: newUser._id.toString(),
        name: newUser.fullName,
        image: newUser.profilePic || "",
      });
    } catch (error) {
      console.log(`Stream user sync warning on signup: ${error}`);
    }

    const token = jwt.sign({ userId: newUser._id }, getJwtSecret(), { expiresIn: "7d" });
    res.cookie("jwt", token, getAuthCookieOptions(true));
    return res.status(201).json({ success: true, user: sanitizeUser(newUser) });
  } catch (error) {
    console.log(`Error in signup: ${error}`);
    return res.status(500).json({ message: "Error creating account" });
  }
}

export async function Login(req, res) {
  try {
    const email = normalizeEmail(req.body?.email);
    const { password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const isPasswordCorrect = await user.matchPassword(password);
    if (!isPasswordCorrect) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const token = jwt.sign({ userId: user._id }, getJwtSecret(), { expiresIn: "7d" });
    res.cookie("jwt", token, getAuthCookieOptions(true));
    return res.status(200).json({ success: true, user: sanitizeUser(user) });
  } catch (error) {
    console.log(`Error in login: ${error.message}`);
    return res.status(500).json({ message: "Internal server error" });
  }
}

export function Logout(_req, res) {
  // Cookie attributes must match set-cookie (path, httpOnly, sameSite, secure) so browsers evict it cleanly
  res.clearCookie("jwt", getAuthCookieOptions(false));
  return res.status(200).json({ message: "You are logged out", success: true });
}

export async function Onboard(req, res) {
  try {
    const userId = req.user._id;
    const fields = pickOnboardingFields(req.body);

    if (!fields.fullName || !fields.bio || !fields.nativeLanguage || !fields.learningLanguage || !fields.location) {
      return res.status(400).json({
        message: "All fields are required",
        missingFields: [
          !fields.fullName && "fullName",
          !fields.bio && "bio",
          !fields.nativeLanguage && "nativeLanguage",
          !fields.learningLanguage && "learningLanguage",
          !fields.location && "location",
        ].filter(Boolean),
      });
    }

    const updatedUser = await User.findByIdAndUpdate(userId, fields, { new: true }).select("-password");
    if (!updatedUser) {
      return res.status(400).json({ message: "Failed to update user profile" });
    }

    try {
      await upsertStramUser({
        id: updatedUser._id.toString(),
        name: updatedUser.fullName,
        image: updatedUser.profilePic || "",
      });
    } catch (error) {
      console.log(`Stream error updating: ${error.message}`);
    }

    return res.status(200).json({ success: true, user: updatedUser });
  } catch (error) {
    console.log(`Error Onboarding: ${error}`);
    return res.status(500).json({ message: "Internal Server Error" });
  }
}
