(function () {
  const { apiFetch, escapeHtml } = window.CanopyAPI;

  let cnpyObjectUrls = [];

  function cnpyRevokeUrls() {
    cnpyObjectUrls.forEach(function (u) {
      URL.revokeObjectURL(u);
    });
    cnpyObjectUrls = [];
  }

  function cnpyHandleFiles(input) {
    const files = Array.prototype.slice.call(input.files || []);
    const placeholder = document.getElementById("cnpyPlaceholder");
    const previewWrap = document.getElementById("cnpyPreview");
    const mainImg = document.getElementById("cnpyMainImg");
    const caption = document.getElementById("cnpyCaption");
    const thumbs = document.getElementById("cnpyThumbs");

    cnpyRevokeUrls();
    thumbs.innerHTML = "";

    if (files.length === 0) {
      placeholder.classList.remove("d-none");
      previewWrap.classList.add("d-none");
      caption.classList.add("d-none");
      thumbs.classList.add("d-none");
      return;
    }

    const imageFiles = files.filter(function (f) {
      return f.type.indexOf("image/") === 0;
    });
    const firstImage = imageFiles[0] || files[0];

    if (firstImage && firstImage.type.indexOf("image/") === 0) {
      const url = URL.createObjectURL(firstImage);
      cnpyObjectUrls.push(url);
      mainImg.src = url;
    }

    placeholder.classList.add("d-none");
    previewWrap.classList.remove("d-none");

    caption.textContent =
      files.length === 1
        ? firstImage.name
        : files.length + ' photos selected — showing "' + firstImage.name + '"';
    caption.classList.remove("d-none");

    if (files.length > 1) {
      files.forEach(function (f) {
        if (f.type.indexOf("image/") !== 0) return;
        const turl = URL.createObjectURL(f);
        cnpyObjectUrls.push(turl);
        const thumb = document.createElement("button");
        thumb.type = "button";
        thumb.className = "cnpy-thumb" + (f === firstImage ? " active" : "");
        const img = document.createElement("img");
        img.src = turl;
        img.alt = f.name;
        thumb.appendChild(img);
        thumb.addEventListener("click", function () {
          mainImg.src = turl;
          const allThumbs = thumbs.querySelectorAll(".cnpy-thumb");
          for (let i = 0; i < allThumbs.length; i++) {
            allThumbs[i].classList.remove("active");
          }
          thumb.classList.add("active");
        });
        thumbs.appendChild(thumb);
      });
      thumbs.classList.remove("d-none");
    } else {
      thumbs.classList.add("d-none");
    }
  }

  function cnpyClearFiles(e) {
    e.preventDefault();
    e.stopPropagation();
    const input = document.getElementById("file");
    input.value = "";
    cnpyHandleFiles(input);
  }

  document.addEventListener("DOMContentLoaded", async function () {
    const bootstrapData = await window.CanopyLayout.ready;
    if (!bootstrapData || !bootstrapData.user || !bootstrapData.user.is_authenticated) {
      window.location.href = "/login.html";
      return;
    }
    const uploadMain = document.getElementById("uploadMain");
    if (uploadMain) uploadMain.classList.remove("d-none");

    const categorySelect = document.getElementById("category");
    if (categorySelect && bootstrapData.categories) {
      const options = bootstrapData.categories
        .map((cat) => `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`)
        .join("");
      categorySelect.insertAdjacentHTML("beforeend", options);
    }

    const input = document.getElementById("file");
    const clearBtn = document.getElementById("cnpyClearBtn");
    const dropzone = document.getElementById("dropzone");
    const form = document.getElementById("uploadForm");
    const errBox = document.getElementById("uploadError");

    input.addEventListener("change", function () {
      cnpyHandleFiles(this);
    });
    clearBtn.addEventListener("click", cnpyClearFiles);

    ["dragenter", "dragover"].forEach(function (evt) {
      input.addEventListener(evt, function () {
        dropzone.classList.add("cnpy-dragover");
      });
    });
    ["dragleave", "drop"].forEach(function (evt) {
      input.addEventListener(evt, function () {
        dropzone.classList.remove("cnpy-dragover");
      });
    });

    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      if (errBox) errBox.classList.add("d-none");

      const btn = form.querySelector(".cnpy-submit-btn");
      const originalBtnHtml = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML =
        '<span class="cnpy-spinner" aria-hidden="true"></span><span>Publishing…</span>';

      try {
        const formData = new FormData(form);
        await apiFetch("/api/photos/upload/", {
          method: "POST",
          body: formData,
        });
        window.location.href = "/index.html";
      } catch (err) {
        if (err.status === 401) {
          window.location.href = "/login.html";
          return;
        }
        if (errBox) {
          errBox.textContent = err.message || "Upload failed. Please try again.";
          errBox.classList.remove("d-none");
        }
        btn.disabled = false;
        btn.innerHTML = originalBtnHtml;
      }
    });
  });
})();
