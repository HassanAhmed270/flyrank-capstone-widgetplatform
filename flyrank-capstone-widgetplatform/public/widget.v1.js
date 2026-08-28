(() => {
  const script = document.currentScript;
  if (!script) return;

  const params = new URL(script.src).searchParams;
  const widgetId = params.get("id");
  if (!widgetId) return;

  const apiBase = new URL(script.src).origin;
  const root = document.createElement("div");
  root.setAttribute("data-flyrank-widget", widgetId);
  root.style.maxWidth = "420px";
  root.style.margin = "16px 0";
  script.parentNode.insertBefore(root, script.nextSibling);

  const escapeHtml = (value) => String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

  async function load() {
    try {
      const response = await fetch(`${apiBase}/api/widgets/${encodeURIComponent(widgetId)}/config`);
      if (!response.ok) throw new Error("Unable to load widget");
      const { widget } = await response.json();

      root.innerHTML = `
        <style>
          .flyrank-widget{font-family:Arial,sans-serif;border:1px solid #ddd;border-radius:8px;padding:18px;box-sizing:border-box}
          .flyrank-widget h3{margin:0 0 8px}.flyrank-widget p{margin:0 0 14px}.flyrank-widget label{display:block;font-weight:600;margin:10px 0 6px}
          .flyrank-widget input{width:100%;box-sizing:border-box;padding:10px}.flyrank-widget button{width:100%;margin-top:10px;padding:10px;border:0;border-radius:6px;cursor:pointer}
          .flyrank-widget .result{margin-top:12px;padding:10px;border-radius:6px;background:#f0f8f3}.flyrank-widget .error{color:#a00}
        </style>
        <div class="flyrank-widget">
          <h3>${escapeHtml(widget.title)}</h3>
          <p>${escapeHtml(widget.description)}</p>
          <form>
            <label>Email</label>
            <input name="email" type="email" autocomplete="email" required>
            <input name="website" type="text" tabindex="-1" autocomplete="off" style="position:absolute;left:-10000px;opacity:0" aria-hidden="true">
            <button type="submit">${escapeHtml(widget.button_text)}</button>
            <div class="result" hidden></div>
          </form>
        </div>`;

      const form = root.querySelector("form");
      const result = root.querySelector(".result");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        result.hidden = false;
        result.className = "result";
        result.textContent = "Submitting…";

        const body = Object.fromEntries(new FormData(form).entries());
        try {
          const response = await fetch(`${apiBase}/api/submissions/${encodeURIComponent(widgetId)}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
          });
          const data = await response.json();
          if (!response.ok) throw new Error(data.message || "Submission failed");
          if (data.spam) {
            result.textContent = "Thank you!";
            return;
          }
          result.innerHTML = `<strong>Thank you!</strong><br>Your promo code: <strong>${escapeHtml(data.promoCode)}</strong>`;
        } catch (error) {
          result.className = "result error";
          result.textContent = error.message;
        }
      });
    } catch (error) {
      root.textContent = "Unable to load widget.";
    }
  }

  load();
})();
