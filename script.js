
/* ----------------------- Constantes / Keys ----------------------- */
const CART_KEY = "brillarte_cart_v1";
const ORDERS_KEY = "brillarte_orders_v1";
const USERS_KEY = "brillarte_users_v1";
const SESSION_USER = "brillarte_session_user_v1";

/* ----------------------- Helpers (almacenamiento y util) ----------------------- */
function getCart() {
  try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch { return []; }
}
function saveCart(cart) { localStorage.setItem(CART_KEY, JSON.stringify(cart)); }
function clearCart() { localStorage.removeItem(CART_KEY); }

function getOrders() {
  try { return JSON.parse(localStorage.getItem(ORDERS_KEY)) || []; } catch { return []; }
}
function saveOrders(orders) { localStorage.setItem(ORDERS_KEY, JSON.stringify(orders)); }

function getUsers() {
  try { return JSON.parse(localStorage.getItem(USERS_KEY)) || []; } catch { return []; }
}
function saveUsers(users) { localStorage.setItem(USERS_KEY, JSON.stringify(users)); }

// session user stored in sessionStorage
function setCurrentUserSession(userObj) { sessionStorage.setItem(SESSION_USER, JSON.stringify(userObj)); }
function getCurrentUserSession() {
  try { return JSON.parse(sessionStorage.getItem(SESSION_USER)); } catch { return null; }
}
function clearCurrentUserSession() { sessionStorage.removeItem(SESSION_USER); }

/* Utilidades */
function formatNumber(n) { return Number(n).toLocaleString("es-CO"); }
function escapeHtml(str) { return String(str).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"); }

/* Hashing SHA-256 (browser crypto) */
async function sha256hex(message) {
  const enc = new TextEncoder();
  const data = enc.encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2,'0')).join('');
}

/* ----------------------- Carrito / Pedido ----------------------- */
function addToCart(name, price) {
  const cart = getCart();
  const id = Date.now() + Math.floor(Math.random()*1000);
  cart.push({ id, name, price: Number(price), qty: 1 });
  saveCart(cart);
  alert(`${name} agregado al carrito`);
  renderCartTable();
  renderOrderSummary();
}

function renderCartTable() {
  const tbody = document.getElementById("cart-items");
  if (!tbody) return;
  const cart = getCart();
  tbody.innerHTML = "";
  if (cart.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5">Tu carrito está vacío.</td></tr>`;
    const totalEl = document.getElementById("cart-total");
    if (totalEl) totalEl.textContent = "$0";
    return;
  }

  let total = 0;
  cart.forEach(item => {
    const subtotal = item.price * item.qty;
    total += subtotal;
    const tr = document.createElement("tr");
    tr.id = `cart-item-${item.id}`;
    tr.innerHTML = `
      <td>${escapeHtml(item.name)}</td>
      <td>$${formatNumber(item.price)}</td>
      <td>
        <input type="number" min="1" value="${item.qty}" data-id="${item.id}" class="qty-input" />
      </td>
      <td>$${formatNumber(subtotal)}</td>
      <td>
        <button class="btn btn-danger btn-sm" data-remove="${item.id}">Eliminar</button>
      </td>
    `;
    tbody.appendChild(tr);
  });

  const totalEl = document.getElementById("cart-total");
  if (totalEl) totalEl.textContent = `$${formatNumber(total)}`;

  // listeners
  document.querySelectorAll(".qty-input").forEach(input => {
    input.addEventListener("change", (e) => {
      const id = Number(e.target.dataset.id);
      let qty = Number(e.target.value);
      if (!qty || qty < 1) qty = 1;
      updateQuantity(id, qty);
    });
  });
  document.querySelectorAll("[data-remove]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = Number(e.target.dataset.remove);
      removeFromCart(id);
    });
  });
}

function updateQuantity(id, qty) {
  const cart = getCart();
  const idx = cart.findIndex(x => x.id === id);
  if (idx === -1) return;
  cart[idx].qty = qty;
  saveCart(cart);
  renderCartTable();
  renderOrderSummary();
}

function removeFromCart(id) {
  let cart = getCart();
  cart = cart.filter(item => item.id !== id);
  saveCart(cart);
  renderCartTable();
  renderOrderSummary();
}

function renderOrderSummary() {
  const container = document.getElementById("order-summary");
  const totalEl = document.getElementById("order-total");
  if (!container || !totalEl) return;
  const cart = getCart();
  container.innerHTML = "";
  if (cart.length === 0) {
    container.innerHTML = "<p>Tu carrito está vacío.</p>";
    totalEl.textContent = "$0";
    return;
  }
  const ul = document.createElement("ul");
  ul.className = "order-list";
  let total = 0;
  cart.forEach(item => {
    const li = document.createElement("li");
    li.innerHTML = `${escapeHtml(item.name)} - ${item.qty} x $${formatNumber(item.price)} <span class="muted">= $${formatNumber(item.price * item.qty)}</span>`;
    ul.appendChild(li);
    total += item.price * item.qty;
  });
  container.appendChild(ul);
  totalEl.textContent = `$${formatNumber(total)}`;
  return total;
}

/* Pago simulado y creación de orden */
function calculateCartTotal(cart) {
  return cart.reduce((s, it) => s + (it.price * it.qty), 0);
}
function maskCard(card) {
  const digits = (card || "").replace(/\s+/g,"");
  if (digits.length < 4) return "****";
  return "**** **** **** " + digits.slice(-4);
}

function processPayment(formData) {
  const cart = getCart();
  if (cart.length === 0) { alert("El carrito está vacío."); return false; }

  const userSession = getCurrentUserSession();
  const order = {
    id: "ORD" + Date.now(),
    date: new Date().toISOString(),
    customer: userSession ? { id: userSession.id, name: userSession.name, email: userSession.email } : { id: null, name: formData.get("fullName"), email: formData.get("email") },
    payment: { method: "Tarjeta", cardName: formData.get("cardName"), masked: maskCard(formData.get("cardNumber")) },
    items: cart,
    total: calculateCartTotal(cart)
  };

  const orders = getOrders();
  orders.push(order);
  saveOrders(orders);

  clearCart();
  renderCartTable();
  renderOrderSummary();

  alert(`Pago simulado: Pedido ${order.id} procesado. Total: $${formatNumber(order.total)}.\n(Guardado localmente en modo demo).`);
  window.location.href = "index.html";
  return true;
}

/* Validación básica de pago */
function basicPaymentValidation(formData) {
  const cardNumber = formData.get("cardNumber") || "";
  const expiry = formData.get("expiry") || "";
  const cvc = formData.get("cvc") || "";
  const digits = cardNumber.replace(/\s+/g,"");
  if (digits.length < 12) return "Número de tarjeta inválido.";
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) return "Fecha de expiración inválida. Use MM/AA.";
  if (!/^\d{3,4}$/.test(cvc)) return "CVC inválido.";
  return null;
}

/* ----------------------- Gestión de usuarios (Registro / Login / Recuperación) ----------------------- */

/* Buscar usuario por email (case-insensitive) */
function findUserByEmail(email) {
  const users = getUsers();
  return users.find(u => u.email.toLowerCase() === String(email).toLowerCase());
}

async function registerUser({ name, email, password }) {
  const users = getUsers();
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    throw new Error("Ya existe una cuenta con ese correo.");
  }
  const passwordHash = await sha256hex(password);
  const newUser = { id: Date.now(), name, email, passwordHash };
  users.push(newUser);
  saveUsers(users);
  return newUser;
}

async function loginUser({ email, password }) {
  const user = findUserByEmail(email);
  if (!user) throw new Error("Usuario no encontrado.");
  const hash = await sha256hex(password);
  if (hash !== user.passwordHash) throw new Error("Contraseña incorrecta.");
  // Guardar sesión (sessionStorage)
  const sessionObj = { id: user.id, name: user.name, email: user.email };
  setCurrentUserSession(sessionObj);
  return sessionObj;
}

function logoutUser() {
  clearCurrentUserSession();
  // opción: redirigir
  window.location.href = "index.html";
}

/* Recuperación (demo): se verifica existencia y permite cambio */
function initiatePasswordReset(email) {
  const user = findUserByEmail(email);
  if (!user) throw new Error("No existe cuenta con ese correo.");
  // En demo devolver true (en producción enviar email con token)
  return true;
}

async function completePasswordReset(email, newPassword) {
  const users = getUsers();
  const idx = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
  if (idx === -1) throw new Error("Usuario no encontrado");
  users[idx].passwordHash = await sha256hex(newPassword);
  saveUsers(users);
  return true;
}

/* Cambiar contraseña estando logueado */
async function changePasswordForCurrent(oldPassword, newPassword) {
  const session = getCurrentUserSession();
  if (!session) throw new Error("No hay usuario logueado");
  const users = getUsers();
  const idx = users.findIndex(u => u.id === session.id);
  if (idx === -1) throw new Error("Usuario no encontrado");
  const match = await sha256hex(oldPassword);
  if (match !== users[idx].passwordHash) throw new Error("Contraseña actual incorrecta");
  users[idx].passwordHash = await sha256hex(newPassword);
  saveUsers(users);
  return true;
}

/* ----------------------- Perfil: pedidos y datos ----------------------- */
function renderProfile() {
  const profileName = document.getElementById("profile-name");
  const profileEmail = document.getElementById("profile-email");
  const ordersContainer = document.getElementById("profile-orders");

  const session = getCurrentUserSession();
  if (!session) {
    if (profileName) profileName.textContent = "Invitado";
    if (profileEmail) profileEmail.textContent = "-";
    if (ordersContainer) ordersContainer.innerHTML = "<p>No hay pedidos para mostrar (inicie sesión para ver su historial).</p>";
    return;
  }
  if (profileName) profileName.textContent = session.name;
  if (profileEmail) profileEmail.textContent = session.email;

  // Obtener órdenes del usuario (filtrar por customer.id si está en la orden)
  const orders = getOrders().filter(o => o.customer && o.customer.id === session.id);
  if (!ordersContainer) return;
  ordersContainer.innerHTML = "";
  if (orders.length === 0) {
    ordersContainer.innerHTML = "<p>No hay pedidos registrados para este usuario.</p>";
    return;
  }

  // listar órdenes
  orders.sort((a,b) => (a.date < b.date ? 1 : -1));
  orders.forEach(order => {
    const div = document.createElement("div");
    div.className = "order-card";
    div.innerHTML = `
      <h4>Pedido ${escapeHtml(order.id)}</h4>
      <p><strong>Fecha:</strong> ${new Date(order.date).toLocaleString()}</p>
      <p><strong>Total:</strong> $${formatNumber(order.total)}</p>
      <details>
        <summary>Ver ítems (${order.items.length})</summary>
        <ul>
          ${order.items.map(it => `<li>${escapeHtml(it.name)} — ${it.qty} x $${formatNumber(it.price)} = $${formatNumber(it.qty*it.price)}</li>`).join("")}
        </ul>
      </details>
    `;
    ordersContainer.appendChild(div);
  });
}

/* ----------------------- Event wiring (DOM) ----------------------- */
document.addEventListener("DOMContentLoaded", function() {
  // Render carrito si existe tabla
  renderCartTable();
  // Render order summary si existe
  renderOrderSummary();
  // Render profile if on profile page
  if (document.getElementById("profile-section")) {
    renderProfile();
    // logout button if exists
    const logoutBtn = document.getElementById("btn-logout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function() {
        logoutUser();
      });
    }
    // change password form on profile
    const changeForm = document.getElementById("changePasswordForm");
    if (changeForm) {
      changeForm.addEventListener("submit", async function(e){
        e.preventDefault();
        try {
          const oldP = document.getElementById("oldPassword").value;
          const newP = document.getElementById("newPasswordProf").value;
          const newP2 = document.getElementById("newPasswordProf2").value;
          if (!oldP || !newP || !newP2) { alert("Complete todos los campos"); return; }
          if (newP !== newP2) { alert("Las nuevas contraseñas no coinciden"); return; }
          await changePasswordForCurrent(oldP, newP);
          alert("Contraseña cambiada con éxito");
          changeForm.reset();
        } catch (err) {
          alert(err.message || err);
        }
      });
    }
  }

  /* --- Hook up login/register/recover forms if present on the page --- */

  // Login form (if exists on page)
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    loginForm.addEventListener("submit", async function(e){
      e.preventDefault();
      const email = document.getElementById("loginEmail").value.trim();
      const pass = document.getElementById("loginPassword").value;
      if (!email || !pass) { alert("Complete todos los campos"); return; }
      try {
        await loginUser({ email, password: pass });
        alert("Inicio de sesión exitoso");
        window.location.href = "index.html";
      } catch (err) { alert(err.message || err); }
    });
  }

  // Register form
  const regForm = document.getElementById("regForm");
  if (regForm) {
    regForm.addEventListener("submit", async function(e){
      e.preventDefault();
      const name = document.getElementById("regName").value.trim();
      const email = document.getElementById("regEmail").value.trim().toLowerCase();
      const pass = document.getElementById("regPassword").value;
      const pass2 = document.getElementById("regPassword2").value;
      if (!name || !email || !pass || !pass2) { alert("Complete todos los campos"); return; }
      if (pass !== pass2) { alert("Las contraseñas no coinciden"); return; }
      if (pass.length < 6) { alert("La contraseña debe tener al menos 6 caracteres."); return; }
      try {
        await registerUser({ name, email, password: pass });
        alert("Registro exitoso. Inicie sesión.");
        window.location.href = "login.html";
      } catch (err) { alert(err.message || err); }
    });
  }

  // Recover (request) form
  const requestResetForm = document.getElementById("requestResetForm");
  if (requestResetForm) {
    requestResetForm.addEventListener("submit", function(e){
      e.preventDefault();
      const email = document.getElementById("resetEmail").value.trim().toLowerCase();
      if (!email) { alert("Ingrese correo"); return; }
      try {
        initiatePasswordReset(email);
        // In demo, show the reset form area (if present)
        const resetArea = document.getElementById("doResetForm");
        if (resetArea) {
          document.getElementById("message").textContent = "Correo encontrado. Complete la nueva contraseña abajo.";
          requestResetForm.classList.add("hidden");
          resetArea.classList.remove("hidden");
          // Save the email to hidden input if present
          const hidden = document.getElementById("resetTargetEmail");
          if (hidden) hidden.value = email;
        } else {
          alert("Se envió un correo (modo demo). Revise instrucciones en pantalla.");
        }
      } catch (err) {
        alert(err.message || err);
      }
    });
  }

  // Do reset form (actualizar contraseña)
  const doResetForm = document.getElementById("doResetForm");
  if (doResetForm) {
    doResetForm.addEventListener("submit", async function(e){
      e.preventDefault();
      const email = document.getElementById("resetTargetEmail") ? document.getElementById("resetTargetEmail").value : document.getElementById("resetEmail").value.trim().toLowerCase();
      const p1 = document.getElementById("newPassword") ? document.getElementById("newPassword").value : null;
      const p2 = document.getElementById("newPassword2") ? document.getElementById("newPassword2").value : null;
      if (!email || !p1 || !p2) { alert("Complete todos los campos"); return; }
      if (p1 !== p2) { alert("Las contraseñas no coinciden"); return; }
      try {
        await completePasswordReset(email, p1);
        alert("Contraseña actualizada correctamente. Inicie sesión.");
        window.location.href = "login.html";
      } catch (err) { alert(err.message || err); }
    });
  }

  // Checkout form (payment)
  const checkoutForm = document.getElementById("checkout-form");
  if (checkoutForm) {
    checkoutForm.addEventListener("submit", function(ev) {
      ev.preventDefault();
      const formData = new FormData(checkoutForm);
      const required = ["fullName","email","address","city","cardName","cardNumber","expiry","cvc"];
      for (let k of required) {
        if (!formData.get(k) || String(formData.get(k)).trim() === "") {
          alert("Por favor complete todos los campos requeridos.");
          return;
        }
      }
      const err = basicPaymentValidation(formData);
      if (err) { alert(err); return; }
      processPayment(formData);
    });
  }
}); // DOMContentLoaded end
