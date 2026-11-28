const crypto = require("crypto");
const nodemailer = require("nodemailer");
const OtpVerification = require("../models/OtpVerification");
const User = require("../models/User");

const otpLifetime = 5 * 60 * 1000;
const resendDelay = 60 * 1000;
const maxAttempts = 5;
const demoOtps = new Map();
const demoUsers = new Map();

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const createTransporter = () =>
  nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

const hashOtp = (otp) =>
  crypto
    .createHmac("sha256", process.env.OTP_HASH_SECRET)
    .update(otp)
    .digest("hex");

const hashesMatch = (firstHash, secondHash) => {
  const first = Buffer.from(firstHash, "hex");
  const second = Buffer.from(secondHash, "hex");
  return (
    first.length === second.length && crypto.timingSafeEqual(first, second)
  );
};

const sendOtp = async (request, response) => {
  try {
    const body =
      request.body && typeof request.body === "object" ? request.body : {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";

    if (name.length < 2 || name.length > 80) {
      return response
        .status(400)
        .send({ message: "Enter a name with at least 2 characters." });
    }

    if (!emailPattern.test(email) || email.length > 254) {
      return response
        .status(400)
        .send({ message: "Enter a valid email address." });
    }

    if (process.env.LOCAL_DEMO_MODE === "true") {
      if (demoUsers.has(email)) {
        return response
          .status(409)
          .send({ message: "This email is already verified." });
      }

      const now = Date.now();
      const existingOtp = demoOtps.get(email);
      if (existingOtp && now - existingOtp.lastSentAt < resendDelay) {
        const seconds = Math.ceil(
          (resendDelay - (now - existingOtp.lastSentAt)) / 1000,
        );
        return response.status(429).send({
          message: `Please wait ${seconds} seconds before requesting another code.`,
          retryAfter: seconds,
        });
      }

      const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
      demoOtps.set(email, {
        name,
        otpHash: hashOtp(otp),
        expiresAt: now + otpLifetime,
        lastSentAt: now,
        attempts: 0,
      });
      console.log(`[local demo] OTP for ${email}: ${otp}`);
      return response.status(200).send({
        message: "Demo verification code sent. Check the server terminal.",
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return response
        .status(409)
        .send({ message: "This email is already verified." });
    }

    const existingOtp = await OtpVerification.findOne({ email });
    const now = Date.now();

    if (existingOtp && now - existingOtp.lastSentAt.getTime() < resendDelay) {
      const seconds = Math.ceil(
        (resendDelay - (now - existingOtp.lastSentAt.getTime())) / 1000,
      );
      return response.status(429).send({
        message: `Please wait ${seconds} seconds before requesting another code.`,
        retryAfter: seconds,
      });
    }

    const otp = crypto.randomInt(0, 1000000).toString().padStart(6, "0");
    const expiresAt = new Date(now + otpLifetime);
    const otpRecord = await OtpVerification.findOneAndUpdate(
      { email },
      {
        email,
        name,
        otpHash: hashOtp(otp),
        expiresAt,
        lastSentAt: new Date(now),
        attempts: 0,
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
      },
    );

    try {
      await createTransporter().sendMail({
        from: process.env.EMAIL_FROM,
        to: email,
        subject: "Your Skills Pulse verification code",
        text: `Hello ${name}, your Skills Pulse verification code is ${otp}. It expires in 5 minutes. If you did not request this code, you can ignore this email.`,
      });
    } catch (error) {
      await OtpVerification.deleteOne({ _id: otpRecord._id });
      return response
        .status(502)
        .send({
          message:
            "We could not send the email. Check the email address or try again later.",
        });
    }

    return response
      .status(200)
      .send({ message: "Verification code sent. Check your email." });
  } catch (error) {
    return response
      .status(500)
      .send({ message: "Unable to send a verification code right now." });
  }
};

const verifyOtp = async (request, response) => {
  try {
    const body =
      request.body && typeof request.body === "object" ? request.body : {};
    const email =
      typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";

    if (!emailPattern.test(email) || !/^\d{6}$/.test(otp)) {
      return response
        .status(400)
        .send({ message: "Enter the email address and 6-digit code." });
    }

    if (process.env.LOCAL_DEMO_MODE === "true") {
      const otpRecord = demoOtps.get(email);
      if (!otpRecord || otpRecord.expiresAt <= Date.now()) {
        demoOtps.delete(email);
        return response.status(400).send({
          message:
            "This code has expired or is no longer valid. Request a new code.",
        });
      }

      if (otpRecord.attempts >= maxAttempts) {
        return response
          .status(429)
          .send({ message: "Too many incorrect attempts. Request a new code." });
      }

      if (!hashesMatch(otpRecord.otpHash, hashOtp(otp))) {
        otpRecord.attempts += 1;
        const remaining = Math.max(maxAttempts - otpRecord.attempts, 0);
        return response.status(400).send({
          message:
            remaining > 0
              ? `That code is not correct. ${remaining} attempts remaining.`
              : "Too many incorrect attempts. Request a new code.",
        });
      }

      demoUsers.set(email, { name: otpRecord.name, email, emailVerified: true });
      demoOtps.delete(email);
      return response
        .status(200)
        .send({ message: "Email verified. Your Skills Pulse account is ready." });
    }

    const otpRecord = await OtpVerification.findOne({ email });
    if (!otpRecord || otpRecord.expiresAt.getTime() <= Date.now()) {
      if (otpRecord) {
        await OtpVerification.deleteOne({ _id: otpRecord._id });
      }
      return response
        .status(400)
        .send({
          message:
            "This code has expired or is no longer valid. Request a new code.",
        });
    }

    if (otpRecord.attempts >= maxAttempts) {
      return response
        .status(429)
        .send({ message: "Too many incorrect attempts. Request a new code." });
    }

    if (!hashesMatch(otpRecord.otpHash, hashOtp(otp))) {
      otpRecord.attempts += 1;
      await otpRecord.save();
      const remaining = Math.max(maxAttempts - otpRecord.attempts, 0);
      return response.status(400).send({
        message:
          remaining > 0
            ? `That code is not correct. ${remaining} attempts remaining.`
            : "Too many incorrect attempts. Request a new code.",
      });
    }

    await User.create({
      name: otpRecord.name,
      email,
      emailVerified: true,
    });
    await OtpVerification.deleteOne({ _id: otpRecord._id });

    return response
      .status(200)
      .send({ message: "Email verified. Your Skills Pulse account is ready." });
  } catch (error) {
    if (error.code === 11000) {
      return response
        .status(409)
        .send({ message: "This email is already verified." });
    }
    return response
      .status(500)
      .send({ message: "Unable to verify this code right now." });
  }
};

module.exports = { sendOtp, verifyOtp };
