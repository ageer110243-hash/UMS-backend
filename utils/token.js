import jwt from 'jsonwebtoken';

export const sendToken = (res, user, status = 200) => {
  const token = jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  res.status(status).json({
    success: true,
    user: { id: user._id, name: user.name, email: user.email, role: user.role },
  });
};