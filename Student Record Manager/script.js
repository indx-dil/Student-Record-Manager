// ===== DATABASE (IndexedDB) =====
const DB_NAME = "studentDB";
const STORE = "students";
let db;


function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 2);
    req.onupgradeneeded = () => {
      const d = req.result;
      if (d.objectStoreNames.contains(STORE)) d.deleteObjectStore(STORE);
      const store = d.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      store.createIndex("Enrollment", "Enrollment", { unique: true }); // enrollment duplicate nahi hoga
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}


function tx(mode) {
  return db.transaction(STORE, mode).objectStore(STORE);
}

function wrap(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

const getAll = () => wrap(tx("readonly").getAll());
const saveStudent = (s) => wrap(tx("readwrite").put(s)); // id ho to update, nahi to create
const removeStudent = (id) => wrap(tx("readwrite").delete(id));

// ===== UI =====
const $ = (id) => document.getElementById(id);
const form = $("studentForm");


// Ye naam HTML ke input/select ke id se bilkul same hone chahiye
const fields = ["Enrollment", "name", "GR", "course", "Subject", "Assignment"];

// Har course ke subjects yahan likho (apne hisaab se badal lena)
const subjectsByCourse = {
  "BCA":    ["BM", "AOC", "PP1", "BWD", "ES", "ENT"],
  "BBA":    ["Financial Management", "Marketing", "Accounting", "HR"],
  "B.Com":  ["Financial Accounting", "Business Economics", "Income Tax Law", "Business Law"],
  "B.Sc":   ["Organic & inorganic Chemistry", "Cell Biology & Genetics", "Analytical Techniques", "Data Science"],
  "B.Tech": ["DSA", "DBMS", "JAVA", "Python"]
};

// Course ke hisaab se Subject dropdown bharta hai
function fillSubjects(course, selected = "") {
  const sel = $("Subject");
  const list = subjectsByCourse[course] || [];
  sel.innerHTML =
    `<option value="">${list.length ? "Select Subject" : "Select course first"}</option>` +
    list.map((s) => `<option>${s}</option>`).join("");
  sel.value = selected;
}

// Course badalte hi subjects badal jayenge
$("course").addEventListener("change", (e) => fillSubjects(e.target.value));

let students = [];
let editingId = null;

async function load() {
  students = await getAll();
  render();
}

function render() {
  const q = $("search").value.trim().toLowerCase();
  const list = students
    .filter((s) => fields.some((f) => String(s[f]).toLowerCase().includes(q)))
    .sort((a, b) => a.Enrollment.localeCompare(b.Enrollment, undefined, { numeric: true }));

  $("count").textContent = `${students.length} student${students.length === 1 ? "" : "s"}`;

  $("tbody").innerHTML = list
    .map(
      (s) => `
      <tr class="${s.id === editingId ? "editing" : ""}">
        <td>${esc(s.Enrollment)}</td>
        <td>${esc(s.name)}</td>
        <td>${esc(s.GR)}</td>
        <td>${esc(s.course)}</td>
        <td>${esc(s.Subject)}</td>
        <td>${esc(s.Assignment)}</td>
        <td>
          <button class="row-btn edit" data-edit="${s.id}">Edit</button>
          <button class="row-btn del" data-del="${s.id}">Delete</button>
        </td>
      </tr>`
    )
    .join("");

  
  const empty = $("empty");
  empty.hidden = list.length > 0;
  empty.textContent = students.length
    ? "No student matches your search."
    : "No students yet. Add the first one using the form.";
}

// Text ko safe banata hai (HTML injection se bachne ke liye)
function esc(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

function validate(data) {
  if (fields.some((f) => !data[f])) return "Please fill in all fields.";
  const clash = students.find((s) => s.Enrollment === data.Enrollment && s.id !== editingId);
  if (clash) return `Enrollment ${data.Enrollment} already belongs to ${clash.name}.`;
  return "";
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = {};
  fields.forEach((f) => (data[f] = $(f).value.trim()));

  const msg = validate(data);
  $("error").textContent = msg;
  if (msg) return;

  if (editingId !== null) data.id = editingId;
  await saveStudent(data);
  resetForm();
  load();
});

$("tbody").addEventListener("click", async (e) => {
  const editId = e.target.dataset.edit;
  const delId = e.target.dataset.del;

  if (editId) {
    const s = students.find((x) => x.id === Number(editId));
    fields.forEach((f) => ($(f).value = s[f]));
    fillSubjects(s.course, s.Subject); // edit karte time sahi subject select rahe
    editingId = s.id;
    $("formTitle").textContent = "Edit student";
    $("saveBtn").textContent = "Save changes";
    $("cancelBtn").hidden = false;
    $("error").textContent = "";
    $("Enrollment").focus();
    render();
  }

  if (delId) {
    const s = students.find((x) => x.id === Number(delId));
    if (confirm(`Delete ${s.name} (Enrollment ${s.Enrollment})?`)) {
      await removeStudent(s.id);
      if (editingId === s.id) resetForm();
      load();
    }
  }
});

function resetForm() {
  form.reset();
  fillSubjects(""); // form clear hone par subject list bhi reset ho
  editingId = null;
  $("formTitle").textContent = "Add student";
  $("saveBtn").textContent = "Add student";
  $("cancelBtn").hidden = true;
  $("error").textContent = "";
}

$("cancelBtn").addEventListener("click", () => {
  resetForm();
  render();
});
$("search").addEventListener("input", render);

// ===== START =====
openDB().then((database) => {
  db = database;
  load();
});

