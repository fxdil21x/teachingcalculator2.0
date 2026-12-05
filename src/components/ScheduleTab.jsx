import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Pencil, Plus, Trash2, X } from "lucide-react";
import Swal from "sweetalert2";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLongDate(dateKey) {
  return new Date(`${dateKey}T00:00:00`).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatTime(time) {
  if (!time) return "";
  return new Date(`1970-01-01T${time}`).toLocaleTimeString("en-IN", {
    hour: "numeric",
    minute: "2-digit",
  });
}

function createEmptyForm() {
  return { id: "", startDate: "", endDate: "", instituteId: "", topic: "", time: "" };
}

function getSchedulesForDate(schedules, date) {
  return schedules.filter((schedule) => {
    if (schedule.date) return schedule.date === date;
    return schedule.startDate <= date
      && schedule.endDate >= date
      && !(schedule.excludedDates || []).includes(date);
  });
}

export default function ScheduleTab({ institutes, schedules, onSave, onDelete }) {
  const todayKey = toDateKey(new Date());
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const today = new Date();
    return new Date(today.getFullYear(), today.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [isDayDetailsOpen, setIsDayDetailsOpen] = useState(false);
  const [form, setForm] = useState(createEmptyForm);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");

  const calendarDays = useMemo(() => {
    const firstWeekday = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1).getDay();
    const monthStart = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1 - firstWeekday);
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(monthStart.getFullYear(), monthStart.getMonth(), monthStart.getDate() + index);
      return { date, key: toDateKey(date), isCurrentMonth: date.getMonth() === visibleMonth.getMonth() };
    });
  }, [visibleMonth]);

  const selectedSchedules = useMemo(
    () => getSchedulesForDate(schedules, selectedDate)
      .sort((a, b) => (a.time || "").localeCompare(b.time || "")),
    [schedules, selectedDate],
  );

  function changeMonth(offset) {
    const nextMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + offset, 1);
    setVisibleMonth(nextMonth);
    setSelectedDate(toDateKey(nextMonth));
    setIsFormOpen(false);
    setForm(createEmptyForm());
    setError("");
  }

  function selectDate(dateKey, isCurrentMonth) {
    const date = new Date(`${dateKey}T00:00:00`);
    setSelectedDate(dateKey);
    if (!isCurrentMonth) setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setIsDayDetailsOpen(true);
    setIsFormOpen(false);
    setForm(createEmptyForm());
    setError("");
  }

  function openNewSchedule() {
    setForm({
      ...createEmptyForm(),
      startDate: selectedDate,
      endDate: selectedDate,
      instituteId: institutes[0]?.id || "",
    });
    setIsFormOpen(true);
    setError("");
  }

  function openEditSchedule(schedule) {
    setForm({
      id: schedule.id,
      startDate: schedule.startDate || schedule.date,
      endDate: schedule.endDate || schedule.date,
      instituteId: schedule.instituteId || institutes.find((item) => item.name === schedule.instituteName)?.id || "",
      topic: schedule.topic || "",
      time: schedule.time || "",
    });
    setIsFormOpen(true);
    setError("");
  }

  async function submitSchedule(event) {
    event.preventDefault();
    const institute = institutes.find((item) => item.id === form.instituteId);
    if (!institute || !form.topic.trim() || !form.startDate || !form.endDate || form.endDate < form.startDate) {
      setError("Choose an institute, enter a topic, and select a valid start and end date.");
      return;
    }

    setIsSaving(true);
    setError("");
    try {
      await onSave({
        ...(form.id ? { id: form.id } : {}),
        startDate: form.startDate,
        endDate: form.endDate,
        excludedDates: form.id
          ? schedules.find((schedule) => schedule.id === form.id)?.excludedDates || []
          : [],
        instituteId: institute.id,
        instituteName: institute.name,
        topic: form.topic.trim(),
        time: form.time,
      });
      setIsFormOpen(false);
      setForm(createEmptyForm());
    } catch (saveError) {
      setError(`Could not save this class: ${saveError.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function confirmDelete(schedule) {
    const result = await Swal.fire({
      title: "Remove this class from this day?",
      text: `${schedule.instituteName} — ${schedule.topic} on ${formatLongDate(selectedDate)}. If it covers other dates, it will remain scheduled on those days.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, remove",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    try {
      await onDelete(schedule.id, selectedDate);
      if (form.id === schedule.id) {
        setIsFormOpen(false);
        setForm(createEmptyForm());
      }
    } catch (deleteError) {
      setError(`Could not delete this class: ${deleteError.message}`);
    }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <header className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-300">
          <CalendarDays size={22} />
        </div>
        <div>
          <h2 className="text-2xl font-bold text-slate-100">Class Schedule</h2>
          <p className="mt-1 text-sm text-slate-400">Plan upcoming classes by date, institute, and topic.</p>
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl border border-slate-700/70 bg-slate-900/45">
        <div className="flex items-center justify-between border-b border-slate-700/70 px-3 py-3 sm:px-5">
          <button
            type="button"
            className="btn-outline mt-0 flex h-10 w-10 items-center justify-center p-0"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <div className="text-center">
            <h3 className="text-lg font-semibold text-slate-100">
              {visibleMonth.toLocaleDateString("en-IN", { month: "long", year: "numeric" })}
            </h3>
            <button
              type="button"
              className="mt-0 bg-transparent px-2 py-0.5 text-xs text-blue-300 hover:bg-transparent hover:text-blue-200"
              onClick={() => {
                const today = new Date();
                setVisibleMonth(new Date(today.getFullYear(), today.getMonth(), 1));
                setSelectedDate(todayKey);
                setIsFormOpen(false);
              }}
            >
              Go to today
            </button>
          </div>
          <button
            type="button"
            className="btn-outline mt-0 flex h-10 w-10 items-center justify-center p-0"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        <div className="grid grid-cols-7 border-b border-slate-700/70 bg-slate-950/30">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-2 text-center text-[10px] font-semibold uppercase tracking-wide text-slate-500 sm:text-xs">
              {day}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7">
          {calendarDays.map(({ date, key, isCurrentMonth }) => {
            const daySchedules = getSchedulesForDate(schedules, key);
            const isSelected = selectedDate === key;
            const isToday = todayKey === key;
            return (
              <button
                key={key}
                type="button"
                aria-label={`${formatLongDate(key)}${daySchedules.length ? `, ${daySchedules.length} scheduled class${daySchedules.length === 1 ? "" : "es"}` : ""}`}
                aria-pressed={isSelected}
                onClick={() => selectDate(key, isCurrentMonth)}
                className={`min-h-[82px] min-w-0 border-b border-r border-slate-800/80 p-1 text-left align-top transition-colors sm:min-h-[112px] sm:p-2 ${
                  isSelected ? "bg-blue-500/15 ring-1 ring-inset ring-blue-400/70" : "bg-transparent hover:bg-slate-800/60"
                } ${!isCurrentMonth ? "opacity-45" : ""}`}
              >
                <span className={`mx-auto flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold sm:mx-0 sm:h-7 sm:w-7 ${
                  isSelected ? "bg-blue-500 text-white" : isToday ? "border border-blue-400 text-blue-300" : "text-slate-300"
                }`}>
                  {date.getDate()}
                </span>
                <div className="mt-1 space-y-0.5">
                  {daySchedules.slice(0, 2).map((schedule) => (
                    <div
                      key={schedule.id}
                      title={`${schedule.instituteName}: ${schedule.topic}${schedule.time ? `, ${formatTime(schedule.time)}` : ""}`}
                      className="overflow-hidden rounded bg-indigo-500/15 px-1 py-0.5 text-[8px] leading-tight text-indigo-200 sm:text-[10px]"
                    >
                      <div className="truncate font-semibold">{schedule.instituteName}</div>
                      <div className="truncate text-slate-300">{schedule.topic}</div>
                    </div>
                  ))}
                  {daySchedules.length > 2 && (
                    <div className="px-1 text-[9px] text-slate-400">+{daySchedules.length - 2} more</div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {isDayDetailsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 backdrop-blur-sm sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSaving) {
              setIsDayDetailsOpen(false);
              setIsFormOpen(false);
              setError("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="schedule-day-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-4 shadow-2xl sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-300">Selected day</p>
                <h3 id="schedule-day-title" className="mt-1 text-lg font-semibold text-slate-100">
                  {formatLongDate(selectedDate)}
                </h3>
                <p className="mt-1 text-xs text-slate-500">A class in a date range can be removed from this day only.</p>
              </div>
              <button
                type="button"
                aria-label="Close day schedule"
                className="icon-btn text-slate-300 hover:text-white"
                onClick={() => {
                  setIsDayDetailsOpen(false);
                  setIsFormOpen(false);
                  setError("");
                }}
              >
                <X size={20} />
              </button>
            </div>

            {institutes.length === 0 && (
              <p className="mb-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
                Add an institute in the Calculate tab before creating a class schedule.
              </p>
            )}

            {selectedSchedules.length === 0 ? (
              <p className="mb-4 rounded-xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">
                No classes planned for this day yet.
              </p>
            ) : (
              <div className="mb-4 space-y-3">
                {selectedSchedules.map((schedule) => (
                  <article key={schedule.id} className="rounded-xl border border-indigo-400/20 bg-indigo-500/[0.07] p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <p className="font-semibold text-indigo-200">{schedule.instituteName}</p>
                        <p className="mt-1 break-words text-slate-100">{schedule.topic}</p>
                        {schedule.startDate && schedule.endDate && (
                          <p className="mt-1 text-xs text-slate-500">
                            Daily from {formatLongDate(schedule.startDate)} to {formatLongDate(schedule.endDate)}
                          </p>
                        )}
                        {schedule.time && (
                          <p className="mt-2 flex items-center gap-1.5 text-sm text-slate-400">
                            <Clock3 size={14} />
                            {formatTime(schedule.time)}
                          </p>
                        )}
                      </div>
                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <button
                          type="button"
                          className="btn-outline mt-0 flex w-auto items-center gap-1.5"
                          onClick={() => openEditSchedule(schedule)}
                        >
                          <Pencil size={14} />
                          Edit
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${schedule.topic} from this day`}
                          className="danger-text-btn flex items-center gap-1.5"
                          onClick={() => confirmDelete(schedule)}
                        >
                          <Trash2 size={16} />
                          Remove
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {!isFormOpen && (
              <button
                type="button"
                className="btn-primary mt-0 flex w-full items-center justify-center gap-2 sm:w-auto"
                onClick={openNewSchedule}
                disabled={institutes.length === 0}
              >
                <Plus size={16} />
                Add class
              </button>
            )}

            {isFormOpen && (
              <form onSubmit={submitSchedule} className="space-y-4 rounded-xl border border-blue-400/30 bg-slate-950/55 p-4">
                <div>
                  <h4 className="font-semibold text-slate-100">{form.id ? "Edit class" : "Add a class"}</h4>
                  <p className="mt-1 text-sm text-slate-400">
                    {form.id ? "Changes apply to the entire date range." : "This class will appear on every day in the selected range."}
                  </p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="schedule-start-date">Start date</label>
                    <input
                      id="schedule-start-date"
                      type="date"
                      value={form.startDate}
                      onChange={(event) => setForm((current) => ({ ...current, startDate: event.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="schedule-end-date">End date</label>
                    <input
                      id="schedule-end-date"
                      type="date"
                      min={form.startDate || undefined}
                      value={form.endDate}
                      onChange={(event) => setForm((current) => ({ ...current, endDate: event.target.value }))}
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="schedule-institute">Institute</label>
                    <select
                      id="schedule-institute"
                      value={form.instituteId}
                      onChange={(event) => setForm((current) => ({ ...current, instituteId: event.target.value }))}
                      required
                    >
                      <option value="">Select an institute</option>
                      {institutes.map((institute) => (
                        <option key={institute.id} value={institute.id}>{institute.name}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="schedule-time">Class time (optional)</label>
                    <input
                      id="schedule-time"
                      type="time"
                      value={form.time}
                      onChange={(event) => setForm((current) => ({ ...current, time: event.target.value }))}
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="schedule-topic">Topic</label>
                  <input
                    id="schedule-topic"
                    type="text"
                    value={form.topic}
                    onChange={(event) => setForm((current) => ({ ...current, topic: event.target.value }))}
                    placeholder="What will you teach?"
                    maxLength={120}
                    required
                  />
                </div>
                {error && <p className="text-sm text-red-300" role="alert">{error}</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="submit" className="btn-primary mt-0 w-auto" disabled={isSaving}>
                    {isSaving ? "Saving..." : form.id ? "Save changes" : "Save class"}
                  </button>
                  <button
                    type="button"
                    className="btn-outline mt-0 w-auto"
                    onClick={() => {
                      setIsFormOpen(false);
                      setForm(createEmptyForm());
                      setError("");
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
