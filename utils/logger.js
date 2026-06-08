import axios from "axios";
import dotenv from "dotenv";

dotenv.config();

export const Log = async (
  stack,
  level,
  packageName,
  message
) => {
  const logUrl = process.env.LOG_API_URL;
  const token = process.env.TOKEN;

  if (!logUrl) {
    console.warn("Logging skipped: LOG_API_URL is not configured.");
    return;
  }

  if (!token) {
    console.warn("Logging skipped: TOKEN is not configured.");
    return;
  }

  try {
    await axios.post(
      logUrl,
      {
        stack,
        level,
        package: packageName,
        message
      },
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        }
      }
    );
  } catch (error) {
    const status = error.response?.status;
    const details = error.response?.data ?? error.message;
    console.error("Logging API Error:", status ?? "unknown status", details);
  }
};