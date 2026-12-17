
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function CancelledTickets({ user }) {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const fetchCancelledTickets = async () => {
    if (!user?.id) return;

    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("cancellations")
      .select(`
        id,
        serial_no,
        booking_id,
        cancellation_date,
        cancellation_reason,
        cancellation_charges,
        expected_refund,
        actual_refund,
        refund_status,
        refund_received_date,
        remarks,
        passenger_name,
        bookings (
          order_no,
          train_no,
          pnr,
          journey_date
        )
      `)
      .eq("user_id", user.id)
      .order("serial_no", { ascending: true });

    if (error) {
      setError(error.message);
      setTickets([]);
    } else {
      setTickets(data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    fetchCancelledTickets();
  }, [user?.id]);

  const filteredTickets = tickets.filter((ticket) => {
    const searchText = search.toLowerCase();

    return [
      ticket.passenger_name,
      ticket.bookings?.order_no,
      ticket.bookings?.train_no,
      ticket.bookings?.pnr,
      ticket.cancellation_reason
    ].some(value =>
      String(value || "").toLowerCase().includes(searchText)
    );
  });

  const money = (amount) =>
    `₹${Number(amount || 0).toFixed(2)}`;

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <h1>Cancelled Tickets</h1>
          <p>Manage all cancelled railway tickets</p>
        </div>

        <button
          className="refresh-btn"
          onClick={fetchCancelledTickets}
          disabled={loading}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </header>

      <div className="booking-toolbar">
        <input
          type="text"
          placeholder="Search passenger, order, train, PNR..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="booking-count">
        Total Cancelled Tickets: {filteredTickets.length}
      </div>

      {loading && <p>Loading cancelled tickets...</p>}

      {error && (
        <p className="error-message">
          Database Error: {error}
        </p>
      )}

      {!loading && !error && filteredTickets.length === 0 && (
        <p>No cancelled tickets found.</p>
      )}

      {!loading && !error && filteredTickets.length > 0 && (
        <div className="table-wrapper">
          <table className="bookings-table">
            <thead>
              <tr>
                <th>Serial No.</th>
                <th>Passenger Name</th>
                <th>Order No.</th>
                <th>Train No.</th>
                <th>PNR</th>
                <th>Journey Date</th>
                <th>Cancellation Date</th>
                <th>Reason</th>
                <th>Cancellation Charges</th>
                <th>Expected Refund</th>
                <th>Actual Refund</th>
                <th>Refund Status</th>
                <th>Remarks</th>
              </tr>
            </thead>

            <tbody>
              {filteredTickets.map((ticket) => (
                <tr key={ticket.id}>
                  <td>{ticket.serial_no}</td>
                  <td>{ticket.passenger_name || "-"}</td>
                  <td>{ticket.bookings?.order_no || "-"}</td>
                  <td>{ticket.bookings?.train_no || "-"}</td>
                  <td>{ticket.bookings?.pnr || "-"}</td>
                  <td>{ticket.bookings?.journey_date || "-"}</td>
                  <td>{ticket.cancellation_date || "-"}</td>
                  <td>{ticket.cancellation_reason || "-"}</td>
                  <td>{money(ticket.cancellation_charges)}</td>
                  <td>{money(ticket.expected_refund)}</td>
                  <td>{money(ticket.actual_refund)}</td>
                  <td>{ticket.refund_status || "-"}</td>
                  <td>{ticket.remarks || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}

export default CancelledTickets;
