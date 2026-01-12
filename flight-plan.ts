(() => {
    type Days = "Mon" | "Tue" | "Wed" | "Thu" | "Fri" | "Sat" | "Sun";
  
    type Flight = {
      id: string;
      flightDate: string;
      flightTime: string;
      isRecurrent: boolean;
      days: Days[]; 
      effectiveStart: string;
      effectiveEnd: string;  
      flightNo: string;
      startLocation: string;
      destination: string;
      aircraft: string;
      capacity: number;
    };
  
    const STORAGE_KEY = "flight_plans_v1";
  
    function uid(): string {
      const c = (crypto as any);
      return c?.randomUUID ? c.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    }
  
    function $(id: string): HTMLElement {
      const el = document.getElementById(id);
      if (!el) throw new Error("Missing element: " + id);
      return el;
    }
  
    function loadFlights(): Flight[] {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return seedFlights();
      try {
        const parsed = JSON.parse(raw) as Flight[];
        return Array.isArray(parsed) ? parsed : seedFlights();
      } catch {
        return seedFlights();
      }
    }
  
    function saveFlights(flights: Flight[]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(flights));
    }
  
    function seedFlights(): Flight[] {
      const today = new Date().toISOString().slice(0, 10);
  
      const sample: Flight[] = [
        {
          id: uid(),
          flightDate: today,
          flightTime: "10:30",
          isRecurrent: true,
          days: ["Mon", "Wed", "Fri"],
          effectiveStart: today,
          effectiveEnd: "",
          flightNo: "ME201",
          startLocation: "BEY",
          destination: "DXB",
          aircraft: "A320",
          capacity: 180,
        },
        {
          id: uid(),
          flightDate: today,
          flightTime: "18:15",
          isRecurrent: false,
          days: [],
          effectiveStart: "",
          effectiveEnd: "",
          flightNo: "ME404",
          startLocation: "BEY",
          destination: "CDG",
          aircraft: "A321",
          capacity: 200,
        },
      ];
  
      saveFlights(sample);
      return sample;
    }
  
    function escapeHtml(s: string): string {
      return s.replace(/[&<>"']/g, (c) => {
        switch (c) {
          case "&": return "&amp;";
          case "<": return "&lt;";
          case ">": return "&gt;";
          case '"': return "&quot;";
          case "'": return "&#39;";
          default: return c;
        }
      });
    }
  
    let flights: Flight[] = loadFlights();
    let editingId: string | null = null;
  
    const modalOverlay = $("modalOverlay");
    const modalTitle = $("modalTitle") as HTMLHeadingElement;
    const closeModalBtn = $("closeModalBtn") as HTMLButtonElement;
    const cancelBtn = $("cancelBtn") as HTMLButtonElement;
    const newBtn = $("newBtn") as HTMLButtonElement;
  
    const flightForm = $("flightForm") as HTMLFormElement;
    const flightDate = $("flightDate") as HTMLInputElement;
    const flightTime = $("flightTime") as HTMLInputElement;
    const isRecurrent = $("isRecurrent") as HTMLInputElement;
    const effectiveStart = $("effectiveStart") as HTMLInputElement;
    const effectiveEnd = $("effectiveEnd") as HTMLInputElement;
    const flightNo = $("flightNo") as HTMLInputElement;
    const startLocation = $("startLocation") as HTMLInputElement;
    const destination = $("destination") as HTMLInputElement;
    const aircraft = $("aircraft") as HTMLInputElement;
    const capacity = $("capacity") as HTMLInputElement;
  
    const flightsGrid = $("flightsGrid");
  
    function openModal(title: string) {
      modalTitle.textContent = title;
      modalOverlay.classList.remove("hidden");
    }
  
    function closeModal() {
      modalOverlay.classList.add("hidden");
      editingId = null;
      flightForm.reset();
      clearDaysSelection();
    }
  
    function getSelectedDays(): Days[] {
      const dayInputs = Array.from(document.querySelectorAll<HTMLInputElement>("#daysRow input[type='checkbox']"));
      return dayInputs.filter(d => d.checked).map(d => d.value as Days);
    }
  
    function setSelectedDays(days: Days[]) {
      const set = new Set(days);
      const dayInputs = Array.from(document.querySelectorAll<HTMLInputElement>("#daysRow input[type='checkbox']"));
      dayInputs.forEach(d => (d.checked = set.has(d.value as Days)));
    }
  
    function clearDaysSelection() {
      setSelectedDays([]);
    }
  
    function validateRecurrentRules(f: Flight): string | null {
      if (f.isRecurrent) {
        if (f.days.length === 0) return "If recurrent is checked, please select at least one day.";
        if (f.effectiveStart && f.effectiveEnd && f.effectiveStart > f.effectiveEnd) {
          return "Effective Start Date must be before Effective End Date.";
        }
      }
      return null;
    }
  
    function render() {
      flightsGrid.innerHTML = "";
  
      if (flights.length === 0) {
        flightsGrid.innerHTML = `<div class="flightCard"><p style="margin:0;opacity:.9">No flights yet. Click <b>New</b>.</p></div>`;
        return;
      }
  
      const sorted = [...flights].sort((a, b) => {
        const da = (a.flightDate + "T" + a.flightTime);
        const db = (b.flightDate + "T" + b.flightTime);
        return da.localeCompare(db);
      });
  
      for (const f of sorted) {
        const daysText = f.days.length ? f.days.join(", ") : "-";
        const recurrentText = f.isRecurrent ? "Yes" : "No";
        const effStart = f.effectiveStart || "-";
        const effEnd = f.effectiveEnd || "-";
  
        const card = document.createElement("div");
        card.className = "flightCard";
  
        card.innerHTML = `
          <div class="flightTop">
            <div>
              <h3 class="flightTitle">${escapeHtml(f.flightNo)} — ${escapeHtml(f.startLocation)} ➜ ${escapeHtml(f.destination)}</h3>
              <div class="badge">${escapeHtml(f.flightDate)} @ ${escapeHtml(f.flightTime)}</div>
            </div>
            <div class="badge">Recurrent: ${recurrentText}</div>
          </div>
  
          <div class="kv">
            <div><b>Which days:</b> ${escapeHtml(daysText)}</div>
            <div><b>Aircraft:</b> ${escapeHtml(f.aircraft)}</div>
            <div><b>Effective start:</b> ${escapeHtml(effStart)}</div>
            <div><b>Effective end:</b> ${escapeHtml(effEnd)}</div>
            <div><b>Capacity:</b> ${String(f.capacity)}</div>
            <div><b>Date/Time:</b> ${escapeHtml(f.flightDate)} ${escapeHtml(f.flightTime)}</div>
          </div>
  
          <div class="cardActions">
            <button class="secondaryBtn" data-action="edit" data-id="${f.id}">Edit</button>
            <button class="dangerBtn" data-action="delete" data-id="${f.id}">Delete</button>
          </div>
        `;
  
        flightsGrid.appendChild(card);
      }
    }
  
    function openNew() {
      editingId = null;
      flightForm.reset();
      clearDaysSelection();
      openModal("New Flight");
    }
  
    function openEdit(id: string) {
      const f = flights.find(x => x.id === id);
      if (!f) return;
  
      editingId = id;
      flightDate.value = f.flightDate;
      flightTime.value = f.flightTime;
      isRecurrent.checked = f.isRecurrent;
      effectiveStart.value = f.effectiveStart || "";
      effectiveEnd.value = f.effectiveEnd || "";
      flightNo.value = f.flightNo;
      startLocation.value = f.startLocation;
      destination.value = f.destination;
      aircraft.value = f.aircraft;
      capacity.value = String(f.capacity);
      setSelectedDays(f.days);
  
      openModal("Edit Flight");
    }
  
    function deleteFlight(id: string) {
      const f = flights.find(x => x.id === id);
      if (!f) return;
  
      const ok = confirm(`Delete flight ${f.flightNo} (${f.startLocation} ➜ ${f.destination})?`);
      if (!ok) return;
  
      flights = flights.filter(x => x.id !== id);
      saveFlights(flights);
      render();
    }
  
    function upsertFlight(data: Omit<Flight, "id">, id?: string) {
      if (id) {
        flights = flights.map(f => (f.id === id ? { ...f, ...data } : f));
      } else {
        flights = [{ id: uid(), ...data }, ...flights];
      }
      saveFlights(flights);
      render();
    }
    newBtn.addEventListener("click", openNew);
    closeModalBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);
  
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  
    flightsGrid.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest("button");
      if (!btn) return;
  
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      if (!action || !id) return;
  
      if (action === "edit") openEdit(id);
      if (action === "delete") deleteFlight(id);
    });
  
    flightForm.addEventListener("submit", (e) => {
      e.preventDefault();
  
      const data: Omit<Flight, "id"> = {
        flightDate: flightDate.value,
        flightTime: flightTime.value,
        isRecurrent: isRecurrent.checked,
        days: getSelectedDays(),
        effectiveStart: effectiveStart.value,
        effectiveEnd: effectiveEnd.value,
        flightNo: flightNo.value.trim(),
        startLocation: startLocation.value.trim(),
        destination: destination.value.trim(),
        aircraft: aircraft.value.trim(),
        capacity: Number(capacity.value),
      };
  
      const err = validateRecurrentRules({ id: "tmp", ...data });
      if (err) {
        alert(err);
        return;
      }
  
      if (!data.flightNo || !data.startLocation || !data.destination || !data.aircraft || !data.flightDate || !data.flightTime) {
        alert("Please fill all required fields.");
        return;
      }
  
      if (!Number.isFinite(data.capacity) || data.capacity <= 0) {
        alert("Capacity must be a number greater than 0.");
        return;
      }
  
      upsertFlight(data, editingId ?? undefined);
      closeModal();
    });
    render();
  })();
  