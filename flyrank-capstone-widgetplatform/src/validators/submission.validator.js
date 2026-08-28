const { z } = require("zod");

const submissionSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(254, "Email is too long"),

    // Honeypot.
    // Humans should leave this empty.
    website: z
      .string()
      .max(500, "Website field is too long")
      .optional()
      .default("")
  })
  .strict();

function validateSubmission(req, res, next) {
  const result =
    submissionSchema.safeParse(req.body);

  if (!result.success) {
    return res.status(400).json({
      message: "Invalid submission data",
      errors: result.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message
      }))
    });
  }

  req.body = result.data;

  next();
}

module.exports = {
  validateSubmission
};