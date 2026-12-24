const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildMessages, readMailConfig } = require("../mail");

const suscriptor = {
  nombre: "Ana",
  apellidos: "García López",
  email: "ana@example.com",
  telefono: "612 345 678",
  direccion: "Calle Mayor 1",
  codigo_postal: "28001",
  localidad: "Madrid",
  provincia: "Madrid",
};

describe("mensajes de correo", () => {
  it("prepara el aviso para quien gestiona la lista y la confirmación para el suscriptor", () => {
    const messages = buildMessages(suscriptor, {
      from: "avisos@example.com",
      notifyTo: "lista@example.com",
      confirmationSubject: "Bienvenida",
      confirmationBody: "¡Querida curiosa!\n\nGracias por querer formar parte.",
    });

    assert.equal(messages.length, 2);

    assert.equal(messages[0].from, "avisos@example.com");
    assert.equal(messages[0].to, "lista@example.com");
    assert.match(messages[0].subject, /nuevo suscriptor/i);
    assert.match(messages[0].text, /ana@example.com/);
    assert.match(messages[0].text, /28001/);
    assert.match(messages[0].text, /Calle Mayor 1/);

    assert.equal(messages[1].from, "avisos@example.com");
    assert.equal(messages[1].to, "ana@example.com");
    assert.equal(messages[1].subject, "Bienvenida");
    assert.equal(messages[1].text, "¡Querida curiosa!\n\nGracias por querer formar parte.");
  });

  it("lee el asunto y el cuerpo de confirmación desde el entorno", () => {
    const config = readMailConfig({
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "465",
      SMTP_USER: "avisos@example.com",
      SMTP_PASSWORD: "secreto",
      SMTP_FROM: "avisos@example.com",
      NOTIFY_TO: "lista@example.com",
      MAIL_CONFIRMATION_SUBJECT: "Bienvenida",
      MAIL_CONFIRMATION_BODY: "¡Querida curiosa!\\n\\nGracias por confiar.",
    });

    assert.equal(config.confirmationSubject, "Bienvenida");
    assert.equal(config.confirmationBody, "¡Querida curiosa!\n\nGracias por confiar.");
  });

  it("no considera configurado el correo si falta una variable", () => {
    const config = readMailConfig({
      SMTP_HOST: "smtp.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "avisos@example.com",
      SMTP_FROM: "avisos@example.com",
      NOTIFY_TO: "lista@example.com",
    });

    assert.equal(config, null);
  });
});
