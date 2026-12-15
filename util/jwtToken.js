const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax",
  secure: process.env.NODE_ENV === "production",
});

export const sendToken = (user, statusCode, res, message) => {
  const token = user.getJWT();

  res
    .status(statusCode)
    .cookie("token", token, {
      ...cookieOptions(),
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })
    .json({
      success: true,
      message,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
};

export const clearToken = (res) => {
  res.clearCookie("token", cookieOptions());
};