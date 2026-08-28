const authService = require("../services/auth.service");

async function register(req, res) {
  try {
    const user = await authService.register(req.body);

    res.status(201).json({
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message,
    });
  }
}
async function login(req, res) {
  try {
    const result = await authService.login(req.body);

    res.status(200).json(result);
  } catch (error) {
    res.status(error.status || 500).json({
      message: error.message,
    });
  }
}

module.exports = {
  register,
  login,
};