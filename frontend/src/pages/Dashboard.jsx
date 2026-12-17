
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function Dashboard({ user }) {
  const [bookings, setBookings] = useState([]);
  const [refunds, setRefunds] = useState([]);
  const [paymentTransactions, setPaymentTransactions] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Fetch Dashboard Data
  const fetchDashboardData = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const [
      bookingResult,
      refundResult,
      paymentResult
    ] = await Promise.all([
      // Bookings
      supabase
        .from("bookings")
        .select(`
          id,
          serial_no,
          passenger_name,
          order_no,
          pnr,
          journey_date,
          class_type,
          ticket_status,
          payment_status,
          ticket_amount,
          service_charges,
          final_amount,
          created_at
        `)
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),

      // Cancellations / Refunds
      supabase
        .from("cancellations")
        .select("id, refund_status")
        .eq("user_id", user.id),

      // Payment Transactions
      supabase
        .from("payment_transactions")
        .select(`
          id,
          booking_id,
          transaction_type,
          amount,
          transaction_status,
          transaction_date
        `)
        .eq("user_id", user.id)
        .eq("transaction_type", "Payment")
        .order("transaction_date", { ascending: false })
    ]);

    const fetchError =
      bookingResult.error ||
      refundResult.error ||
      paymentResult.error;

    if (fetchError) {
      setError(fetchError.message);
      setBookings([]);
      setRefunds([]);
      setPaymentTransactions([]);
    } else {
      setBookings(bookingResult.data || []);
      setRefunds(refundResult.data || []);
      setPaymentTransactions(paymentResult.data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchDashboardData();
  }, [user?.id]);

  // Dashboard Counts
  const totalBookings = bookings.length;

  const paymentReceived = bookings.filter(
    (booking) => booking.payment_status === "Received"
  ).length;

  const partialPayments = bookings.filter(
    (booking) =>
      booking.payment_status === "Partial" &&
      booking.ticket_status !== "Cancelled"
  ).length;

  const pendingPaymentsCount = bookings.filter(
    (booking) =>
      booking.payment_status === "Pending" &&
      booking.ticket_status !== "Cancelled"
  ).length;

  const cancelledBookings = bookings.filter(
    (booking) => booking.ticket_status === "Cancelled"
  ).length;

  const refundReceived = refunds.filter(
    (refund) => refund.refund_status === "Received"
  ).length;

  // Amount Calculations
  const totalTicketAmount = bookings.reduce(
    (total, booking) =>
      total + Number(booking.ticket_amount || 0),
    0
  );

  const totalServiceCharges = bookings.reduce(
    (total, booking) =>
      total + Number(booking.service_charges || 0),
    0
  );

  const totalBookingAmount = bookings.reduce(
    (total, booking) =>
      total + Number(booking.final_amount || 0),
    0
  );

  // Total Payment Actually Received
  const totalPaymentReceived = paymentTransactions
    .filter(
      (payment) => payment.transaction_status === "Received"
    )
    .reduce(
      (total, payment) =>
        total + Number(payment.amount || 0),
      0
    );

  // Pending Payment Amount
  const pendingPaymentAmount = bookings
    .filter(
      (booking) => booking.ticket_status !== "Cancelled"
    )
    .reduce((total, booking) => {
      const receivedAmount = paymentTransactions
        .filter(
          (payment) =>
            payment.booking_id === booking.id &&
            payment.transaction_status === "Received"
        )
        .reduce(
          (sum, payment) =>
            sum + Number(payment.amount || 0),
          0
        );

      const pendingAmount = Math.max(
        0,
        Number(booking.final_amount || 0) - receivedAmount
      );

      return total + pendingAmount;
    }, 0);

  // Pending and Partial Payment Orders
  const pendingPayments = bookings.filter(
    (booking) =>
      booking.ticket_status !== "Cancelled" &&
      (
        booking.payment_status === "Pending" ||
        booking.payment_status === "Partial"
      )
  ).length;

  // Dashboard Statistics
  const stats = [
    {
      title: "Total Bookings",
      value: totalBookings,
      icon: "🎫"
    },
    {
      title: "Payment Received Orders",
      value: paymentReceived,
      icon: "💰"
    },
    {
      title: "Pending Payments",
      value: pendingPaymentsCount,
      icon: "⏳"
    },
    {
      title: "Partial Payments",
      value: partialPayments,
      icon: "💳"
    },
    {
      title: "Cancelled Bookings",
      value: cancelledBookings,
      icon: "❌"
    },
    {
      title: "Refund Received",
      value: refundReceived,
      icon: "↩️"
    }
  ];

  // Currency Format
  const money = (amount) =>
    Number(amount || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });

  // Date Format
  const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-IN");
  };

  // Get Received Payment Details for a Booking
  const getBookingPaymentDetails = (booking) => {
    const receivedPayments = paymentTransactions.filter(
      (payment) =>
        payment.booking_id === booking.id &&
        payment.transaction_status === "Received"
    );

    const receivedAmount = receivedPayments.reduce(
      (total, payment) =>
        total + Number(payment.amount || 0),
      0
    );

    const latestPaymentDate =
      receivedPayments.length > 0
        ? receivedPayments[0].transaction_date
        : null;

    return {
      receivedAmount,
      latestPaymentDate
    };
  };

  // Recent Bookings Search
  const filteredBookings = bookings.filter((booking) => {
    const paymentDetails = getBookingPaymentDetails(booking);

    const search = searchTerm.toLowerCase().trim();

    if (!search) return true;

    return (
      String(booking.order_no || "").toLowerCase().includes(search) ||
      String(booking.passenger_name || "").toLowerCase().includes(search) ||
      String(booking.pnr || "").toLowerCase().includes(search) ||
      String(booking.journey_date || "").toLowerCase().includes(search) ||
      String(booking.class_type || "").toLowerCase().includes(search) ||
      String(booking.ticket_status || "").toLowerCase().includes(search) ||
      String(booking.payment_status || "").toLowerCase().includes(search) ||
      String(paymentDetails.receivedAmount).includes(search)
    );
  });

  return (
    <main className="main-content">

      {/* Header */}
      <header className="topbar">
        <div>
          <h1>Dashboard</h1>
          <p>Welcome to your Railway Management System</p>
        </div>

        <button
          className="refresh-btn"
          onClick={fetchDashboardData}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </header>

      {loading && <p>Loading dashboard...</p>}

      {error && (
        <p className="error-message">
          Database Error: {error}
        </p>
      )}

      {!loading && !error && (
        <>

          {/* Main Statistics */}
          <section className="stats-grid">
            {stats.map((item, index) => (
              <div className="stat-card" key={index}>
                <div className="stat-icon">
                  {item.icon}
                </div>

                <p>{item.title}</p>
                <h2>{item.value}</h2>
              </div>
            ))}
          </section>

          {/* Financial Statistics */}
          <h2>Financial Overview</h2>

          <section className="stats-grid">

            <div className="stat-card">
              <p>Total Ticket Amount</p>
              <h2>{money(totalTicketAmount)}</h2>
            </div>

            <div className="stat-card">
              <p>Total Service Charges</p>
              <h2>{money(totalServiceCharges)}</h2>
            </div>

            <div className="stat-card">
              <p>Total Booking Amount</p>
              <h2>{money(totalBookingAmount)}</h2>
            </div>

            <div className="stat-card">
              <p>Total Payment Received</p>
              <h2>{money(totalPaymentReceived)}</h2>
            </div>

            <div className="stat-card">
              <p>Outstanding Payment</p>
              <h2>{money(pendingPaymentAmount)}</h2>
            </div>

            <div className="stat-card">
              <p>Pending / Partial Orders</p>
              <h2>{pendingPayments}</h2>
            </div>

          </section>

          {/* Recent Bookings */}
          <section className="recent-section">

            <h2>Recent Bookings</h2>

            {/* Search Box */}
            <div className="search-box">
              <input
                type="text"
                placeholder="Search by Order No., Passenger Name, PNR, Status..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />

              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                >
                  Clear
                </button>
              )}
            </div>

            {filteredBookings.length === 0 ? (
              <p>
                {bookings.length === 0
                  ? "No bookings found."
                  : "No matching bookings found."}
              </p>
            ) : (
              <div className="table-wrapper">
                <table>
                  <thead>
                    <tr>
                      {/* Existing Columns - Unchanged */}
                      <th>Order No.</th>
                      <th>Passenger Name</th>
                      <th>PNR No.</th>
                      <th>Journey Date</th>
                      <th>Class</th>
                      <th>Status</th>

                      {/* New Payment Columns */}
                      <th>Payment Received</th>
                      <th>Payment Date</th>
                      <th>Payment Status</th>
                    </tr>
                  </thead>

                  <tbody>
                    {filteredBookings.map((booking) => {
                      const paymentDetails =
                        getBookingPaymentDetails(booking);

                      return (
                        <tr key={booking.id}>

                          {/* Existing Columns - Unchanged */}
                          <td>{booking.order_no}</td>

                          <td>
                            {booking.passenger_name || "-"}
                          </td>

                          <td>{booking.pnr || "-"}</td>

                          <td>
                            {booking.journey_date || "-"}
                          </td>

                          <td>{booking.class_type || "-"}</td>

                          <td>
                            <span
                              className={`status ${String(
                                booking.ticket_status || ""
                              ).toLowerCase()}`}
                            >
                              {booking.ticket_status || "-"}
                            </span>
                          </td>

                          {/* New Payment Details */}
                          <td>
                            {money(paymentDetails.receivedAmount)}
                          </td>

                          <td>
                            {formatDate(paymentDetails.latestPaymentDate)}
                          </td>

                          <td>
                            <span
                              className={`status ${String(
                                booking.payment_status || ""
                              ).toLowerCase()}`}
                            >
                              {booking.payment_status || "Pending"}
                            </span>
                          </td>

                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

          </section>

        </>
      )}

    </main>
  );
}

export default Dashboard;
