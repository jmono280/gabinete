(function () {
  "use strict";

  const form = document.getElementById("formulario");
  const status = document.getElementById("estado");
  const provinciaSelect = document.getElementById("provincia");
  const codigoPostalInput = document.getElementById("codigo_postal");
  const submitButton = form.querySelector("button[type='submit']");
  const { PROVINCIAS, provinciaDeCodigoPostal } = window.Provincias;

  Object.values(PROVINCIAS).forEach((nombre) => {
    const option = document.createElement("option");
    option.value = nombre;
    option.textContent = nombre;
    provinciaSelect.appendChild(option);
  });

  function setError(name, message) {
    const node = form.querySelector(`[data-error-for="${name}"]`);
    if (node) node.textContent = message || "";
  }

  function clearErrors() {
    form.querySelectorAll(".error").forEach((node) => {
      node.textContent = "";
    });
  }

  function setStatus(message, kind) {
    status.textContent = message || "";
    status.className = kind ? `status ${kind}` : "status";
  }

  function readForm() {
    return {
      nombre: form.nombre.value.trim(),
      apellidos: form.apellidos.value.trim(),
      email: form.email.value.trim(),
      telefono: form.telefono.value.trim(),
      direccion: form.direccion.value.trim(),
      codigo_postal: form.codigo_postal.value.trim(),
      localidad: form.localidad.value.trim(),
      provincia: form.provincia.value.trim(),
      consentimiento: form.consentimiento.checked,
    };
  }

  function validate(data) {
    const errors = {};
    if (!data.nombre) errors.nombre = "El nombre es obligatorio.";
    if (!data.apellidos) errors.apellidos = "Los apellidos son obligatorios.";
    if (!data.email) errors.email = "El correo electrónico es obligatorio.";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
      errors.email = "El correo electrónico no es válido.";
    }
    if (!data.telefono) errors.telefono = "El teléfono es obligatorio.";
    else {
      const digitos = data.telefono.replace(/\D/g, "");
      if (digitos.length < 9 || digitos.length > 15) {
        errors.telefono = "El teléfono debe tener entre 9 y 15 dígitos.";
      }
    }
    if (!data.direccion) errors.direccion = "La dirección es obligatoria.";
    if (!data.codigo_postal) errors.codigo_postal = "El código postal es obligatorio.";
    else if (!/^\d{5}$/.test(data.codigo_postal)) {
      errors.codigo_postal = "El código postal debe tener 5 dígitos.";
    } else if (!provinciaDeCodigoPostal(data.codigo_postal)) {
      errors.codigo_postal = "El código postal no corresponde a una provincia de España.";
    }
    if (!data.localidad) errors.localidad = "La localidad o municipio es obligatorio.";
    if (!data.provincia) errors.provincia = "La provincia es obligatoria.";
    else if (
      data.codigo_postal &&
      provinciaDeCodigoPostal(data.codigo_postal) &&
      data.provincia !== provinciaDeCodigoPostal(data.codigo_postal)
    ) {
      errors.provincia = "La provincia no coincide con el código postal.";
    }
    if (!data.consentimiento) {
      errors.consentimiento = "Debes aceptar el consentimiento para guardar los datos.";
    }
    return errors;
  }

  function showErrors(errors) {
    Object.entries(errors).forEach(([name, message]) => setError(name, message));
    const first = Object.keys(errors)[0];
    if (first && form[first]) form[first].focus();
  }

  codigoPostalInput.addEventListener("input", () => {
    const provincia = provinciaDeCodigoPostal(codigoPostalInput.value.trim());
    if (provincia) {
      provinciaSelect.value = provincia;
      setError("provincia", "");
      setError("codigo_postal", "");
    }
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    setStatus("");

    const data = readForm();
    const errors = validate(data);
    if (Object.keys(errors).length > 0) {
      showErrors(errors);
      setStatus("Revisa los campos marcados.", "bad");
      return;
    }

    submitButton.disabled = true;
    try {
      const response = await fetch("/api/suscriptores", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      const payload = await response.json();

      if (response.status === 201) {
        form.reset();
        provinciaSelect.value = "";
        setStatus("Suscripción guardada.", "ok");
        return;
      }

      setStatus(payload.error || "No se pudo guardar la suscripción.", "bad");
    } catch (_error) {
      setStatus("No se pudo conectar con el servidor.", "bad");
    } finally {
      submitButton.disabled = false;
    }
  });
})();
