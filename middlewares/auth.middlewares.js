import jwt from "jsonwebtoken";

export const verifyToken = (req, res, next) => {
  try {
    // 1. search token in authorization header
    const authHeader = req.headers.authorization;

    if (!authHeader) return res.status(401).json({msg: "No token provided!" });

    // 2. validate format: Bearer <token>
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== "Bearer" || !token )
      return res.status(401).json({ msg: "Invalid Authorization format. Use: Bearer <token>" });

    // 3. verify token
    const decoded = jwt.verify(token, process.env.JWT_PUBLIC_KEY, { algorithms: ['RS256'] });

    // 4. Attach user info to requestreq
    req.user = decoded;
    next();

  } catch (error) {
    if (error.name === "TokenExpiredError")
      return res.status(401).json({msg: "Token has expired"});

    else if (error.name === "JsonWebTokenError")
      return res.status(401).json({msg: "Invalid token"});

    else
      return res.status(500).json({msg: "Error verifying token"});
  };
};
