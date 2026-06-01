import nodemailer from "nodemailer";

let transporterPromise;

const getTransporter = async () => {
  if (transporterPromise) {
    return transporterPromise;
  }

  transporterPromise = (async () => {
    const host = "smtp.gmail.com";
    const port = 465;
    const user = "karanbagal021@gmail.com";
    const pass = "ldyz wzes llxq plsi";

    if (host && user && pass) {
      return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: {
          user,
          pass,
        },
      });
    }

    // Fallback for local development where SMTP is not configured.
    return nodemailer.createTransport({
      jsonTransport: true,
    });
  })();

  return transporterPromise;
};

export const sendPasswordResetEmail = async ({ toEmail, username, resetUrl }) => {
  const transporter = await getTransporter();

  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM || "no-reply@hrms.local",
    to: toEmail,
    subject: "Reset your HRMS password",
    text: `Hello ${username || "User"},\n\nUse the link below to reset your password. This link expires in 15 minutes.\n\n${resetUrl}\n\nIf you did not request this, you can ignore this email.`,
    html: `
      <p>Hello ${username || "User"},</p>
      <p>Use the link below to reset your password. This link expires in 15 minutes.</p>
      <p><a href="${resetUrl}">${resetUrl}</a></p>
      <p>If you did not request this, you can ignore this email.</p>
    `,
  });

  if (process.env.NODE_ENV !== "production") {
    console.log("Password reset email dispatched:", info.messageId || "(json transport)");
  }
};