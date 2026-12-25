// FinPilot authentication only. Transaction cloud sync is intentionally not enabled.
const SUPABASE_URL = "PASTE_YOUR_PROJECT_URL_HERE";
const SUPABASE_PUBLISHABLE_KEY = "PASTE_YOUR_PUBLISHABLE_KEY_HERE";

(() => {
  const gate = document.getElementById("authGate");
  const form = document.getElementById("loginForm");
  const message = document.getElementById("authMessage");
  const button = document.getElementById("loginButton");
  const emailInput = document.getElementById("loginEmail");
  const passwordInput = document.getElementById("loginPassword");
  const configured = !SUPABASE_URL.includes("https://woncxcrlxyavmkuylrki.supabase.co") && !SUPABASE_PUBLISHABLE_KEY.includes("sb_publishable_K8T79L_2QpSNElV0k6WxIw_VSiuF_MD");
  let client = null;

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.classList.toggle("error", isError);
  }
  function showGate(show) {
    gate.classList.toggle("hidden", !show);
  }
  function setBusy(busy) {
    button.disabled = busy;
    button.textContent = busy ? "Signing in…" : "Sign in";
  }

  if (!configured) {
    showMessage("Setup needed: add your Project URL and Publishable Key in auth.js. Do not add a secret key.", true);
    return;
  }
  if (!window.supabase?.createClient) {
    showMessage("Supabase library could not load. Check your internet connection and refresh.", true);
    return;
  }

  client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
  });
  window.finpilotSupabase = client;

  client.auth.getSession().then(({ data, error }) => {
    if (error) {
      showMessage(error.message, true);
      showGate(true);
      return;
    }
    if (data.session) {
      document.getElementById("accountEmail").textContent = data.session.user.email || "Signed in";
      showGate(false);
    } else {
      showGate(true);
    }
  }).catch(err => showMessage(err.message || "Could not check login session.", true));

  client.auth.onAuthStateChange((_event, session) => {
    if (session) {
      document.getElementById("accountEmail").textContent = session.user.email || "Signed in";
      showGate(false);
    } else {
      showGate(true);
    }
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    setBusy(true);
    showMessage("Checking your account…");
    const { error } = await client.auth.signInWithPassword({
      email: emailInput.value.trim(),
      password: passwordInput.value
    });
    setBusy(false);
    if (error) showMessage(error.message, true);
    else {
      passwordInput.value = "";
      showMessage("Login successful.");
    }
  });

  document.getElementById("logoutBtn").addEventListener("click", async () => {
    const { error } = await client.auth.signOut();
    if (error) alert("Could not sign out: " + error.message);
  });

  document.getElementById("forgotPassword").addEventListener("click", async () => {
    const email = emailInput.value.trim();
    if (!email) {
      showMessage("Enter your email address first, then tap Forgot password.", true);
      return;
    }
    const { error } = await client.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname
    });
    showMessage(error ? error.message : "If the email is registered, Supabase will send a password reset link.");
  });
})();
