import { useEffect, useState } from "react";
import { CheckCircle2, ChevronLeft, ChevronRight, Download, Pencil, Receipt, Trash2 } from "lucide-react";
import Swal from "sweetalert2";
import { MONTHS, YEAR_OPTIONS } from "../utils/constants";
import { calculateSalary, formatIndianCurrency, getYearForEntry } from "../utils/calculations";

function getLocalDateInputValue() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function ProfessionalBreakdown({ title, rows, total, totalHours, period, delay = 0, control }) {
  return (
    <div
      className="bg-slate-800/50 rounded-2xl p-5 sm:p-6 border border-slate-700/50 animate-slide-up"
      style={{ animationDelay: `${delay}s` }}
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-slate-200">{title}</h3>
        <span className="text-sm text-slate-400 bg-slate-700/50 px-2 py-1 rounded">
          {period}
        </span>
      </div>
      {control && <div className="mb-4">{control}</div>}

      <div className="space-y-3 mb-4">
        {rows.map((row, index) => (
          <div
            key={row.name}
            className="stagger-item flex flex-col gap-2 rounded-xl bg-slate-900/30 p-3 border border-slate-700/30 sm:flex-row sm:items-center sm:justify-between"
            style={{ animationDelay: `${delay + 0.1 + (index + 1) * 0.08}s` }}
          >
            <div className="flex items-center gap-3">
              <span className="w-6 h-6 bg-blue-500/20 text-blue-300 rounded-full flex items-center justify-center text-xs font-medium">
                {index + 1}
              </span>
              <span className="text-slate-300 font-medium">{row.name}</span>
            </div>
            <div className="text-right">
              <div className="text-slate-200 font-semibold">{row.hours.toFixed(2)}h</div>
              <div className="text-green-400 text-sm">₹{formatIndianCurrency(row.salary)}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="pt-4 border-t border-slate-700/50">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <span className="text-slate-400 font-medium">Total Hours</span>
            <div className="text-xl font-bold text-blue-400 animate-count-up">{totalHours.toFixed(2)}h</div>
          </div>
          <div>
            <span className="text-slate-400 font-medium">Total Earnings</span>
            <div className="text-xl font-bold text-green-400 animate-count-up">₹{formatIndianCurrency(total)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ReportsTab({
  month,
  year,
  setMonth,
  setYear,
  monthlyRows,
  monthlyTotal,
  monthlyHours,
  fiscalYear,
  setFiscalYear,
  fiscalRows,
  fiscalTotal,
  fiscalTdsEstimate,
  fiscalYearLabel,
  onDownloadCsv,
  salaryPayments,
  onSavePayment,
  onUpdatePayment,
  onDeletePayment,
  entries,
}) {
  const goToPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const [showFiscalBreakdown, setShowFiscalBreakdown] = useState(false);
  const [activeSection, setActiveSection] = useState("reports");
  const [paymentPeriod, setPaymentPeriod] = useState(() => {
    const today = new Date();
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
  });
  const [paymentAmount, setPaymentAmount] = useState("");
  const [creditedDate, setCreditedDate] = useState(getLocalDateInputValue);
  const [paymentNote, setPaymentNote] = useState("");
  const [editingPaymentId, setEditingPaymentId] = useState(null);
  const [isSavingPayment, setIsSavingPayment] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const [paymentNotice, setPaymentNotice] = useState("");
  useEffect(() => {
    setPaymentAmount("");
    setCreditedDate(getLocalDateInputValue());
    setPaymentNote("");
    setEditingPaymentId(null);
    setPaymentError("");
    setPaymentNotice("");
  }, [paymentPeriod]);

  const monthPayments = salaryPayments.filter((payment) => payment.period === paymentPeriod);
  const receivedTotal = monthPayments.reduce(
    (total, payment) => total + (payment.creditedDate ? Number(payment.amount) : 0),
    0,
  );
  const previouslyPendingTotal = monthPayments.reduce(
    (total, payment) => total + (!payment.creditedDate ? Number(payment.amount) : 0),
    0,
  );
  const [selectedYear, selectedMonth] = paymentPeriod.split("-").map(Number);
  const expectedSalary = entries
    .filter((entry) => entry.month === MONTHS[selectedMonth - 1] && getYearForEntry(entry) === selectedYear)
    .reduce((total, entry) => total + calculateSalary(entry.minutes, entry.hourlyRate, entry.tds), 0);
  const pendingSalary = Math.max(Math.max(expectedSalary, previouslyPendingTotal) - receivedTotal, 0);

  async function handleSavePayment(event) {
    event.preventDefault();
    const amount = Number(paymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || !creditedDate) {
      setPaymentError("Enter a valid amount and received date.");
      return;
    }

    setIsSavingPayment(true);
    setPaymentError("");
    setPaymentNotice("");
    try {
      const updates = { amount, creditedDate, note: paymentNote.trim() };
      if (editingPaymentId) {
        await onUpdatePayment(editingPaymentId, updates);
        setEditingPaymentId(null);
      } else {
        await onSavePayment({ period: paymentPeriod, ...updates });
      }
      setPaymentAmount("");
      setPaymentNote("");
      setPaymentNotice(editingPaymentId ? "Payment record updated." : "Received payment recorded.");
    } catch (error) {
      setPaymentError(`Could not save this payment: ${error.message}`);
    } finally {
      setIsSavingPayment(false);
    }
  }

  function startEditingPayment(payment) {
    setEditingPaymentId(payment.id);
    setPaymentAmount(String(payment.amount));
    setCreditedDate(payment.creditedDate || getLocalDateInputValue());
    setPaymentNote(payment.note || "");
    setPaymentError("");
    setPaymentNotice("");
  }

  function cancelEditingPayment() {
    setEditingPaymentId(null);
    setPaymentAmount("");
    setCreditedDate(getLocalDateInputValue());
    setPaymentNote("");
    setPaymentError("");
  }

  async function confirmDeletePayment(payment) {
    const result = await Swal.fire({
      title: "Delete payment record?",
      text: `Delete the ₹${formatIndianCurrency(payment.amount)} entry for ${formatPaymentPeriod(payment.period)}? This cannot be undone.`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Yes, delete",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626",
    });
    if (!result.isConfirmed) return;

    try {
      await onDeletePayment(payment.id);
      if (editingPaymentId === payment.id) cancelEditingPayment();
      setPaymentNotice("Payment record deleted.");
      setPaymentError("");
    } catch (error) {
      setPaymentError(`Could not delete this payment: ${error.message}`);
    }
  }

  function formatPaymentPeriod(period) {
    const [paymentYear, paymentMonth] = period.split("-").map(Number);
    return `${MONTHS[paymentMonth - 1]} ${paymentYear}`;
  }

  function shiftPaymentPeriod(offset) {
    const [currentYear, currentMonth] = paymentPeriod.split("-").map(Number);
    const nextMonth = new Date(currentYear, currentMonth - 1 + offset, 1);
    setPaymentPeriod(
      `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, "0")}`,
    );
  }

  function formatPaymentDate(date) {
    return new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }

  const goToNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
  };

  return (
    <div className="tab-content active space-y-6 animate-fade-in">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <h2 className="text-2xl font-bold text-slate-200">Salary Reports</h2>
        {activeSection === "reports" && (
          <button
            type="button"
            className="btn-outline flex items-center justify-center gap-2 press-scale mt-0"
            onClick={onDownloadCsv}
          >
            <Download size={16} />
            Download Report
          </button>
        )}
      </div>

      <div className="flex gap-2 border-b border-slate-700" role="tablist" aria-label="Salary sections">
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "reports"}
          className={`rounded-none border-b-2 px-4 py-2 ${activeSection === "reports" ? "border-blue-400 bg-transparent text-blue-300" : "border-transparent bg-transparent text-slate-400"}`}
          onClick={() => setActiveSection("reports")}
        >
          Earnings
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeSection === "payments"}
          className={`inline-flex items-center gap-2 rounded-none border-b-2 px-4 py-2 ${activeSection === "payments" ? "border-blue-400 bg-transparent text-blue-300" : "border-transparent bg-transparent text-slate-400"}`}
          onClick={() => setActiveSection("payments")}
        >
          <Receipt size={16} />
          Payment Tracker
        </button>
      </div>

      {activeSection === "payments" ? (
        <div className="space-y-6">
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              aria-label="Previous payment month"
              className="btn-outline mt-0 flex h-10 w-10 items-center justify-center p-0"
              onClick={() => shiftPaymentPeriod(-1)}
            >
              <ChevronLeft size={18} />
            </button>
            <div
              className="min-w-[150px] rounded-xl border border-blue-400/50 bg-blue-500/10 px-5 py-2 text-center font-semibold text-blue-200"
              aria-live="polite"
              aria-label={`Selected salary month: ${formatPaymentPeriod(paymentPeriod)}`}
            >
              {formatPaymentPeriod(paymentPeriod)}
            </div>
            <button
              type="button"
              aria-label="Next payment month"
              className="btn-outline mt-0 flex h-10 w-10 items-center justify-center p-0"
              onClick={() => shiftPaymentPeriod(1)}
            >
              <ChevronRight size={18} />
            </button>
          </div>

          <section aria-label={`Salary status for ${formatPaymentPeriod(paymentPeriod)}`} className="space-y-4">
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
              <div className="text-sm text-amber-200">Pending salary</div>
              <div className="mt-2 text-3xl font-bold text-amber-300">₹{formatIndianCurrency(pendingSalary)}</div>
              <div className="mt-2 text-sm text-slate-400">
                Expected salary ₹{formatIndianCurrency(expectedSalary)} · previously pending ₹{formatIndianCurrency(previouslyPendingTotal)} · received ₹{formatIndianCurrency(receivedTotal)}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
              <div className="text-sm text-emerald-200">Received salary</div>
              <div className="mt-2 text-3xl font-bold text-emerald-300">₹{formatIndianCurrency(receivedTotal)}</div>
              <div className="mt-2 text-sm text-slate-400">{monthPayments.length} payment{monthPayments.length === 1 ? "" : "s"} recorded for {formatPaymentPeriod(paymentPeriod)}</div>
            </div>
          </section>

          <form onSubmit={handleSavePayment} className="space-y-4 rounded-2xl border border-slate-700/50 bg-slate-800/40 p-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-200">
                {editingPaymentId ? "Edit payment entry" : "Record received salary"}
              </h3>
              <p className="mt-1 text-sm text-slate-400">
                Add each payment as it arrives. Existing monthly salary records without a received date remain pending until updated.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="payment-amount">Amount received (₹)</label>
                <input
                  id="payment-amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={paymentAmount}
                  onChange={(event) => setPaymentAmount(event.target.value)}
                  placeholder="Enter amount"
                  required
                />
              </div>
              <div>
                <label htmlFor="payment-credited-date">Date received</label>
                <input
                  id="payment-credited-date"
                  type="date"
                  value={creditedDate}
                  onChange={(event) => setCreditedDate(event.target.value)}
                  required
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="payment-note">Note (optional)</label>
                <textarea
                  id="payment-note"
                  value={paymentNote}
                  onChange={(event) => setPaymentNote(event.target.value)}
                  placeholder="Add any details for this receipt"
                  rows={3}
                  maxLength={500}
                  className="mb-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-900/70 px-3 py-2 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-blue-400"
                />
              </div>
            </div>
            {paymentError && <p className="text-sm text-red-300" role="alert">{paymentError}</p>}
            {paymentNotice && <p className="text-sm text-emerald-300" role="status">{paymentNotice}</p>}
            <button type="submit" className="btn-primary sm:w-auto" disabled={isSavingPayment}>
              {isSavingPayment ? "Saving..." : editingPaymentId ? "Save changes" : "Add received payment"}
            </button>
            {editingPaymentId && (
              <button type="button" className="btn-outline mt-0 sm:ml-2 sm:w-auto" onClick={cancelEditingPayment}>
                Cancel edit
              </button>
            )}
          </form>

          <section className="space-y-3">
            <h3 className="text-lg font-semibold text-slate-200">Pending and received payments</h3>
            {monthPayments.length === 0 ? (
              <p className="rounded-xl border border-slate-700/50 bg-slate-900/40 p-4 text-slate-400">
                No payments have been recorded for {formatPaymentPeriod(paymentPeriod)}.
              </p>
            ) : (
              [...monthPayments]
                .sort((a, b) => (b.creditedDate || "").localeCompare(a.creditedDate || ""))
                .map((payment) => (
                  <div key={payment.id} className="flex flex-col gap-3 rounded-xl border border-slate-700/50 bg-slate-900/40 p-4 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="font-semibold text-slate-200">
                        {payment.creditedDate ? `Received on ${formatPaymentDate(payment.creditedDate)}` : "Pending — received date not entered"}
                      </div>
                      {payment.note && (
                        <p className="mt-1 whitespace-pre-wrap break-words text-sm text-slate-400">
                          {payment.note}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="font-semibold text-slate-100">₹{formatIndianCurrency(payment.amount)}</div>
                      <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-medium ${payment.creditedDate ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-500/15 text-amber-300"}`}>
                        {payment.creditedDate ? <><CheckCircle2 size={14} /> Received</> : "Pending"}
                      </span>
                      <button
                        type="button"
                        aria-label={`Edit payment record for ${formatPaymentPeriod(payment.period)}`}
                        className="icon-btn text-blue-300 hover:text-blue-200"
                        onClick={() => startEditingPayment(payment)}
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete payment record for ${formatPaymentPeriod(payment.period)}`}
                        className="danger-text-btn"
                        onClick={() => confirmDeletePayment(payment)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))
            )}
          </section>
        </div>
      ) : (
      <>
      <div className="grid grid-cols-1 gap-6">
        <ProfessionalBreakdown
          title="Monthly Performance"
          rows={monthlyRows}
          total={monthlyTotal}
          totalHours={monthlyHours}
          period={`${MONTHS[month]} ${year}`}
          delay={0.15}
          control={(
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="text-sm text-slate-400">Choose month and year to update monthly results.</div>
              <div className="flex flex-wrap gap-2 items-center justify-center">
                <button type="button" className="btn-outline press-scale w-10 h-10 flex items-center justify-center" onClick={goToPrevMonth}>
                  <ChevronLeft size={18} />
                </button>
                <div className="text-sm text-slate-200 px-3 py-2 rounded-lg border border-slate-700/50 bg-slate-900/60 min-w-[130px] text-center">
                  {MONTHS[month]} {year}
                </div>
                <button type="button" className="btn-outline press-scale w-10 h-10 flex items-center justify-center" onClick={goToNextMonth}>
                  <ChevronRight size={18} />
                </button>
                <select
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  className="text-sm bg-slate-800/50 border border-slate-700/50 px-3 py-2 rounded-lg w-full sm:w-auto"
                >
                  {YEAR_OPTIONS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        />
      </div>

      <div className="p-4 bg-slate-800/30 rounded-2xl border border-slate-700/50 animate-slide-up" style={{ animationDelay: "0.45s" }}>
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h4 className="text-sm font-medium text-slate-300 mb-1">Fiscal Year Report</h4>
            <div className="text-slate-400">Showing salary data for the selected fiscal year.</div>
          </div>
          <select
            value={fiscalYear}
            onChange={(e) => setFiscalYear(Number(e.target.value))}
            className="w-full max-w-xs text-center bg-slate-800/50 border-slate-700/50 text-sm py-2 px-3 rounded-lg"
          >
            {YEAR_OPTIONS.map((y) => (
              <option key={y} value={y}>
                {`FY ${y}-${String(y + 1).slice(-2)}`}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 text-center">
          <div className="rounded-2xl border border-slate-700/50 bg-slate-900/70 p-4">
            <div className="text-sm text-slate-400">Fiscal Year</div>
            <div className="mt-2 text-slate-200 font-semibold">{fiscalYearLabel}</div>
          </div>
          <button
            type="button"
            onClick={() => setShowFiscalBreakdown((prev) => !prev)}
            className="rounded-2xl border border-slate-700/50 bg-slate-900/70 p-4 text-left hover:border-blue-400 transition"
          >
            <div className="text-sm text-slate-400">Total Fiscal Year Earnings</div>
            <div className="mt-2 text-2xl font-semibold text-green-300">₹{formatIndianCurrency(fiscalTotal)}</div>
            <div className="mt-2 text-xs text-slate-400">
              {showFiscalBreakdown ? "Hide institute breakdown" : "Click here for institute breakdown"}
            </div>
          </button>
          <div className="rounded-2xl border border-slate-700/50 bg-slate-900/70 p-4">
            <div className="text-sm text-slate-400">Estimated TDS withheld</div>
            <div className="mt-2 text-2xl font-semibold text-emerald-300">₹{formatIndianCurrency(fiscalTdsEstimate)}</div>
          </div>
        </div>

        {showFiscalBreakdown && (
          <div className="mt-4 space-y-3">
            {fiscalRows.map((row) => (
              <div key={row.name} className="rounded-2xl border border-slate-700/50 bg-slate-900/60 p-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="text-slate-200 font-semibold">{row.name}</div>
                  <div className="text-xs text-slate-400">{row.hours.toFixed(2)}h</div>
                </div>
                <div className="text-slate-200 font-semibold">₹{formatIndianCurrency(row.salary)}</div>
              </div>
            ))}
          </div>
        )}
      </div>
      </>
      )}
    </div>
  );
}
