const nodemailer = require("nodemailer");

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function multiline(value) {
  return text(value).replace(/\\n/g, "\n");
}

function readMailConfig(env = process.env) {
  const host = text(env.SMTP_HOST);
  const port = Number(env.SMTP_PORT);
  const user = text(env.SMTP_USER);
  const pass = text(env.SMTP_PASSWORD);
  const from = text(env.SMTP_FROM) || user;
  const notifyTo = text(env.NOTIFY_TO);
  const confirmationSubject = text(env.MAIL_CONFIRMATION_SUBJECT);
  const confirmationBody = multiline(env.MAIL_CONFIRMATION_BODY);

  if (
    !host ||
    !Number.isInteger(port) ||
    port <= 0 ||
    !user ||
    !pass ||
    !from ||
    !notifyTo ||
    !confirmationSubject ||
    !confirmationBody
  ) {
    return null;
  }

  const secure = env.SMTP_SECURE === "true" || port === 465;
  return { host, port, user, pass, from, notifyTo, secure, confirmationSubject, confirmationBody };
}

function buildMessages(suscriptor, config) {
  const nombreCompleto = `${suscriptor.nombre} ${suscriptor.apellidos}`.trim();
  const detalle = [
    `Nombre: ${nombreCompleto}`,
    `Correo: ${suscriptor.email}`,
    `Teléfono: ${suscriptor.telefono}`,
    `Dirección: ${suscriptor.direccion}`,
    `Código postal: ${suscriptor.codigo_postal}`,
    `Localidad: ${suscriptor.localidad}`,
    `Provincia: ${suscriptor.provincia}`,
  ].join("\n");

  return [
    {
      from: config.from,
      to: config.notifyTo,
      subject: `Nuevo suscriptor: ${nombreCompleto}`,
      text: `Se ha registrado un nuevo suscriptor.\n\n${detalle}\n`,
    },
    {
      from: config.from,
      to: suscriptor.email,
      subject: config.confirmationSubject,
      text: config.confirmationBody,
    },
  ];
}

function createNotifier(env = process.env) {
  const config = readMailConfig(env);
  if (!config) {
    return async function notifySinConfigurar() {
      console.warn("Correo no configurado: el suscriptor se guarda, pero no se envía el aviso.");
    };
  }

  const transporter = nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    auth: {
      user: config.user,
      pass: config.pass,
    },
  });

  return async function notify(suscriptor) {
    const messages = buildMessages(suscriptor, config);
    for (const message of messages) {
      await transporter.sendMail(message);
    }
  };
}

module.exports = { buildMessages, createNotifier, readMailConfig };
