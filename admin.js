(() => {
  const c = window.JO_CONFIG || {};

  const ready =
    c.SUPABASE_URL?.startsWith("https://") &&
    c.SUPABASE_ANON_KEY &&
    !/YOUR_|PLACEHOLDER/i.test(c.SUPABASE_ANON_KEY);

  const db = ready && window.supabase
    ? window.supabase.createClient(
        c.SUPABASE_URL,
        c.SUPABASE_ANON_KEY
      )
    : null;

  const $ = s => document.querySelector(s);

  const esc = s => String(s ?? "").replace(
    /[&<>"']/g,
    x => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[x])
  );

  let user = null;
  let products = [];

  // SHOW MESSAGE
  function message(id, text, error = false) {
    const el = $(id);
    if (!el) return;

    el.textContent = text;
    el.className = error
      ? "form-message error"
      : "form-message";
  }

  // CHECK LOGIN
  async function check() {
    if (!db) {
      message(
        "#loginMessage",
        "Configure Supabase URL and Publishable key in config.js.",
        true
      );
      return;
    }

    const { data, error } = await db.auth.getSession();

    if (error) {
      message("#loginMessage", error.message, true);
      return;
    }

    if (data.session) {
      user = data.session.user;
      await showDashboard();
    }
  }

  // SHOW DASHBOARD
  async function showDashboard() {
    $("#loginPanel").hidden = true;
    $("#dashboard").hidden = false;

    await loadProducts();
    await loadOrders();
    await loadHero();
    await loadReviews();
  }

  // LOGIN
  $("#loginForm").onsubmit = async e => {
    e.preventDefault();

    if (!db) return check();

    const f = new FormData(e.currentTarget);

    const { data, error } = await db.auth.signInWithPassword({
      email: f.get("email"),
      password: f.get("password")
    });

    if (error) {
      message("#loginMessage", error.message, true);
      return;
    }

    user = data.user;
    await showDashboard();
  };

  // LOGOUT
  $("#logout").onclick = async () => {
    if (db) await db.auth.signOut();
    location.reload();
  };

  // TABS
  document.querySelectorAll("[data-tab]").forEach(button => {
    button.onclick = () => {
      document.querySelectorAll("[data-tab]").forEach(item => {
        item.classList.toggle("active", item === button);
      });

      ["products", "orders", "hero", "reviews"].forEach(tab => {
        const panel = $("#" + tab + "Tab");

        if (panel) {
          panel.hidden = button.dataset.tab !== tab;
        }
      });
    };
  });

  // =========================
  // PRODUCTS
  // =========================

  async function loadProducts() {
    const { data, error } = await db
      .from("products")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      message("#productMessage", error.message, true);
      return;
    }

    products = data || [];

    $("#productList").innerHTML = products.map(p => `
      <div class="admin-row">
        <div>
          <b>${esc(p.name)}</b>
          <small>
            ${esc(p.category)} ·
            ${Number(p.price).toLocaleString()} ETB ·
            Stock ${esc(p.stock)}
          </small>
        </div>

        <button data-edit="${esc(p.id)}">Edit</button>
        <button data-delete="${esc(p.id)}">Delete</button>
      </div>
    `).join("") || "<p>No products yet.</p>";

    $("#productList")
      .querySelectorAll("[data-edit]")
      .forEach(button => {
        button.onclick = () => editProduct(button.dataset.edit);
      });

    $("#productList")
      .querySelectorAll("[data-delete]")
      .forEach(button => {
        button.onclick = () => deleteProduct(button.dataset.delete);
      });
  }

  // EDIT PRODUCT
  function editProduct(id) {
    const p = products.find(x => x.id === id);
    const form = $("#productForm");

    if (!p || !form) return;

    for (const key of [
      "id",
      "name",
      "category",
      "price",
      "stock",
      "description"
    ]) {
      if (form.elements[key]) {
        form.elements[key].value = p[key] ?? "";
      }
    }

    form.elements.sizes.value = (p.sizes || []).join(",");
    form.elements.colors.value = (p.colors || []).join(",");
    form.elements.is_active.checked = p.is_active;

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  // DELETE PRODUCT
  async function deleteProduct(id) {
    if (!confirm("Delete this product?")) return;

    const { error } = await db
      .from("products")
      .delete()
      .eq("id", id);

    if (error) {
      alert(error.message);
    } else {
      await loadProducts();
    }
  }

  // RESET PRODUCT FORM
  $("#resetProduct").onclick = () => {
    $("#productForm")?.reset();
  };

  // SAVE PRODUCT
  $("#productForm").onsubmit = async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const d = new FormData(form);

    const id = d.get("id");

    let image_url =
      products.find(p => p.id === id)?.image_url || null;

    const file = d.get("image");

    try {
      if (file && file.size) {
        if (file.size > 6 * 1024 * 1024) {
          throw Error("Image must be under 6 MB.");
        }

        const path =
          `${crypto.randomUUID()}-${file.name.replace(
            /[^a-zA-Z0-9._-]/g,
            "_"
          )}`;

        const { error } = await db
          .storage
          .from("product-images")
          .upload(path, file, {
            contentType: file.type
          });

        if (error) throw error;

        image_url = db
          .storage
          .from("product-images")
          .getPublicUrl(path)
          .data.publicUrl;
      }

      const row = {
        name: d.get("name"),
        category: d.get("category"),
        price: Number(d.get("price")),
        stock: Number(d.get("stock")),

        sizes: d.get("sizes")
          .split(",")
          .map(x => x.trim())
          .filter(Boolean),

        colors: d.get("colors")
          .split(",")
          .map(x => x.trim())
          .filter(Boolean),

        description: d.get("description"),
        image_url,
        is_active: d.get("is_active") === "on"
      };

      const res = id
        ? await db.from("products").update(row).eq("id", id)
        : await db.from("products").insert(row);

      if (res.error) throw res.error;

      message("#productMessage", "Product saved successfully.");

      form.reset();

      await loadProducts();

    } catch (err) {
      message("#productMessage", err.message, true);
    }
  };

  // =========================
  // HERO SLIDESHOW
  // =========================

  async function loadHero() {
    const { data, error } = await db
      .from("hero_slides")
      .select("id,image_url,sort_order,created_at")
      .order("sort_order", { ascending: true });

    if (error) {
      message("#heroMessage", error.message, true);
      return;
    }

    const slides = data || [];
    const preview = $("#heroPreview");

    if (!preview) return;

    preview.innerHTML = slides.map((x, i) => `
      <article class="hero-slide-admin">

        <img
          src="${esc(x.image_url)}"
          alt="Hero slide ${i + 1}"
        >

        <div>
          <b>Slide ${i + 1}</b>

          <button
            type="button"
            data-slide-delete="${esc(x.id)}"
          >
            Remove
          </button>
        </div>

      </article>
    `).join("") || `
      <p class="muted">
        No slides uploaded yet.
        Upload 10+ images to create an automatic slideshow.
      </p>
    `;

    // DELETE HERO IMAGE
    preview.querySelectorAll("[data-slide-delete]")
      .forEach(button => {

        button.onclick = async () => {
          if (!confirm("Remove this slide from the homepage?")) {
            return;
          }

          const { error } = await db
            .from("hero_slides")
            .delete()
            .eq("id", button.dataset.slideDelete);

          if (error) {
            message("#heroMessage", error.message, true);
          } else {
            message("#heroMessage", "Slide removed.");
            await loadHero();
          }
        };

      });
  }

  // HERO IMAGE UPLOAD
  const heroForm = $("#heroForm");

  if (heroForm) {
    heroForm.onsubmit = async event => {
      event.preventDefault();

      // Form dursee qabanna.
      const form = event.currentTarget;

      const files = [
        ...new FormData(form).getAll("hero_images")
      ].filter(file => file && file.size);

      try {
        if (!files.length) {
          throw Error("Choose one or more images.");
        }

        if (files.some(file =>
          ![
            "image/jpeg",
            "image/png",
            "image/webp"
          ].includes(file.type) ||
          file.size > 8 * 1024 * 1024
        )) {
          throw Error(
            "Each image must be JPG, PNG or WEBP and under 8 MB."
          );
        }

        message("#heroMessage", "Uploading images...");

        const {
          count,
          error: countError
        } = await db
          .from("hero_slides")
          .select("id", {
            count: "exact",
            head: true
          });

        if (countError) throw countError;

        let order = count || 0;
        let uploaded = 0;

        for (const file of files) {
          const safeName = file.name.replace(
            /[^a-zA-Z0-9._-]/g,
            "_"
          );

          const path =
            `${crypto.randomUUID()}-${safeName}`;

          // BUCKET: hero-images1
          const { error: uploadError } = await db
            .storage
            .from("hero-images1")
            .upload(path, file, {
              contentType: file.type,
              upsert: false
            });

          if (uploadError) throw uploadError;

          const {
            data: publicData
          } = db
            .storage
            .from("hero-images1")
            .getPublicUrl(path);

          const imageUrl = publicData.publicUrl;

          // SAVE IMAGE URL TO DATABASE
          const { error: insertError } = await db
            .from("hero_slides")
            .insert({
              image_url: imageUrl,
              storage_path: path,
              sort_order: order,
              is_active: true
            });

          if (insertError) throw insertError;

          order++;
          uploaded++;
        }

        message(
          "#heroMessage",
          `${uploaded} image(s) uploaded successfully!`
        );

        // RESET FORM FIX
        form.reset();

        await loadHero();

      } catch (error) {
        console.error("Hero upload error:", error);

        message(
          "#heroMessage",
          "Hero upload failed: " +
          (error.message || String(error)),
          true
        );
      }
    };
  }

  // =========================
  // REVIEWS
  // =========================

  async function loadReviews() {
    const { data, error } = await db
      .from("reviews")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      $("#adminReviews").innerHTML = `
        <p class="form-message error">
          ${esc(error.message)}
        </p>
      `;
      return;
    }

    $("#adminReviews").innerHTML = (data || [])
      .map(r => `
        <article class="admin-row">

          <div>
            <b>
              ${esc(r.customer_name)} ·
              ${"★".repeat(r.rating)}
            </b>

            <small>${esc(r.comment)}</small>

            <small>
              Status:
              ${r.is_approved ? "Published" : "Awaiting approval"}
            </small>
          </div>

          <button data-review-approve="${esc(r.id)}">
            ${r.is_approved ? "Hide" : "Approve"}
          </button>

          <button data-review-delete="${esc(r.id)}">
            Delete
          </button>

        </article>
      `).join("") || "<p>No reviews yet.</p>";

    // APPROVE / HIDE REVIEW
    $("#adminReviews")
      .querySelectorAll("[data-review-approve]")
      .forEach(button => {

        button.onclick = async () => {
          const review = data.find(
            x => x.id === button.dataset.reviewApprove
          );

          if (!review) return;

          const { error } = await db
            .from("reviews")
            .update({
              is_approved: !review.is_approved
            })
            .eq("id", review.id);

          if (error) {
            alert(error.message);
          } else {
            await loadReviews();
          }
        };

      });

    // DELETE REVIEW
    $("#adminReviews")
      .querySelectorAll("[data-review-delete]")
      .forEach(button => {

        button.onclick = async () => {
          if (!confirm("Delete this review?")) return;

          const { error } = await db
            .from("reviews")
            .delete()
            .eq("id", button.dataset.reviewDelete);

          if (error) {
            alert(error.message);
          } else {
            await loadReviews();
          }
        };

      });
  }

  // =========================
  // ORDERS
  // =========================

  async function loadOrders() {
    const { data, error } = await db
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      $("#ordersList").innerHTML = `
        <p class="form-message error">
          ${esc(error.message)}
        </p>
      `;
      return;
    }

    $("#ordersList").innerHTML = (data || [])
      .map(o => {

        const orderLabel = String(
          o.order_no ?? 0
        ).padStart(5, "0");

        const items = Array.isArray(o.items)
          ? o.items
          : [];

        const itemRows = items.map(item => `
          <li>
            <b>${esc(item.name || "Product")}</b>
            —
            ${esc(item.size || "-")} /
            ${esc(item.color || "-")}
            · Qty ${Number(item.quantity || 0)}
            · ${Number(item.price || 0).toLocaleString()} ETB each
          </li>
        `).join("");

        return `
          <article class="admin-order">

            <b>Order ${orderLabel}</b>

            <p>
              ${esc(o.customer_name)} ·
              ${esc(o.phone)} ·
              ${esc(o.address)}
            </p>

            <p>
              ${esc(o.payment_method)} ·
              <b>${Number(o.total).toLocaleString()} ETB</b>
              · ${new Date(o.created_at).toLocaleString()}
            </p>

            <h4>Ordered items</h4>

            <ul class="admin-order-items">
              ${itemRows || "<li>Item details unavailable</li>"}
            </ul>

            ${
              o.payment_proof_path
                ? `
                  <button data-proof="${esc(o.payment_proof_path)}">
                    View payment proof
                  </button>
                `
                : "<p>No payment proof attached.</p>"
            }

            <div class="order-actions">

              <select data-status="${esc(o.id)}">
                ${
                  [
                    "pending",
                    "confirmed",
                    "paid",
                    "rejected",
                    "completed"
                  ].map(status => `
                    <option ${
                      o.status === status ? "selected" : ""
                    }>
                      ${status}
                    </option>
                  `).join("")
                }
              </select>

              <button data-save="${esc(o.id)}">
                Update status
              </button>

            </div>

          </article>
        `;
      }).join("") || "<p>No orders yet.</p>";

    // UPDATE ORDER STATUS
    $("#ordersList")
      .querySelectorAll("[data-save]")
      .forEach(button => {

        button.onclick = async () => {
          const status = $(
            `[data-status="${button.dataset.save}"]`
          ).value;

          const { error } = await db
            .from("orders")
            .update({ status })
            .eq("id", button.dataset.save);

          if (error) {
            alert(error.message);
          } else {
            await loadOrders();
          }
        };

      });

    // VIEW PAYMENT PROOF
    $("#ordersList")
      .querySelectorAll("[data-proof]")
      .forEach(button => {

        button.onclick = async () => {
          const { data, error } = await db
            .storage
            .from("payment-proofs")
            .createSignedUrl(
              button.dataset.proof,
              300
            );

          if (error) {
            alert(error.message);
          } else {
            window.open(
              data.signedUrl,
              "_blank",
              "noopener"
            );
          }
        };

      });
  }

  // START ADMIN
  check();

})();
