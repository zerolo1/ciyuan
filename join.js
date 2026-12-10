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

    submitting = true;
    setSubmitState(true);
    setStatus("正在提交，请稍候…", false);

    try {
      const formData = new FormData(form);
      const body = new URLSearchParams();

      for (const [key, value] of formData.entries()) {
        if (typeof value === "string") {
          body.append(key, value);
        }
      }

      const response = await fetch(form.getAttribute("action") || "/", {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: body.toString()
      });

      if (!response.ok) {
        throw new Error("HTTP " + response.status);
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
