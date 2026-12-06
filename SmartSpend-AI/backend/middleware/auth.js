// This middleware checks that a request carries a valid JWT token
// before letting it reach a protected route (like "get my transactions").
const jwt = require("jsonwebtoken");

const protect = (req, res, next) => {
  // The frontend sends the token like this: Authorization: Bearer <token>
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Not authorized, no token provided" });
  }

  const token = authHeader.split(" ")[1];

  try {
    // jwt.verify throws an error if the token is invalid or expired
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decoded.id; // attach the logged-in user's id to the request
    next(); // move on to the actual route handler
  } catch (error) {
    return res.status(401).json({ message: "Not authorized, invalid token" });
  }
};

module.exports = protect;
