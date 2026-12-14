/* City Hall Help Desk - behavior only.
   All page markup lives in the .html files (static HTML and template
   elements). This file clones those templates and fills them with text,
   classes and attributes. */

var pageView = document.body.dataset.view || "login";
var storageKey = "cityHallHelpDeskState";
var savedState = {};

try {
  savedState = JSON.parse(sessionStorage.getItem(storageKey) || "{}");
} catch (error) {
  savedState = {};
}

var T = Array.isArray(savedState.tickets)
  ? savedState.tickets
  : window.HelpDeskData.tickets;
var SL = window.HelpDeskData.statusLabels;
var savedRole =
  savedState.state && savedState.state.role ? savedState.state.role : "barangay";
var routeRole =
  pageView === "staff"
    ? "staff"
    : pageView === "tickets" || pageView === "submit"
      ? "barangay"
      : savedRole;
var ticketParam = new URLSearchParams(window.location.search).get("id");
var S = Object.assign(
  { view: "login", role: "barangay", cur: null, q: "", fs: "All", fc: "All" },
  savedState.state || {},
  {
    view: pageView,
    role: routeRole,
    fs: "All",
    cur:
      pageView === "detail"
        ? ticketParam || (savedState.state && savedState.state.cur) || null
        : null
  }
);
var pendingAttachments = [];
var calendarToday = new Date();
var calendarMonth = new Date(calendarToday.getFullYear(), calendarToday.getMonth(), 1);
var calendarSelection = dateKey(calendarToday);

/* ---------- Small DOM helpers ---------- */

function $(selector) {
  return document.querySelector(selector);
}

function $all(selector) {
  return Array.prototype.slice.call(document.querySelectorAll(selector));
}

// Copy a template from the page and return its first element.
function fromTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

// Map of the data-f="name" elements inside a cloned template.
function fields(node) {
  var map = {};
  node.querySelectorAll("[data-f]").forEach(function (element) {
    map[element.dataset.f] = element;
  });
  return map;
}

function setVisible(element, visible) {
  if (element) {
    element.hidden = !visible;
  }
}

// Replace the value shown after the bold label in a "fact" element.
function setFact(element, value) {
  var label = element.querySelector("b");
  while (element.lastChild && element.lastChild !== label) {
    element.removeChild(element.lastChild);
  }
  element.append(value);
}

function statusKey(value) {
  return String(value).toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function setStatus(element, status) {
  element.className = "status-pill status-" + statusKey(status);
  element.textContent = SL[status] || status;
}

function setPriority(element, priority) {
  if (priority === "Pending") {
    element.className = "priority-chip priority-pending";
    element.textContent = "Awaiting staff review";
    return;
  }
  element.className = "priority-chip priority-" + statusKey(priority);
  element.textContent = priority;
}

function setCategory(element, category) {
  element.className = "category-chip category-" + statusKey(category);
  element.textContent = category;
}

// Show text with the current search keyword wrapped in mark elements.
function setHighlighted(element, value) {
  var text = String(value);
  var query = String(S.q || "").trim().toLowerCase();
  var lower = text.toLowerCase();
  var start = 0;
  var found = query ? lower.indexOf(query, start) : -1;

  element.textContent = "";
  while (found !== -1) {
    var mark = fromTemplate("tpl-mark");
    mark.textContent = text.slice(found, found + query.length);
    element.append(text.slice(start, found), mark);
    start = found + query.length;
    found = lower.indexOf(query, start);
  }
  element.append(text.slice(start));
}

/* ---------- Navigation, storage, messages ---------- */

function pageUrl(view, id) {
  var pages = {
    login: "index.html",
    tickets: "tickets.html",
    staff: "staff.html",
    submit: "tickets.html?new=1",
    detail: "ticket-detail.html"
  };
  var url = pages[view] || "index.html";

  if (view === "detail" && id) {
    url += "?id=" + encodeURIComponent(id);
  }

  var theme = document.documentElement.dataset.theme;
  if (theme === "dark" || theme === "light") {
    url += (url.indexOf("?") === -1 ? "?" : "&") + "theme=" + encodeURIComponent(theme);
  }

  return url;
}

function persist() {
  try {
    sessionStorage.setItem(
      storageKey,
      JSON.stringify({
        tickets: T,
        state: {
          role: S.role,
          q: S.q,
          fs: "All",
          fc: S.fc,
          lgo: S.lgo,
          min: S.min,
          cur: S.cur
        }
      })
    );
  } catch (error) {
    // Changes stay in memory if browser storage is unavailable.
  }
}

function saveFlash(message) {
  try {
    sessionStorage.setItem("cityHallHelpDeskFlash", message);
  } catch (error) {
    // The page still works without a toast after navigation.
  }
}

function go(view, id) {
  S.view = view;
  if (id) {
    S.cur = id;
  }
  persist();
  location.href = pageUrl(view, id || (view === "detail" ? S.cur : null));
}

function toast(message) {
  var element = $("#toast");
  if (!element) {
    return;
  }

  element.textContent = message;
  element.classList.add("is-visible");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(function () {
    element.classList.remove("is-visible");
  }, 2800);
}

function currentUser() {
  return window.HelpDeskData.users[S.role].fullName;
}

function dateNow() {
  return new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
}

function visitLabel(value) {
  if (!value) {
    return "";
  }
  var date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
}

/* ---------- Ticket data helpers ---------- */

function ticketTime(ticket) {
  var timestamp = Date.parse(ticket.createdAt || ticket.date);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function isNewTicket(ticket) {
  var age = Date.now() - ticketTime(ticket);
  return age >= 0 && age < 14 * 24 * 60 * 60 * 1000;
}

function mine() {
  return T.filter(function (ticket) {
    return S.role === "staff" || ticket.brgy === "San Isidro";
  }).sort(function (first, second) {
    return (
      ticketTime(second) - ticketTime(first) ||
      String(second.id).localeCompare(String(first.id))
    );
  });
}

function ticketById(id) {
  return T.filter(function (ticket) {
    return ticket.id === id;
  })[0];
}

function countStatus(tickets, status) {
  return tickets.filter(function (ticket) {
    return ticket.st === status;
  }).length;
}

function dateKey(date) {
  var year = date.getFullYear();
  var month = String(date.getMonth() + 1).padStart(2, "0");
  var day = String(date.getDate()).padStart(2, "0");
  return year + "-" + month + "-" + day;
}

function parsedDateKey(value) {
  if (!value) {
    return null;
  }
  var date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : dateKey(date);
}

function calendarDateFor(ticket) {
  return parsedDateKey(ticket.visit || ticket.createdAt || ticket.date);
}

function calendarTicketsFor(key) {
  return mine().filter(function (ticket) {
    return calendarDateFor(ticket) === key;
  });
}

function renderCalendar() {
  var calendar = $("#sidebar-calendar");
  if (!calendar) {
    return;
  }

  var year = calendarMonth.getFullYear();
  var month = calendarMonth.getMonth();
  var firstDayOffset = (new Date(year, month, 1).getDay() + 6) % 7;
  var daysInMonth = new Date(year, month + 1, 0).getDate();
  var cellCount = Math.ceil((firstDayOffset + daysInMonth) / 7) * 7;
  var grid = $("#calendar-days");

  $("#calendar-month").textContent = calendarMonth.toLocaleDateString("en-PH", {
    month: "long",
    year: "numeric"
  });
  grid.textContent = "";

  for (var index = 0; index < cellCount; index += 1) {
    var day = new Date(year, month, index - firstDayOffset + 1);
    var key = dateKey(day);
    var events = calendarTicketsFor(key);
    var button = document.createElement("button");
    button.type = "button";
    button.className = "calendar-day";
    button.setAttribute("role", "gridcell");
    button.textContent = String(day.getDate());
    button.setAttribute(
      "aria-label",
      day.toLocaleDateString("en-PH", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric"
      }) + (events.length ? ", " + events.length + " ticket event(s)" : "")
    );

    if (day.getMonth() !== month) {
      button.classList.add("is-outside");
    }
    if (key === dateKey(calendarToday)) {
      button.classList.add("is-today");
    }
    if (key === calendarSelection) {
      button.classList.add("is-selected");
    }
    if (events.length) {
      button.classList.add("has-events");
    }

    button.addEventListener("click", function (selectedDate, selectedKey) {
      return function () {
        calendarMonth = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1);
        calendarSelection = selectedKey;
        renderCalendar();
      };
    }(day, key));

    grid.append(button);
  }

  renderCalendarAgenda();
}

function renderCalendarAgenda() {
  var selectedDate = new Date(calendarSelection + "T00:00:00");
  var eventsList = $("#calendar-events");
  var tickets = calendarTicketsFor(calendarSelection);

  $("#calendar-agenda-title").textContent = selectedDate.toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric"
  });
  eventsList.textContent = "";

  if (!tickets.length) {
    var empty = document.createElement("li");
    empty.className = "calendar-empty";
    empty.textContent = "No ticket dates on this day.";
    eventsList.append(empty);
    return;
  }

  tickets.forEach(function (ticket) {
    var item = document.createElement("li");
    var link = document.createElement("a");
    var eventType = ticket.visit ? "Visit" : "Filed";
    item.className = "calendar-event";
    link.href = pageUrl("detail", ticket.id);
    link.textContent = eventType + " · #" + ticket.id + " · " + ticket.sub;
    item.append(link);
    eventsList.append(item);
  });
}

function bindCalendar() {
  var previous = $("#calendar-prev");
  var next = $("#calendar-next");
  if (!previous || !next) {
    return;
  }

  previous.addEventListener("click", function () {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1);
    calendarSelection = dateKey(calendarMonth);
    renderCalendar();
  });
  next.addEventListener("click", function () {
    calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1);
    calendarSelection = dateKey(calendarMonth);
    renderCalendar();
  });
}

function formatBytes(size) {
  if (size < 1024) {
    return size + " B";
  }
  if (size < 1024 * 1024) {
    return (size / 1024).toFixed(1) + " KB";
  }
  return (size / (1024 * 1024)).toFixed(1) + " MB";
}

function todayLabel() {
  return new Date().toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric"
  });
}

function nextTicketId() {
  var highest = T.reduce(function (max, ticket) {
    return Math.max(max, Number(String(ticket.id).replace(/\D/g, "")) || 0);
  }, 1042);
  return "TK-" + (highest + 1);
}

/* ---------- Activity log ---------- */

function initialActivity(ticket) {
  var events = [
    {
      title: "Ticket filed",
      details: "Ticket submitted for City Hall review.",
      date: ticket.date,
      actor: ticket.who,
      kind: "status"
    }
  ];

  if (ticket.tech) {
    events.push({
      title: "Assigned Person set",
      details: ticket.tech,
      date: ticket.date,
      actor: "City Hall",
      kind: "assignment"
    });
  }

  if (ticket.st === "InProgress" || ticket.st === "Resolved") {
    events.push({
      title: "Work in progress",
      details: "The support request is being handled.",
      date: ticket.date,
      actor: ticket.tech || "City Hall",
      kind: "status"
    });
  }

  if (ticket.st === "Resolved") {
    events.push({
      title: "Marked resolved",
      details: "The ticket was closed by City Hall.",
      date: ticket.date,
      actor: ticket.tech || "City Hall",
      kind: "status"
    });
  }

  return events;
}

function activityFor(ticket) {
  return Array.isArray(ticket.activity) ? ticket.activity : initialActivity(ticket);
}

function addActivity(ticket, title, details, kind) {
  if (!Array.isArray(ticket.activity)) {
    ticket.activity = initialActivity(ticket);
  }

  ticket.activity.push({
    title: title,
    details: details || "",
    date: dateNow(),
    actor: currentUser(),
    kind: kind || "update"
  });
}

/* ---------- Page chrome (sidebar, header) ---------- */

var pageTitles = {
  tickets: "My tickets",
  staff: "All support tickets",
  submit: "Submit a support ticket",
  detail: "Ticket details"
};

function applyChrome() {
  var app = $("#app");
  if (!app) {
    return;
  }

  var staff = S.role === "staff";
  var activeNav = S.view === "detail" ? (staff ? "staff" : "tickets") : S.view;

  $all("[data-role]").forEach(function (element) {
    element.hidden = element.dataset.role !== S.role;
  });
  $all("[data-nav]").forEach(function (link) {
    link.classList.toggle("on", link.dataset.nav === activeNav);
  });
  $all("[data-set-role]").forEach(function (button) {
    var on = button.dataset.setRole === S.role;
    button.classList.toggle("on", on);
    button.setAttribute("aria-pressed", String(on));
  });

  $("#page-title").textContent = pageTitles[S.view] || "";
  var user = window.HelpDeskData.users[S.role];
  $("#who-tag").textContent = user.label;
  $("#who-tag").classList.toggle("staff", staff);
  $("#who-name").textContent = user.displayName;
  $("#who-av").textContent = user.initials;

  app.classList.toggle("min", Boolean(S.min));
  $("#menu-toggle").setAttribute("aria-expanded", String(!S.min));
}

function toggleNav() {
  S.min = !S.min;
  persist();
  applyChrome();
}

function setRole(role) {
  S.role = role;
  go(role === "staff" ? "staff" : "tickets");
}

/* ---------- Ticket list (tickets.html and staff.html) ---------- */

function renderList() {
  var staff = S.role === "staff";
  var all = mine();
  var query = (S.q || "").toLowerCase();
  var filtered = all.filter(function (ticket) {
    var text = [ticket.id, ticket.sub, ticket.brgy, ticket.cat, ticket.who, ticket.tech]
      .join(" ")
      .toLowerCase();
    return (
      (S.fs === "All" || ticket.st === S.fs) &&
      (S.fc === "All" || ticket.cat === S.fc) &&
      (!query || text.indexOf(query) > -1)
    );
  });

  $("#stat-first-label").textContent = staff ? "Open, unassigned" : "Total submitted";
  $("#stat-first").textContent = staff ? countStatus(all, "Open") : all.length;
  $("#stat-assigned").textContent = countStatus(all, "Assigned");
  $("#stat-progress").textContent = countStatus(all, "InProgress");
  $("#stat-resolved").textContent = countStatus(all, "Resolved");

  var body = $("#ticket-rows");
  body.textContent = "";

  filtered.forEach(function (ticket) {
    var row = fromTemplate("tpl-ticket-row");
    var f = fields(row);
    var newTicket = isNewTicket(ticket);
    var meta = staff ? ticket.brgy + ", " + ticket.who : "Brgy. " + ticket.brgy;

    row.classList.add("priority-row-" + statusKey(ticket.pri));
    setHighlighted(f.id, ticket.id);
    setHighlighted(f.sub, ticket.sub);
    f.age.className = "age-badge " + (newTicket ? "is-new" : "is-older");
    f.age.textContent = newTicket ? "New" : "Older";
    f.metaWrap.title = meta;
    setCategory(f.cat, ticket.cat);
    setHighlighted(f.meta, meta);
    setPriority(f.pri, ticket.pri);
    setStatus(f.status, ticket.st);
    f.person.textContent = ticket.tech || "Not assigned";
    f.date.textContent = ticket.date;
    f.view.href = pageUrl("detail", ticket.id);

    if (staff && ticket.st === "Resolved") {
      setVisible(f.reassigned, true);
    } else if (staff) {
      f.assign.textContent = ticket.tech ? "Reassign" : "Assign";
      setVisible(f.assign, true);
      f.assign.addEventListener("click", function () {
        openAssign(ticket.id);
      });
    }

    body.append(row);
  });

  setVisible($("#ticket-table"), filtered.length > 0);
  setVisible($("#ticket-empty"), filtered.length === 0);
}

function bindList() {
  var query = $("#q");
  var status = $("#fs");
  var category = $("#fc");
  var guide = $("#color-guide");

  query.value = S.q || "";
  status.value = S.fs || "All";
  if (status.value !== S.fs) {
    S.fs = "All";
    status.value = "All";
  }
  category.value = S.fc || "All";
  guide.open = S.lgo !== false;

  query.addEventListener("input", function () {
    S.q = query.value;
    persist();
    renderList();
  });
  status.addEventListener("change", function () {
    S.fs = status.value;
    persist();
    renderList();
  });
  category.addEventListener("change", function () {
    S.fc = category.value;
    persist();
    renderList();
  });
  guide.addEventListener("toggle", function () {
    S.lgo = guide.open;
    persist();
  });
  $("#clear-filters").addEventListener("click", function () {
    S.q = "";
    S.fc = "All";
    S.fs = "All";
    query.value = "";
    status.value = "All";
    category.value = "All";
    persist();
    renderList();
  });

  var openSubmitButton = $("#open-submit");
  if (openSubmitButton) {
    openSubmitButton.addEventListener("click", openSubmit);
  }
}

/* ---------- File lists and uploads ---------- */

function renderFiles(container, files, emptyMessage) {
  container.textContent = "";

  if (!files || !files.length) {
    var empty = fromTemplate("tpl-file-empty");
    empty.textContent = emptyMessage;
    container.append(empty);
    return;
  }

  var list = fromTemplate("tpl-file-list");
  files.forEach(function (file) {
    var item = fromTemplate("tpl-file-item");
    var f = fields(item);
    var isImage = file.type && file.type.indexOf("image/") === 0;

    f.icon.textContent = isImage ? "▧" : "▤";
    f.name.textContent = file.name;
    f.name.title = file.name;
    f.meta.textContent =
      formatBytes(Number(file.size) || 0) +
      " · Uploaded by " + (file.uploader || "Unknown") +
      " · " + (file.uploadedAt || "");
    list.append(item);
  });
  container.append(list);
}

function addFiles(fileList, scope) {
  var files = Array.from(fileList || []);
  if (!files.length) {
    return;
  }

  var uploadedAt = dateNow();
  var records = files.map(function (file) {
    return {
      id: Date.now() + "-" + Math.random().toString(16).slice(2),
      name: file.name,
      size: file.size,
      type: file.type || "application/octet-stream",
      uploader: currentUser(),
      uploadedAt: uploadedAt
    };
  });

  if (scope === "detail") {
    var ticket = ticketById(S.cur);
    if (!ticket) {
      return;
    }
    ticket.attachments = Array.isArray(ticket.attachments) ? ticket.attachments : [];
    records.forEach(function (file) {
      ticket.attachments.push(file);
      addActivity(ticket, "File attached", file.name, "attachment");
    });
    persist();
    renderDetail();
    toast(records.length + " file(s) added to the ticket");
    return;
  }

  pendingAttachments = pendingAttachments.concat(records);
  renderFiles($("#pending-files"), pendingAttachments, "No files selected yet.");
}

function bindUploads() {
  var input = $("#file-input");
  var dropArea = $("#upload-drop");
  if (!input || !dropArea) {
    return;
  }

  input.addEventListener("change", function () {
    addFiles(input.files, input.dataset.scope);
    input.value = "";
  });
  dropArea.addEventListener("dragover", function (event) {
    event.preventDefault();
    dropArea.classList.add("dragging");
  });
  dropArea.addEventListener("dragleave", function () {
    dropArea.classList.remove("dragging");
  });
  dropArea.addEventListener("drop", function (event) {
    event.preventDefault();
    dropArea.classList.remove("dragging");
    addFiles(event.dataTransfer.files, input.dataset.scope);
  });
}

/* ---------- Submit ticket (submit-ticket.html) ---------- */

function addNewTicket(event) {
  event.preventDefault();
  var category = $("#c");
  var subject = $("#s");
  var description = $("#d");
  var valid = true;

  [category, subject, description].forEach(function (field) {
    var empty = !field.value.trim();
    field.classList.toggle("bad", empty);
    if (empty) {
      valid = false;
    }
  });

  if (!valid) {
    $("#tf").querySelector(".bad").focus();
    return;
  }

  var ticket = {
    id: nextTicketId(),
    brgy: "San Isidro",
    who: "Kagawad R. Morales",
    sub: subject.value.trim(),
    cat: category.value,
    pri: "Pending",
    st: "Open",
    tech: "",
    date: todayLabel(),
    createdAt: new Date().toISOString(),
    desc: description.value.trim(),
    attachments: pendingAttachments.slice(),
    activity: []
  };

  ticket.activity.push({
    title: "Ticket filed",
    details: "Submitted for City Hall review.",
    date: dateNow(),
    actor: currentUser(),
    kind: "status"
  });
  ticket.attachments.forEach(function (file) {
    ticket.activity.push({
      title: "File attached",
      details: file.name,
      date: file.uploadedAt,
      actor: file.uploader,
      kind: "attachment"
    });
  });

  T.unshift(ticket);
  pendingAttachments = [];
  persist();
  closeM();
  renderList();
  renderCalendar();
  toast("Ticket #" + ticket.id + " submitted");
}

function bindSubmit() {
  renderFiles($("#pending-files"), pendingAttachments, "No files selected yet.");
  $("#tf").addEventListener("submit", addNewTicket);
  $all("[data-close-modal]").forEach(function (button) {
    button.addEventListener("click", closeM);
  });
}

function openSubmit() {
  var modal = $("#modal");
  modal.textContent = "";
  modal.append(fromTemplate("tpl-submit-ticket"));
  modal.classList.add("on");
  bindSubmit();
  bindUploads();
  $("#c").focus();
}

/* ---------- Ticket details (ticket-detail.html) ---------- */

function renderProgress(ticket) {
  var order = ["Open", "Assigned", "InProgress", "Resolved"];
  var active = order.indexOf(ticket.st);
  if (active < 0) {
    active = 0;
  }
  var percent = [8, 38, 70, 100][active];

  setStatus($("#p-status"), ticket.st);
  $("#p-track").setAttribute("aria-valuenow", String(percent));
  $("#p-bar").style.setProperty("--percent", percent + "%");

  $all(".progress-steps li").forEach(function (step, index) {
    step.className = index < active ? "complete" : index === active ? "active" : "";
    step.querySelector("span").textContent = index < active ? "✓" : String(index + 1);
  });
}

function renderActivity(ticket) {
  var list = $("#activity-list");
  list.textContent = "";

  activityFor(ticket).forEach(function (entry) {
    var item = fromTemplate("tpl-activity");
    var f = fields(item);

    item.classList.add("kind-" + statusKey(entry.kind || "update"));

    if (entry.kind === "status") {
      var matched = Object.keys(SL).filter(function (status) {
        return entry.title === "Status changed to " + SL[status];
      })[0];

      if (entry.title === "Ticket filed") {
        matched = "Open";
      } else if (entry.title === "Work in progress") {
        matched = "InProgress";
      } else if (entry.title === "Marked resolved") {
        matched = "Resolved";
      }
      item.classList.add("activity-status-" + statusKey(matched || ticket.st));
    }

    f.title.textContent = entry.title;
    if (entry.details && entry.kind === "note") {
      f.noteText.textContent = entry.details;
      setVisible(f.note, true);
    } else if (entry.details) {
      f.desc.textContent = entry.details;
      setVisible(f.desc, true);
    }
    f.meta.textContent = (entry.date || "") + " · " + (entry.actor || "City Hall Help Desk");
    list.append(item);
  });
}

function renderDetail() {
  var ticket = ticketById(S.cur) || (S.cur ? null : T[0]);
  var staff = S.role === "staff";

  setVisible($("#detail-missing"), !ticket);
  setVisible($("#detail-body"), Boolean(ticket));
  $("#back-link").href = pageUrl(staff ? "staff" : "tickets");
  if (!ticket) {
    return;
  }

  $("#d-id").textContent = "#" + ticket.id;
  $("#d-sub").textContent = ticket.sub;
  $("#d-filed").textContent = "Filed by " + ticket.who + ", Brgy. " + ticket.brgy;
  setStatus($("#d-status"), ticket.st);
  setPriority($("#d-pri"), ticket.pri);
  setCategory($("#d-cat"), ticket.cat);
  setFact($("#d-person"), ticket.tech || "Not assigned");
  setFact($("#d-date"), ticket.date);
  setFact($("#d-visit"), visitLabel(ticket.visit));
  setVisible($("#d-visit"), Boolean(ticket.visit));
  $("#d-dispatch em").textContent = ticket.dispatchNotes || "";
  setVisible($("#d-dispatch"), Boolean(ticket.dispatchNotes));

  renderProgress(ticket);
  renderActivity(ticket);

  var resolved = ticket.st === "Resolved";
  setVisible($("#status-edit"), !resolved);
  setVisible($("#status-done"), resolved);
  var select = $("#detail-status");
  select.textContent = "";
  Object.keys(SL).forEach(function (status) {
    select.append(new Option(SL[status], status, false, status === ticket.st));
  });

  renderFiles($("#detail-files"), ticket.attachments, "No files have been uploaded.");
}

function bindDetail() {
  $("#note-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var note = $("#note-text").value.trim();
    var ticket = ticketById(S.cur);
    if (!note) {
      $("#note-text").focus();
      return;
    }
    if (!ticket) {
      return;
    }
    addActivity(ticket, "Note added", note, "note");
    $("#note-text").value = "";
    persist();
    renderDetail();
    toast("Note added to activity");
  });

  $("#save-status").addEventListener("click", function () {
    var ticket = ticketById(S.cur);
    var nextStatus = $("#detail-status").value;
    if (!ticket || ticket.st === nextStatus) {
      return;
    }
    addActivity(
      ticket,
      "Status changed to " + (SL[nextStatus] || nextStatus),
      "The processing progress was updated.",
      "status"
    );
    ticket.st = nextStatus;
    persist();
    renderDetail();
    toast("Status updated");
  });
}

/* ---------- Assignment pop-up (staff.html) ---------- */

var assignedPeople = window.HelpDeskData.assignees;

function openAssign(id) {
  var ticket = ticketById(id);
  if (!ticket || ticket.st === "Resolved") {
    return;
  }

  var card = fromTemplate("tpl-assign");
  var selectedStatus = ticket.st === "Open" ? "Assigned" : ticket.st;

  fields(card).ref.textContent = "#" + ticket.id + " · " + ticket.sub;
  assignedPeople.forEach(function (person) {
    card
      .querySelector("#assignee")
      .append(new Option(person[0] + " · " + person[1], person[0], false, person[0] === ticket.tech));
  });
  Object.keys(SL).forEach(function (status) {
    card
      .querySelector("#assignment-status")
      .append(new Option(SL[status], status, false, status === selectedStatus));
  });
  ["Low", "Medium", "High", "Urgent"].forEach(function (priority) {
    card
      .querySelector("#assignment-priority")
      .append(new Option(priority, priority, false, priority === ticket.pri));
  });
  card.querySelector("#visit-date").value = ticket.visit || "";
  card.querySelector("#dispatch-notes").value = ticket.dispatchNotes || "";

  card.querySelector("form").addEventListener("submit", function (event) {
    saveAssignment(ticket, event);
  });
  card.querySelector("[data-close-modal]").addEventListener("click", closeM);

  var modal = $("#modal");
  modal.textContent = "";
  modal.append(card);
  modal.classList.add("on");
  $("#assignee").focus();
}

function saveAssignment(ticket, event) {
  event.preventDefault();
  var priority = $("#assignment-priority");
  var error = $(".assignment-error");

  if (!priority.value) {
    error.textContent = "Choose a priority to continue.";
    priority.focus();
    return;
  }

  error.textContent = "";
  var nextAssignee = $("#assignee").value;
  var nextStatus = $("#assignment-status").value;
  var nextVisit = $("#visit-date").value;
  var nextNotes = $("#dispatch-notes").value.trim();
  var previousVisit = ticket.visit;
  var changed = false;

  if (ticket.tech !== nextAssignee) {
    addActivity(ticket, "Assigned Person updated", "Assigned to " + nextAssignee + ".", "assignment");
    ticket.tech = nextAssignee;
    changed = true;
  }

  if (ticket.st !== nextStatus) {
    addActivity(
      ticket,
      "Status changed to " + (SL[nextStatus] || nextStatus),
      "The processing progress was updated.",
      "status"
    );
    ticket.st = nextStatus;
    changed = true;
  }

  if (ticket.pri !== priority.value) {
    addActivity(ticket, "Priority updated", "Priority set to " + priority.value + ".", "update");
    ticket.pri = priority.value;
    changed = true;
  }

  if (previousVisit !== nextVisit) {
    ticket.visit = nextVisit;
    if (nextVisit) {
      addActivity(ticket, "Visit scheduled", "A visit date and time were added.", "assignment");
      var scheduledDate = new Date(nextVisit);
      calendarSelection = dateKey(scheduledDate);
      calendarMonth = new Date(scheduledDate.getFullYear(), scheduledDate.getMonth(), 1);
    } else if (previousVisit) {
      addActivity(ticket, "Visit schedule cleared", "The scheduled visit was removed.", "assignment");
    }
    changed = true;
  }

  if (ticket.dispatchNotes !== nextNotes) {
    ticket.dispatchNotes = nextNotes;
    if (nextNotes) {
      addActivity(ticket, "Dispatch notes updated", nextNotes, "note");
    }
    changed = true;
  }

  if (!changed) {
    addActivity(ticket, "Assignment reviewed", "No details were changed.", "update");
  }

  persist();
  closeM();
  renderList();
  renderCalendar();
  toast("Assignment saved");
}

function closeM() {
  var modal = $("#modal");
  if (modal) {
    modal.classList.remove("on");
  }
}

function bindModalDismiss() {
  var modal = $("#modal");
  if (!modal) {
    return;
  }
  modal.addEventListener("click", function (event) {
    if (event.target === modal) {
      closeM();
    }
  });
}

/* ---------- Sign in (index.html) ---------- */

function bindLogin() {
  var form = $("#lf");

  form.addEventListener("submit", function (event) {
    event.preventDefault();
  });
  form.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && event.target.type !== "button" && event.target.type !== "checkbox") {
      event.preventDefault();
      $("#lb").click();
    }
  });

  $("#lb").addEventListener("click", function () {
    var username = $("#u").value.trim();
    var password = $("#p").value;
    var valid = Boolean(username && password);

    $("#le").classList.toggle("is-visible", !valid);
    $("#u").classList.toggle("bad", !username);
    $("#p").classList.toggle("bad", !password);

    if (valid) {
      go(S.role === "staff" ? "staff" : "tickets");
    }
  });

  $("#sp").addEventListener("click", function () {
    var input = $("#p");
    var show = input.type === "password";
    input.type = show ? "text" : "password";
    this.textContent = show ? "Hide" : "Show";
    this.setAttribute("aria-pressed", String(show));
  });
}

/* ---------- Start-up ---------- */

function init() {
  if (S.view === "submit") {
    location.replace(pageUrl("submit"));
    return;
  }

  if (S.view === "login") {
    bindLogin();
  } else {
    persist();
    applyChrome();
    bindModalDismiss();
    bindCalendar();
    renderCalendar();
    $("#menu-toggle").addEventListener("click", toggleNav);
    $all("[data-set-role]").forEach(function (button) {
      button.addEventListener("click", function () {
        setRole(button.dataset.setRole);
      });
    });

    if (S.view === "tickets" || S.view === "staff") {
      bindList();
      renderList();
      if (S.view === "tickets" && new URLSearchParams(location.search).get("new") === "1") {
        openSubmit();
      }
    } else if (S.view === "detail") {
      bindDetail();
      renderDetail();
      bindUploads();
    }
  }

  if (window.CityHallTheme) {
    window.CityHallTheme.sync();
  }

  var flash = null;
  try {
    flash = sessionStorage.getItem("cityHallHelpDeskFlash");
    if (flash) {
      sessionStorage.removeItem("cityHallHelpDeskFlash");
    }
  } catch (error) {
    flash = null;
  }
  if (flash) {
    toast(flash);
  }
}

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape") {
    closeM();
  }
});

init();
