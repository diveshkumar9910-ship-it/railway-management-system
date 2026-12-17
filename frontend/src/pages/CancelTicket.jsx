
import { useState } from "react";
import { supabase } from "../lib/supabase";

function CancelTicket({ user }) {
  const [orderNo, setOrderNo] = useState("");
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    cancellationDate: new Date().toISOString().split("T")[0],
    reason: "",
    charges: "",
    expectedRefund: "",
    actualRefund: "",
    refundStatus: "Pending",
    refundReceivedDate: "",
    remarks: ""
  });

  const findBooking = async () => {
    if (!orderNo.trim()) {
      setError("Please enter Order Number.");
      return;
    }

    setLoading(true);
    setError("");
    setBooking(null);

    const { data, error } = await supabase
      .from("bookings")
      .select("*")
      .eq("user_id", user.id)
      .eq("order_no", orderNo.trim())
      .maybeSingle();

    if (error) {
      setError(error.message);
    } else if (!data) {
      setError("Booking not found.");
    } else if (data.ticket_status === "Cancelled") {
      setError("This booking is already cancelled.");
    } else {
      setBooking(data);
      setForm(prev => ({
        ...prev,
        expectedRefund: String(
          Math.max(
            0,
            Number(data.final_amount || 0)
          )
        )
      }));
    }

    setLoading(false);
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!booking) {
      setError("Please find a booking first.");
      return;
    }

    if (
      form.charges === "" ||
      form.expectedRefund === "" ||
      Number(form.charges) < 0 ||
      Number(form.expectedRefund) < 0 ||
      (form.actualRefund !== "" && Number(form.actualRefund) < 0)
    ) {
      setError("Please enter valid refund and cancellation amounts.");
      return;
    }

    if (
      form.refundStatus === "Received" &&
      (form.actualRefund === "" || !form.refundReceivedDate)
    ) {
      setError("Enter actual refund and refund received date.");
      return;
    }

    setSaving(true);
    setError("");

    const cancellationData = {
      user_id: user.id,
      booking_id: booking.id,
      passenger_name: booking.passenger_name || "",
      cancellation_date: form.cancellationDate,
      cancellation_reason: form.reason,
      cancellation_charges: Number(form.charges),
      expected_refund: Number(form.expectedRefund),
      actual_refund:
        form.actualRefund === "" ? 0 : Number(form.actualRefund),
      refund_status: form.refundStatus,
      remarks: form.remarks
    };

    const { error: insertError } = await supabase
      .from("cancellations")
      .insert([cancellationData]);

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    const { error: updateError } = await supabase
      .from("bookings")
      .update({ ticket_status: "Cancelled" })
      .eq("id", booking.id)
      .eq("user_id", user.id);

    if (updateError) {
      setError(
        "Cancellation saved, but booking status update failed: " +
        updateError.message
      );
      setSaving(false);
      return;
    }

    alert("Ticket Cancelled Successfully!");

    setOrderNo("");
    setBooking(null);
    setForm({
      cancellationDate: new Date().toISOString().split("T")[0],
      reason: "",
      charges: "",
      expectedRefund: "",
      actualRefund: "",
      refundStatus: "Pending",
      refundReceivedDate: "",
      remarks: ""
    });

    setSaving(false);
  };

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>Cancel Ticket</h1>
          <p>Search booking and enter cancellation details</p>
        </div>
      </header>

      <section className="recent-section">
        <h2>Find Booking</h2>

        <div className="booking-toolbar">
          <input
            value={orderNo}
            onChange={(e) => setOrderNo(e.target.value)}
            placeholder="Enter Order Number"
          />

          <button onClick={findBooking} disabled={loading}>
            {loading ? "Searching..." : "Search Booking"}
          </button>
        </div>

        {error && (
          <p className="error-message">{error}</p>
        )}

        {booking && (
          <>
            <h2>Booking Details</h2>

            <div className="stats-grid">
              <div className="stat-card">
                <p>Passenger Name</p>
                <h3>{booking.passenger_name || "-"}</h3>
              </div>
              <div className="stat-card">
                <p>Train Number</p>
                <h3>{booking.train_no}</h3>
              </div>
              <div className="stat-card">
                <p>PNR Number</p>
                <h3>{booking.pnr || "-"}</h3>
              </div>
              <div className="stat-card">
                <p>Order Number</p>
                <h3>{booking.order_no}</h3>
              </div>
            </div>

            <h2>Cancellation Information</h2>

            <form onSubmit={handleSubmit} className="booking-form">
              <label>Cancellation Date</label>
              <input
                type="date"
                name="cancellationDate"
                value={form.cancellationDate}
                onChange={handleChange}
                required
              /> <br /> <br />

              <label>Cancellation Reason</label>
              <input
                name="reason"
                value={form.reason}
                onChange={handleChange}
                placeholder="Enter cancellation reason"
              /> <br /> <br />

              <label>Cancellation Charges (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="charges"
                value={form.charges}
                onChange={handleChange}
                required
              /> <br /> <br />

              <label>Expected Refund (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="expectedRefund"
                value={form.expectedRefund}
                onChange={handleChange}
                required
              /> <br /> <br />

              <label>Actual Refund (₹)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                name="actualRefund"
                value={form.actualRefund}
                onChange={handleChange}
              /> <br /> <br />

              <label>Refund Status</label>
              <select
                name="refundStatus"
                value={form.refundStatus}
                onChange={handleChange}
              >
                <option value="Pending">Pending</option>
                <option value="Received">Received</option>
              </select> <br /> <br />


              <label>Remarks</label>
              <textarea
                name="remarks"
                value={form.remarks}
                onChange={handleChange}
                placeholder="Enter remarks"
              /><br /> <br />

              <button type="submit" disabled={saving}>
                {saving ? "Saving..." : "Confirm Cancellation"}
              </button>
            </form>
          </>
        )}
      </section>
    </main>
  );
}

export default CancelTicket;
