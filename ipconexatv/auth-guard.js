"use strict";

(function () {
  const SESSION_KEY = "nexa_tv_session_v1";

  function getSession() {
    try {
      const session = JSON.parse(sessionStorage.getItem(SESSION_KEY));

      if (
        !session ||
        !session.username ||
        !Number.isFinite(session.expiresAt) ||
        session.expiresAt <= Date.now()
      ) {
        return null;
      }

      return session;
    } catch {
      return null;
    }
  }

  const session = getSession();

  if (!session) {
    sessionStorage.removeItem(SESSION_KEY);
    location.replace("./index.html");
    return;
  }

  window.NEXA_SESSION = session;

  window.NEXA_LOGOUT = function () {
    sessionStorage.removeItem(SESSION_KEY);
    location.replace("./index.html");
  };

  document.addEventListener("DOMContentLoaded", () => {
    const logoutButton = document.getElementById("logoutButton");

    if (logoutButton) {
      logoutButton.addEventListener("click", window.NEXA_LOGOUT);
    }
  });
})();