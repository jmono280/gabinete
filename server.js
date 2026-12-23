const path = require("node:path");
const express = require("express");
const { openDb } = require("./db");
const { createNotifier } = require("./mail");
const { provinciaDeCodigoPostal } = require("./provincias");

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function validateSuscriptor(body) {
  const nombre = text(body.nombre);
  const apellidos = text(body.apellidos);
  const email = text(body.email).toLowerCase();
  const telefono = text(body.telefono);
  const direccion = text(body.direccion);
  const codigoPostal = text(body.codigo_postal);
  const localidad = text(body.localidad);
  const provincia = text(body.provincia);
  const consentimiento = body.consentimiento === true;

  if (!nombre) return { error: "El nombre es obligatorio." };
  if (!apellidos) return { error: "Los apellidos son obligatorios." };
  if (!email) return { error: "El correo electrónico es obligatorio." };
  if (!EMAIL_PATTERN.test(email)) return { error: "El correo electrónico no es válido." };
  if (!telefono) return { error: "El teléfono es obligatorio." };

  const digitos = telefono.replace(/\D/g, "");
  if (digitos.length < 9 || digitos.length > 15) {
    return { error: "El teléfono debe tener entre 9 y 15 dígitos." };
  }

  if (!direccion) return { error: "La dirección es obligatoria." };
  if (!codigoPostal) return { error: "El código postal es obligatorio." };
  if (!/^\d{5}$/.test(codigoPostal)) {
    return { error: "El código postal debe tener 5 dígitos." };
  }

  const provinciaEsperada = provinciaDeCodigoPostal(codigoPostal);
  if (!provinciaEsperada) {
    return { error: "El código postal no corresponde a una provincia de España." };
  }

  if (!localidad) return { error: "La localidad o municipio es obligatorio." };
  if (!provincia) return { error: "La provincia es obligatoria." };
  if (provincia !== provinciaEsperada) {
    return { error: "La provincia no coincide con el código postal." };
  }
  if (!consentimiento) {
    return { error: "Debes aceptar el consentimiento para guardar los datos." };
  }

  return {
    data: {
      nombre,
      apellidos,
      email,
      telefono,
      direccion,
      codigo_postal: codigoPostal,
      localidad,
      provincia,
      consentimiento: 1,
      creado_en: new Date().toISOString(),
    },
  };
}

function createApp({ dbPath, notify } = {}) {
  const resolvedPath = dbPath || path.join(__dirname, "data", "suscriptores.db");
  const db = openDb(resolvedPath);
  const sendNotice = notify || createNotifier();
  const app = express();

  app.use(express.json());
  app.get("/provincias.js", (_req, res) => {
    res.sendFile(path.join(__dirname, "provincias.js"));
  });
  app.use(express.static(path.join(__dirname, "public")));

  app.post("/api/suscriptores", async (req, res) => {
    const result = validateSuscriptor(req.body || {});
    if (result.error) {
      res.status(400).json({ ok: false, error: result.error });
      return;
    }

    try {
      db.prepare(`
        INSERT INTO suscriptores (
          nombre, apellidos, email, telefono, direccion,
          codigo_postal, localidad, provincia, consentimiento, creado_en
        ) VALUES (
          @nombre, @apellidos, @email, @telefono, @direccion,
          @codigo_postal, @localidad, @provincia, @consentimiento, @creado_en
        )
      `).run(result.data);
    } catch (error) {
      if (error && error.code === "SQLITE_CONSTRAINT_UNIQUE") {
        res.status(409).json({ ok: false, error: "Esa persona ya está suscrita." });
        return;
      }
      throw error;
    }

    try {
      await sendNotice(result.data);
    } catch (error) {
      console.error("No se pudo enviar el aviso por correo:", error.message);
    }

    res.status(201).json({ ok: true });
  });

  app.locals.db = db;
  return app;
}

if (require.main === module) {
  try {
    process.loadEnvFile(path.join(__dirname, ".env"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }

  const port = Number(process.env.PORT) || 3000;
  const app = createApp();
  app.listen(port, "0.0.0.0", () => {
    console.log(`Formulario disponible en http://localhost:${port}`);
  });
}

module.exports = { createApp, validateSuscriptor };
