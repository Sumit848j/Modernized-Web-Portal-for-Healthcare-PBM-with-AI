const STORAGE_KEY = "anushkaAppointmentManagementV1";

const doctors = [
  {
    id: "dr-meera-nair",
    name: "Dr. Meera Nair",
    specialty: "Cardiology",
    room: "Room 201",
    days: ["Mon", "Wed", "Thu", "Fri"],
    slots: ["09:00", "09:30", "10:00", "10:30", "11:00", "11:30", "14:00", "14:30", "15:00"]
  },
  {
    id: "dr-arjun-rao",
    name: "Dr. Arjun Rao",
    specialty: "Orthopedics",
    room: "Room 108",
    days: ["Tue", "Thu", "Sat"],
    slots: ["10:00", "10:30", "11:00", "11:30", "12:00", "16:00", "16:30", "17:00"]
  },
  {
    id: "dr-sana-iqbal",
    name: "Dr. Sana Iqbal",
    specialty: "Dermatology",
    room: "Room 305",
    days: ["Mon", "Tue", "Thu", "Fri"],
    slots: ["09:30", "10:00", "10:30", "13:00", "13:30", "15:30", "16:00"]
  },
  {
    id: "dr-vikram-sen",
    name: "Dr. Vikram Sen",
    specialty: "Pediatrics",
    room: "Room 112",
    days: ["Wed", "Thu", "Fri", "Sat"],
    slots: ["08:30", "09:00", "09:30", "10:00", "10:30", "12:30", "13:00"]
  },
  {
    id: "dr-kavya-menon",
    name: "Dr. Kavya Menon",
    specialty: "Neurology",
    room: "Room 404",
    days: ["Tue", "Thu"],
    slots: ["11:00", "11:30", "12:00", "15:00", "15:30", "16:00"]
  }
];

let state = null;
let confirmCallback = null;
let toastTimer = null;

const els = {};

document.addEventListener("DOMContentLoaded", init);

function init() {
  cacheElements();
  state = loadState();
  setupDates();
  populateDoctorControls();
  bindEvents();
  updateTimeOptions();
  renderAll();
  refreshIcons();
}

function cacheElements() {
  [
    "sidebarToday", "sidebarStatus", "statToday", "statTodayMeta", "statQueue", "statQueueMeta",
    "statReminders", "statRemindersMeta", "statCancelled", "searchInput", "dateFilter",
    "doctorFilter", "statusFilter", "resetFilters", "appointmentTable", "emptyAppointments",
    "appointmentForm", "editingId", "patientName", "patientPhone", "appointmentDate",
    "doctorSelect", "timeSelect", "appointmentType", "notes", "remind24", "remind2",
    "priorityCheck", "bookingBadge", "submitLabel", "cancelEdit", "scheduleDate",
    "doctorSchedule", "queueList", "emptyQueue", "callNext", "reminderList",
    "emptyReminders", "sendDueReminders", "sendRemindersPanel", "exportFiltered",
    "exportToday", "copySummary", "clearDemo", "clearHistory", "historyList",
    "emptyHistory", "reminderReadiness", "confirmModal", "confirmMessage",
    "modalCancel", "modalConfirm", "toast"
  ].forEach((id) => {
    els[id] = document.getElementById(id);
  });
}

function setupDates() {
  const today = todayISO();
  els.sidebarToday.textContent = formatDateLong(today);
  els.dateFilter.value = today;
  els.scheduleDate.value = today;
  els.appointmentDate.value = today;
  els.appointmentDate.min = today;
  els.scheduleDate.min = addDays(today, -7);
}

function populateDoctorControls() {
  const doctorOptions = doctors.map((doctor) => `<option value="${doctor.id}">${doctor.name} - ${doctor.specialty}</option>`).join("");
  els.doctorSelect.innerHTML = doctorOptions;
  els.doctorFilter.innerHTML = `<option value="all">All Doctors</option>${doctorOptions}`;
}

function bindEvents() {
  els.appointmentForm.addEventListener("submit", saveAppointment);
  els.appointmentDate.addEventListener("change", () => updateTimeOptions());
  els.doctorSelect.addEventListener("change", () => updateTimeOptions());
  els.scheduleDate.addEventListener("change", renderDoctorSchedule);
  els.searchInput.addEventListener("input", renderAppointments);
  els.dateFilter.addEventListener("change", renderAll);
  els.doctorFilter.addEventListener("change", renderAppointments);
  els.statusFilter.addEventListener("change", renderAppointments);
  els.resetFilters.addEventListener("click", resetFilters);
  els.cancelEdit.addEventListener("click", resetForm);
  els.appointmentTable.addEventListener("click", handleAppointmentAction);
  els.queueList.addEventListener("click", handleQueueAction);
  els.callNext.addEventListener("click", callNextPatient);
  els.sendDueReminders.addEventListener("click", sendDueReminders);
  els.sendRemindersPanel.addEventListener("click", sendDueReminders);
  els.exportFiltered.addEventListener("click", exportFilteredAppointments);
  els.exportToday.addEventListener("click", exportTodayAppointments);
  els.copySummary.addEventListener("click", copyScheduleSummary);
  els.clearDemo.addEventListener("click", () => {
    confirmAction("Restore the original demo appointments and queue?", () => {
      state = createInitialState();
      saveState();
      resetForm();
      renderAll();
      showToast("Demo data restored.");
    });
  });
  els.clearHistory.addEventListener("click", () => {
    confirmAction("Clear the appointment history log?", () => {
      state.history = [];
      saveState();
      renderHistory();
      showToast("History cleared.");
    });
  });
  els.modalCancel.addEventListener("click", closeConfirmModal);
  els.modalConfirm.addEventListener("click", () => {
    if (typeof confirmCallback === "function") {
      confirmCallback();
    }
    closeConfirmModal();
  });
  document.querySelectorAll("[data-scroll-target]").forEach((button) => {
    button.addEventListener("click", () => {
      const target = document.getElementById(button.dataset.scrollTarget);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    });
  });
  document.querySelectorAll(".side-nav a").forEach((link) => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".side-nav a").forEach((item) => item.classList.remove("active"));
      link.classList.add("active");
    });
  });
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (parsed && Array.isArray(parsed.appointments) && Array.isArray(parsed.history)) {
      return parsed;
    }
  } catch (error) {
    console.warn("Could not load saved appointments", error);
  }
  const fresh = createInitialState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
  return fresh;
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function createInitialState() {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  const yesterday = addDays(today, -1);
  const appointments = [
    makeAppointment("APT-7001", "Riya Sharma", "+91 98765 43210", "dr-meera-nair", today, "09:30", "Follow-up", "Confirmed", "Waiting", "Pending", true, true, true, "ECG report review", addMinutes(-55)),
    makeAppointment("APT-7002", "Kabir Malhotra", "+91 99887 77665", "dr-arjun-rao", today, "10:30", "Consultation", "Booked", "Scheduled", "Pending", true, true, false, "Knee pain after sports injury", addMinutes(-35)),
    makeAppointment("APT-7003", "Nisha Patel", "+91 91234 56789", "dr-sana-iqbal", today, "13:00", "Diagnostic Review", "Booked", "Scheduled", "Pending", true, false, false, "Skin allergy test results", addMinutes(-26)),
    makeAppointment("APT-7004", "Aarav Iyer", "+91 90000 12345", "dr-vikram-sen", today, "08:30", "Consultation", "Completed", "Completed", "Sent", true, true, false, "Fever follow-up", addMinutes(-100)),
    makeAppointment("APT-7005", "Megha Kapoor", "+91 96666 77889", "dr-kavya-menon", tomorrow, "11:00", "Teleconsultation", "Confirmed", "Scheduled", "Pending", true, true, false, "Migraine medication review", addMinutes(-18)),
    makeAppointment("APT-7006", "Farhan Ali", "+91 95555 11223", "dr-meera-nair", yesterday, "14:00", "Consultation", "Cancelled", "Removed", "Not Needed", false, false, false, "Patient requested cancellation", addMinutes(-180))
  ];

  return {
    appointments,
    history: [
      historyEntry("Queue updated", "Riya Sharma checked in and moved to the waiting queue.", appointments[0].id, addMinutes(-53)),
      historyEntry("Appointment booked", "Megha Kapoor was booked with Dr. Kavya Menon for tomorrow.", appointments[4].id, addMinutes(-18)),
      historyEntry("Appointment cancelled", "Farhan Ali cancelled the cardiology consultation.", appointments[5].id, addMinutes(-8))
    ]
  };
}

function makeAppointment(id, patientName, phone, doctorId, date, time, type, status, queueStatus, reminderStatus, remind24, remind2, priority, notes, createdAt) {
  return {
    id,
    patientName,
    phone,
    doctorId,
    date,
    time,
    type,
    status,
    queueStatus,
    reminderStatus,
    remind24,
    remind2,
    priority,
    notes,
    createdAt,
    updatedAt: createdAt,
    checkedInAt: queueStatus === "Waiting" ? createdAt : ""
  };
}

function renderAll() {
  renderStats();
  renderAppointments();
  renderDoctorSchedule();
  renderQueue();
  renderReminders();
  renderHistory();
  updateTimeOptions();
  refreshIcons();
}

function renderStats() {
  const today = todayISO();
  const todaysAppointments = state.appointments.filter((appointment) => appointment.date === today);
  const confirmed = todaysAppointments.filter((appointment) => appointment.status === "Confirmed").length;
  const waiting = state.appointments.filter((appointment) => appointment.date === today && appointment.queueStatus === "Waiting").length;
  const inService = state.appointments.filter((appointment) => appointment.date === today && appointment.queueStatus === "In Service").length;
  const due = getDueReminders().length;
  const weekStart = startOfWeek(today);
  const cancelled = state.appointments.filter((appointment) => appointment.status === "Cancelled" && appointment.date >= weekStart && appointment.date <= today).length;

  els.statToday.textContent = todaysAppointments.length;
  els.statTodayMeta.textContent = `${confirmed} confirmed`;
  els.statQueue.textContent = waiting;
  els.statQueueMeta.textContent = `${inService} in service`;
  els.statReminders.textContent = due;
  els.statRemindersMeta.textContent = due === 1 ? "1 pending message" : "Pending messages";
  els.statCancelled.textContent = cancelled;
  els.sidebarStatus.textContent = `${waiting} waiting, ${due} reminders due`;
  els.reminderReadiness.textContent = due ? `${due} reminders need to be sent for today or tomorrow.` : "All due reminders are already sent.";
}

function renderAppointments() {
  const appointments = getFilteredAppointments();
  els.appointmentTable.innerHTML = appointments.map(renderAppointmentRow).join("");
  els.emptyAppointments.hidden = appointments.length > 0;
  refreshIcons();
}

function renderAppointmentRow(appointment) {
  const doctor = getDoctor(appointment.doctorId);
  const reminder = appointment.reminderStatus || "Pending";
  return `
    <tr>
      <td class="patient-cell">
        <strong>${escapeHTML(appointment.patientName)}</strong>
        <span>${escapeHTML(appointment.phone)}</span>
      </td>
      <td class="doctor-cell">
        <strong>${escapeHTML(doctor.name)}</strong>
        <span>${escapeHTML(doctor.specialty)} - ${escapeHTML(doctor.room)}</span>
      </td>
      <td>${formatDateShort(appointment.date)}<br><span class="muted">${formatTime(appointment.time)}</span></td>
      <td>${escapeHTML(appointment.type)}</td>
      <td>${pill(appointment.status)}</td>
      <td>${pill(appointment.queueStatus)}</td>
      <td>${pill(reminder)}</td>
      <td>
        <div class="row-actions">
          ${appointment.status === "Booked" ? actionButton("confirm", appointment.id, "CheckCircle", "Confirm appointment") : ""}
          ${canCheckIn(appointment) ? actionButton("checkin", appointment.id, "UserCheck", "Check in patient") : ""}
          ${appointment.status !== "Completed" ? actionButton("reschedule", appointment.id, "CalendarClock", "Reschedule appointment") : ""}
          ${actionButton("calendar", appointment.id, "Download", "Download calendar file")}
          ${actionButton("google", appointment.id, "ExternalLink", "Open Google Calendar")}
          ${canComplete(appointment) ? actionButton("complete", appointment.id, "BadgeCheck", "Complete visit") : ""}
          ${canCancel(appointment) ? actionButton("cancel", appointment.id, "CalendarX", "Cancel appointment", "danger") : ""}
        </div>
      </td>
    </tr>
  `;
}

function renderDoctorSchedule() {
  const selectedDate = els.scheduleDate.value || todayISO();
  const day = getDayKey(selectedDate);
  els.doctorSchedule.innerHTML = doctors.map((doctor) => {
    const onDuty = doctor.days.includes(day);
    const slots = onDuty ? doctor.slots.map((time) => {
      const booked = isSlotBooked(doctor.id, selectedDate, time);
      return `<button class="slot-button ${booked ? "booked" : ""}" type="button" data-slot-doctor="${doctor.id}" data-slot-time="${time}" ${booked ? "disabled" : ""}>${formatTime(time)}</button>`;
    }).join("") : `<span class="muted">No clinic hours on ${day}.</span>`;

    return `
      <article class="doctor-card">
        <div class="doctor-head">
          <div>
            <strong class="doctor-name">${doctor.name}</strong>
            <span class="doctor-meta">${doctor.specialty} - ${doctor.room} - ${doctor.days.join(", ")}</span>
          </div>
          ${pill(onDuty ? "Ready" : "Off Duty")}
        </div>
        <div class="slot-grid">${slots}</div>
      </article>
    `;
  }).join("");

  els.doctorSchedule.querySelectorAll("[data-slot-doctor]").forEach((button) => {
    button.addEventListener("click", () => {
      els.appointmentDate.value = selectedDate;
      els.doctorSelect.value = button.dataset.slotDoctor;
      updateTimeOptions();
      els.timeSelect.value = button.dataset.slotTime;
      document.getElementById("book").scrollIntoView({ behavior: "smooth", block: "start" });
      showToast("Slot selected for booking.");
    });
  });
  refreshIcons();
}

function renderQueue() {
  const selectedDate = els.dateFilter.value || todayISO();
  const queue = getQueueAppointments(selectedDate);
  els.queueList.innerHTML = queue.map((appointment, index) => {
    const doctor = getDoctor(appointment.doctorId);
    return `
      <article class="queue-item">
        <div class="queue-ticket">Q${String(index + 1).padStart(2, "0")}</div>
        <div class="queue-main">
          <strong>${escapeHTML(appointment.patientName)}</strong>
          <span>${formatTime(appointment.time)} - ${escapeHTML(doctor.name)} - ${escapeHTML(appointment.type)}</span>
          <span>${appointment.priority ? "Priority queue" : "Regular queue"} - ${escapeHTML(appointment.phone)}</span>
        </div>
        <div class="queue-actions">
          ${pill(appointment.queueStatus)}
          ${appointment.queueStatus === "Waiting" ? actionButton("serve", appointment.id, "Megaphone", "Call patient") : ""}
          ${appointment.queueStatus === "In Service" ? actionButton("finish", appointment.id, "Check", "Finish visit") : ""}
          ${appointment.queueStatus !== "In Service" ? actionButton("noshow", appointment.id, "UserX", "Mark no show", "danger") : ""}
        </div>
      </article>
    `;
  }).join("");
  els.emptyQueue.hidden = queue.length > 0;
  refreshIcons();
}

function renderReminders() {
  const due = getDueReminders();
  els.reminderList.innerHTML = due.map((appointment) => {
    const doctor = getDoctor(appointment.doctorId);
    return `
      <article class="reminder-item">
        <div>
          <strong>${escapeHTML(appointment.patientName)}</strong>
          <span>${formatDateShort(appointment.date)} at ${formatTime(appointment.time)} - ${escapeHTML(doctor.name)}</span>
          <span>${appointment.remind24 ? "24h" : ""}${appointment.remind24 && appointment.remind2 ? " + " : ""}${appointment.remind2 ? "2h" : ""} reminder enabled</span>
        </div>
        ${pill(appointment.reminderStatus || "Pending")}
      </article>
    `;
  }).join("");
  els.emptyReminders.hidden = due.length > 0;
  refreshIcons();
}

function renderHistory() {
  const history = [...state.history].sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 16);
  els.historyList.innerHTML = history.map((entry) => `
    <article class="history-item">
      <div>
        <strong>${escapeHTML(entry.title)}</strong>
        <span>${escapeHTML(entry.details)}</span>
      </div>
      <span>${formatDateTime(entry.at)}</span>
    </article>
  `).join("");
  els.emptyHistory.hidden = history.length > 0;
}

function saveAppointment(event) {
  event.preventDefault();
  if (!els.timeSelect.value) {
    showToast("Select an available time slot.");
    return;
  }

  const editingId = els.editingId.value;
  const payload = {
    patientName: els.patientName.value.trim(),
    phone: els.patientPhone.value.trim(),
    date: els.appointmentDate.value,
    doctorId: els.doctorSelect.value,
    time: els.timeSelect.value,
    type: els.appointmentType.value,
    notes: els.notes.value.trim(),
    remind24: els.remind24.checked,
    remind2: els.remind2.checked,
    priority: els.priorityCheck.checked,
    updatedAt: nowISO()
  };

  if (!payload.patientName || !payload.phone || !payload.date || !payload.doctorId || !payload.time) {
    showToast("Complete the required appointment details.");
    return;
  }

  if (editingId) {
    const appointment = getAppointment(editingId);
    const before = `${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}`;
    Object.assign(appointment, payload);
    if (["Cancelled", "No Show"].includes(appointment.status)) {
      appointment.status = "Booked";
      appointment.queueStatus = "Scheduled";
    }
    appointment.reminderStatus = payload.remind24 || payload.remind2 ? "Pending" : "Not Needed";
    addHistory("Appointment rescheduled", `${appointment.patientName} moved from ${before} to ${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}.`, appointment.id);
    showToast("Appointment updated.");
  } else {
    const id = `APT-${Date.now().toString().slice(-6)}`;
    const appointment = {
      id,
      ...payload,
      status: "Booked",
      queueStatus: "Scheduled",
      reminderStatus: payload.remind24 || payload.remind2 ? "Pending" : "Not Needed",
      createdAt: nowISO(),
      checkedInAt: ""
    };
    state.appointments.push(appointment);
    addHistory("Appointment booked", `${appointment.patientName} booked with ${getDoctor(appointment.doctorId).name} for ${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}.`, appointment.id);
    showToast("Appointment booked.");
  }

  saveState();
  resetForm();
  renderAll();
}

function handleAppointmentAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const appointment = getAppointment(button.dataset.id);
  if (!appointment) return;

  const action = button.dataset.action;
  if (action === "confirm") {
    appointment.status = "Confirmed";
    appointment.updatedAt = nowISO();
    addHistory("Appointment confirmed", `${appointment.patientName} was confirmed for ${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}.`, appointment.id);
    saveState();
    renderAll();
    showToast("Appointment confirmed.");
  }

  if (action === "checkin") {
    appointment.status = appointment.status === "Booked" ? "Confirmed" : appointment.status;
    appointment.queueStatus = "Waiting";
    appointment.checkedInAt = nowISO();
    appointment.updatedAt = nowISO();
    addHistory("Patient checked in", `${appointment.patientName} entered the waiting queue.`, appointment.id);
    saveState();
    renderAll();
    showToast("Patient checked in.");
  }

  if (action === "reschedule") {
    startEdit(appointment);
  }

  if (action === "calendar") {
    downloadICS([appointment], `${appointment.id}-${appointment.patientName}`);
  }

  if (action === "google") {
    window.open(googleCalendarUrl(appointment), "_blank", "noopener,noreferrer");
  }

  if (action === "complete") {
    completeAppointment(appointment);
  }

  if (action === "cancel") {
    confirmAction(`Cancel ${appointment.patientName}'s appointment?`, () => {
      appointment.status = "Cancelled";
      appointment.queueStatus = "Removed";
      appointment.reminderStatus = "Not Needed";
      appointment.updatedAt = nowISO();
      addHistory("Appointment cancelled", `${appointment.patientName} was cancelled from ${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}.`, appointment.id);
      saveState();
      renderAll();
      showToast("Appointment cancelled.");
    });
  }
}

function handleQueueAction(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const appointment = getAppointment(button.dataset.id);
  if (!appointment) return;
  const action = button.dataset.action;

  if (action === "serve") {
    moveToService(appointment);
  }

  if (action === "finish") {
    completeAppointment(appointment);
  }

  if (action === "noshow") {
    confirmAction(`Mark ${appointment.patientName} as no show?`, () => {
      appointment.status = "No Show";
      appointment.queueStatus = "No Show";
      appointment.reminderStatus = "Not Needed";
      appointment.updatedAt = nowISO();
      addHistory("No show marked", `${appointment.patientName} did not arrive for the appointment.`, appointment.id);
      saveState();
      renderAll();
      showToast("No show recorded.");
    });
  }
}

function callNextPatient() {
  const selectedDate = els.dateFilter.value || todayISO();
  const current = state.appointments.find((appointment) => appointment.date === selectedDate && appointment.queueStatus === "In Service");
  if (current) {
    showToast(`${current.patientName} is already in service.`);
    return;
  }

  const next = getQueueAppointments(selectedDate).find((appointment) => appointment.queueStatus === "Waiting");
  if (!next) {
    showToast("No waiting patients to call.");
    return;
  }
  moveToService(next);
}

function moveToService(appointment) {
  const activeService = state.appointments.find((item) => item.date === appointment.date && item.queueStatus === "In Service" && item.id !== appointment.id);
  if (activeService) {
    showToast(`${activeService.patientName} is already in service.`);
    return;
  }
  appointment.queueStatus = "In Service";
  appointment.status = "Confirmed";
  appointment.updatedAt = nowISO();
  addHistory("Patient called", `${appointment.patientName} was called to ${getDoctor(appointment.doctorId).room}.`, appointment.id);
  saveState();
  renderAll();
  showToast(`${appointment.patientName} called.`);
}

function completeAppointment(appointment) {
  appointment.status = "Completed";
  appointment.queueStatus = "Completed";
  appointment.reminderStatus = "Sent";
  appointment.updatedAt = nowISO();
  addHistory("Visit completed", `${appointment.patientName} completed the ${appointment.type.toLowerCase()} visit.`, appointment.id);
  saveState();
  renderAll();
  showToast("Visit completed.");
}

function startEdit(appointment) {
  els.editingId.value = appointment.id;
  els.patientName.value = appointment.patientName;
  els.patientPhone.value = appointment.phone;
  els.appointmentDate.value = appointment.date;
  els.doctorSelect.value = appointment.doctorId;
  updateTimeOptions(appointment.id);
  els.timeSelect.value = appointment.time;
  els.appointmentType.value = appointment.type;
  els.notes.value = appointment.notes || "";
  els.remind24.checked = Boolean(appointment.remind24);
  els.remind2.checked = Boolean(appointment.remind2);
  els.priorityCheck.checked = Boolean(appointment.priority);
  els.bookingBadge.textContent = "Reschedule";
  els.submitLabel.textContent = "Update Appointment";
  els.cancelEdit.hidden = false;
  document.getElementById("book").scrollIntoView({ behavior: "smooth", block: "start" });
}

function resetForm() {
  els.appointmentForm.reset();
  els.editingId.value = "";
  els.appointmentDate.value = todayISO();
  els.remind24.checked = true;
  els.remind2.checked = true;
  els.bookingBadge.textContent = "New";
  els.submitLabel.textContent = "Save Appointment";
  els.cancelEdit.hidden = true;
  if (doctors[0]) {
    els.doctorSelect.value = doctors[0].id;
  }
  updateTimeOptions();
}

function resetFilters() {
  els.searchInput.value = "";
  els.dateFilter.value = todayISO();
  els.doctorFilter.value = "all";
  els.statusFilter.value = "all";
  renderAll();
}

function updateTimeOptions(excludeAppointmentId = "") {
  const selectedDate = els.appointmentDate.value || todayISO();
  const doctorId = els.doctorSelect.value || doctors[0].id;
  const doctor = getDoctor(doctorId);
  const day = getDayKey(selectedDate);
  const options = doctor.days.includes(day)
    ? doctor.slots.filter((time) => !isSlotBooked(doctorId, selectedDate, time, excludeAppointmentId))
    : [];

  els.timeSelect.innerHTML = options.length
    ? options.map((time) => `<option value="${time}">${formatTime(time)}</option>`).join("")
    : `<option value="">No open slots</option>`;
  els.timeSelect.disabled = options.length === 0;
}

function sendDueReminders() {
  const due = getDueReminders();
  if (!due.length) {
    showToast("No reminders due right now.");
    return;
  }
  due.forEach((appointment) => {
    appointment.reminderStatus = "Sent";
    appointment.updatedAt = nowISO();
    addHistory("Reminder sent", `Reminder sent to ${appointment.patientName} for ${formatDateShort(appointment.date)} at ${formatTime(appointment.time)}.`, appointment.id);
  });
  saveState();
  renderAll();
  showToast(`${due.length} reminder${due.length === 1 ? "" : "s"} sent.`);
}

function exportFilteredAppointments() {
  const appointments = getFilteredAppointments().filter(isCalendarEligible);
  if (!appointments.length) {
    showToast("No active appointments to export.");
    return;
  }
  downloadICS(appointments, "filtered-appointments");
}

function exportTodayAppointments() {
  const appointments = state.appointments.filter((appointment) => appointment.date === todayISO() && isCalendarEligible(appointment));
  if (!appointments.length) {
    showToast("No active appointments today.");
    return;
  }
  downloadICS(appointments, "today-appointments");
}

function copyScheduleSummary() {
  const date = els.dateFilter.value || todayISO();
  const appointments = state.appointments
    .filter((appointment) => appointment.date === date && isCalendarEligible(appointment))
    .sort(sortAppointments);

  if (!appointments.length) {
    showToast("No active schedule to copy.");
    return;
  }

  const lines = appointments.map((appointment) => {
    const doctor = getDoctor(appointment.doctorId);
    return `${formatTime(appointment.time)} | ${appointment.patientName} | ${doctor.name} | ${appointment.type} | ${appointment.status}`;
  });
  const summary = `Appointment Summary - ${formatDateShort(date)}\n${lines.join("\n")}`;
  copyText(summary).then(() => showToast("Schedule summary copied."));
}

function downloadICS(appointments, fileBaseName) {
  const activeAppointments = appointments.filter(isCalendarEligible);
  if (!activeAppointments.length) {
    showToast("No active calendar events available.");
    return;
  }
  const content = buildICS(activeAppointments);
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${sanitizeFileName(fileBaseName)}.ics`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 250);
  showToast("Calendar file downloaded.");
}

function buildICS(appointments) {
  const events = appointments.map((appointment) => {
    const doctor = getDoctor(appointment.doctorId);
    const start = toICSDate(appointment.date, appointment.time);
    const end = toICSDate(appointment.date, appointment.time, 30);
    const summary = `${appointment.patientName} with ${doctor.name}`;
    const description = `${appointment.type}. Phone: ${appointment.phone}. Notes: ${appointment.notes || "None"}`;
    return [
      "BEGIN:VEVENT",
      `UID:${appointment.id}@appointment-management-anushka`,
      `DTSTAMP:${toICSDateTime(new Date())}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${icsEscape(summary)}`,
      `DESCRIPTION:${icsEscape(description)}`,
      `LOCATION:${icsEscape(doctor.room)}`,
      "END:VEVENT"
    ].join("\r\n");
  }).join("\r\n");

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Anushka//Appointment Management//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    events,
    "END:VCALENDAR"
  ].join("\r\n");
}

function googleCalendarUrl(appointment) {
  const doctor = getDoctor(appointment.doctorId);
  const start = toICSDate(appointment.date, appointment.time);
  const end = toICSDate(appointment.date, appointment.time, 30);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: `${appointment.patientName} with ${doctor.name}`,
    dates: `${start}/${end}`,
    details: `${appointment.type}. Phone: ${appointment.phone}. Notes: ${appointment.notes || "None"}`,
    location: doctor.room
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function getFilteredAppointments() {
  const search = els.searchInput.value.trim().toLowerCase();
  const date = els.dateFilter.value;
  const doctorId = els.doctorFilter.value;
  const status = els.statusFilter.value;

  return state.appointments
    .filter((appointment) => !date || appointment.date === date)
    .filter((appointment) => doctorId === "all" || appointment.doctorId === doctorId)
    .filter((appointment) => status === "all" || appointment.status === status)
    .filter((appointment) => {
      if (!search) return true;
      const doctor = getDoctor(appointment.doctorId);
      return [
        appointment.patientName,
        appointment.phone,
        appointment.type,
        appointment.notes,
        doctor.name,
        doctor.specialty
      ].join(" ").toLowerCase().includes(search);
    })
    .sort(sortAppointments);
}

function getQueueAppointments(date) {
  return state.appointments
    .filter((appointment) => appointment.date === date)
    .filter((appointment) => ["Waiting", "In Service"].includes(appointment.queueStatus))
    .sort((a, b) => {
      if (a.queueStatus === "In Service" && b.queueStatus !== "In Service") return -1;
      if (a.queueStatus !== "In Service" && b.queueStatus === "In Service") return 1;
      if (a.priority !== b.priority) return a.priority ? -1 : 1;
      return (a.checkedInAt || a.createdAt).localeCompare(b.checkedInAt || b.createdAt);
    });
}

function getDueReminders() {
  const today = todayISO();
  const tomorrow = addDays(today, 1);
  return state.appointments
    .filter(isCalendarEligible)
    .filter((appointment) => (appointment.remind24 || appointment.remind2) && appointment.reminderStatus !== "Sent")
    .filter((appointment) => appointment.date >= today && appointment.date <= tomorrow)
    .sort(sortAppointments);
}

function getAppointment(id) {
  return state.appointments.find((appointment) => appointment.id === id);
}

function getDoctor(id) {
  return doctors.find((doctor) => doctor.id === id) || doctors[0];
}

function isSlotBooked(doctorId, date, time, excludeAppointmentId = "") {
  return state.appointments.some((appointment) => {
    return appointment.id !== excludeAppointmentId
      && appointment.doctorId === doctorId
      && appointment.date === date
      && appointment.time === time
      && isCalendarEligible(appointment);
  });
}

function canCheckIn(appointment) {
  return ["Booked", "Confirmed"].includes(appointment.status) && ["Scheduled"].includes(appointment.queueStatus);
}

function canComplete(appointment) {
  return ["Waiting", "In Service"].includes(appointment.queueStatus) && appointment.status !== "Completed";
}

function canCancel(appointment) {
  return !["Completed", "Cancelled", "No Show"].includes(appointment.status);
}

function isCalendarEligible(appointment) {
  return !["Cancelled", "No Show"].includes(appointment.status);
}

function sortAppointments(a, b) {
  return a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.patientName.localeCompare(b.patientName);
}

function actionButton(action, id, icon, label, extraClass = "") {
  return `<button class="row-action ${extraClass}" type="button" data-action="${action}" data-id="${id}" title="${label}" aria-label="${label}"><i data-lucide="${toKebab(icon)}"></i></button>`;
}

function pill(label) {
  const className = `status-${String(label).toLowerCase().replace(/\s+/g, "-")}`;
  return `<span class="status-pill ${className}">${escapeHTML(label)}</span>`;
}

function addHistory(title, details, appointmentId = "") {
  state.history.unshift(historyEntry(title, details, appointmentId));
  state.history = state.history.slice(0, 50);
}

function historyEntry(title, details, appointmentId = "", at = nowISO()) {
  return {
    id: `HIS-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    appointmentId,
    title,
    details,
    at
  };
}

function confirmAction(message, callback) {
  confirmCallback = callback;
  els.confirmMessage.textContent = message;
  els.confirmModal.hidden = false;
  refreshIcons();
  els.modalConfirm.focus();
}

function closeConfirmModal() {
  els.confirmModal.hidden = true;
  confirmCallback = null;
}

function showToast(message) {
  clearTimeout(toastTimer);
  els.toast.textContent = message;
  els.toast.classList.add("show");
  toastTimer = setTimeout(() => {
    els.toast.classList.remove("show");
  }, 2600);
}

function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text);
  }
  return new Promise((resolve) => {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    resolve();
  });
}

function todayISO() {
  return formatISODate(new Date());
}

function nowISO() {
  return new Date().toISOString();
}

function addDays(dateISO, days) {
  const date = parseISODate(dateISO);
  date.setDate(date.getDate() + days);
  return formatISODate(date);
}

function addMinutes(minutes) {
  const date = new Date();
  date.setMinutes(date.getMinutes() + minutes);
  return date.toISOString();
}

function startOfWeek(dateISO) {
  const date = parseISODate(dateISO);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  return formatISODate(date);
}

function parseISODate(dateISO) {
  const [year, month, day] = dateISO.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDayKey(dateISO) {
  return parseISODate(dateISO).toLocaleDateString("en-US", { weekday: "short" });
}

function formatDateLong(dateISO) {
  return parseISODate(dateISO).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatDateShort(dateISO) {
  return parseISODate(dateISO).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  });
}

function formatDateTime(dateISO) {
  return new Date(dateISO).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatTime(time) {
  const [hour, minute] = time.split(":").map(Number);
  return new Date(2000, 0, 1, hour, minute).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true
  });
}

function toICSDate(dateISO, time, addMinuteCount = 0) {
  const [year, month, day] = dateISO.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const date = new Date(year, month - 1, day, hour, minute + addMinuteCount);
  return toICSDateTime(date);
}

function toICSDateTime(date) {
  return date.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

function icsEscape(value) {
  return String(value)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

function sanitizeFileName(value) {
  return String(value).replace(/[^a-z0-9-_]+/gi, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase() || "appointments";
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function toKebab(value) {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

function refreshIcons() {
  if (window.lucide) {
    window.lucide.createIcons();
  }
}

function goToNextPage() {
    window.location.href = "Pharmacy%20Portal%20laast.html"; 
}