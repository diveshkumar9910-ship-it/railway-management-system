
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function Payments({ user }) {
  const [orderNo, setOrderNo] = useState("");
  const [booking, setBooking] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    amount: "",
    status: "Received",
    date: new Date().toISOString().split("T")[0],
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
    setPayments([]);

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
    } else {
      setBooking(data);
      await fetchPayments(data.id);
    }

    setLoading(false);
  };

  const fetchPayments = async (bookingId) => {
    const { data, error } = await supabase
      .from("payment_transactions")
      .select("*")
      .eq("user_id", user.id)
      .eq("booking_id", bookingId)
      .eq("transaction_type", "Payment")
      .order("serial_no", { ascending: true });

    if (error) {
      setError(error.message);
    } else {
      setPayments(data || []);
    }
  };

  useEffect(() => {
    if (booking?.id) {
      fetchPayments(booking.id);
    }
  }, [booking?.id]);

  const handleChange = (e) => {
    setForm({
      ...form,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!booking) return;

    if (!form.amount || Number(form.amount) <= 0) {
      setError("Please enter a valid payment amount.");
      return;
    }

    setSaving(true);
    setError("");

    const paymentData = {
      user_id: user.id,
      booking_id: booking.id,
      passenger_name: booking.passenger_name || "",
      transaction_type: "Payment",
      amount: Number(form.amount),
      transaction_status: form.status,
      transaction_date: form.date,
      remarks: form.remarks
    };

    const { error: insertError } = await supabase
      .from("payment_transactions")
      .insert([paymentData]);

    if (insertError) {
      setError(insertError.message);
      setSaving(false);
      return;
    }

    const { data: allPayments, error: fetchError } = await supabase
      .from("payment_transactions")
      .select("amount, transaction_status")
      .eq("user_id", user.id)
      .eq("booking_id", booking.id)
      .eq("transaction_type", "Payment");

    if (fetchError) {
      setError(fetchError.message);
      setSaving(false);
      await fetchPayments(booking.id);
      return;
    }

    const receivedAmount = (allPayments || [])
      .filter(p => p.transaction_status === "Received")
      .reduce((sum, p) => sum + Number(p.amount || 0), 0);

    const finalAmount = Number(booking.final_amount || 0);

    let paymentStatus = "Pending";

    if (receivedAmount >= finalAmount && finalAmount > 0) {
      paymentStatus = "Received";
    } else if (receivedAmount > 0) {
      paymentStatus = "Partial";
    }

    const { error: updateError } = await supabase
      .from("bookings")
      .update({ payment_status: paymentStatus })
      .eq("id", booking.id)
      .eq("user_id", user.id);

    if (updateError) {
      setError("Payment saved, but booking status update failed: " + updateError.message);
      setSaving(false);
      await fetchPayments(booking.id);
      return;
    }

    setBooking({
      ...booking,
      payment_status: paymentStatus
    });

    setForm({
      amount: "",
      status: "Received",
      date: new Date().toISOString().split("T")[0],
      remarks: ""
    });

    await fetchPayments(booking.id);

    alert("Payment Saved Successfully!");
    setSaving(false);
  };

  const money = (amount) =>
    `₹${Number(amount || 0).toFixed(2)}`;

  const totalReceived = payments
    .filter(p => p.transaction_status === "Received")
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>Payments</h1>
          <p>Manage booking payments and transaction history</p>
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
                <p>Order Number</p>
                <h3>{booking.order_no}</h3>
              </div>

              <div className="stat-card">
                <p>Train Number</p>
                <h3>{booking.train_no}</h3>
              </div>

              <div className="stat-card">
                <p>Final Amount</p>
                <h3>{money(booking.final_amount)}</h3>
              </div>

              <div className="stat-card">
                <p>Total Received</p>
                <h3>{money(totalReceived)}</h3>
              </div>

              <div className="stat-card">
                <p>Payment Status</p>
                <h3>{booking.payment_status}</h3>
              </div>
            </div>

            <h2>Add Payment</h2>

            <form onSubmit={handleSubmit} className="booking-form">
              <label>Payment Amount (₹)</label>
              <input
                type="number"
                name="amount"
                min="0.01"
                step="0.01"
                value={form.amount}
                onChange={handleChange}
                required
              /> <br /><br />

              <label>Payment Status</label>
              <select
                name="status"
                value={form.status}
                onChange={handleChange}
              >
                <option value="Received">Received</option>
                <option value="Pending">Pending</option>
              </select><br /><br />

              <label>Payment Date</label>
              <input
                type="date"
                name="date"
                value={form.date}
                onChange={handleChange}
                required
              /><br /><br />

              <label>Remarks</label>
              <textarea
                name="remarks"
                value={form.remarks}
                onChange={handleChange}
                placeholder="Enter payment remarks"
              /><br /><br />

              <button type="submit" disabled={saving}>
                {saving ? "Saving Payment..." : "Save Payment"}
              </button>
            </form>

            <h2>Payment History</h2>

            {payments.length === 0 ? (
              <p>No payment records found.</p>
            ) : (
              <div className="table-wrapper">
                <table className="bookings-table">
                  <thead>
                    <tr>
                      <th>Serial No.</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Payment Date</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>

                  <tbody>
                    {payments.map((payment) => (
                      <tr key={payment.id}>
                        <td>{payment.serial_no}</td>
                        <td>{money(payment.amount)}</td>
                        <td>{payment.transaction_status}</td>
                        <td>{payment.transaction_date}</td>
                        <td>{payment.remarks || "-"}</td>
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

export default Payments;
