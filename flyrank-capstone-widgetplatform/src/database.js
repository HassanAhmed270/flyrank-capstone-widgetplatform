const path = require("path");
const { DatabaseSync } = require("node:sqlite");

const dbPath = path.join(__dirname, "..", "widget-platform.db");

const db = new DatabaseSync(dbPath);

module.exports = db;