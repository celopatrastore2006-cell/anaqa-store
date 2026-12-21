import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";

import { getStorage } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-storage.js";

const firebaseConfig = {
  apiKey: "AIzaSyBdDlrmHKFlI-z4gNHATa1mDWO9s-tiWG8",
  authDomain: "cleopatra-store-2006.firebaseapp.com",
  projectId: "cleopatra-store-2006",
  storageBucket: "cleopatra-store-2006.firebasestorage.app",
  messagingSenderId: "1048595619654",
  appId: "1:1048595619654:web:75166e0483d9c35b850f47",
  measurementId: "G-0PMPV4XK06"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);