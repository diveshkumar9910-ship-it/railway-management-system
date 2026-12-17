
import React, { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function Reports({ user }) {
  const [bookings, setBookings] = useState([]);
  const [cancellations, setCancellations] = useState([]);
  const [payments, setPayments] = useState([]);
  const [refundTransactions, setRefundTransactions] = useState([]);

  const [reportType, setReportType] = useState("daily");
  const [selectedDate, setSelectedDate] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [selectedMonth, setSelectedMonth] = useState(
    new Date().toISOString().slice(0, 7)
  );
  const [selectedYear, setSelectedYear] = useState(
    String(new Date().getFullYear())
  );

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchReports();
  }, [user.id]);

  const fetchReports = async () => {
    setLoading(true);

    const [
      bookingResult,
      cancellationResult,
      paymentResult,
      refundResult
    ] = await Promise.all([
      supabase
        .from("bookings")
        .select("*")
        .eq("user_id", user.id),

      supabase
        .from("cancellations")
        .select("*")
        .eq("user_id", user.id),

      supabase
        .from("payment_transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("transaction_type", "Payment"),

      supabase
        .from("payment_transactions")
        .select("*")
        .eq("user_id", user.id)
        .eq("transaction_type", "Refund")
    ]);

    const error =
      bookingResult.error ||
      cancellationResult.error ||
      paymentResult.error ||
      refundResult.error;

    if (error) {
      alert("Reports Load Error: " + error.message);
    } else {
      setBookings(bookingResult.data || []);
      setCancellations(cancellationResult.data || []);
      setPayments(paymentResult.data || []);
      setRefundTransactions(refundResult.data || []);
    }

    setLoading(false);
  };

  const isInSelectedPeriod = (date) => {
    if (!date) return false;

    const value = String(date).slice(0, 10);

    if (reportType === "daily") {
      return value === selectedDate;
    }

    if (reportType === "monthly") {
      return value.slice(0, 7) === selectedMonth;
    }

    return value.slice(0, 4) === selectedYear;
  };

  const periodBookings = bookings.filter(
    (item) => isInSelectedPeriod(item.booking_date)
  );

  const periodCancellations = cancellations.filter(
    (item) => isInSelectedPeriod(item.cancellation_date)
  );

  const periodPayments = payments.filter(
    (item) =>
      isInSelectedPeriod(item.transaction_date) &&
      item.transaction_status === "Received"
  );

  const periodRefunds = refundTransactions.filter(
    (item) =>
      isInSelectedPeriod(item.transaction_date) &&
      item.transaction_status === "Received"
  );

  const totalTicketAmount = periodBookings.reduce(
    (sum, item) => sum + Number(item.ticket_amount || 0),
    0
  );

  const totalServiceCharges = periodBookings.reduce(
    (sum, item) => sum + Number(item.service_charges || 0),
    0
  );

  const totalBookingAmount = periodBookings.reduce(
    (sum, item) => sum + Number(item.final_amount || 0),
    0
  );

  const totalPaymentReceived = periodPayments.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalRefundReceived = periodRefunds.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const totalExpectedRefund = periodCancellations.reduce(
    (sum, item) => sum + Number(item.expected_refund || 0),
    0
  );

  const totalPendingRefund = periodCancellations.reduce(
  (sum, item) => {
    const expectedRefund = Number(item.expected_refund || 0);
    const actualRefund = Number(item.actual_refund || 0);

    const pendingRefund = Math.max(
      0,
      expectedRefund - actualRefund
    );

    return sum + pendingRefund;
  },
  0
);

 const periodPendingPayments = periodBookings
  .filter((booking) => booking.ticket_status !== "Cancelled")
  .map((booking) => {
    const receivedAmount = payments
      .filter(
        (payment) =>
          payment.booking_id === booking.id &&
          payment.transaction_status === "Received"
      )
      .reduce(
        (sum, payment) => sum + Number(payment.amount || 0),
        0
      );

    const pendingAmount = Math.max(
      0,
      Number(booking.final_amount || 0) - receivedAmount
    );

    return {
      ...booking,
      receivedAmount,
      pendingAmount
    };
  })
  .filter((booking) => booking.pendingAmount > 0);
  
const pendingPaymentAmount = periodPendingPayments.reduce(
  (sum, booking) => sum + booking.pendingAmount,
  0
);
  const formatMoney = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2
    });

  const cardStyle = {
    background: "#fff",
    padding: "20px",
    borderRadius: "10px",
    boxShadow: "0 2px 8px rgba(0,0,0,0.07)"
  };

  if (loading) {
    return <h2 style={{ padding: "25px" }}>Loading Reports...</h2>;
  }

  return (
    <main className="main-content" style={{ padding: "25px" }}>
      <h1>Reports & Analytics</h1>
      <p>View your Railway Booking Business Reports.</p>

      <div style={{
        ...cardStyle,
        marginTop: "20px",
        marginBottom: "20px"
      }}>
        <h3>Select Report Period</h3>

        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          style={{ padding: "10px", marginRight: "12px" }}
        >
          <option value="daily">Daily Report</option>
          <option value="monthly">Monthly Report</option>
          <option value="yearly">Yearly Report</option>
        </select>

        {reportType === "daily" && (
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{ padding: "10px" }}
          />
        )}

        {reportType === "monthly" && (
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            style={{ padding: "10px" }}
          />
        )}

        {reportType === "yearly" && (
          <input
            type="number"
            min="2000"
            max="2100"
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            style={{ padding: "10px", width: "120px" }}
          />
        )}

        <button
          onClick={fetchReports}
          style={{
            padding: "10px 18px",
            marginLeft: "12px",
            background: "#2563eb",
            color: "white",
            border: "none",
            borderRadius: "5px",
            cursor: "pointer"
          }}
        >
          Refresh
        </button>
      </div>

      <h2>Booking & Earnings Report</h2>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: "15px"
      }}>
        <div style={cardStyle}>
          <p>Total Bookings</p>
          <h2>{periodBookings.length}</h2>
        </div>

        <div style={cardStyle}>
          <p>Total Ticket Amount</p>
          <h2>{formatMoney(totalTicketAmount)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Total Service Charges</p>
          <h2>{formatMoney(totalServiceCharges)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Total Booking Amount</p>
          <h2>{formatMoney(totalBookingAmount)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Payment Received</p>
          <h2>{formatMoney(totalPaymentReceived)}</h2>
        </div>
      </div>

      <h2 style={{ marginTop: "30px" }}>Pending Payments</h2>

      <div style={cardStyle}>
        <p>Pending / Partial Orders: {periodPendingPayments.length}</p>
        <h2>{formatMoney(pendingPaymentAmount)}</h2>
        <p style={{ color: "#666" }}>
          Outstanding balance after received payments.
        </p>
      </div>

      <h2 style={{ marginTop: "30px" }}>Refund Report</h2>

      <div style={{
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
        gap: "15px"
      }}>
        <div style={cardStyle}>
          <p>Total Expected Refund</p>
          <h2>{formatMoney(totalExpectedRefund)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Refund Received</p>
          <h2>{formatMoney(totalRefundReceived)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Pending Refund</p>
          <h2>{formatMoney(totalPendingRefund)}</h2>
        </div>

        <div style={cardStyle}>
          <p>Cancelled Orders</p>
          <h2>{periodCancellations.length}</h2>
        </div>
      </div>



<h2 style={{ marginTop: "30px" }}>Payment History</h2>

<div style={{ ...cardStyle, overflowX: "auto" }}>
  <table style={{ width: "100%", borderCollapse: "collapse" }}>
    <thead>
      <tr>
        <th style={{ padding: "10px", textAlign: "left" }}>Date</th>
        <th style={{ padding: "10px", textAlign: "left" }}>Passenger Name</th>
        <th style={{ padding: "10px", textAlign: "left" }}>Order No.</th>
        <th style={{ padding: "10px", textAlign: "left" }}>Amount</th>
        <th style={{ padding: "10px", textAlign: "left" }}>Status</th>
      </tr>
    </thead>

    <tbody>
      {periodPayments.map((item) => {
        const booking = bookings.find(
          (b) => b.id === item.booking_id
        );

        return (
          <tr key={item.id}>
            <td style={{ padding: "10px" }}>
              {item.transaction_date}
            </td>
            <td style={{ padding: "10px" }}>
              {item.passenger_name || "-"}
            </td>
            <td style={{ padding: "10px" }}>
              {booking?.order_no || "-"}
            </td>
            <td style={{ padding: "10px" }}>
              {formatMoney(item.amount)}
            </td>
            <td style={{ padding: "10px" }}>
              {item.transaction_status}
            </td>
          </tr>
        );
      })}

      {periodPayments.length === 0 && (
        <tr>
          <td colSpan="5" style={{ padding: "15px" }}>
            No payment records found.
          </td>
        </tr>
      )}
    </tbody>
  </table>
</div>
         </main>
  );
}

export default Reports;
