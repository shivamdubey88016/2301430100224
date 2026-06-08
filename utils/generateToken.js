import dotenv from "dotenv";
import { signToken } from "./auth.js";

dotenv.config();

const userId = process.argv[2] || "3887c1a6-4fbe-4962-b2d8-21f5dca54c62";

if (!process.env.JWT_SECRET) {
  console.error("JWT_SECRET is required in .env");
  process.exit(1);
}

const userToken = signToken({
  sub: userId,
  email: "a2023cse9592@imsec.ac",
  name: "shivam dubey",
  clientID: userId
});

const serviceToken = signToken({
  sub: "service-account",
  isService: true,
  role: "service"
});

console.log("\nUser token:\n", userToken);
console.log("\nService token:\n", serviceToken);
