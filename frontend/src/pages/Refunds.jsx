
import { useState } from "react";
import { supabase } from "../lib/supabase";

function Refunds({ user }) {
  const [orderNo, setOrderNo] = useState("");
  const [cancellation, setCancellation] = useState(null);
  const [booking, setBooking] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    actualRefund: "",
    refundStatus: "Pending",
    remarks: ""
  });

  const findBooking = async () => {
    if (!orderNo.trim()) {
      setError("Please enter Order Number.");
      return;
    }

    setLoading(true);
    setError("");
    setCancellation(null);
    setBooking(null);
    setHistory([]);

    const { data, error } = await supabase
      .from("bookings")
      .select("id, order_no, train_no, pnr, passenger_name, journey_date, final_amount")
      .eq("user_id", user.id)
      .eq("order_no", orderNo.trim())
      .maybeSingle();

    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }

    if (!data) {
      setError("Booking not found.");
      setLoading(false);
      return;
    }

    const { data: cancelData, error: cancelError } = await supabase
      .from("cancellations")
      .select("*")
      .eq("user_id", user.id)
      .eq("booking_id", data.id)
      .maybeSingle();

    if (cancelError) {
      setError(cancelError.message);
      setLoading(false);
      return;
    }

    if (!cancelData) {
      setError("Cancellation record not found for this booking.");
      setLoading(false);
      return;
    }

    setBooking(data);
    setCancellation(cancelData);

    setForm({
      actualRefund: String(cancelData.actual_refund ?? ""),
      refundStatus: cancelData.refund_status || "Pending",
      remarks: cancelData.remarks || ""
    });

    await fetchHistory(data.id);
    setLoading(false);
  };

  const fetchHistory = async (bookingId) => {
    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("booking_id", bookingId)
      .eq("transaction_type", "Refund")
      .order("serial_no", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setHistory(data || []);
    }
  };

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!cancellation) return;

    if (
      form.actualRefund === "" ||
      Number(form.actualRefund) < 0
    ) {
      setError("Please enter a valid actual refund amount.");
      return;
    }

    if (
      Number(form.actualRefund) > 0 &&
      Number(form.actualRefund) > Number(cancellation.expected_refund || 0)
    ) {
      setError("Actual refund cannot be greater than expected refund.");
      return;
    }

    setSaving(true);
    setError("");

    const refundAmount = Number(form.actualRefund);

    const { error: updateError } = await supabase
      .from("cancellations")
      .update({
        actual_refund: refundAmount,
        refund_status: form.refundStatus,
        remarks: form.remarks
      })
      .eq("id", cancellation.id)
      .eq("user_id", user.id);

    if (updateError) {
      setError(updateError.message);
      setSaving(false);
      return;
    }

    if (form.refundStatus === "Received" && refundAmount > 0) {
  const existingRefund = history.find(
    item => item.transaction_status === "Received"
  );

  let transactionError;

  if (existingRefund) {
    const { error } = await supabase
      .from("payment_transactions")
      .update({
        amount: refundAmount,
        transaction_date: new Date().toISOString().split("T")[0],
        remarks: form.remarks
      })
      .eq("id", existingRefund.id)
      .eq("user_id", user.id);

    transactionError = error;
  } else {
    const { error } = await supabase
      .from("payment_transactions")
      .insert([{
        user_id: user.id,
        booking_id: booking.id,
        passenger_name: booking.passenger_name || "",
        transaction_type: "Refund",
        amount: refundAmount,
        transaction_status: "Received",
        transaction_date: new Date().toISOString().split("T")[0],
        remarks: form.remarks
      }]);

    transactionError = error;
  }

  if (transactionError) {
    setError("Refund transaction error: " + transactionError.message);
    setSaving(false);
    return;
  }

  await fetchHistory(booking.id);
}
          

    setCancellation({
      ...cancellation,
      actual_refund: refundAmount,
      refund_status: form.refundStatus,
      remarks: form.remarks
    });

    alert("Refund Updated Successfully!");
    setSaving(false);
  };

  const money = (amount) =>
    `₹${Number(amount || 0).toFixed(2)}`;

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>Refund Management</h1>
          <p>Manage cancelled ticket refunds</p>
        </div>
      </header>

      <section className="recent-section">
        <h2>Find Cancelled Booking</h2>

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

        {booking && cancellation && (
          <>
            <h2>Booking Details</h2>

            <div className="stats-grid">
              <div className="stat-card">
                <p>Passenger Name</p>
                <h3>{booking.passenger_name || "-"}</h3>
              </div>

              <div className="stat-card">
                <p>Order Number</p>
                <h3>{booking.order_no}</h3>
              </div>

              <div className="stat-card">
                <p>Train Number</p>
                <h3>{booking.train_no}</h3>
              </div>

              <div className="stat-card">
                <p>PNR Number</p>
                <h3>{booking.pnr || "-"}</h3>
              </div>
            </div>

            <h2>Refund Details</h2>

            <div className="stats-grid">
              <div className="stat-card">
                <p>Expected Refund</p>
                <h3>{money(cancellation.expected_refund)}</h3>
              </div>

              <div className="stat-card">
                <p>Cancellation Charges</p>
                <h3>{money(cancellation.cancellation_charges)}</h3>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="booking-form">
              <label>Actual Refund Amount (₹)</label>
              <input
                type="number"
                name="actualRefund"
                min="0"
                step="0.01"
                value={form.actualRefund}
                onChange={handleChange}
                required
              /> <br /><br />

              <label>Refund Status</label>
              <select
                name="refundStatus"
                value={form.refundStatus}
                onChange={handleChange}
              > 
                <option value="Pending">Pending</option>
                <option value="Received">Received</option>
              </select> <br /><br />

              <label>Remarks</label>
              <textarea
                name="remarks"
                value={form.remarks}
                onChange={handleChange}
                placeholder="Enter refund remarks"
              /> <br /><br />

              <button type="submit" disabled={saving}>
                {saving ? "Updating..." : "Update Refund"}
              </button>
            </form>

            <h2>Refund History</h2>

            {history.length === 0 ? (
              <p>No refund transactions found.</p>
            ) : (
              <div className="table-wrapper">
                <table className="bookings-table">
                  <thead>
                    <tr>
                      <th>Serial No.</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Date</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>

                  <tbody>
                    {history.map((item) => (
                      <tr key={item.id}>
                        <td>{item.serial_no}</td>
                        <td>{money(item.amount)}</td>
                        <td>{item.transaction_status}</td>
                        <td>{item.transaction_date}</td>
                        <td>{item.remarks || "-"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}

export default Refunds;
