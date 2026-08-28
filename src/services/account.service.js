const db = require("../database");
const bcrypt = require("bcryptjs");


// ============================================================
// GET OWNER PROFILE
// ============================================================

async function getOwnerProfile(ownerId) {

  const user = db
    .prepare(`
      SELECT
        id,
        email,
        created_at
      FROM users
      WHERE id = ?
    `)
    .get(ownerId);

  if (!user) {
    const error =
      new Error("User not found");

    error.status = 404;

    throw error;
  }

  return {
    id: user.id,
    email: user.email,
    createdAt: user.created_at
  };
}


// ============================================================
// UPDATE OWNER PROFILE
// ============================================================

async function updateOwnerProfile(
  ownerId,
  data
) {

  const user = db
    .prepare(`
      SELECT
        id,
        email
      FROM users
      WHERE id = ?
    `)
    .get(ownerId);

  if (!user) {
    const error =
      new Error("User not found");

    error.status = 404;

    throw error;
  }


  const email =
    data.email !== undefined
      ? String(data.email)
          .trim()
          .toLowerCase()
      : user.email;


  if (!email) {
    const error =
      new Error("Email is required");

    error.status = 400;

    throw error;
  }


  // ----------------------------------------------------------
  // Email validation
  // ----------------------------------------------------------

  const emailRegex =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/;


  if (!emailRegex.test(email)) {
    const error =
      new Error("Invalid email address");

    error.status = 400;

    throw error;
  }


  // ----------------------------------------------------------
  // Check duplicate email
  // ----------------------------------------------------------

  const existingUser =
    db
      .prepare(`
        SELECT
          id
        FROM users
        WHERE email = ?
          AND id != ?
      `)
      .get(
        email,
        ownerId
      );


  if (existingUser) {
    const error =
      new Error(
        "Email address is already in use"
      );

    error.status = 409;

    throw error;
  }


  // ----------------------------------------------------------
  // Update
  // ----------------------------------------------------------

  db
    .prepare(`
      UPDATE users
      SET email = ?
      WHERE id = ?
    `)
    .run(
      email,
      ownerId
    );


  return getOwnerProfile(
    ownerId
  );
}


// ============================================================
// PASSWORD VALIDATION
// ============================================================

function validatePassword(
  password
) {

  if (
    typeof password !== "string"
  ) {
    const error =
      new Error(
        "Password must be a string"
      );

    error.status = 400;

    throw error;
  }


  if (password.length < 8) {
    const error =
      new Error(
        "Password must be at least 8 characters long"
      );

    error.status = 400;

    throw error;
  }


  if (!/[A-Za-z]/.test(password)) {
    const error =
      new Error(
        "Password must contain at least one letter"
      );

    error.status = 400;

    throw error;
  }


  if (!/[0-9]/.test(password)) {
    const error =
      new Error(
        "Password must contain at least one number"
      );

    error.status = 400;

    throw error;
  }


  if (!/[^A-Za-z0-9]/.test(password)) {
    const error =
      new Error(
        "Password must contain at least one special character"
      );

    error.status = 400;

    throw error;
  }
}


// ============================================================
// CHANGE PASSWORD
// ============================================================

async function changePassword(
  ownerId,
  data
) {

  const {
    currentPassword,
    newPassword
  } = data;


  if (
    !currentPassword ||
    !newPassword
  ) {

    const error =
      new Error(
        "Current password and new password are required"
      );

    error.status = 400;

    throw error;
  }


  // ----------------------------------------------------------
  // Get password hash
  // ----------------------------------------------------------

  const user =
    db
      .prepare(`
        SELECT
          id,
          password_hash
        FROM users
        WHERE id = ?
      `)
      .get(ownerId);


  if (!user) {

    const error =
      new Error(
        "User not found"
      );

    error.status = 404;

    throw error;
  }


  // ----------------------------------------------------------
  // Verify current password
  // ----------------------------------------------------------

  const passwordMatches =
    await bcrypt.compare(
      currentPassword,
      user.password_hash
    );


  if (!passwordMatches) {

    const error =
      new Error(
        "Current password is incorrect"
      );

    error.status = 401;

    throw error;
  }


  // ----------------------------------------------------------
  // Validate new password
  // ----------------------------------------------------------

  validatePassword(
    newPassword
  );


  // ----------------------------------------------------------
  // Prevent same password
  // ----------------------------------------------------------

  const samePassword =
    await bcrypt.compare(
      newPassword,
      user.password_hash
    );


  if (samePassword) {

    const error =
      new Error(
        "New password must be different from current password"
      );

    error.status = 400;

    throw error;
  }


  // ----------------------------------------------------------
  // Hash new password
  // ----------------------------------------------------------

  const passwordHash =
    await bcrypt.hash(
      newPassword,
      12
    );


  // ----------------------------------------------------------
  // Save password
  // ----------------------------------------------------------

  db
    .prepare(`
      UPDATE users
      SET password_hash = ?
      WHERE id = ?
    `)
    .run(
      passwordHash,
      ownerId
    );


  return {
    message:
      "Password changed successfully"
  };
}


// ============================================================
// EXPORTS
// ============================================================

module.exports = {
  getOwnerProfile,
  updateOwnerProfile,
  changePassword
};