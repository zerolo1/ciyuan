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
  let submitting = false;

  form.addEventListener("submit", handleSubmit);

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
    form.hidden = true;
    cardHead.hidden = true;
    success.hidden = false;
    setStatus("", false);
    document.title = "申请已提交 · 次元指南";
    success.focus({ preventScroll: true });
    success.scrollIntoView({ behavior: "smooth", block: "center" });
  }
})();
