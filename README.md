# Suscriptores

Formulario web para recoger los datos de suscriptores y guardarlos en una base SQLite. Cuando un alta se guarda, el servidor puede avisar por correo a quien gestiona la lista y enviar una confirmación al suscriptor.

## Arranque

```bash
npm install
cp .env.example .env
npm start
```

Rellena `.env` con los datos SMTP. Si esas variables faltan, el formulario sigue guardando y el servidor deja constancia de que no envió el correo.

Abre `http://localhost:3000`.

## Correo

- `SMTP_HOST`: servidor de salida
- `SMTP_PORT`: puerto, por ejemplo `587` o `465`
- `SMTP_SECURE`: `true` si el puerto usa TLS directo, como `465`
- `SMTP_USER`: usuario SMTP
- `SMTP_PASSWORD`: contraseña SMTP
- `SMTP_FROM`: remitente
- `NOTIFY_TO`: dirección que recibe el aviso de cada alta
- `MAIL_CONFIRMATION_SUBJECT`: asunto del correo de confirmación
- `MAIL_CONFIRMATION_BODY`: texto del correo de confirmación. Los saltos de línea se escriben como `\n`

El alta se guarda aunque el correo falle. El error queda en el registro del servidor.

## Base de datos

Los registros se guardan en `data/suscriptores.db`, en la tabla `suscriptores`.

## Pruebas

```bash
npm test
```

## Docker y Coolify

El archivo `docker-compose.yml` construye la aplicación y guarda la base SQLite en el volumen `suscriptores-data`.

En Coolify:

1. Sube este proyecto a un repositorio Git, o pega el Compose en un recurso Docker Compose.
2. Elige la estrategia de construcción Compose.
3. En Environment Variables, rellena `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `NOTIFY_TO`, `MAIL_CONFIRMATION_SUBJECT` y `MAIL_CONFIRMATION_BODY`.
4. Asigna un dominio al servicio `app` con el puerto interno `3000`, por ejemplo `https://suscriptores.tudominio.com:3000`.
5. Despliega y abre ese dominio.

Para probarlo en esta máquina:

```bash
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

Abre `http://localhost:3010`. El Compose de Coolify no publica el puerto en el servidor porque el dominio se enruta hacia el puerto `3000` del contenedor.
