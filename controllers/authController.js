import { signToken, buildUserFromPayload } from "../utils/auth.js";

const DEFAULT_USER_ID = "3887c1a6-4fbe-4962-b2d8-21f5dca54c62";
const DEFAULT_EMAIL = "a2023cse9592@imsec.ac";

export const login = async (req, res) => {
  const userId = req.body.user_id || req.body.clientID || DEFAULT_USER_ID;
  const email = req.body.email || DEFAULT_EMAIL;
  const name = req.body.name || "Student";

  const token = signToken({
    sub: userId,
    email,
    name,
    clientID: userId
  });

  res.status(200).json({
    token,
    user: { id: userId, email, name }
  });
};

export const serviceLogin = async (req, res) => {
  const token = signToken({
    sub: "service-account",
    isService: true,
    role: "service"
  });

  res.status(200).json({ token, user: { id: "service-account", isService: true } });
};

export const me = async (req, res) => {
  res.status(200).json({ user: req.user });
};
