import {
  collection,
  addDoc,
  deleteDoc,
  doc,
  onSnapshot
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { db, auth } from "./firebase.js";

// بيانات المتجر
const OWNER_UID = "ocF065ICSiV525YG3RYQ1X2AWq32";
const IMAGEKIT_PUBLIC_KEY = "public_ChlmFKtEm4M/+xeXFYs4QoHqJ5o=";
const productsCollection = collection(db, "products");

// عناصر الصفحة
const adminToggleBtn = document.getElementById("admin-toggle-btn");
const adminLoginPanel = document.getElementById("admin-login-panel");
const adminLoginForm = document.getElementById("admin-login-form");
const adminLoginClose = document.getElementById("admin-login-close");
const adminLoginMessage = document.getElementById("admin-login-message");
const adminLogoutBtn = document.getElementById("admin-logout-btn");
const adminPanel = document.getElementById("admin-panel");
const productForm = document.getElementById("product-form");

const cartBtn = document.getElementById("cart-btn");
const cartPanel = document.getElementById("cart-panel");
const closeCartBtn = document.getElementById("close-cart-btn");
const cartCount = document.getElementById("cart-count");
const cartItems = document.getElementById("cart-items");
const cartTotal = document.getElementById("cart-total");

let isOwner = false;
let products = [];
let cart = [];

// رسائل لوحة الإدارة
function showAdminMessage(message, color = "red") {
  adminLoginMessage.textContent = message;
  adminLoginMessage.style.color = color;
}

// إظهار أو إخفاء لوحة المالك
function setAdminMode(enabled) {
  isOwner = enabled;
  document.body.classList.toggle("is-admin", enabled);

  adminPanel.style.display = enabled ? "block" : "none";

  adminToggleBtn.textContent = enabled
    ? "لوحة المالك"
    : "دخول المالك";

  if (!enabled) {
    adminLoginPanel.hidden = true;
  }

  renderProducts();
}

// فتح نافذة تسجيل الدخول
adminToggleBtn.addEventListener("click", () => {
  if (isOwner) {
    adminPanel.scrollIntoView({
      behavior: "smooth"
    });
  } else {
    adminLoginPanel.hidden = false;
    showAdminMessage("");
  }
});

// إغلاق نافذة الدخول
adminLoginClose.addEventListener("click", () => {
  adminLoginPanel.hidden = true;
});

// تسجيل دخول المالك
adminLoginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = document.getElementById("admin-email").value.trim();
  const password = document.getElementById("admin-password").value;

  showAdminMessage("جارٍ تسجيل الدخول...", "blue");

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    if (result.user.uid !== OWNER_UID) {
      await signOut(auth);
      showAdminMessage("هذا الحساب ليس حساب مالك المتجر.");
      return;
    }

    adminLoginForm.reset();
    showAdminMessage("تم تسجيل الدخول بنجاح", "green");
    adminLoginPanel.hidden = true;

  } catch (error) {
    console.error("Login error:", error);

    showAdminMessage(
      "فشل تسجيل الدخول. تأكد من البريد الإلكتروني وكلمة المرور."
    );
  }
});

// مراقبة حالة تسجيل الدخول
onAuthStateChanged(auth, (user) => {
  if (user && user.uid === OWNER_UID) {
    setAdminMode(true);
  } else {
    setAdminMode(false);
  }
});

// تسجيل الخروج
adminLogoutBtn.addEventListener("click", async () => {
  try {
    await signOut(auth);
    alert("تم تسجيل الخروج بنجاح");
  } catch (error) {
    console.error(error);
    alert("حدث خطأ أثناء تسجيل الخروج");
  }
});

// إنشاء رسالة حالة إضافة المنتج
const productMessage = document.createElement("p");
productMessage.id = "product-message";
productForm.appendChild(productMessage);

// رفع الصورة إلى ImageKit
async function uploadImageToImageKit(file) {
  // الحصول على بيانات التوثيق من Cloudflare
const authResponse = await fetch(
  "https://b9826567.anaqa-store-92z.pages.dev/api/imagekit-auth",
  {
    method: "GET",
    cache: "no-store"
  }
);

  if (!authResponse.ok) {
    throw new Error("تعذر الحصول على بيانات توثيق ImageKit");
  }

  const authData = await authResponse.json();

  // تجهيز بيانات الصورة
  const formData = new FormData();

  formData.append("file", file);
  formData.append("fileName", `product-${Date.now()}-${file.name}`);
  formData.append("publicKey", IMAGEKIT_PUBLIC_KEY);
  formData.append("token", authData.token);
  formData.append("expire", authData.expire);
  formData.append("signature", authData.signature);

  // إرسال الصورة إلى ImageKit
  const response = await fetch(
    "https://upload.imagekit.io/api/v1/files/upload",
    {
      method: "POST",
      body: formData
    }
  );

  const result = await response.json();

  if (!response.ok || !result.url) {
    throw new Error(result.message || "فشل رفع الصورة");
  }

  return result.url;
}

// إضافة منتج جديد
productForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!isOwner || auth.currentUser?.uid !== OWNER_UID) {
    alert("غير مسموح لك بإضافة المنتجات");
    return;
  }

  const name = document.getElementById("product-name").value.trim();
  const price = Number(document.getElementById("product-price").value);
  const category = document.getElementById("product-category").value;
  const imageFile = document.getElementById("product-image").files[0];

  if (!name || !price || price <= 0 || !imageFile) {
    productMessage.textContent = "أكمل جميع بيانات المنتج واختر صورته.";
    return;
  }

  if (!imageFile.type.startsWith("image/")) {
    productMessage.textContent = "الملف المختار يجب أن يكون صورة.";
    return;
  }

  if (imageFile.size > 10 * 1024 * 1024) {
    productMessage.textContent = "حجم الصورة يجب ألا يتجاوز 10 ميجابايت.";
    return;
  }

  const submitButton = productForm.querySelector(
    'button[type="submit"]'
  );

  submitButton.disabled = true;
  productMessage.style.color = "blue";
  productMessage.textContent = "جارٍ رفع الصورة وإضافة المنتج...";

  try {
    const imageUrl = await uploadImageToImageKit(imageFile);

    await addDoc(productsCollection, {
      name,
      price,
      category,
      image: imageUrl,
      createdAt: new Date()
    });

    productForm.reset();

    productMessage.style.color = "green";
    productMessage.textContent = "تمت إضافة المنتج بنجاح.";

  } catch (error) {
    console.error("Add product error:", error);

    productMessage.style.color = "red";
    productMessage.textContent =
      error.message || "حدث خطأ أثناء إضافة المنتج.";

  } finally {
    submitButton.disabled = false;
  }
});

// إنشاء بطاقة المنتج
function createProductCard(product) {
  const card = document.createElement("article");
  card.className = "product-card";

  const image = document.createElement("img");
  image.className = "product-image";
  image.src = product.image || "";
  image.alt = product.name || "صورة المنتج";
  image.loading = "lazy";

  const info = document.createElement("div");
  info.className = "product-info";

  const name = document.createElement("h3");
  name.textContent = product.name || "منتج";

  const price = document.createElement("p");
  price.className = "product-price";
  price.textContent = `${product.price || 0} ريال`;

  const addToCartBtn = document.createElement("button");
  addToCartBtn.type = "button";
  addToCartBtn.textContent = "أضف إلى السلة";

  addToCartBtn.addEventListener("click", () => {
    addToCart(product);
  });

  info.append(name, price, addToCartBtn);

  // زر الحذف يظهر للمالك فقط
  if (isOwner) {
    const deleteBtn = document.createElement("button");
    deleteBtn.type = "button";
    deleteBtn.textContent = "حذف المنتج";
    deleteBtn.className = "delete-product-btn";

    deleteBtn.addEventListener("click", async () => {
      if (!isOwner || auth.currentUser?.uid !== OWNER_UID) {
        return;
      }

      if (!confirm(`هل تريد حذف المنتج ${product.name}؟`)) {
        return;
      }

      try {
        await deleteDoc(doc(db, "products", product.id));
      } catch (error) {
        console.error(error);
        alert("تعذر حذف المنتج.");
      }
    });

    info.appendChild(deleteBtn);
  }

  card.append(image, info);

  return card;
}

// عرض المنتجات
function renderProducts() {
  const containers = {
    men: document.getElementById("men-products"),
    women: document.getElementById("women-products"),
    kids: document.getElementById("kids-products")
  };

  Object.values(containers).forEach((container) => {
    container.replaceChildren();
  });

  products.forEach((product) => {
    const container = containers[product.category];

    if (container) {
      container.appendChild(createProductCard(product));
    }
  });
}

// متابعة تغييرات المنتجات مباشرة من Firebase
onSnapshot(
  productsCollection,
  (snapshot) => {
    products = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    renderProducts();
  },
  (error) => {
    console.error("Products listener error:", error);
  }
);

// إضافة منتج إلى السلة
function addToCart(product) {
  const existing = cart.find((item) => item.id === product.id);

  if (existing) {
    existing.quantity++;
  } else {
    cart.push({
      id: product.id,
      name: product.name,
      price: Number(product.price),
      quantity: 1
    });
  }

  renderCart();
}

// عرض السلة
function renderCart() {
  cartItems.replaceChildren();

  let total = 0;
  let count = 0;

  cart.forEach((item) => {
    const row = document.createElement("div");
    row.className = "cart-item";

    const name = document.createElement("span");
    name.textContent =
      `${item.name} × ${item.quantity}`;

    const price = document.createElement("span");
    price.textContent =
      `${item.price * item.quantity} ريال`;

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.textContent = "حذف";

    removeBtn.addEventListener("click", () => {
      cart = cart.filter((product) => product.id !== item.id);
      renderCart();
    });

    row.append(name, price, removeBtn);
    cartItems.appendChild(row);

    total += item.price * item.quantity;
    count += item.quantity;
  });

  cartTotal.textContent = total;
  cartCount.textContent = count;
}

// فتح السلة
cartBtn.addEventListener("click", () => {
  cartPanel.classList.add("open");
});

// إغلاق السلة
closeCartBtn.addEventListener("click", () => {
  cartPanel.classList.remove("open");
});