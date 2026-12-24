(() => {
  "use strict";

  // =====================================
  // SUPABASE CONFIGURATION
  // =====================================

  const cfg = window.JO_CONFIG || {};

  const ready =
    cfg.SUPABASE_URL?.startsWith("https://") &&
    cfg.SUPABASE_ANON_KEY &&
    !/YOUR_|PLACEHOLDER/i.test(cfg.SUPABASE_ANON_KEY);

  const db = ready && window.supabase
    ? window.supabase.createClient(
        cfg.SUPABASE_URL,
        cfg.SUPABASE_ANON_KEY
      )
    : null;

  const $ = selector => document.querySelector(selector);

  // =====================================
  // DOM ELEMENT CHECK
  // =====================================

  function requiredElement(selector) {
    const element = $(selector);

    if (!element) {
      console.error(`Missing HTML element: ${selector}`);
    }

    return element;
  }

  // =====================================
  // CATEGORIES
  // =====================================

  const categories = [
    ["Shirts", "👔"],
    ["T-Shirts", "👕"],
    ["Trousers", "👖"],
    ["Joggers", "🏃"],
    ["Hoodies", "🧥"],
    ["Jackets", "🧥"],
    ["Sweaters", "🧶"],
    ["Shoes", "👟"],
    ["Tracksuits", "🥋"],
    ["Formal Wear", "🤵"],
    ["Accessories", "🧢"],
    ["Shorts", "🩳"]
  ];

  // =====================================
  // APPLICATION DATA
  // =====================================

  let products = [];
  let selected = null;

  let cart = [];

  try {
    const savedCart = JSON.parse(
      localStorage.getItem("jf_cart") || "[]"
    );

    cart = Array.isArray(savedCart) ? savedCart : [];
  } catch (error) {
    cart = [];
    localStorage.removeItem("jf_cart");
  }

  // =====================================
  // HELPERS
  // =====================================

  const money = amount =>
    `${Number(amount || 0).toLocaleString()} ETB`;

  const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));

  function toast(message) {
    const element = document.createElement("div");

    element.textContent = message;

    element.style.cssText = `
      position:fixed;
      z-index:9999;
      bottom:20px;
      left:50%;
      transform:translateX(-50%);
      background:#062417;
      color:white;
      padding:13px 20px;
      border-radius:30px;
      box-shadow:0 5px 20px #0005;
      max-width:90%;
      text-align:center;
    `;

    document.body.appendChild(element);

    setTimeout(() => element.remove(), 3000);
  }

  function persist() {
    localStorage.setItem(
      "jf_cart",
      JSON.stringify(cart)
    );

    renderCart();
  }

  function image(product) {
    return product.image_url
      ? `
        <img
          src="${esc(product.image_url)}"
          alt="${esc(product.name)}"
          loading="lazy"
        >
      `
      : `<div class="image-placeholder">👕</div>`;
  }

  // =====================================
  // CATEGORIES
  // =====================================

  function renderCategories() {
    const categoryGrid = $("#categoryGrid");
    const categoryFilter = $("#categoryFilter");

    if (!categoryGrid || !categoryFilter) return;

    categoryGrid.innerHTML = categories.map(([name, icon]) => `
      <button
        class="category-card"
        data-category="${esc(name)}"
        type="button"
      >
        <span class="cat-icon">${icon}</span>
        ${esc(name)}
      </button>
    `).join("");

    categoryGrid.querySelectorAll("button").forEach(button => {
      button.addEventListener("click", () => {
        categoryFilter.value = button.dataset.category;

        renderProducts();

        $("#shop")?.scrollIntoView({
          behavior: "smooth"
        });
      });
    });

    categoryFilter.innerHTML =
      '<option value="">All categories</option>' +
      categories.map(([name]) => `
        <option value="${esc(name)}">${esc(name)}</option>
      `).join("");
  }

  // =====================================
  // PRODUCTS
  // =====================================

  function renderProducts() {
    const grid = $("#productGrid");

    if (!grid) return;

    let list = [...products];

    const search = $("#searchInput")?.value
      ?.trim()
      .toLowerCase() || "";

    const category = $("#categoryFilter")?.value || "";
    const sort = $("#sortFilter")?.value || "";

    if (search) {
      list = list.filter(product =>
        (
          product.name + " " +
          product.category + " " +
          (product.description || "")
        ).toLowerCase().includes(search)
      );
    }

    if (category) {
      list = list.filter(
        product => product.category === category
      );
    }

    if (sort === "low") {
      list.sort((a, b) => Number(a.price) - Number(b.price));
    } else if (sort === "high") {
      list.sort((a, b) => Number(b.price) - Number(a.price));
    } else {
      list.sort((a, b) =>
        new Date(b.created_at) - new Date(a.created_at)
      );
    }

    const total = $("#productTotal");

    if (total) {
      total.textContent = `${list.length} products`;
    }

    grid.innerHTML = list.length
      ? list.map(product => `
        <article class="product-card">

          <div
            class="product-image"
            data-detail="${esc(product.id)}"
          >
            ${image(product)}
          </div>

          <div class="product-info">

            <div class="product-meta">
              ${esc(product.category)}
              · ${Number(product.stock)} in stock
            </div>

            <h3>${esc(product.name)}</h3>

            <div class="price">
              ${money(product.price)}
            </div>

            <div class="product-actions">

              <button
                type="button"
                data-order="${esc(product.id)}"
                ${Number(product.stock) <= 0 ? "disabled" : ""}
              >
                Order Now
              </button>

              <button
                type="button"
                data-cart="${esc(product.id)}"
                ${Number(product.stock) <= 0 ? "disabled" : ""}
              >
                Add to Cart
              </button>

            </div>

          </div>
        </article>
      `).join("")
      : `
        <p class="muted">
          ${db
            ? "No products yet. Please check back soon."
            : "Connect Supabase in config.js to load products."
          }
        </p>
      `;

    grid.querySelectorAll("[data-detail]").forEach(button => {
      button.onclick = () =>
        showDetail(button.dataset.detail);
    });

    grid.querySelectorAll("[data-order]").forEach(button => {
      button.onclick = () =>
        showDetail(button.dataset.order, true);
    });

    grid.querySelectorAll("[data-cart]").forEach(button => {
      button.onclick = () =>
        showDetail(button.dataset.cart, false, true);
    });
  }

  // =====================================
  // LOAD PRODUCTS FROM SUPABASE
  // =====================================

  async function loadProducts() {
    const grid = $("#productGrid");

    if (!db) {
      if (grid) {
        grid.innerHTML = `
          <p class="form-message error">
            Supabase is not configured.
            Check your config.js file.
          </p>
        `;
      }

      return;
    }

    if (grid) {
      grid.innerHTML = `
        <p class="muted">Loading products...</p>
      `;
    }

    const { data, error } = await db
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Product loading error:", error);

      if (grid) {
        grid.innerHTML = `
          <p class="form-message error">
            Could not load products:
            ${esc(error.message)}
          </p>
        `;
      }

      return;
    }

    products = data || [];

    renderProducts();
  }

  // =====================================
  // PRODUCT DETAILS
  // =====================================

  function showDetail(id, order = false, add = false) {
    selected = products.find(
      product => product.id === id
    );

    if (!selected) return;

    const product = selected;

    const sizes = Array.isArray(product.sizes) &&
      product.sizes.length
        ? product.sizes
        : ["S", "M", "L", "XL", "XXL"];

    const colors = Array.isArray(product.colors) &&
      product.colors.length
        ? product.colors
        : ["Not specified"];

    const detail = $("#productDetail");
    const dialog = $("#productDialog");

    if (!detail || !dialog) {
      toast("Product detail section is missing.");
      return;
    }

    detail.innerHTML = `
      <div class="detail-layout">

        <div>
          ${image(product)}
        </div>

        <div>

          <p class="eyebrow">
            ${esc(product.category)}
          </p>

          <h2>${esc(product.name)}</h2>

          <h3 class="price">
            ${money(product.price)}
          </h3>

          <p>
            ${esc(product.description || "")}
          </p>

          <p class="muted">
            Available stock:
            ${Number(product.stock)}
          </p>

          <form id="choiceForm" class="form">

            <label>
              Size

              <select name="size" required>
                ${sizes.map(size => `
                  <option value="${esc(size)}">
                    ${esc(size)}
                  </option>
                `).join("")}
              </select>
            </label>

            <label>
              Color

              <select name="color" required>
                ${colors.map(color => `
                  <option value="${esc(color)}">
                    ${esc(color)}
                  </option>
                `).join("")}
              </select>
            </label>

            <label>
              Quantity

              <input
                name="quantity"
                type="number"
                min="1"
                max="${Number(product.stock)}"
                value="1"
                required
              >
            </label>

            <button
              class="btn full"
              type="submit"
              ${Number(product.stock) <= 0 ? "disabled" : ""}
            >
              ${order
                ? "Continue to Order"
                : add
                  ? "Add to Cart"
                  : "Add to Cart"
              }
            </button>

          </form>

        </div>
      </div>
    `;

    dialog.showModal();

    $("#choiceForm").onsubmit = event => {
      event.preventDefault();

      const formData = new FormData(event.currentTarget);

      const quantity = Number(formData.get("quantity"));

      const item = {
        product_id: product.id,
        name: product.name,
        price: Number(product.price),
        image_url: product.image_url,
        size: formData.get("size"),
        color: formData.get("color"),
        quantity
      };

      if (
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > Number(product.stock)
      ) {
        toast("Please select a valid quantity.");
        return;
      }

      if (order) {
        // Order Now: proceed with this product only.
        cart = [item];

        persist();

        dialog.close();

        openCheckout();

        return;
      }

      const existing = cart.find(x =>
        x.product_id === item.product_id &&
        x.size === item.size &&
        x.color === item.color
      );

      const newQuantity =
        (existing?.quantity || 0) + item.quantity;

      if (newQuantity > Number(product.stock)) {
        toast("Not enough stock available.");
        return;
      }

      if (existing) {
        existing.quantity = newQuantity;
      } else {
        cart.push(item);
      }

      persist();

      dialog.close();

      toast("Added to cart successfully.");
    };
  }

  // =====================================
  // SHOPPING CART
  // =====================================

  function renderCart() {
    const countElement = $("#cartCount");
    const itemsElement = $("#cartItems");

    if (!countElement || !itemsElement) return;

    const count = cart.reduce(
      (sum, item) => sum + Number(item.quantity || 0),
      0
    );

    countElement.textContent = count;

    itemsElement.innerHTML = cart.length
      ? cart.map((item, index) => `
        <div class="cart-row">

          ${item.image_url
            ? `<img src="${esc(item.image_url)}" alt="${esc(item.name)}">`
            : "👕"
          }

          <div class="grow">

            <b>${esc(item.name)}</b>

            <div class="muted">
              ${esc(item.size)} /
              ${esc(item.color)}
              · ${money(item.price)}
            </div>

            <div class="qty">

              <button
                type="button"
                data-dec="${index}"
              >−</button>

              ${Number(item.quantity)}

              <button
                type="button"
                data-inc="${index}"
              >+</button>

            </div>

          </div>

          <button
            type="button"
            data-remove="${index}"
          >
            Remove
          </button>

        </div>
      `).join("")
      : '<p class="muted">Your cart is empty.</p>';

    const total = cart.reduce(
      (sum, item) =>
        sum + Number(item.price) * Number(item.quantity),
      0
    );

    if ($("#cartTotal")) {
      $("#cartTotal").textContent = money(total);
    }

    if ($("#checkoutTotal")) {
      $("#checkoutTotal").textContent = money(total);
    }

    itemsElement.querySelectorAll("[data-dec]").forEach(button => {
      button.onclick = () => {
        const index = Number(button.dataset.dec);

        cart[index].quantity--;

        if (cart[index].quantity < 1) {
          cart.splice(index, 1);
        }

        persist();
      };
    });

    itemsElement.querySelectorAll("[data-inc]").forEach(button => {
      button.onclick = () => {
        const index = Number(button.dataset.inc);
        const item = cart[index];

        const product = products.find(
          p => p.id === item.product_id
        );

        if (
          product &&
          item.quantity >= Number(product.stock)
        ) {
          toast("Maximum available stock reached.");
          return;
        }

        item.quantity++;

        persist();
      };
    });

    itemsElement.querySelectorAll("[data-remove]").forEach(button => {
      button.onclick = () => {
        cart.splice(Number(button.dataset.remove), 1);

        persist();
      };
    });
  }

  // =====================================
  // CHECKOUT
  // =====================================

  function openCheckout() {
    if (!cart.length) {
      toast("Your cart is empty.");
      return;
    }

    const dialog = $("#checkoutDialog");

    if (!dialog) {
      toast("Checkout form is missing.");
      return;
    }

    const total = cart.reduce(
      (sum, item) =>
        sum + Number(item.price) * Number(item.quantity),
      0
    );

    if ($("#checkoutTotal")) {
      $("#checkoutTotal").textContent = money(total);
    }

    dialog.showModal();
  }

  // =====================================
  // PLACE ORDER
  // =====================================

  async function placeOrder(event) {
    event.preventDefault();

    if (!db) {
      toast("Supabase is not configured.");
      return;
    }

    if (!cart.length) {
      toast("Your cart is empty.");
      return;
    }

    const form = event.currentTarget;
    const button = form.querySelector('[type="submit"]');
    const message = $("#checkoutMessage");

    button.disabled = true;

    message.textContent = "Submitting your order...";
    message.className = "form-message";

    let proofPath = null;

    try {
      // ---------------------------------
      // VERIFY PRODUCTS AND STOCK
      // ---------------------------------

      const ids = [
        ...new Set(cart.map(item => item.product_id))
      ];

      const {
        data: liveProducts,
        error: readError
      } = await db
        .from("products")
        .select("id,name,price,stock,is_active")
        .in("id", ids);

      if (readError) throw readError;

      const verified = cart.map(item => {
        const product = liveProducts.find(
          p => p.id === item.product_id
        );

        if (
          !product ||
          !product.is_active ||
          Number(product.stock) < Number(item.quantity)
        ) {
          throw new Error(
            `${item.name} is unavailable or has insufficient stock.`
          );
        }

        return {
          ...item,
          name: product.name,
          price: Number(product.price)
        };
      });

      const total = verified.reduce(
        (sum, item) =>
          sum + item.price * item.quantity,
        0
      );

      // ---------------------------------
      // READ FORM DATA
      // ---------------------------------

      const formData = new FormData(form);

      const customerName =
        String(formData.get("customer_name") || "").trim();

      const phone =
        String(formData.get("phone") || "").trim();

      const address =
        String(formData.get("address") || "").trim();

      const paymentMethod =
        String(formData.get("payment_method") || "").trim();

      if (!customerName || !phone || !address || !paymentMethod) {
        throw new Error(
          "Please complete all required checkout fields."
        );
      }

      // ---------------------------------
      // PAYMENT PROOF UPLOAD
      // ---------------------------------

      const proof = formData.get("payment_proof");

      if (proof && proof.size > 0) {
        const allowedTypes = [
          "image/jpeg",
          "image/png",
          "image/webp"
        ];

        if (!allowedTypes.includes(proof.type)) {
          throw new Error(
            "Payment screenshot must be JPG, PNG or WEBP."
          );
        }

        if (proof.size > 5 * 1024 * 1024) {
          throw new Error(
            "Payment screenshot must be under 5 MB."
          );
        }

        const safeName = proof.name.replace(
          /[^a-zA-Z0-9._-]/g,
          "_"
        );

        proofPath =
          `${crypto.randomUUID()}-${safeName}`;

        const { error: uploadError } = await db
          .storage
          .from("payment-proofs")
          .upload(proofPath, proof, {
            contentType: proof.type,
            upsert: false
          });

        if (uploadError) throw uploadError;
      }

      // ---------------------------------
      // INSERT ORDER INTO SUPABASE
      // ---------------------------------

      const {
        data,
        error
      } = await db
        .from("orders")
        .insert({
          customer_name: customerName,
          phone: phone,
          address: address,
          payment_method: paymentMethod,
          payment_note: formData.get("payment_note") || "",
          payment_proof_path: proofPath,

          items: verified.map(item => ({
            product_id: item.product_id,
            name: item.name,
            price: item.price,
            size: item.size,
            color: item.color,
            quantity: item.quantity
          })),

          total: total,
          status: "pending"
        })
        .select("order_number")
        .single();

      if (error) throw error;

      // ---------------------------------
      // DISPLAY ONLY ORDER NUMBER
      // ---------------------------------

      if (data?.order_number == null) {
        throw new Error(
          "Order was saved, but the order number was not generated. Please contact the store."
        );
      }

      const orderNumber = String(
        data.order_number
      ).padStart(4, "0");

      // ---------------------------------
      // CLEAR CART
      // ---------------------------------

      cart = [];

      persist();

      form.reset();

      // ---------------------------------
      // SUCCESS MESSAGE
      // ---------------------------------

      message.textContent =
        `Order received! Your order number is ${orderNumber}. The store will contact you to confirm.`;

      message.className = "form-message success";

      toast(
        `Order #${orderNumber} submitted successfully.`
      );

    } catch (error) {
      console.error("Order submission error:", error);

      // Remove payment proof if order failed.
      if (proofPath) {
        const { error: removeError } = await db
          .storage
          .from("payment-proofs")
          .remove([proofPath]);

        if (removeError) {
          console.error(
            "Payment proof cleanup error:",
            removeError
          );
        }
      }

      message.textContent =
        error.message || "Could not submit order.";

      message.className = "form-message error";

    } finally {
      button.disabled = false;
    }
  }

  // =====================================
  // LANGUAGE
  // =====================================

  function setLang(lang) {
    const dictionaries = {
      en: {
        home: "Home",
        shop: "Shop",
        categories: "Categories",
        contact: "Contact",
        delivery: "Delivery available",
        heroText: "Discover your next look with JO-FASHION.",
        shopNow: "Shop Now →"
      },

      om: {
        home: "Mana",
        shop: "Uffata",
        categories: "Gosa Uffataa",
        contact: "Nu Qunnamaa",
        delivery: "Geejibni ni jira",
        heroText: "Bifa uffannaa kee JO-FASHION waliin argadhu.",
        shopNow: "Amma Bitaa →"
      },

      am: {
        home: "መነሻ",
        shop: "ሱቅ",
        categories: "የልብስ ዓይነቶች",
        contact: "ያግኙን",
        delivery: "የዴሊቨሪ አገልግሎት አለ",
        heroText: "የሚያምር አለባበስዎን ከJO-FASHION ያግኙ።",
        shopNow: "አሁን ይግዙ →"
      }
    };

    document.querySelectorAll("[data-i18n]").forEach(element => {
      const key = element.dataset.i18n;

      if (dictionaries[lang]?.[key]) {
        element.textContent = dictionaries[lang][key];
      }
    });

    document.documentElement.lang = lang;

    localStorage.setItem("jf_lang", lang);
  }

  // =====================================
  // INITIALIZE WEBSITE
  // =====================================

  function initialize() {
    if ($("#year")) {
      $("#year").textContent = new Date().getFullYear();
    }

    renderCategories();
    renderCart();

    loadProducts();

    if ($("#searchInput")) {
      $("#searchInput").oninput = renderProducts;
    }

    if ($("#categoryFilter")) {
      $("#categoryFilter").onchange = renderProducts;
    }

    if ($("#sortFilter")) {
      $("#sortFilter").onchange = renderProducts;
    }

    if ($("#cartToggle")) {
      $("#cartToggle").onclick = () =>
        $("#cartDrawer")?.classList.add("open");
    }

    if ($("#cartClose")) {
      $("#cartClose").onclick = () =>
        $("#cartDrawer")?.classList.remove("open");
    }

    if ($("#overlay")) {
      $("#overlay").onclick = () =>
        $("#cartDrawer")?.classList.remove("open");
    }

    if ($("#checkoutOpen")) {
      $("#checkoutOpen").onclick = () => {
        $("#cartDrawer")?.classList.remove("open");

        openCheckout();
      };
    }

    if ($("#checkoutForm")) {
      $("#checkoutForm").onsubmit = placeOrder;
    }

    document.querySelectorAll("[data-close]").forEach(button => {
      button.onclick = () => {
        const dialog = $("#" + button.dataset.close);

        dialog?.close();
      };
    });

    const language = $("#language");

    if (language) {
      language.value =
        localStorage.getItem("jf_lang") || "en";

      language.onchange = event =>
        setLang(event.target.value);

      setLang(language.value);
    }
  }

  initialize();

})();
