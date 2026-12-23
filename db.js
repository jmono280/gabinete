const fs = require("node:fs");
const path = require("node:path");
const Database = require("better-sqlite3");

function openDb(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE IF NOT EXISTS suscriptores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nombre TEXT NOT NULL,
      apellidos TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      telefono TEXT NOT NULL,
      direccion TEXT NOT NULL,
      codigo_postal TEXT NOT NULL,
      localidad TEXT NOT NULL,
      provincia TEXT NOT NULL,
      consentimiento INTEGER NOT NULL,
      creado_en TEXT NOT NULL
    )
  `);
  return db;
}

module.exports = { openDb };
