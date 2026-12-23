const { after, before, describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { createApp } = require("../server");
const { openDb } = require("../db");

const validPayload = {
  nombre: "Ana",
  apellidos: "García López",
  email: "ana@example.com",
  telefono: "612 345 678",
  direccion: "Calle Mayor 1",
  codigo_postal: "28001",
  localidad: "Madrid",
  provincia: "Madrid",
  consentimiento: true,
};

describe("POST /api/suscriptores", () => {
  let server;
  let baseUrl;
  let dbPath;
  let db;

  before(async () => {
    dbPath = path.join(os.tmpdir(), `suscriptores-test-${process.pid}-${Date.now()}.db`);
    const app = createApp({ dbPath, notify: async () => {} });
    db = openDb(dbPath);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    }
  });

  async function post(body) {
    const response = await fetch(`${baseUrl}/api/suscriptores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    return { response, payload };
  }

  it("guarda un alta correcta y normaliza el correo", async () => {
    const { response, payload } = await post({
      ...validPayload,
      email: "Ana@Example.com",
    });

    assert.equal(response.status, 201);
    assert.equal(payload.ok, true);

    const row = db.prepare("SELECT * FROM suscriptores WHERE email = ?").get("ana@example.com");
    assert.equal(row.nombre, "Ana");
    assert.equal(row.apellidos, "García López");
    assert.equal(row.telefono, "612 345 678");
    assert.equal(row.direccion, "Calle Mayor 1");
    assert.equal(row.codigo_postal, "28001");
    assert.equal(row.localidad, "Madrid");
    assert.equal(row.provincia, "Madrid");
    assert.equal(row.consentimiento, 1);
    assert.equal(typeof row.creado_en, "string");
  });

  it("conserva el cero inicial del código postal", async () => {
    const { response } = await post({
      ...validPayload,
      email: "alava@example.com",
      codigo_postal: "01001",
      localidad: "Vitoria-Gasteiz",
      provincia: "Álava",
    });

    assert.equal(response.status, 201);
    const row = db.prepare("SELECT codigo_postal FROM suscriptores WHERE email = ?").get("alava@example.com");
    assert.equal(row.codigo_postal, "01001");
  });

  it("rechaza un campo vacío", async () => {
    const { response, payload } = await post({ ...validPayload, email: "vacio@example.com", nombre: "  " });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /nombre/i);
  });

  it("rechaza un correo inválido", async () => {
    const { response, payload } = await post({ ...validPayload, email: "no-es-un-correo" });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /correo/i);
  });

  it("rechaza un código postal que no tenga 5 dígitos", async () => {
    const { response, payload } = await post({
      ...validPayload,
      email: "cp-corto@example.com",
      codigo_postal: "2800",
    });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /código postal/i);
  });

  it("rechaza un código postal con prefijo fuera de 01 a 52", async () => {
    const { response, payload } = await post({
      ...validPayload,
      email: "cp-prefijo@example.com",
      codigo_postal: "99001",
      provincia: "Madrid",
    });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /código postal/i);
  });

  it("rechaza una provincia que no coincide con el código postal", async () => {
    const { response, payload } = await post({
      ...validPayload,
      email: "provincia@example.com",
      codigo_postal: "28001",
      provincia: "Barcelona",
    });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /provincia/i);
  });

  it("rechaza el alta sin consentimiento", async () => {
    const { response, payload } = await post({
      ...validPayload,
      email: "sin-consentimiento@example.com",
      consentimiento: false,
    });
    assert.equal(response.status, 400);
    assert.equal(payload.ok, false);
    assert.match(payload.error, /consentimiento/i);
  });

  it("rechaza un correo duplicado", async () => {
    const first = await post({ ...validPayload, email: "duplicado@example.com" });
    assert.equal(first.response.status, 201);

    const second = await post({ ...validPayload, email: "Duplicado@Example.com" });
    assert.equal(second.response.status, 409);
    assert.equal(second.payload.ok, false);
    assert.match(second.payload.error, /suscrita/i);
  });
});

describe("aviso por correo al guardar un suscriptor", () => {
  let server;
  let baseUrl;
  let dbPath;
  let db;
  const avisos = [];

  before(async () => {
    dbPath = path.join(os.tmpdir(), `suscriptores-mail-${process.pid}-${Date.now()}.db`);
    const app = createApp({
      dbPath,
      notify: async (suscriptor) => {
        avisos.push(suscriptor);
      },
    });
    db = openDb(dbPath);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    }
  });

  async function post(body) {
    const response = await fetch(`${baseUrl}/api/suscriptores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const payload = await response.json();
    return { response, payload };
  }

  it("avisa después de guardar un alta correcta", async () => {
    const { response } = await post({
      ...validPayload,
      email: "Aviso@Example.com",
    });

    assert.equal(response.status, 201);
    assert.equal(avisos.length, 1);
    assert.equal(avisos[0].email, "aviso@example.com");
    assert.equal(avisos[0].nombre, "Ana");
    assert.equal(avisos[0].codigo_postal, "28001");
  });

  it("no avisa si el alta no se guarda", async () => {
    const beforeCount = avisos.length;
    const invalid = await post({ ...validPayload, email: "incompleto@example.com", nombre: "" });
    assert.equal(invalid.response.status, 400);

    const duplicate = await post({ ...validPayload, email: "aviso@example.com" });
    assert.equal(duplicate.response.status, 409);
    assert.equal(avisos.length, beforeCount);
  });
});

describe("alta aunque falle el correo", () => {
  let server;
  let baseUrl;
  let dbPath;
  let db;

  before(async () => {
    dbPath = path.join(os.tmpdir(), `suscriptores-mail-fail-${process.pid}-${Date.now()}.db`);
    const app = createApp({
      dbPath,
      notify: async () => {
        throw new Error("SMTP no disponible");
      },
    });
    db = openDb(dbPath);
    server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
    db.close();
    for (const suffix of ["", "-wal", "-shm"]) {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    }
  });

  it("guarda el suscriptor aunque el aviso no se pueda enviar", async () => {
    const response = await fetch(`${baseUrl}/api/suscriptores`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...validPayload, email: "guardado@example.com" }),
    });
    const payload = await response.json();

    assert.equal(response.status, 201);
    assert.equal(payload.ok, true);
    const row = db.prepare("SELECT email FROM suscriptores WHERE email = ?").get("guardado@example.com");
    assert.equal(row.email, "guardado@example.com");
  });
});
