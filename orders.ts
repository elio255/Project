(() => {
    type Flight = {
      id: string;
      flightDate: string;
      flightTime: string;
      flightNo: string;
      startLocation: string;
      destination: string;
      aircraft: string;
      capacity: number;
      isRecurrent: boolean;
      days: string[];
      effectiveStart: string;
      effectiveEnd: string;
    };
  
    type Order = {
      id: string;
      orderDate: string;
      deliveryDate: string;
      item: string;
      quantity: number;
      comments: string;
      flightIds: string[];
      orderById: string;
      orderByName: string;
    };
  
    type ApiUser = {
      id: number;
      name: string;
    };
  
    const FLIGHTS_KEY = "flight_plans_v1";
    const ORDERS_KEY = "orders_v1";
    const USERS_API = "https://jsonplaceholder.typicode.com/users";
  
    const LEBANESE_FOODS: string[] = [
      "Kafta",
      "Shish Taouk",
      "Kibbeh",
      "Kibbeh Nayyeh",
      "Tabbouleh",
      "Fattoush",
      "Hummus",
      "Moutabbal",
      "Falafel",
      "Manoushe Zaatar",
      "Manoushe Jebneh",
      "Sfiha",
      "Warak Enab",
      "Mjadara",
      "Foul",
      "Shawarma",
      "Baklava",
    ];
  
    function uid(): string {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const c = (crypto as any);
      return c?.randomUUID ? c.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);
    }
  
    function $(id: string): HTMLElement {
      const el = document.getElementById(id);
      if (!el) throw new Error("Missing element: " + id);
      return el;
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
  
    function loadFlights(): Flight[] {
      const raw = localStorage.getItem(FLIGHTS_KEY);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw) as Flight[];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
  
    function loadOrders(): Order[] {
      const raw = localStorage.getItem(ORDERS_KEY);
      if (!raw) return [];
      try {
        const parsed = JSON.parse(raw) as Order[];
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
  
    function saveOrders(orders: Order[]) {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    }
  
    let flights: Flight[] = loadFlights();
    let orders: Order[] = loadOrders();
    let editingId: string | null = null;
  
    // UI elements
    const ordersGrid = $("ordersGrid");
    const newOrderBtn = $("newOrderBtn") as HTMLButtonElement;
  
    const modalOverlay = $("modalOverlay");
    const modalTitle = $("modalTitle") as HTMLHeadingElement;
    const closeModalBtn = $("closeModalBtn") as HTMLButtonElement;
    const cancelBtn = $("cancelBtn") as HTMLButtonElement;
  
    const orderForm = $("orderForm") as HTMLFormElement;
    const orderDate = $("orderDate") as HTMLInputElement;
    const deliveryDate = $("deliveryDate") as HTMLInputElement;
    const itemEl = $("item") as HTMLSelectElement;
    const quantity = $("quantity") as HTMLInputElement;
    const orderBySelect = $("orderBy") as HTMLSelectElement;
    const comments = $("comments") as HTMLTextAreaElement;
    const flightsPicker = $("flightsPicker");
  
    // Store loaded users in memory for display if needed later
    let apiUsers: ApiUser[] = [];
  
    function populateFoodDropdown() {
      itemEl.innerHTML = "";
  
      const placeholder = document.createElement("option");
      placeholder.value = "";
      placeholder.textContent = "Select an item...";
      placeholder.disabled = true;
      placeholder.selected = true;
      itemEl.appendChild(placeholder);
  
      for (const food of LEBANESE_FOODS) {
        const opt = document.createElement("option");
        opt.value = food;
        opt.textContent = food;
        itemEl.appendChild(opt);
      }
    }
  
    async function loadUsersFromApi() {
      orderBySelect.innerHTML = "";
  
      const loading = document.createElement("option");
      loading.value = "";
      loading.textContent = "Loading names...";
      loading.disabled = true;
      loading.selected = true;
      orderBySelect.appendChild(loading);
  
      try {
        const res = await fetch(USERS_API);
        if (!res.ok) throw new Error("API error: " + res.status);
  
        const users = (await res.json()) as ApiUser[];
        apiUsers = Array.isArray(users) ? users : [];
  
        orderBySelect.innerHTML = "";
  
        const placeholder = document.createElement("option");
        placeholder.value = "";
        placeholder.textContent = "Select person...";
        placeholder.disabled = true;
        placeholder.selected = true;
        orderBySelect.appendChild(placeholder);
  
        for (const u of apiUsers) {
          const opt = document.createElement("option");
          opt.value = String(u.id);
          opt.textContent = u.name;
          orderBySelect.appendChild(opt);
        }
      } catch (err) {
        console.error(err);
        orderBySelect.innerHTML = "";
  
        const failed = document.createElement("option");
        failed.value = "";
        failed.textContent = "Failed to load users";
        failed.disabled = true;
        failed.selected = true;
        orderBySelect.appendChild(failed);
      }
    }
  
    function openModal(title: string) {
      modalTitle.textContent = title;
      modalOverlay.classList.remove("hidden");
    }
  
    function closeModal() {
      modalOverlay.classList.add("hidden");
      editingId = null;
      orderForm.reset();
      clearFlightSelection();
      populateFoodDropdown();
      // keep users dropdown as-is (already loaded) but reset selection:
      if (orderBySelect.options.length > 0) orderBySelect.selectedIndex = 0;
    }
  
    function renderFlightsPicker() {
      flightsPicker.innerHTML = "";
  
      if (flights.length === 0) {
        flightsPicker.innerHTML =
          `<div style="opacity:.9">No flights found. Create flights first in <b>Flight Plan</b>.</div>`;
        return;
      }
  
      const sorted = [...flights].sort((a, b) => {
        const da = (a.flightDate + "T" + a.flightTime);
        const db = (b.flightDate + "T" + b.flightTime);
        return da.localeCompare(db);
      });
  
      for (const f of sorted) {
        const row = document.createElement("label");
        row.className = "pickerItem";
        row.innerHTML = `
          <input type="checkbox" value="${escapeHtml(f.id)}" />
          <div>
            <div><b>${escapeHtml(f.flightNo)}</b> — ${escapeHtml(f.startLocation)} ➜ ${escapeHtml(f.destination)}</div>
            <div style="opacity:.85">${escapeHtml(f.flightDate)} ${escapeHtml(f.flightTime)} • ${escapeHtml(f.aircraft)} • cap ${String(f.capacity)}</div>
          </div>
        `;
        flightsPicker.appendChild(row);
      }
    }
  
    function getSelectedFlightIds(): string[] {
      const inputs = Array.from(flightsPicker.querySelectorAll<HTMLInputElement>("input[type='checkbox']"));
      return inputs.filter(i => i.checked).map(i => i.value);
    }
  
    function setSelectedFlightIds(ids: string[]) {
      const set = new Set(ids);
      const inputs = Array.from(flightsPicker.querySelectorAll<HTMLInputElement>("input[type='checkbox']"));
      inputs.forEach(i => (i.checked = set.has(i.value)));
    }
  
    function clearFlightSelection() {
      setSelectedFlightIds([]);
    }
  
    function flightLabelById(id: string): string {
      const f = flights.find(x => x.id === id);
      if (!f) return "Unknown flight";
      return `${f.flightNo} (${f.startLocation} ➜ ${f.destination}) ${f.flightDate} ${f.flightTime}`;
    }
  
    function renderOrders() {
      ordersGrid.innerHTML = "";
  
      if (orders.length === 0) {
        const msg = flights.length === 0
          ? "No flights found. Create flights first in Flight Plan."
          : "No orders yet. Click New.";
        ordersGrid.innerHTML = `<div class="orderCard"><p style="margin:0;opacity:.9">${msg}</p></div>`;
        return;
      }
  
      const sorted = [...orders].sort((a, b) => a.orderDate.localeCompare(b.orderDate));
  
      for (const o of sorted) {
        const assigned = o.flightIds.length
          ? o.flightIds.map(flightLabelById).map(escapeHtml).join("<br/>")
          : "-";
  
        const card = document.createElement("div");
        card.className = "orderCard";
  
        card.innerHTML = `
          <div class="orderTop">
            <div>
              <h3 class="orderTitle">${escapeHtml(o.item)} × ${String(o.quantity)}</h3>
              <div class="badge">Order: ${escapeHtml(o.orderDate)} • Delivery: ${escapeHtml(o.deliveryDate)}</div>
            </div>
            <div class="badge">${escapeHtml(o.flightIds.length ? "Assigned" : "Unassigned")}</div>
          </div>
  
          <div class="kv">
            <div><b>Item:</b> ${escapeHtml(o.item)}</div>
            <div><b>Qty:</b> ${String(o.quantity)}</div>
            <div><b>Ordered by:</b> ${escapeHtml(o.orderByName || "-")}</div>
            <div><b>Order date:</b> ${escapeHtml(o.orderDate)}</div>
            <div><b>Delivery date:</b> ${escapeHtml(o.deliveryDate)}</div>
            <div style="grid-column:1 / -1"><b>Assigned flight(s):</b><br/>${assigned}</div>
            <div style="grid-column:1 / -1"><b>Comments:</b> ${escapeHtml(o.comments || "-")}</div>
          </div>
  
          <div class="cardActions">
            <button class="secondaryBtn" data-action="edit" data-id="${o.id}">Edit</button>
            <button class="dangerBtn" data-action="delete" data-id="${o.id}">Delete</button>
          </div>
        `;
  
        ordersGrid.appendChild(card);
      }
    }
  
    function openNew() {
      if (flights.length === 0) {
        alert("Create flights first in Flight Plan, then you can assign orders.");
        return;
      }
  
      editingId = null;
      orderForm.reset();
      clearFlightSelection();
      populateFoodDropdown();
  
      const today = new Date().toISOString().slice(0, 10);
      orderDate.value = today;
      deliveryDate.value = today;
  
      // Reset Ordered by to placeholder if loaded
      if (orderBySelect.options.length > 0) orderBySelect.selectedIndex = 0;
  
      openModal("New Order");
    }
  
    function openEdit(id: string) {
      const o = orders.find(x => x.id === id);
      if (!o) return;
  
      editingId = id;
  
      orderDate.value = o.orderDate;
      deliveryDate.value = o.deliveryDate;
  
      populateFoodDropdown();
      itemEl.value = o.item;
  
      quantity.value = String(o.quantity);
      comments.value = o.comments || "";
  
      setSelectedFlightIds(o.flightIds);
  
      // Set Ordered by
      // (If API failed, the dropdown might not contain the value; that's ok.)
      orderBySelect.value = o.orderById || "";
  
      openModal("Edit Order");
    }
  
    function deleteOrder(id: string) {
      const o = orders.find(x => x.id === id);
      if (!o) return;
  
      const ok = confirm(`Delete order "${o.item}"?`);
      if (!ok) return;
  
      orders = orders.filter(x => x.id !== id);
      saveOrders(orders);
      renderOrders();
    }
  
    function upsertOrder(data: Omit<Order, "id">, id?: string) {
      if (id) {
        orders = orders.map(o => (o.id === id ? { ...o, ...data } : o));
      } else {
        orders = [{ id: uid(), ...data }, ...orders];
      }
      saveOrders(orders);
      renderOrders();
    }
  
    // Events
    newOrderBtn.addEventListener("click", openNew);
    closeModalBtn.addEventListener("click", closeModal);
    cancelBtn.addEventListener("click", closeModal);
  
    modalOverlay.addEventListener("click", (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  
    ordersGrid.addEventListener("click", (e) => {
      const target = e.target as HTMLElement;
      const btn = target.closest("button");
      if (!btn) return;
  
      const action = btn.getAttribute("data-action");
      const id = btn.getAttribute("data-id");
      if (!action || !id) return;
  
      if (action === "edit") openEdit(id);
      if (action === "delete") deleteOrder(id);
    });
  
    orderForm.addEventListener("submit", (e) => {
      e.preventDefault();
  
      const selectedFlightIds = getSelectedFlightIds();
      if (flights.length > 0 && selectedFlightIds.length === 0) {
        alert("Please assign this order to at least one flight.");
        return;
      }
  
      if (!orderBySelect.value) {
        alert("Please select Ordered by.");
        return;
      }
  
      const selectedUser = orderBySelect.selectedOptions[0];
  
      const data: Omit<Order, "id"> = {
        orderDate: orderDate.value,
        deliveryDate: deliveryDate.value,
        item: itemEl.value.trim(),
        quantity: Number(quantity.value),
        comments: comments.value.trim(),
        flightIds: selectedFlightIds,
        orderById: orderBySelect.value,
        orderByName: selectedUser?.textContent || "",
      };
  
      if (!data.orderDate || !data.deliveryDate || !data.item) {
        alert("Please fill all required fields.");
        return;
      }
  
      if (!Number.isFinite(data.quantity) || data.quantity <= 0) {
        alert("Quantity must be a number greater than 0.");
        return;
      }
  
      upsertOrder(data, editingId ?? undefined);
      closeModal();
    });
  
    // Initial
    populateFoodDropdown();
    loadUsersFromApi();
    renderFlightsPicker();
    renderOrders();
  })();
  