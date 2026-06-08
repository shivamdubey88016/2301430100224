import nodemailer from "nodemailer";

let transporter = null;

const initTransporter = () => {
  if (transporter) return transporter;

  if (process.env.SMTP_HOST) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587", 10),
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
  } else if (process.env.EMAIL_USER) {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });
  } else {
    transporter = {
      sendMail: async (options) => {
        console.log("[email:mock]", options.to, options.subject);
        return { messageId: `mock-${Date.now()}` };
      }
    };
  }

  return transporter;
};

export const sendEmail = async ({ to, subject, body, notificationId }) => {
  const mailer = initTransporter();

  if (process.env.EMAIL_FAIL_RATE) {
    const failRate = parseFloat(process.env.EMAIL_FAIL_RATE);
    if (Math.random() < failRate) {
      const err = new Error("Simulated transient email failure");
      err.name = "TransientError";
      throw err;
    }
  }

  await mailer.sendMail({
    from: process.env.EMAIL_FROM || process.env.EMAIL_USER || "notifications@affordmedical.com",
    to,
    subject,
    text: body,
    headers: { "X-Notification-Id": notificationId }
  });
};
