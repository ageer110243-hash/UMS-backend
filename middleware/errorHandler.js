const handleError = (res, error) => {
  if (error.code === 11000) {
    return res.status(400).json({ success: false, message: "Already exists" });
  }
  if (error.name === "ValidationError") {
    return res.status(400).json({ success: false, message: error.message });
  }
  console.error(error);
  return res.status(500).json({ success: false, message: "Server error" });
};

export default handleError;