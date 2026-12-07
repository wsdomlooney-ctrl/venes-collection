
document.addEventListener("DOMContentLoaded", async function () {

  /* =====================================================
     VENES COLLECTION — COMPLETE SHOP & ORDER SYSTEM
  ===================================================== */

  const SUPABASE_URL = "https://jnkixefvsojmhflrmwkk.supabase.co";
  const SUPABASE_KEY = "sb_publishable_WLeWAXZHOEaN0WQYCqWMdA_jxAucUi_";

  if (!window.supabase) {
    alert("The shop connection could not load. Please refresh.");
    return;
  }

  const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const WHOLESALE_MINIMUM = 3;
  const WHOLESALE_DISCOUNT = 0.10;

  let products = [];
  let cart = [];

  const productContainer = document.querySelector(".products");
  const categoryContainer = document.querySelector(".categories");

  /* =====================================================
     CHECKOUT BUTTON — INDEPENDENT EMERGENCY STYLING
  ===================================================== */

  const checkoutStyles = document.createElement("style");

  checkoutStyles.textContent = `
    .cart-panel {
      height: 100vh !important;
      height: 100dvh !important;
      display: flex !important;
      flex-direction: column !important;
      overflow: hidden !important;
    }

    .cart-panel .cart-header {
      flex: 0 0 auto !important;
    }

    .cart-panel .cart-items {
      flex: 1 1 auto !important;
      min-height: 0 !important;
      overflow-y: auto !important;
      padding-bottom: 20px !important;
    }

    .cart-panel .cart-footer {
      display: block !important;
      position: relative !important;
      flex: 0 0 auto !important;
      width: 100% !important;
      padding: 18px 22px calc(22px + env(safe-area-inset-bottom)) !important;
      background: #ffffff !important;
      border-top: 1px solid #dddddd !important;
      visibility: visible !important;
      opacity: 1 !important;
      z-index: 99999 !important;
    }

    .cart-panel .checkout-button {
      display: block !important;
      position: relative !important;
      width: 100% !important;
      min-height: 56px !important;
      padding: 17px !important;
      margin-top: 12px !important;
      background: #111111 !important;
      color: #ffffff !important;
      border: none !important;
      font-size: 13px !important;
      font-weight: 700 !important;
      letter-spacing: 1.5px !important;
      opacity: 1 !important;
      visibility: visible !important;
      z-index: 100000 !important;
      cursor: pointer !important;
    }

    .cart-panel .checkout-button:disabled {
      opacity: 0.5 !important;
    }

    .cart-panel .wholesale-note,
    .cart-panel .wholesale-savings {
      font-size: 11px !important;
      line-height: 1.5 !important;
      margin-top: 8px !important;
    }

    .cart-panel .cart-total {
      margin-bottom: 8px !important;
    }

    .cart-overlay.show {
      z-index: 99998 !important;
    }

    .cart-panel {
      z-index: 99999 !important;
    }
  `;

  document.head.appendChild(checkoutStyles);

  /* =====================================================
     HELPERS
  ===================================================== */

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[char]));
  }

  function formatPrice(amount) {
    return "GH₵ " + Number(amount || 0).toLocaleString("en-GH", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 2
    });
  }

  function categoryKey(value) {
    return String(value || "").trim().toLowerCase();
  }

  function getProductQuantity(productId) {
    return cart.reduce((sum, item) =>
      item.id === productId ? sum + item.quantity : sum, 0);
  }

  function qualifiesForWholesale(productId) {
    return getProductQuantity(productId) >= WHOLESALE_MINIMUM;
  }

  function getUnitPrice(item) {
    return qualifiesForWholesale(item.id)
      ? Math.round(item.basePrice * 0.90 * 100) / 100
      : item.basePrice;
  }

  function getLineTotal(item) {
    return getUnitPrice(item) * item.quantity;
  }

  function getCartTotal() {
    return cart.reduce((sum, item) => sum + getLineTotal(item), 0);
  }

  function getRetailCartTotal() {
    return cart.reduce((sum, item) =>
      sum + item.basePrice * item.quantity, 0);
  }

  function getWholesaleSavings() {
    return Math.round(
      (getRetailCartTotal() - getCartTotal()) * 100
    ) / 100;
  }

  /* =====================================================
     MOBILE MENU
  ===================================================== */

  const menuToggle = document.querySelector(".menu-toggle");
  const navigation = document.querySelector(".navigation");

  if (menuToggle && navigation) {
    menuToggle.addEventListener("click", () => {
      navigation.classList.toggle("mobile-open");
    });

    navigation.querySelectorAll("a").forEach(link => {
      link.addEventListener("click", () => {
        navigation.classList.remove("mobile-open");
      });
    });
  }

  /* =====================================================
     LOAD PRODUCTS AND SIZES FROM SUPABASE
  ===================================================== */

  async function loadProducts() {
    if (!productContainer) return;

    productContainer.innerHTML =
      '<p>Loading our collection...</p>';

    const { data: productData, error } = await db
      .from("products")
      .select("*")
      .eq("is_active", true)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Products error:", error);
      productContainer.innerHTML =
        "<p>We couldn't load the collection. Please refresh.</p>";
      return;
    }

    const { data: variantData, error: variantError } = await db
      .from("product_variants")
      .select("*");

    if (variantError) {
      console.error("Sizes error:", variantError);
      productContainer.innerHTML =
        "<p>Product sizes are temporarily unavailable.</p>";
      return;
    }

    products = (productData || []).map(product => ({
      ...product,
      sizes: (variantData || [])
        .filter(variant => variant.product_id === product.id)
        .map(variant => ({
          id: variant.id,
          size: variant.size,
          stock: Number(variant.stock || 0)
        }))
    }));

    renderCategories();
    renderProducts();
  }

  /* =====================================================
     CATEGORIES
  ===================================================== */

  function renderCategories() {
    if (!categoryContainer) return;

    const categories = [...new Set(
      products.map(product => product.category).filter(Boolean)
    )];

    categoryContainer.innerHTML = `
      <button class="category active" data-category="all">ALL</button>

      ${categories.map(category => `
        <button class="category"
          data-category="${escapeHTML(categoryKey(category))}">
          ${escapeHTML(category)}
        </button>
      `).join("")}
    `;

    categoryContainer.querySelectorAll(".category").forEach(button => {
      button.addEventListener("click", () => {
        categoryContainer.querySelectorAll(".category").forEach(item => {
          item.classList.remove("active");
        });

        button.classList.add("active");
        renderProducts(button.dataset.category);
      });
    });
  }

  /* =====================================================
     PRODUCT DISPLAY
  ===================================================== */

  function renderProducts(selectedCategory = "all", searchTerm = "") {
    if (!productContainer) return;

    const filtered = products.filter(product => {
      const categoryMatches =
        selectedCategory === "all" ||
        categoryKey(product.category) === selectedCategory;

      const searchMatches =
        !searchTerm ||
        (
          product.name + " " +
          product.category + " " +
          (product.description || "")
        ).toLowerCase().includes(searchTerm.toLowerCase());

      return categoryMatches && searchMatches;
    });

    if (!filtered.length) {
      productContainer.innerHTML =
        "<p>No products found in this collection yet.</p>";
      return;
    }

    productContainer.innerHTML = filtered.map(product => {
      const image = product.image_url ||
        "https://placehold.co/600x750?text=Venes+Collection";

      const totalStock = product.sizes.reduce(
        (sum, item) => sum + item.stock, 0
      );

      const outOfStock =
        product.sizes.length > 0 && totalStock <= 0;

      return `
        <article class="product-card"
          data-product-id="${escapeHTML(product.id)}">

          <div class="product-image">
            <img src="${escapeHTML(image)}"
              alt="${escapeHTML(product.name)}"
              loading="lazy">
          </div>

          <div class="product-details">

            <span class="product-tag">
              ${escapeHTML(product.category)}
            </span>

            <h3>${escapeHTML(product.name)}</h3>

            <p class="price">${formatPrice(product.price)}</p>

            <div class="product-bottom">

              <div class="rating">
                ${outOfStock ? "SOLD OUT" : "AVAILABLE"}
                <span>${product.sizes.length ? "Sizes available" : "One size"}</span>
              </div>

              <button class="bag-button"
                ${outOfStock ? "disabled" : ""}
                aria-label="View ${escapeHTML(product.name)}">
                ♧
              </button>

            </div>
          </div>
        </article>
      `;
    }).join("");

    productContainer.querySelectorAll(".product-card").forEach(card => {
      const product = products.find(
        item => item.id === card.dataset.productId
      );

      if (!product) return;

      card.querySelector(".bag-button").addEventListener("click", () => {
        openProductPreview(product);
      });

      card.querySelector(".product-image img").addEventListener("click", () => {
        openProductPreview(product);
      });
    });
  }

  /* =====================================================
     PRODUCT PREVIEW AND SIZE SELECTION
  ===================================================== */

  function openProductPreview(product) {
    document.querySelector(".product-preview-overlay")?.remove();

    const sizes = product.sizes || [];

    const sizeOptions = sizes.map(item => `
      <option value="${escapeHTML(item.id)}"
        ${item.stock <= 0 ? "disabled" : ""}>
        ${escapeHTML(item.size)}
        ${item.stock <= 0 ? "(Out of stock)" : ""}
      </option>
    `).join("");

    const preview = document.createElement("div");
    preview.className = "product-preview-overlay";

    preview.innerHTML = `
      <div class="product-preview">

        <button class="product-preview-close">×</button>

        <img class="product-preview-image"
          src="${escapeHTML(product.image_url || "https://placehold.co/600x750")}"
          alt="${escapeHTML(product.name)}">

        <div class="product-preview-details">

          <h2 class="product-preview-name">
            ${escapeHTML(product.name)}
          </h2>

          <p class="product-preview-price">
            ${formatPrice(product.price)}
          </p>

          <p>${escapeHTML(product.description || "")}</p>

          <p>Buy 3 or more of the same product to receive 10% off.</p>

          ${sizes.length ? `
            <div class="product-size-selector">
              <label for="product-size">SELECT SIZE</label>
              <select id="product-size">
                <option value="">Choose your size</option>
                ${sizeOptions}
              </select>
            </div>
          ` : "<p>One size</p>"}

          <button class="preview-bag-button">ADD TO BAG</button>

          <p class="preview-message"></p>

        </div>
      </div>
    `;

    document.body.appendChild(preview);

    requestAnimationFrame(() => preview.classList.add("active"));

    preview.querySelector(".product-preview-close").addEventListener("click", () => {
      preview.remove();
    });

    preview.addEventListener("click", event => {
      if (event.target === preview) preview.remove();
    });

    preview.querySelector(".preview-bag-button").addEventListener("click", () => {

      let selectedSize = "";
      let selectedStock = null;
      let selectedVariantId = null;

      if (sizes.length) {
        const select = preview.querySelector("#product-size");
        selectedVariantId = select.value;

        if (!selectedVariantId) {
          preview.querySelector(".preview-message").textContent =
            "Please select a size first.";
          return;
        }

        const variant = sizes.find(
          item => item.id === selectedVariantId
        );

        if (!variant || variant.stock <= 0) {
          preview.querySelector(".preview-message").textContent =
            "This size is currently out of stock.";
          return;
        }

        selectedSize = variant.size;
        selectedStock = variant.stock;
      }

      addProductToCart(
        product,
        selectedSize,
        selectedStock,
        selectedVariantId
      );

      preview.remove();
      openCart();
    });
  }

  /* =====================================================
     ADD PRODUCT TO CART
  ===================================================== */

  function addProductToCart(product, size, stock, variantId) {
    const existing = cart.find(item =>
      item.id === product.id && item.size === size
    );

    if (existing) {
      if (existing.stock !== null &&
          existing.quantity >= existing.stock) {
        alert("Sorry, there is no more stock available in this size.");
        return;
      }

      existing.quantity++;

    } else {
      cart.push({
        id: product.id,
        variantId: variantId || null,
        name: product.name,
        basePrice: Number(product.price),
        image: product.image_url || "",
        category: product.category,
        size: size || "",
        stock: stock === undefined ? null : stock,
        quantity: 1
      });
    }

    updateCart();
  }

  /* =====================================================
     CREATE SHOPPING BAG
  ===================================================== */

  function createCart() {
    if (document.querySelector(".cart-panel")) return;

    const overlay = document.createElement("div");
    overlay.className = "cart-overlay";

    const panel = document.createElement("aside");
    panel.className = "cart-panel";

    panel.innerHTML = `
      <div class="cart-header">
        <h2>YOUR SHOPPING BAG</h2>
        <button class="cart-close" aria-label="Close bag">×</button>
      </div>

      <div class="cart-items"></div>

      <div class="cart-footer">

        <div class="cart-total">
          <span>TOTAL</span>
          <strong class="cart-total-value">GH₵ 0</strong>
        </div>

        <p class="wholesale-savings" hidden></p>

        <p class="wholesale-note">
          Buy 3 or more of the same product to receive 10% off.
          Different sizes count together.
        </p>

        <button type="button" class="checkout-button">
          CHECKOUT
        </button>

      </div>
    `;

    document.body.appendChild(overlay);
    document.body.appendChild(panel);

    panel.querySelector(".cart-close").addEventListener("click", closeCart);
    overlay.addEventListener("click", closeCart);

    panel.querySelector(".checkout-button").addEventListener("click", openCheckout);

    updateCart();
  }

  function openCart() {
    createCart();
    updateCart();

    document.querySelector(".cart-panel").classList.add("open");
    document.querySelector(".cart-overlay").classList.add("show");
  }

  function closeCart() {
    document.querySelector(".cart-panel")?.classList.remove("open");
    document.querySelector(".cart-overlay")?.classList.remove("show");
  }

  /* =====================================================
     UPDATE SHOPPING BAG
  ===================================================== */

  function updateCart() {
    createCart();

    const panel = document.querySelector(".cart-panel");
    if (!panel) return;

    const container = panel.querySelector(".cart-items");
    const totalElement = panel.querySelector(".cart-total-value");
    const savingsElement = panel.querySelector(".wholesale-savings");

    if (!cart.length) {
      container.innerHTML =
        '<p class="empty-cart">Your shopping bag is empty.</p>';

      totalElement.textContent = formatPrice(0);
      savingsElement.hidden = true;
      return;
    }

    container.innerHTML = cart.map((item, index) => {
      const discounted = qualifiesForWholesale(item.id);
      const unitPrice = getUnitPrice(item);

      return `
        <div class="cart-item">

          <img src="${escapeHTML(item.image)}"
            alt="${escapeHTML(item.name)}">

          <div class="cart-item-info">

            <h3>${escapeHTML(item.name)}</h3>

            ${item.size ? `<p>Size: ${escapeHTML(item.size)}</p>` : ""}

            <p>
              ${discounted
                ? `<s>${formatPrice(item.basePrice)}</s> ${formatPrice(unitPrice)} each`
                : `${formatPrice(item.basePrice)} each`}
            </p>

            ${discounted
              ? '<p class="wholesale-badge">WHOLESALE: 10% OFF</p>'
              : ""}

            <p>
              Subtotal:
              <strong>${formatPrice(getLineTotal(item))}</strong>
            </p>

            <div class="cart-quantity">
              <button class="quantity-minus" data-index="${index}">−</button>
              <span>${item.quantity}</span>
              <button class="quantity-plus" data-index="${index}">+</button>
            </div>

            <button class="remove-item" data-index="${index}">
              Remove
            </button>

          </div>
        </div>
      `;
    }).join("");

    totalElement.textContent = formatPrice(getCartTotal());

    const savings = getWholesaleSavings();

    savingsElement.hidden = savings <= 0;
    savingsElement.textContent = savings > 0
      ? "Wholesale savings: " + formatPrice(savings)
      : "";

    container.querySelectorAll(".remove-item").forEach(button => {
      button.addEventListener("click", () => {
        cart.splice(Number(button.dataset.index), 1);
        updateCart();
      });
    });

    container.querySelectorAll(".quantity-minus").forEach(button => {
      button.addEventListener("click", () => {
        const index = Number(button.dataset.index);
        const item = cart[index];

        if (!item) return;

        item.quantity--;

        if (item.quantity <= 0) {
          cart.splice(index, 1);
        }

        updateCart();
      });
    });

    container.querySelectorAll(".quantity-plus").forEach(button => {
      button.addEventListener("click", () => {
        const item = cart[Number(button.dataset.index)];

        if (!item) return;

        if (item.stock !== null && item.quantity >= item.stock) {
          alert("Sorry, there is no more stock available in this size.");
          return;
        }

        item.quantity++;
        updateCart();
      });
    });
  }

  /* =====================================================
     CHECKOUT
  ===================================================== */

  function openCheckout() {
    if (!cart.length) {
      alert("Your shopping bag is empty.");
      return;
    }

    document.querySelector(".checkout-overlay")?.remove();

    const savings = getWholesaleSavings();

    const summary = cart.map(item => `
      <div class="checkout-order-item">
        <span>
          ${escapeHTML(item.name)}
          ${item.size ? " — Size " + escapeHTML(item.size) : ""}
          × ${item.quantity}
        </span>
        <strong>${formatPrice(getLineTotal(item))}</strong>
      </div>
    `).join("");

    const checkout = document.createElement("div");
    checkout.className = "checkout-overlay";

    checkout.innerHTML = `
      <div class="checkout-box">

        <button class="checkout-close">×</button>

        <h2>CHECKOUT</h2>
        <p class="checkout-subtitle">
          Complete your details to place your order.
        </p>

        <div class="checkout-order-summary">

          <h3>ORDER SUMMARY</h3>

          ${summary}

          ${savings > 0
            ? `<p>Wholesale savings: <strong>${formatPrice(savings)}</strong></p>`
            : ""}

          <div class="checkout-grand-total">
            <span>TOTAL</span>
            <strong>${formatPrice(getCartTotal())}</strong>
          </div>

        </div>

        <div class="checkout-form">

          <label>FULL NAME</label>
          <input id="checkout-name"
            placeholder="Your full name"
            autocomplete="name">

          <label>PHONE NUMBER</label>
          <input id="checkout-phone"
            type="tel"
            placeholder="Your phone number"
            autocomplete="tel">

          <label>DELIVERY LOCATION</label>
          <input id="checkout-location"
            placeholder="Where should we deliver?">

          <label>ADDITIONAL NOTES</label>
          <textarea id="checkout-notes"
            placeholder="Optional"></textarea>

          <div class="payment-box">
            <h3>PAYMENT</h3>
            <p>Mobile Money — MTN</p>
            <strong>0559584979</strong>
            <small>
              Payment can be sent to this MTN number.
            </small>
          </div>

          <p class="checkout-save-message"></p>

          <button class="place-order-button">
            PLACE ORDER ON WHATSAPP
          </button>

        </div>
      </div>
    `;

    document.body.appendChild(checkout);

    checkout.querySelector(".checkout-close").addEventListener("click", () => {
      checkout.remove();
    });

    checkout.addEventListener("click", event => {
      if (event.target === checkout) checkout.remove();
    });

    checkout.querySelector(".place-order-button").addEventListener("click", async function () {

      const name = checkout.querySelector("#checkout-name").value.trim();
      const phone = checkout.querySelector("#checkout-phone").value.trim();
      const location = checkout.querySelector("#checkout-location").value.trim();
      const notes = checkout.querySelector("#checkout-notes").value.trim();

      const messageElement =
        checkout.querySelector(".checkout-save-message");

      const orderButton =
        checkout.querySelector(".place-order-button");

      if (!name || !phone || !location) {
        alert("Please enter your full name, phone number and delivery location.");
        return;
      }

      if (!cart.length) {
        alert("Your shopping bag is empty.");
        return;
      }

      const orderCart = cart.map(item => ({ ...item }));

      const orderItems = orderCart.map(item => ({
        product_id: item.id,
        variant_id: item.variantId,
        quantity: item.quantity
      }));

      orderButton.disabled = true;
      orderButton.textContent = "SAVING YOUR ORDER...";

      messageElement.textContent =
        "Please wait while we securely save your order.";

      const whatsappWindow = window.open("about:blank", "_blank");

      try {

        const { data, error } = await db.rpc("place_venes_order", {
          p_customer_name: name,
          p_phone: phone,
          p_delivery_address: location,
          p_notes: notes || null,
          p_items: orderItems
        });

        if (error) throw error;

        const result = Array.isArray(data) ? data[0] : data;

        if (!result || !result.success || !result.order_number) {
          throw new Error("The order could not be confirmed. Please try again.");
        }

        const savedSubtotal = Number(result.subtotal);
        const savedDiscount = Number(result.discount);
        const savedTotal = Number(result.total);

        let message = "Hello Venes Collection!\n\n";
        message += "I have placed an order on your website.\n\n";
        message += "ORDER NUMBER: " + result.order_number + "\n\n";

        message += "CUSTOMER DETAILS\n";
        message += "Name: " + name + "\n";
        message += "Phone: " + phone + "\n";
        message += "Delivery Location: " + location + "\n";

        if (notes) message += "Notes: " + notes + "\n";

        message += "\nORDER DETAILS\n";

        orderCart.forEach(item => {
          const quantity = orderCart
            .filter(other => other.id === item.id)
            .reduce((sum, other) => sum + other.quantity, 0);

          const unitPrice = quantity >= WHOLESALE_MINIMUM
            ? Math.round(item.basePrice * 0.90 * 100) / 100
            : item.basePrice;

          message += "- " + item.name;

          if (item.size) {
            message += " (Size " + item.size + ")";
          }

          message += "\nQuantity: " + item.quantity + "\n";
          message += "Unit price: " + formatPrice(unitPrice) + "\n";
          message += "Subtotal: " +
            formatPrice(unitPrice * item.quantity) + "\n\n";
        });

        message += "Subtotal: " + formatPrice(savedSubtotal) + "\n";

        if (savedDiscount > 0) {
          message += "Wholesale savings: " +
            formatPrice(savedDiscount) + "\n";
        }

        message += "TOTAL: " + formatPrice(savedTotal) + "\n\n";
        message += "Payment: Mobile Money — MTN\n";
        message += "Payment Number: 0559584979\n\n";
        message += "Order saved successfully on the Venes Collection website.";

        const whatsappURL =
          "https://wa.me/233559584979?text=" +
          encodeURIComponent(message);

        if (whatsappWindow && !whatsappWindow.closed) {
          whatsappWindow.location.href = whatsappURL;
        } else {
          window.location.href = whatsappURL;
        }

        cart = [];
        updateCart();

        checkout.remove();
        closeCart();

      } catch (error) {

        console.error("Order saving error:", error);

        if (whatsappWindow && !whatsappWindow.closed) {
          whatsappWindow.close();
        }

        messageElement.textContent =
          "We couldn't save your order. " +
          (error.message || "Please try again.");

        orderButton.disabled = false;
        orderButton.textContent = "TRY AGAIN";

        alert(
          "Your order was not confirmed. Please do not make payment yet. " +
          "Please try again."
        );
      }
    });
  }

  /* =====================================================
     HEADER BUTTONS
  ===================================================== */

  document.querySelectorAll(".header-icons button").forEach(button => {
    const label = (button.getAttribute("aria-label") || "").toLowerCase();

    if (label.includes("shopping")) {
      button.addEventListener("click", openCart);
    }

    if (label.includes("search")) {
      button.addEventListener("click", openSearch);
    }

    if (label.includes("account")) {
      button.addEventListener("click", openAccount);
    }
  });

  /* =====================================================
     SEARCH
  ===================================================== */

  function openSearch() {
    if (document.querySelector(".venes-search-box")) return;

    const box = document.createElement("div");
    box.className = "venes-search-box";

    box.innerHTML = `
      <div class="search-inner">
        <input id="venes-search-input"
          type="search"
          placeholder="Search Venes Collection...">
        <button id="venes-search-close">×</button>
      </div>
    `;

    document.body.appendChild(box);

    const input = box.querySelector("#venes-search-input");
    input.focus();

    box.querySelector("#venes-search-close").addEventListener("click", () => {
      box.remove();
      renderProducts();
    });

    input.addEventListener("input", () => {
      renderProducts("all", input.value.trim());
    });
  }

  /* =====================================================
     ACCOUNT
  ===================================================== */

  function openAccount() {
    if (document.querySelector(".venes-account-panel")) return;

    const panel = document.createElement("div");
    panel.className = "venes-account-panel";

    panel.innerHTML = `
      <div class="account-box">
        <button class="account-close">×</button>
        <h2>MY ACCOUNT</h2>
        <p>Manage your Venes Collection shopping experience.</p>
        <button class="account-option" id="view-orders">MY ORDERS</button>
        <button class="account-option" id="account-shop">CONTINUE SHOPPING</button>
      </div>
    `;

    document.body.appendChild(panel);

    panel.querySelector(".account-close").addEventListener("click", () => {
      panel.remove();
    });

    panel.querySelector("#account-shop").addEventListener("click", () => {
      panel.remove();
      window.location.href = "shop.html";
    });

    panel.querySelector("#view-orders").addEventListener("click", () => {
      panel.remove();
      openOrders();
    });
  }

  /* =====================================================
     CUSTOMER ORDERS INFORMATION
  ===================================================== */

  function openOrders() {
    const panel = document.createElement("div");
    panel.className = "venes-orders-panel";

    panel.innerHTML = `
      <div class="orders-box">
        <button class="orders-close">×</button>
        <h2>MY ORDERS</h2>
        <p>
          Your orders are saved with Venes Collection.
          Contact our team on WhatsApp for order updates.
        </p>
        <button class="orders-shop-button">SHOP NOW</button>
      </div>
    `;

    document.body.appendChild(panel);

    panel.querySelector(".orders-close").addEventListener("click", () => {
      panel.remove();
    });

    panel.querySelector(".orders-shop-button").addEventListener("click", () => {
      panel.remove();
      window.location.href = "shop.html";
    });
  }

  /* =====================================================
     ESCAPE KEY
  ===================================================== */

  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      document.querySelectorAll(
        ".product-preview-overlay, " +
        ".venes-search-box, " +
        ".venes-account-panel, " +
        ".venes-orders-panel, " +
        ".checkout-overlay"
      ).forEach(element => element.remove());

      closeCart();
    }
  });

  /* =====================================================
     START SHOP
  ===================================================== */

  createCart();
  updateCart();

  await loadProducts();

});
