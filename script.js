import {
  collection,
  addDoc,
  getDocs,
  deleteDoc,
  doc,
  onSnapshot,
  updateDoc
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { db } from "./firebase.js";

// مجموعة المنتجات
const productsCollection = collection(db, "products");

// عرض المنتجات ومتابعة التغييرات مباشرة
export function listenToProducts(callback) {
  return onSnapshot(productsCollection, (snapshot) => {
    const products = snapshot.docs.map((item) => ({
      id: item.id,
      ...item.data()
    }));

    callback(products);
  });
}

// إضافة منتج
export async function addProduct(product) {
  return await addDoc(productsCollection, {
    ...product,
    createdAt: new Date()
  });
}

// حذف منتج
export async function deleteProduct(productId) {
  return await deleteDoc(doc(db, "products", productId));
}

// تحديث منتج
export async function updateProduct(productId, data) {
  return await updateDoc(doc(db, "products", productId), data);
}