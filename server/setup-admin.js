import mongoose from "mongoose";
import bcrypt from "bcrypt";
import dotenv from "dotenv";

dotenv.config();

const ADMIN_EMAIL = "noreplytestmailhere@gmail.com";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  contact: { type: String, required: true },
  password: { type: String, required: true },
  profileURL: String,
  isAdmin: { type: Boolean, default: true },
});

const User = mongoose.model("User", userSchema);

async function setupAdmin() {
  if (!process.env.ADMIN_SETUP_PASSWORD) {
    throw new Error("ADMIN_SETUP_PASSWORD is required");
  }

  await mongoose.connect(process.env.MONGO_URI || "mongodb://127.0.0.1:27017/ytiet");

  const existingAdmin = await User.findOne({ email: ADMIN_EMAIL });
  if (existingAdmin) {
    console.log("The admin account already exists.");
  } else {
    const password = await bcrypt.hash(process.env.ADMIN_SETUP_PASSWORD, 12);
    await User.create({
      name: "YTIET Admin",
      username: "ytiet-admin",
      email: ADMIN_EMAIL,
      contact: "admin",
      password,
      isAdmin: true,
    });
    console.log("The admin account was created.");
  }

  await mongoose.disconnect();
}

setupAdmin().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
