
/* NEPAL GAMING HUB - Non-cash Points & Verification */
(() => {
  "use strict";

  const BUCKET = "ngh-point-evidence";
  const db = () => window.nghDb;

  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));

  const date = value => new Date(value).toLocaleString("en-NP", {
    dateStyle:"medium", timeStyle:"short", timeZone:"Asia/Kathmandu"
  });

  const badge = status => {
    const color = status === "approved" ? "badge" :
      status === "rejected" ? "badge red" : "badge orange";
    return `<span class="${color}">${esc(status.toUpperCase())}</span>`;
  };

  function start() {
    const client = db();
    const profile = document.getElementById("profile");
    const admin = document.getElementById("admin");

    if (!client || !profile || !admin || document.getElementById("nghPointsPlayer")) return;

    const accountPanel = profile.querySelector(".panel");

    const playerPanel = document.createElement("section");
    playerPanel.id = "nghPointsPlayer";
    playerPanel.className = "panel hidden";
    playerPanel.innerHTML = `
      <div class="sectionhead">
        <div>
          <div class="eyebrow">PLAYER POINTS</div>
          <h2>NGH Points Wallet</h2>
        </div>
        <button class="btn small" id="nghPointsRefresh">Refresh</button>
      </div>

      <div class="stat">
        <div class="label">Available points</div>
        <div class="num" id="nghPointsBalance">0</div>
        <div class="smalltext">Non-cash community points. No monetary or withdrawal value.</div>
      </div>

      <div class="notice">
        Submit requests to add or deduct non-cash points. The NGH owner reviews every request.
        Do not upload payment receipts, QR codes, bank details or financial information.
      </div>

      <h3>Submit a points request</h3>
      <form id="nghPointsForm" class="formgrid">
        <div class="field">
          <label for="nghPointType">Request type</label>
          <select id="nghPointType" required>
            <option value="add">Add points request</option>
            <option value="deduct">Deduct points request</option>
          </select>
        </div>
        <div class="field">
          <label for="nghPointAmount">Points</label>
          <input id="nghPointAmount" type="number" min="1" max="100000" step="1" required>
        </div>
        <div class="field full">
          <label for="nghPointNote">Reason</label>
          <textarea id="nghPointNote" rows="2" maxlength="500" placeholder="Explain your points request"></textarea>
        </div>
        <div class="field full">
          <label for="nghPointFile">Optional supporting document (image or PDF, max 5 MB)</label>
          <input id="nghPointFile" type="file" accept="image/jpeg,image/png,image/webp,application/pdf">
        </div>
        <div class="full">
          <button class="btn primary" type="submit" id="nghPointSubmit">Submit request</button>
          <p id="nghPointMessage" class="smalltext" aria-live="polite"></p>
        </div>
      </form>

      <div class="sectionhead"><h3>My Add Points Requests</h3></div>
      <div id="nghAddRequests"></div>

      <div class="sectionhead"><h3>My Deduct Points Requests</h3></div>
      <div id="nghDeductRequests"></div>

      <div class="sectionhead"><h3>My Points History</h3></div>
      <div id="nghMyLedger"></div>
    `;
    accountPanel.appendChild(playerPanel);

    const adminPanel = document.createElement("section");
    adminPanel.id = "nghPointsAdmin";
    adminPanel.className = "panel admin-section hidden";
    adminPanel.innerHTML = `
      <div class="eyebrow">OWNER WORKSPACE</div>
      <h2>Points Verification Center</h2>
      <p class="smalltext">Review non-cash points requests. Only approved requests change balances.</p>

      <div class="sectionhead"><h3>Add Points Requests</h3></div>
      <div id="nghAdminAddRequests"></div>

      <div class="sectionhead"><h3>Deduct Points Requests</h3></div>
      <div id="nghAdminDeductRequests"></div>

      <div class="sectionhead"><h3>Complete Points Ledger</h3></div>
      <div id="nghAdminLedger"></div>
    `;
    admin.appendChild(adminPanel);

    let userId = null;
    let owner = false;
    let busy = false;

    async function loadPlayer() {
      if (!userId) return;

      const { data:wallet, error:walletError } = await client
        .from("point_wallets")
        .select("balance")
        .eq("user_id", userId)
        .maybeSingle();

      if (walletError) throw walletError;

      document.getElementById("nghPointsBalance").textContent =
        wallet?.balance ?? 0;

      const { data:requests, error:requestError } = await client
        .from("point_adjustment_requests")
        .select("id,request_type,points,status,note,review_note,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending:false });

      if (requestError) throw requestError;

      renderRequests("nghAddRequests", requests.filter(r => r.request_type === "add"));
      renderRequests("nghDeductRequests", requests.filter(r => r.request_type === "deduct"));

      const { data:ledger, error:ledgerError } = await client
        .from("point_ledger")
        .select("change,balance_after,reason,created_at")
        .eq("user_id", userId)
        .order("created_at", { ascending:false })
        .limit(100);

      if (ledgerError) throw ledgerError;
      renderLedger("nghMyLedger", ledger);
    }

    function renderRequests(id, rows) {
      const target = document.getElementById(id);

      if (!rows?.length) {
        target.innerHTML = '<div class="empty">No requests yet.</div>';
        return;
      }

      target.innerHTML = rows.map(r => `
        <article class="card" style="margin:10px 0">
          <div class="row">
            <b>${esc(r.points)} points</b>
            ${badge(r.status)}
          </div>
          <p class="smalltext">${esc(date(r.created_at))}</p>
          <p>${esc(r.note || "No reason provided")}</p>
          ${r.review_note ? `<p class="smalltext">Owner note: ${esc(r.review_note)}</p>` : ""}
        </article>
      `).join("");
    }

    function renderLedger(id, rows) {
      const target = document.getElementById(id);

      if (!rows?.length) {
        target.innerHTML = '<div class="empty">No points transactions yet.</div>';
        return;
      }

      target.innerHTML = rows.map(r => `
        <article class="card" style="margin:8px 0">
          <div class="row">
            <b>${r.change > 0 ? "+" : ""}${esc(r.change)} points</b>
            <span class="badge gray">Balance: ${esc(r.balance_after)}</span>
          </div>
          <p class="smalltext">${esc(r.reason)} · ${esc(date(r.created_at))}</p>
        </article>
      `).join("");
    }

    async function loadAdmin() {
      if (!owner) return;

      const { data:requests, error } = await client
        .from("point_adjustment_requests")
        .select("*")
        .order("created_at", { ascending:false })
        .limit(200);

      if (error) throw error;

      const pending = requests.filter(r => r.status === "pending");
      const add = pending.filter(r => r.request_type === "add");
      const deduct = pending.filter(r => r.request_type === "deduct");

      await renderAdminRequests("nghAdminAddRequests", add);
      await renderAdminRequests("nghAdminDeductRequests", deduct);

      const { data:ledger, error:ledgerError } = await client
        .from("point_ledger")
        .select("user_id,change,balance_after,reason,created_at")
        .order("created_at", { ascending:false })
        .limit(200);

      if (ledgerError) throw ledgerError;

      renderAdminLedger(ledger);
    }

    async function renderAdminRequests(id, rows) {
      const target = document.getElementById(id);

      if (!rows.length) {
        target.innerHTML = '<div class="empty">No pending requests.</div>';
        return;
      }

      const cards = await Promise.all(rows.map(async r => {
        let attachment = "";

        if (r.attachment_path) {
          const { data } = await client.storage.from(BUCKET)
            .createSignedUrl(r.attachment_path, 60);

          if (data?.signedUrl) {
            attachment = `<p><a href="${esc(data.signedUrl)}" target="_blank" rel="noopener">View supporting document</a></p>`;
          }
        }

        return `
          <article class="card" style="margin:10px 0">
            <span class="badge orange">PENDING</span>
            <h3>${esc(r.points)} points</h3>
            <p class="smalltext">Player ID: ${esc(r.user_id)}</p>
            <p class="smalltext">${esc(date(r.created_at))}</p>
            <p>${esc(r.note || "No reason provided")}</p>
            ${attachment}
            <div class="actions-inline">
              <button class="btn primary small" data-review="approve" data-id="${esc(r.id)}">Approve</button>
              <button class="btn small" data-review="reject" data-id="${esc(r.id)}">Reject</button>
            </div>
          </article>
        `;
      }));

      target.innerHTML = cards.join("");
    }

    function renderAdminLedger(rows) {
      const target = document.getElementById("nghAdminLedger");

      if (!rows?.length) {
        target.innerHTML = '<div class="empty">No approved point transactions yet.</div>';
        return;
      }

      target.innerHTML = rows.map(r => `
        <article class="card" style="margin:8px 0">
          <b>${r.change > 0 ? "+" : ""}${esc(r.change)} points</b>
          <p class="smalltext">Player: ${esc(r.user_id)}</p>
          <p class="smalltext">Balance after: ${esc(r.balance_after)}</p>
          <p class="smalltext">${esc(r.reason)} · ${esc(date(r.created_at))}</p>
        </article>
      `).join("");
    }

    async function refresh() {
      const { data:{session} } = await client.auth.getSession();
      userId = session?.user?.id || null;

      playerPanel.classList.toggle("hidden", !userId);
      owner = false;

      if (!userId) {
        adminPanel.classList.add("hidden");
        return;
      }

      const { data, error } = await client.rpc("is_ngh_admin");
      owner = !error && data === true;

      adminPanel.classList.toggle("hidden", !owner);

      await loadPlayer();
      if (owner) await loadAdmin();
    }

    document.getElementById("nghPointsForm").addEventListener("submit", async event => {
      event.preventDefault();
      if (!userId || busy) return;

      const message = document.getElementById("nghPointMessage");
      const button = document.getElementById("nghPointSubmit");
      const file = document.getElementById("nghPointFile").files[0];

      const type = document.getElementById("nghPointType").value;
      const points = Number(document.getElementById("nghPointAmount").value);
      const note = document.getElementById("nghPointNote").value.trim();

      if (!Number.isInteger(points) || points < 1 || points > 100000) {
        message.textContent = "Enter a valid whole number of points.";
        return;
      }

      if (file && (file.size > 5 * 1024 * 1024 ||
        !["image/jpeg","image/png","image/webp","application/pdf"].includes(file.type))) {
        message.textContent = "Choose a JPG, PNG, WEBP or PDF file up to 5 MB.";
        return;
      }

      busy = true;
      button.disabled = true;
      message.textContent = "Submitting request…";

      try {
        let path = null;

        if (file) {
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          path = `${userId}/${crypto.randomUUID()}-${safeName}`;

          const { error:uploadError } = await client.storage
            .from(BUCKET).upload(path, file, {
              contentType:file.type,
              upsert:false
            });

          if (uploadError) throw uploadError;
        }

        const { error } = await client.rpc("submit_point_adjustment", {
          p_request_type:type,
          p_points:points,
          p_note:note || null,
          p_attachment_path:path
        });

        if (error) throw error;

        message.textContent = "Request submitted. It is waiting for owner review.";
        event.currentTarget.reset();
        await refresh();

      } catch (error) {
        console.error(error);
        message.textContent = error.message || "Could not submit request.";
      } finally {
        busy = false;
        button.disabled = false;
      }
    });

    adminPanel.addEventListener("click", async event => {
      const button = event.target.closest("[data-review]");
      if (!button || !owner || button.disabled) return;

      const decision = button.dataset.review;
      const id = button.dataset.id;

      if (!confirm(decision === "approve"
        ? "Approve this points request?"
        : "Reject this points request?")) return;

      button.disabled = true;

      try {
        const { data, error } = await client.rpc("review_point_adjustment", {
          p_request_id:id,
          p_decision:decision,
          p_review_note:null
        });

        if (error) throw error;

        if (data.status === "rejected" && decision === "approve") {
          alert("Automatically rejected because the player has insufficient points.");
        } else {
          alert("Request " + data.status + ".");
        }

        await refresh();
      } catch (error) {
        alert(error.message || "Could not review request.");
        button.disabled = false;
      }
    });

    document.getElementById("nghPointsRefresh").addEventListener("click", () => {
      refresh().catch(error => console.error(error));
    });

    client.auth.onAuthStateChange(() => {
      setTimeout(() => refresh().catch(error => console.error(error)), 0);
    });

    refresh().catch(error => {
      console.error("NGH points setup error:", error);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once:true });
  } else {
    start();
  }
})();
