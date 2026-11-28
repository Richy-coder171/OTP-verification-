const detailsForm = document.getElementById("details-form");
const otpForm = document.getElementById("otp-form");
const successPanel = document.getElementById("success-panel");
const statusMessage = document.getElementById("status-message");
const stepNumber = document.getElementById("step-number");
const stepCaption = document.getElementById("step-caption");
const sentEmail = document.getElementById("sent-email");
const resendButton = document.getElementById("resend-button");
const changeEmailButton = document.getElementById("change-email");

let accountDetails = null;
let resendTimer = null;

const showMessage = (message, isError = false) => {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
};

const setBusy = (button, busy, label) => {
  button.disabled = busy;
  if (busy) {
    button.dataset.originalLabel = button.querySelector("span").textContent;
    button.querySelector("span").textContent = label;
  } else if (button.dataset.originalLabel) {
    button.querySelector("span").textContent = button.dataset.originalLabel;
    delete button.dataset.originalLabel;
  }
};

const startResendCountdown = (seconds) => {
  window.clearInterval(resendTimer);
  let remaining = seconds;
  resendButton.disabled = true;
  resendButton.textContent = `Resend in ${remaining}s`;
  resendTimer = window.setInterval(() => {
    remaining -= 1;
    if (remaining <= 0) {
      window.clearInterval(resendTimer);
      resendButton.disabled = false;
      resendButton.textContent = "Resend code";
      return;
    }
    resendButton.textContent = `Resend in ${remaining}s`;
  }, 1000);
};

const requestOtp = async () => {
  const response = await fetch("/api/auth/send-otp", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(accountDetails),
  });
  const result = await response.json();
  if (!response.ok) {
    const error = new Error(result.message || "Unable to send a code.");
    if (result.retryAfter) {
      startResendCountdown(result.retryAfter);
      error.retryAfter = result.retryAfter;
    }
    throw error;
  }
  return result;
};

detailsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!detailsForm.reportValidity()) return;

  const button = detailsForm.querySelector("button[type='submit']");
  accountDetails = {
    name: document.getElementById("name").value.trim(),
    email: document.getElementById("email").value.trim().toLowerCase(),
  };

  setBusy(button, true, "Sending code...");
  showMessage("");

  try {
    const result = await requestOtp();
    sentEmail.textContent = accountDetails.email;
    detailsForm.classList.add("hidden");
    otpForm.classList.remove("hidden");
    stepNumber.textContent = "02";
    stepCaption.textContent = "VERIFY YOUR EMAIL";
    startResendCountdown(60);
    showMessage(result.message);
    document.getElementById("otp").focus();
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    setBusy(button, false, "");
  }
});

otpForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!otpForm.reportValidity()) return;

  const button = otpForm.querySelector("button[type='submit']");
  setBusy(button, true, "Verifying...");
  showMessage("");

  try {
    const response = await fetch("/api/auth/verify-otp", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: accountDetails.email,
        otp: document.getElementById("otp").value.trim(),
      }),
    });
    const result = await response.json();
    if (!response.ok)
      throw new Error(result.message || "Unable to verify this code.");

    window.clearInterval(resendTimer);
    otpForm.classList.add("hidden");
    successPanel.classList.remove("hidden");
    stepNumber.textContent = "03";
    stepCaption.textContent = "EMAIL VERIFIED";
    showMessage(result.message);
  } catch (error) {
    showMessage(error.message, true);
  } finally {
    setBusy(button, false, "");
  }
});

resendButton.addEventListener("click", async () => {
  resendButton.disabled = true;
  showMessage("");

  try {
    const result = await requestOtp();
    document.getElementById("otp").value = "";
    startResendCountdown(60);
    showMessage(result.message);
  } catch (error) {
    if (!error.retryAfter) {
      resendButton.disabled = false;
      resendButton.textContent = "Resend code";
    }
    showMessage(error.message, true);
  }
});

changeEmailButton.addEventListener("click", () => {
  window.clearInterval(resendTimer);
  otpForm.classList.add("hidden");
  detailsForm.classList.remove("hidden");
  stepNumber.textContent = "01";
  stepCaption.textContent = "CREATE YOUR ACCOUNT";
  document.getElementById("otp").value = "";
  showMessage("");
});
