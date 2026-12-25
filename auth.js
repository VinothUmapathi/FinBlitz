// FinPilot authentication and password recovery.
// Cloud transaction sync is intentionally not enabled.
const SUPABASE_URL = "PASTE_YOUR_PROJECT_URL_HERE";
const SUPABASE_PUBLISHABLE_KEY = "PASTE_YOUR_PUBLISHABLE_KEY_HERE";

(() => {
  const gate = document.getElementById("authGate");
  const loginPanel = document.getElementById("loginPanel");
  const recoveryPanel = document.getElementById("recoveryPanel");
  const message = document.getElementById("authMessage");
  const loginButton = document.getElementById("loginButton");
  const loginForm = document.getElementById("loginForm");
  const recoveryForm = document.getElementById("recoveryForm");
  const recoveryMessage = document.getElementById("recoveryMessage");
  const savePasswordButton = document.getElementById("savePasswordButton");
  const configured = !SUPABASE_URL.includes("https://woncxcrlxyavmkuylrki.supabase.co") && !SUPABASE_PUBLISHABLE_KEY.includes("sb_publishable_K8T79L_2QpSNElV0k6WxIw_VSiuF_MD");
  let client;
  let recoveryMode = false;

  const showMessage = (el, text, error = false) => {
    el.textContent = text;
    el.classList.toggle("error", error);
  };
  const showGate = show => gate.classList.toggle("hidden", !show);
  const showRecovery = show => {
    recoveryMode = show;
    loginPanel.classList.toggle("hidden", show);
    recoveryPanel.classList.toggle("hidden", !show);
    showGate(true);
  };

  if (!configured) {
    showMessage(message, "Setup needed: add your Project URL and Publishable Key in auth.js. Never use a secret key.", true);
    return;
  }
  if (!window.supabase?.createClient) {
    showMessage(message, "Supabase library could not load. Check your internet connection and refresh.", true);
    return;
  }

  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.finpilotSupabase = client;

  client.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      showRecovery(true);
      showMessage(recoveryMessage, "Enter and confirm your new password.");
      return;
    }
    if (session) {
      if (recoveryMode) return;
      const account = document.getElementById("accountEmail");
      if (account) account.textContent = session.user.email || "Signed in";
      showGate(false);
    } else {
      showRecovery(false);
      showGate(true);
    }
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      showMessage(message, error.message, true);
      showGate(true);
      return;
    }
    // A recovery link may establish a session before the PASSWORD_RECOVERY callback.
    const recoveryHash = window.location.hash.includes("type=recovery");
    if (recoveryHash) {
      showRecovery(true);
      showMessage(recoveryMessage, "Enter and confirm your new password.");
      return;
    }
    if (data.session) {
      const account = document.getElementById("accountEmail");
      if (account) account.textContent = data.session.user.email || "Signed in";
      showGate(false);
    } else {
      showGate(true);
    }
  }).catch(err => {
    showMessage(message, err.message || "Could not check login session.", true);
    showGate(true);
  });

  loginForm.addEventListener("submit", async event => {
    event.preventDefault();
    loginButton.disabled = true;
    loginButton.textContent = "Signing in…";
    showMessage(message, "Checking your account…");
    const { error } = await client.auth.signInWithPassword({
      email: document.getElementById("loginEmail").value.trim(),
      password: document.getElementById("loginPassword").value
    });
    loginButton.disabled = false;
    loginButton.textContent = "Sign in";
    if (error) showMessage(message, error.message, true);
    else {
      document.getElementById("loginPassword").value = "";
      showMessage(message, "Login successful.");
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) alert("Could not sign out: " + error.message);
  });

  document.getElementById("forgotPassword").addEventListener("click", async () => {
    const email = document.getElementById("loginEmail").value.trim();
    if (!email) {
      showMessage(message, "Enter your email address first, then tap Forgot password.", true);
      return;
    }
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });
    showMessage(message, error ? error.message : "If the email is registered, Supabase will send a password recovery link.");
  });

  recoveryForm.addEventListener("submit", async event => {
    event.preventDefault();
    const password = document.getElementById("newPassword").value;
    const confirm = document.getElementById("confirmPassword").value;
    if (password.length < 8) {
      showMessage(recoveryMessage, "Use at least 8 characters for your password.", true);
      return;
    }
    if (password !== confirm) {
      showMessage(recoveryMessage, "The two passwords do not match.", true);
      return;
    }
    savePasswordButton.disabled = true;
    savePasswordButton.textContent = "Updating…";
    const { error } = await client.auth.updateUser({ password });
    savePasswordButton.disabled = false;
    savePasswordButton.textContent = "Update password";
    if (error) {
      showMessage(recoveryMessage, error.message, true);
      return;
    }
    document.getElementById("newPassword").value = "";
    document.getElementById("confirmPassword").value = "";
    showMessage(recoveryMessage, "Password updated successfully. You can now use your new password.");
    setTimeout(() => {
      showRecovery(false);
      const account = document.getElementById("accountEmail");
      client.auth.getUser().then(({ data }) => {
        if (account) account.textContent = data.user?.email || "Signed in";
        showGate(false);
      });
      history.replaceState(null, "", window.location.pathname);
    }, 1200);
  });
})();
