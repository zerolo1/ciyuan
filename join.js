(function () {
  "use strict";

  const form = document.getElementById("joinForm");
  if (!form) {
    return;
  }

  const submitButton = document.getElementById("joinSubmit");
  const submitLabel = submitButton.querySelector(".join-submit__label");
  const status = document.getElementById("joinStatus");
  const cardHead = document.getElementById("joinCardHead");
  const success = document.getElementById("joinSuccess");
  const uploadError = document.getElementById("joinUploadError");
  const uploadSlots = Array.from(document.querySelectorAll("[data-upload-slot]"));
  const previewUrls = new Map();

  const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 4.8 * 1024 * 1024;

  let submitting = false;

  form.addEventListener("submit", handleSubmit);
  uploadSlots.forEach(setupUploadSlot);

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) {
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    const accessKey = form.querySelector('[name="access_key"]');
    if (!accessKey || !accessKey.value.trim()) {
      setStatus("提交通道尚未配置完成，请稍后再试。", true);
      return;
    }

    submitting = true;
    clearUploadError();
    setSubmitState(true);
    setStatus("正在提交，请稍候…", false);

    try {
      // FormData + no Content-Type header: the browser adds the multipart boundary itself.
      const formData = new FormData(form);
      const response = await fetch(form.getAttribute("action") || "https://api.web3forms.com/submit", {
        method: "POST",
        body: formData
      });

      let result = null;
      try {
        result = await response.json();
      } catch (parseError) {
        result = null;
      }

      if (!response.ok || !result || result.success !== true) {
        const message = result && (result.message || (result.body && result.body.message));
        throw new Error(message || "HTTP " + response.status);
      }

      showSuccess();
    } catch (error) {
      console.error("入驻申请提交失败：", error);
      setStatus("提交失败，请检查网络后重试。如果多次失败，请稍后再试。", true);
      setSubmitState(false);
      submitting = false;
    }
  }

  function setupUploadSlot(slot) {
    const input = slot.querySelector(".join-upload__input");
    const preview = slot.querySelector(".join-upload__preview");
    const remove = slot.querySelector(".join-upload__remove");
    if (!input || !preview || !remove) {
      return;
    }

    input.addEventListener("change", () => {
      clearUploadError();
      const file = input.files && input.files[0];
      if (!file) {
        resetUploadSlot(slot);
        return;
      }

      if (!isImageFile(file)) {
        resetUploadSlot(slot);
        showUploadError("请选择图片文件（JPG / PNG / WebP 等常见格式）。");
        return;
      }

      if (file.size > MAX_IMAGE_BYTES) {
        resetUploadSlot(slot);
        showUploadError("单张图片不能超过 2MB。");
        return;
      }

      if (getUploadedBytes() > MAX_TOTAL_BYTES) {
        resetUploadSlot(slot);
        showUploadError("作品图片总大小不能超过 4.8MB。");
        return;
      }

      showPreview(slot, file);
    });

    remove.addEventListener("click", () => {
      resetUploadSlot(slot);
      clearUploadError();
    });
  }

  function isImageFile(file) {
    return file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name);
  }

  function getUploadedBytes() {
    return uploadSlots.reduce((total, slot) => {
      const input = slot.querySelector(".join-upload__input");
      const file = input && input.files && input.files[0];
      return total + (file ? file.size : 0);
    }, 0);
  }

  function showPreview(slot, file) {
    const preview = slot.querySelector(".join-upload__preview");
    const remove = slot.querySelector(".join-upload__remove");
    revokePreviewUrl(slot);

    const url = URL.createObjectURL(file);
    previewUrls.set(slot, url);
    preview.src = url;
    preview.alt = "作品图片预览：" + file.name;
    preview.hidden = false;
    slot.classList.add("is-filled");
    remove.hidden = false;
  }

  function resetUploadSlot(slot) {
    const input = slot.querySelector(".join-upload__input");
    const preview = slot.querySelector(".join-upload__preview");
    const remove = slot.querySelector(".join-upload__remove");

    if (input) {
      input.value = "";
    }
    if (preview) {
      preview.removeAttribute("src");
      preview.alt = "";
      preview.hidden = true;
    }
    if (remove) {
      remove.hidden = true;
    }
    slot.classList.remove("is-filled");
    revokePreviewUrl(slot);
  }

  function revokePreviewUrl(slot) {
    const url = previewUrls.get(slot);
    if (url) {
      URL.revokeObjectURL(url);
      previewUrls.delete(slot);
    }
  }

  function cleanupUploads() {
    uploadSlots.forEach(resetUploadSlot);
    previewUrls.clear();
  }

  function showUploadError(message) {
    if (!uploadError) {
      return;
    }
    uploadError.textContent = message;
    uploadError.hidden = false;
  }

  function clearUploadError() {
    if (!uploadError) {
      return;
    }
    uploadError.textContent = "";
    uploadError.hidden = true;
  }

  function setSubmitState(isSubmitting) {
    submitButton.disabled = isSubmitting;
    submitButton.classList.toggle("is-submitting", isSubmitting);
    submitLabel.textContent = isSubmitting ? "正在提交…" : "提交入驻申请";
  }

  function setStatus(message, isError) {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  }

  function showSuccess() {
    cleanupUploads();
    form.hidden = true;
    cardHead.hidden = true;
    success.hidden = false;
    setStatus("", false);
    document.title = "申请已提交 · 次元指南";
    success.focus({ preventScroll: true });
    success.scrollIntoView({ behavior: "smooth", block: "center" });
  }
})();
