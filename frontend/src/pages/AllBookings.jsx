
import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

function AllBookings({ user }) {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState(null);
  const [editingId, setEditingId] = useState(null);

const [editForm, setEditForm] = useState({
  ticket_status: "",
  remarks: ""
});

const [savingEdit, setSavingEdit] = useState(false);

  // Fetch All Bookings
  const fetchBookings = async () => {
    if (!user?.id) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");

    const { data, error } = await supabase
      .from("bookings")
      .select(`
        id,
        serial_no,
        passenger_name,
        order_no,
        booking_date,
        train_no,
        from_station,
        to_station,
        journey_date,
        pnr,
        ticket_amount,
        service_charges,
        final_amount,
        payment_status,
        ticket_status,
        company_name,
        remarks
      `)
      .eq("user_id", user.id)
      .order("serial_no", { ascending: true });

    if (error) {
      setError(error.message);
      setBookings([]);
    } else {
      setBookings(data || []);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (user?.id) fetchBookings();
  }, [user?.id]);

  // Delete Booking
  const handleDelete = async (booking) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete Order No. ${booking.order_no}?\n\nThis will also delete its passengers, payment transactions and cancellation records.\n\nThis action cannot be undone.`
    );

    if (!confirmDelete) return;

    setDeletingId(booking.id);
    setError("");

    try {
      // 1. Delete Payment Transactions
      const { error: paymentError } = await supabase
        .from("payment_transactions")
        .delete()
        .eq("booking_id", booking.id)
        .eq("user_id", user.id);

      if (paymentError) throw paymentError;

      // 2. Delete Cancellation Records
      const { error: cancellationError } = await supabase
        .from("cancellations")
        .delete()
        .eq("booking_id", booking.id)
        .eq("user_id", user.id);

      if (cancellationError) throw cancellationError;

      // 3. Delete Passengers
      const { error: passengerError } = await supabase
        .from("passengers")
        .delete()
        .eq("booking_id", booking.id)
        .eq("user_id", user.id);

      if (passengerError) throw passengerError;

      // 4. Delete Booking
      const { data: deletedBooking, error: bookingError } = await supabase
        .from("bookings")
        .delete()
        .eq("id", booking.id)
        .eq("user_id", user.id)
        .select("id");

      if (bookingError) throw bookingError;

      if (!deletedBooking || deletedBooking.length === 0) {
        throw new Error(
          "Booking was not deleted. Please check your database permissions."
        );
      }

      // Update UI
      setBookings((prev) =>
        prev.filter((item) => item.id !== booking.id)
      );

      alert("Booking deleted successfully!");

    } catch (deleteError) {
      console.error("Delete Booking Error:", deleteError);

      setError(
        "Delete Error: " + deleteError.message
      );

    } finally {
      setDeletingId(null);
    }
  };


// Start Editing
const handleEdit = (booking) => {
  setEditingId(booking.id);

  setEditForm({
    ticket_status: booking.ticket_status || "Other",
    remarks: booking.remarks || ""
  });
};

// Cancel Editing
const handleCancelEdit = () => {
  setEditingId(null);

  setEditForm({
    ticket_status: "",
    remarks: ""
  });
};

// Save Edited Booking
const handleSaveEdit = async (bookingId) => {
  setSavingEdit(true);
  setError("");

  try {
    const { error: updateError } = await supabase
      .from("bookings")
      .update({
        ticket_status: editForm.ticket_status,
        remarks: editForm.remarks
      })
      .eq("id", bookingId)
      .eq("user_id", user.id);

    if (updateError) throw updateError;

    setBookings((prev) =>
      prev.map((booking) =>
        booking.id === bookingId
          ? {
              ...booking,
              ticket_status: editForm.ticket_status,
              remarks: editForm.remarks
            }
          : booking
      )
    );

    setEditingId(null);

    alert("Booking updated successfully!");

  } catch (error) {
    console.error("Update Booking Error:", error);
    setError("Update Error: " + error.message);

  } finally {
    setSavingEdit(false);
  }
};


  // Search and Status Filter
  const filteredBookings = bookings.filter((booking) => {
    const searchText = search.toLowerCase().trim();

    const matchesSearch = [
      booking.passenger_name,
      booking.order_no,
      booking.booking_date,
      booking.train_no,
      booking.pnr,
      booking.from_station,
      booking.to_station,
      booking.company_name,
      booking.remarks
    ].some((value) =>
      String(value || "").toLowerCase().includes(searchText)
    );

    const matchesStatus =
      statusFilter === "All" ||
      booking.ticket_status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Currency Format
  const money = (amount) =>
    `₹${Number(amount || 0).toFixed(2)}`;

  return (
    <main className="main-content">

      {/* Header */}
      <header className="topbar">
        <div>
          <h1>All Bookings</h1>
          <p>Manage and view all railway booking orders</p>
        </div>

        <button
          onClick={fetchBookings}
          className="refresh-btn"
          disabled={loading || deletingId !== null}
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </header>

      {/* Search and Filter */}
      <div className="booking-toolbar">
        <input
          type="text"
          placeholder="Search name, order, train, PNR..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="All">All Status</option>
          <option value="Confirmed">Confirmed</option>
          <option value="RAC">RAC</option>
          <option value="Waiting">Waiting</option>
          <option value="Other">Other</option>
          <option value="Cancelled">Cancelled</option>
        </select>
      </div>

      {/* Booking Count */}
      <div className="booking-count">
        Total Orders: {filteredBookings.length}
      </div>

      {loading && <p>Loading bookings...</p>}

      {error && (
        <p className="error-message">
          Database Error: {error}
        </p>
      )}

      {!loading && !error && filteredBookings.length === 0 && (
        <p>No bookings found.</p>
      )}

      {/* Bookings Table */}
      {!loading && filteredBookings.length > 0 && (
        <div className="table-wrapper">
          <table className="bookings-table">

            <thead>
              <tr>
                <th>Serial No.</th>
                <th>Passenger Name</th>
                <th>Order No.</th>
                <th>Booking Date</th>
                <th>Train No.</th>
                <th>From</th>
                <th>To</th>
                <th>Journey Date</th>
                <th>PNR</th>
                <th>Ticket Amount</th>
                <th>Service Charges</th>
                <th>Final Amount</th>
                <th>Payment</th>
                <th>Ticket Status</th>
                <th>Company Name</th>
                <th>Remarks</th>
                <th>Action</th>
              </tr>
            </thead>

            <tbody>
              {filteredBookings.map((booking) => (
                <tr key={booking.id}>

                  {/* <td>{booking.serial_no}</td> */}
                  <td>{bookings.findIndex((item) => item.id === booking.id) + 1}</td>
                  <td>{booking.passenger_name || "-"}</td>
                  <td>{booking.order_no}</td>
                  <td>{booking.booking_date}</td>
                  <td>{booking.train_no}</td>
                  <td>{booking.from_station}</td>
                  <td>{booking.to_station}</td>
                  <td>{booking.journey_date}</td>
                  <td>{booking.pnr}</td>
                  <td>{money(booking.ticket_amount)}</td>
                  <td>{money(booking.service_charges)}</td>
                  <td>{money(booking.final_amount)}</td>
                  <td>{booking.payment_status}</td>
                 <td>
  {editingId === booking.id ? (
    <select
      value={editForm.ticket_status}
      onChange={(e) =>
        setEditForm({
          ...editForm,
          ticket_status: e.target.value
        })
      }
    >
      <option value="Confirmed">Confirmed</option>
      <option value="RAC">RAC</option>
      <option value="Waiting">Waiting</option>
      <option value="Other">Other</option>
      <option value="Cancelled">Cancelled</option>
    </select>
  ) : (
    booking.ticket_status
  )}
</td>
                  <td>{booking.company_name || "-"}</td>
                  <td>
  {editingId === booking.id ? (
    <textarea
      value={editForm.remarks}
      onChange={(e) =>
        setEditForm({
          ...editForm,
          remarks: e.target.value
        })
      }
      rows="3"
      placeholder="Enter remarks"
    />
  ) : (
    booking.remarks || "-"
  )}
</td>

                 
<td>
  {editingId === booking.id ? (
    <>
      <button
        type="button"
        className="save-btn"
        onClick={() => handleSaveEdit(booking.id)}
        disabled={savingEdit}
      >
        {savingEdit ? "Saving..." : "Save"}
      </button>

      <button
        type="button"
        className="refresh-btn"
        onClick={handleCancelEdit}
        disabled={savingEdit}
      >
        Cancel
      </button>
    </>
  ) : (
    <>
      <button
        type="button"
        className="edit-btn"
        onClick={() => handleEdit(booking)}
        disabled={editingId !== null || deletingId !== null}
      >
        Edit
      </button>

      <button
        type="button"
        className="delete-btn"
        onClick={() => handleDelete(booking)}
        disabled={editingId !== null || deletingId !== null}
      >
        {deletingId === booking.id
          ? "Deleting..."
          : "Delete"}
      </button>
    </>
  )}
</td>


                </tr>
              ))}
            </tbody>

          </table>
        </div>
      )}

    </main>
  );
}

export default AllBookings;
