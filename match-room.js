
/* NEPAL GAMING HUB - Secure Match Room */
(() => {
  "use strict";

  const start = () => {
    const db = window.nghDb;
    const adminSection = document.getElementById("admin");
    const matchesSection = document.getElementById("matches");

    if (!db || !adminSection || !matchesSection) return;

    const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({
      "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
    }[ch]));

    const fmt = value => {
      if (!value) return "To be announced";
      return new Date(value).toLocaleString("en-NP", {
        dateStyle:"medium",
        timeStyle:"short",
        timeZone:"Asia/Kathmandu"
      }) + " NPT";
    };

    const adminPanel = document.createElement("section");
    adminPanel.className = "panel admin-section";
    adminPanel.id = "nghRoomAdminPanel";
    adminPanel.innerHTML = `
      <h3>🔐 Live Match Room</h3>
      <p class="smalltext">Add or update a tournament room. Only approved players can view its credentials.</p>
      <form id="nghRoomForm" class="formgrid">
        <div class="field full">
          <label for="nghRoomTournament">Tournament</label>
          <select id="nghRoomTournament" required></select>
        </div>
        <div class="field">
          <label for="nghRoomId">Room ID</label>
          <input id="nghRoomId" maxlength="80" required autocomplete="off">
        </div>
        <div class="field">
          <label for="nghRoomPassword">Room password</label>
          <input id="nghRoomPassword" maxlength="80" required autocomplete="off">
        </div>
        <div class="field full">
          <label for="nghRoomTime">Match date and time (Nepal time)</label>
          <input id="nghRoomTime" type="datetime-local">
        </div>
        <div class="field full">
          <label for="nghRoomInstructions">Player instructions (optional)</label>
          <textarea id="nghRoomInstructions" rows="2" maxlength="500"></textarea>
        </div>
        <div class="full">
          <button class="btn primary" type="submit">Save match room</button>
          <p id="nghRoomAdminStatus" class="smalltext" aria-live="polite"></p>
        </div>
      </form>
      <div class="notice">Use test credentials while checking this feature. Never post room credentials publicly.</div>
    `;
    adminSection.appendChild(adminPanel);

    const playerPanel = document.createElement("section");
    playerPanel.className = "panel";
    playerPanel.id = "nghPlayerRooms";
    playerPanel.innerHTML = `
      <div class="sectionhead">
        <div><div class="eyebrow">APPROVED PLAYERS</div><h2>My Match Rooms</h2></div>
      </div>
      <div id="nghPlayerRoomList" class="muted">Sign in to check available match rooms.</div>
    `;
    matchesSection.appendChild(playerPanel);

    let isOwner = false;
    let signedIn = false;

    async function loadTournamentOptions() {
      const select = document.getElementById("nghRoomTournament");
      const status = document.getElementById("nghRoomAdminStatus");

      const { data, error } = await db.from("tournaments")
        .select("id,title,status")
        .order("created_at", { ascending:false });

      if (error) {
        status.textContent = "Could not load tournaments: " + error.message;
        return;
      }

      select.innerHTML = (data || []).map(t =>
        `<option value="${esc(t.id)}">${esc(t.title)} (${esc(t.status)})</option>`
      ).join("");

      if (!data?.length) {
        select.innerHTML = '<option value="">Create a tournament first</option>';
      }
    }

    async function loadPlayerRooms() {
      const target = document.getElementById("nghPlayerRoomList");

      if (!signedIn) {
        target.textContent = "Sign in to check available match rooms.";
        return;
      }

      target.textContent = "Checking approved tournament rooms…";

      const { data, error } = await db.from("match_rooms")
        .select("id,room_id,room_password,scheduled_at,instructions,tournaments(title,status)")
        .order("scheduled_at", { ascending:true, nullsFirst:false });

      if (error) {
        target.textContent = "Match rooms could not be loaded: " + error.message;
        return;
      }

      if (!data?.length) {
        target.innerHTML = '<div class="empty">No match rooms are available yet. Room details appear after your registration is approved and the tournament is published or live.</div>';
        return;
      }

      target.innerHTML = data.map(room => `
        <article class="card" style="margin:12px 0">
          <span class="badge orange">APPROVED PLAYER ACCESS</span>
          <h3>${esc(room.tournaments?.title || "Tournament")}</h3>
          <p class="smalltext">Match time: ${esc(fmt(room.scheduled_at))}</p>
          <p><b>Room ID:</b> <code>${esc(room.room_id)}</code></p>
          <p><b>Room password:</b> <code>${esc(room.room_password)}</code></p>
          ${room.instructions ? `<p class="muted">${esc(room.instructions)}</p>` : ""}
        </article>
      `).join("");
    }

    async function refresh() {
      const { data:{session} } = await db.auth.getSession();
      signedIn = Boolean(session?.user);
      isOwner = false;

      if (signedIn) {
        const { data, error } = await db.rpc("is_ngh_admin");
        isOwner = !error && data === true;
      }

      adminPanel.classList.toggle("hidden", !isOwner);

      if (isOwner) await loadTournamentOptions();
      await loadPlayerRooms();
    }

    document.getElementById("nghRoomForm").addEventListener("submit", async event => {
      event.preventDefault();
      if (!isOwner) return;

      const status = document.getElementById("nghRoomAdminStatus");
      const tournamentId = document.getElementById("nghRoomTournament").value;

      if (!tournamentId) {
        status.textContent = "Choose a tournament first.";
        return;
      }

      const localTime = document.getElementById("nghRoomTime").value;

      const payload = {
        tournament_id: tournamentId,
        room_id: document.getElementById("nghRoomId").value.trim(),
        room_password: document.getElementById("nghRoomPassword").value.trim(),
        scheduled_at: localTime ? new Date(localTime).toISOString() : null,
        instructions: document.getElementById("nghRoomInstructions").value.trim() || null,
        updated_at: new Date().toISOString()
      };

      if (!payload.room_id || !payload.room_password) {
        status.textContent = "Enter both the room ID and room password.";
        return;
      }

      const submit = event.currentTarget.querySelector('button[type="submit"]');
      submit.disabled = true;
      status.textContent = "Saving securely…";

      const { error } = await db.from("match_rooms")
        .upsert(payload, { onConflict:"tournament_id" });

      submit.disabled = false;

      if (error) {
        status.textContent = "Could not save room: " + error.message;
        return;
      }

      status.textContent = "Match room saved.";
      await loadPlayerRooms();
    });

    db.auth.onAuthStateChange(() => {
      setTimeout(() => refresh().catch(error => {
        console.error("NGH match room refresh failed:", error);
      }), 0);
    });

    refresh().catch(error => {
      console.error("NGH match room setup failed:", error);
      document.getElementById("nghPlayerRoomList").textContent =
        "Match room feature could not start. Refresh the page.";
    });
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once:true });
  } else {
    start();
  }
})();
