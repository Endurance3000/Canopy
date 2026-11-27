(function () {
  const { apiFetch, escapeHtml } = window.CanopyAPI;

  function clearErrors(form) {
    const nonField = document.getElementById("nonFieldErrors");
    if (nonField) {
      nonField.innerHTML = "";
      nonField.classList.add("d-none");
    }
    form.querySelectorAll("[id^='error_']").forEach((el) => {
      el.textContent = "";
      el.classList.add("d-none");
    });
  }

  function displayErrors(err) {
    const nonField = document.getElementById("nonFieldErrors");
    const errors = err && err.data && err.data.errors;

    if (!errors) {
      if (nonField) {
        nonField.innerHTML = `<div>${escapeHtml(err.message || "Authentication failed.")}</div>`;
        nonField.classList.remove("d-none");
      }
      return;
    }

    if (errors.__all__ && errors.__all__.length && nonField) {
      nonField.innerHTML = errors.__all__
        .map((item) => `<div>${escapeHtml(item.message)}</div>`)
        .join("");
      nonField.classList.remove("d-none");
    }

    Object.keys(errors).forEach((field) => {
      if (field === "__all__") return;
      const fieldEl = document.getElementById(`error_${field}`);
      if (fieldEl && errors[field].length) {
        fieldEl.textContent = errors[field][0].message;
        fieldEl.classList.remove("d-none");
      }
    });
  }

  function wireAuthForm(formId, endpoint) {
    const form = document.getElementById(formId);
    if (!form) return;

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      clearErrors(form);

      const submitBtn = form.querySelector("button[type='submit']");
      if (submitBtn) submitBtn.disabled = true;

      const payload = {};
      new FormData(form).forEach((value, key) => {
        payload[key] = value;
      });

      try {
        await apiFetch(endpoint, {
          method: "POST",
          body: payload,
        });
        window.location.href = "/index.html";
      } catch (err) {
        displayErrors(err);
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    wireAuthForm("loginForm", "/api/auth/login/");
    wireAuthForm("signupForm", "/api/auth/signup/");
  });
})();
