import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "./firebase";

function uidRequired() {
  if (!auth.currentUser?.uid) throw new Error("Please login first");
  return auth.currentUser.uid;
}

export async function listInstitutes() {
  const uid = uidRequired();
  const snap = await getDocs(collection(db, "users", uid, "institutes"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addInstitute(payload) {
  const uid = uidRequired();
  const docRef = await addDoc(collection(db, "users", uid, "institutes"), payload);
  return { id: docRef.id, ...payload };
}

export async function updateInstitute(id, payload) {
  const uid = uidRequired();
  await updateDoc(doc(db, "users", uid, "institutes", id), payload);
}

export async function removeInstitute(id) {
  const uid = uidRequired();
  await deleteDoc(doc(db, "users", uid, "institutes", id));
}

export async function listEntries() {
  const uid = uidRequired();
  const snap = await getDocs(collection(db, "users", uid, "entries"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listEntriesByUser(uid) {
  const snap = await getDocs(collection(db, "users", uid, "entries"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addEntry(payload) {
  const uid = uidRequired();
  const docRef = await addDoc(collection(db, "users", uid, "entries"), payload);
  return { id: docRef.id, ...payload };
}

export async function removeEntry(id) {
  const uid = uidRequired();
  await deleteDoc(doc(db, "users", uid, "entries", id));
}

export async function updateEntry(id, payload) {
  const uid = uidRequired();
  await updateDoc(doc(db, "users", uid, "entries", id), payload);
}

export async function listSalaryPayments() {
  const uid = uidRequired();
  const savedPayments = localStorage.getItem(`salaryPayments_${uid}`);
  return savedPayments ? JSON.parse(savedPayments) : [];
}

export async function saveSalaryPayment(payload) {
  const uid = uidRequired();
  const savedPayments = await listSalaryPayments();
  const payment = { ...payload, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  localStorage.setItem(`salaryPayments_${uid}`, JSON.stringify([...savedPayments, payment]));
  return payment;
}

export async function updateSalaryPayment(id, payload) {
  const uid = uidRequired();
  const savedPayments = await listSalaryPayments();
  const updatedPayments = savedPayments.map((payment) => (
    payment.id === id ? { ...payment, ...payload } : payment
  ));
  localStorage.setItem(`salaryPayments_${uid}`, JSON.stringify(updatedPayments));
}

export async function removeSalaryPayment(id) {
  const uid = uidRequired();
  const savedPayments = await listSalaryPayments();
  localStorage.setItem(
    `salaryPayments_${uid}`,
    JSON.stringify(savedPayments.filter((payment) => payment.id !== id)),
  );
}

export async function listClassSchedules() {
  const uid = uidRequired();
  const savedSchedules = localStorage.getItem(`classSchedules_${uid}`);
  return savedSchedules ? JSON.parse(savedSchedules) : [];
}

export async function addClassSchedule(payload) {
  const uid = uidRequired();
  const savedSchedules = await listClassSchedules();
  const schedule = { ...payload, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` };
  localStorage.setItem(`classSchedules_${uid}`, JSON.stringify([...savedSchedules, schedule]));
  return schedule;
}

export async function updateClassSchedule(id, payload) {
  const uid = uidRequired();
  const savedSchedules = await listClassSchedules();
  const updatedSchedules = savedSchedules.map((schedule) => {
    if (schedule.id !== id) return schedule;
    const updatedSchedule = { ...schedule, ...payload };
    delete updatedSchedule.date;
    return updatedSchedule;
  });
  localStorage.setItem(`classSchedules_${uid}`, JSON.stringify(updatedSchedules));
}

export async function removeClassScheduleOccurrence(id, date) {
  const uid = uidRequired();
  const savedSchedules = await listClassSchedules();
  const updatedSchedules = savedSchedules.flatMap((schedule) => {
    if (schedule.id !== id) return [schedule];

    if (!schedule.startDate || !schedule.endDate) return [];

    const excludedDates = [...new Set([...(schedule.excludedDates || []), date])];
    return [{ ...schedule, excludedDates }];
  });
  localStorage.setItem(`classSchedules_${uid}`, JSON.stringify(updatedSchedules));
}

export async function listUsers() {
  const snap = await getDocs(collection(db, "users"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function listInstitutesByUser(uid) {
  const snap = await getDocs(collection(db, "users", uid, "institutes"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function approveUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "approved" });
  await setDoc(doc(db, "users", uid, "meta", "init"), { createdAt: new Date() });
}

export async function rejectUser(uid) {
  await updateDoc(doc(db, "users", uid), { status: "rejected" });
}

export async function deleteUser(uid) {
  try {
    const subcollections = ["institutes", "entries", "meta"];
    
    // Delete all subcollections in parallel
    const deletionPromises = subcollections.map(async (sub) => {
      try {
        const snap = await getDocs(collection(db, "users", uid, sub));
        // Delete all docs in this subcollection in parallel
        const docDeletions = snap.docs.map((docSnap) =>
          deleteDoc(doc(db, "users", uid, sub, docSnap.id))
        );
        await Promise.all(docDeletions);
      } catch (err) {
        console.warn(`Error deleting subcollection ${sub}:`, err);
      }
    });
    
    // Wait for all subcollections to be deleted
    await Promise.all(deletionPromises);
    
    // Finally, delete the user document
    await deleteDoc(doc(db, "users", uid));
    console.log(`User ${uid} deleted successfully`);
  } catch (err) {
    console.error(`Error deleting user ${uid}:`, err);
    throw new Error(`Failed to delete user: ${err.message}`);
  }
}

// ── Batches ──────────────────────────────────────────────────────────────────
// Batch doc: { name, instituteId, instituteName, sections: [{id, name}] }

export async function listBatches() {
  const uid = uidRequired();
  const snap = await getDocs(collection(db, "users", uid, "batches"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

export async function addBatch(payload) {
  const uid = uidRequired();
  const docRef = await addDoc(collection(db, "users", uid, "batches"), payload);
  return { id: docRef.id, ...payload };
}

export async function updateBatch(id, payload) {
  const uid = uidRequired();
  await updateDoc(doc(db, "users", uid, "batches", id), payload);
}

export async function removeBatch(id) {
  const uid = uidRequired();
  await deleteDoc(doc(db, "users", uid, "batches", id));
}

export async function createUserProfile(uid, email, name = "") {
  await setDoc(doc(db, "users", uid), { email, name: name || "", status: "pending" });
}

export async function updateUserProfile(uid, updates) {
  await updateDoc(doc(db, "users", uid), updates);
}

export async function readUserProfile(uid) {
  const profile = await getDoc(doc(db, "users", uid));
  return profile.exists() ? profile.data() : null;
}
